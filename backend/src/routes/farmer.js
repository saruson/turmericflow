import express from 'express';
import { getPool, toMysqlDate, uid } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { computeSoilSuitability } from '../services/soilRules.js';
import { analyzeCropImage, analyzeSoilCertificate, analyzeSoilValues, generateProcessingAdvice, isGeminiConfigured, parseDiaryNote } from '../services/gemini.js';

const router = express.Router();

// ==================== SOIL TESTING & AI LAB CERTIFICATE ANALYSIS ====================
router.get('/soil', requireAuth, async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT r.*, a.suitability_status, a.score, a.factors_json, a.extracted_lab_json, a.ai_explanation_json, a.result_json, a.ai_model
       FROM soil_reports r
       LEFT JOIN soil_analysis a ON a.soil_report_id = r.id
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC`,
      [req.auth.sub],
    );
    const items = rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      createdAt: new Date(r.created_at).toISOString(),
      certificateUrl: r.certificate_url || undefined,
      certificateName: r.certificate_name || undefined,
      certificateMime: r.certificate_mime || undefined,
      electricalConductivity: r.electrical_conductivity != null ? String(r.electrical_conductivity) : '',
      input: typeof r.raw_input_json === 'string' ? JSON.parse(r.raw_input_json) : (r.raw_input_json || {}),
      result: typeof r.result_json === 'string' ? JSON.parse(r.result_json) : (r.result_json || {}),
      aiExplanation: typeof r.ai_explanation_json === 'string' ? JSON.parse(r.ai_explanation_json) : (r.ai_explanation_json || null),
      extractedLab: typeof r.extracted_lab_json === 'string' ? JSON.parse(r.extracted_lab_json) : (r.extracted_lab_json || null),
      aiModel: r.ai_model || null,
    }));
    res.json({ assessments: items });
  } catch (err) {
    next(err);
  }
});

router.post('/soil/upload', requireAuth, requireRole('farmer'), uploadMiddleware.single('certificate'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Please select a JPG, PNG, or PDF soil certificate.' });
    const lang = req.body.lang || 'en';
    const fileUrl = `/uploads/${req.file.filename}`;
    let aiResult = null;
    let aiError = null;
    if (isGeminiConfigured()) {
      try {
        aiResult = await analyzeSoilCertificate({ filePath: req.file.path, mimeType: req.file.mimetype, lang });
      } catch (e) {
        aiError = e.message;
      }
    } else {
      aiError = 'GEMINI_API_KEY not set in backend/.env. Certificate saved; please enter or review values manually or add GEMINI_API_KEY for automatic AI extraction.';
    }
    res.json({
      certificateUrl: fileUrl,
      certificateName: req.file.originalname,
      certificateMime: req.file.mimetype,
      aiConfigured: isGeminiConfigured(),
      aiResult,
      aiError,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/soil', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const { input, certificateUrl, certificateName, certificateMime, extractedLab, aiExplanation: existingAi, lang = 'en', clientUid } = req.body;
    if (!input || !input.farmName) return res.status(400).json({ error: 'Farm name and soil input required' });

    const pool = getPool();
    if (clientUid) {
      const [dup] = await pool.execute('SELECT id FROM soil_reports WHERE client_uid = ?', [clientUid]);
      if (dup[0]) return res.json({ id: dup[0].id, duplicate: true });
    }

    const result = computeSoilSuitability(input);
    let aiExplanation = existingAi || null;
    let aiModel = null;

    if (!aiExplanation && isGeminiConfigured()) {
      try {
        const aiOut = await analyzeSoilValues({ input, deterministic: result, lang });
        aiModel = aiOut.aiModel;
        aiExplanation = aiOut;
      } catch {
        /* fallback gracefully without inventing fake AI text */
      }
    }

    const reportId = uid();
    const numOrNull = (v) => (v !== undefined && v !== null && String(v).trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : null);

    await pool.execute(
      `INSERT INTO soil_reports (id, user_id, farm_name, state, district, village, land_area, land_unit, latitude, longitude, soil_type, ph, nitrogen, phosphorus, potassium, organic_carbon, electrical_conductivity, moisture, soil_drainage, irrigation, water_source, field_drainage, rainfall, temperature, previous_crop, season, certificate_url, certificate_name, certificate_mime, raw_input_json, client_uid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reportId, req.auth.sub, input.farmName, input.state || '', input.district || '', input.village || '',
        numOrNull(input.landArea), input.unit === 'hectare' ? 'hectare' : 'acre', input.lat || null, input.lng || null,
        input.soilType || null, numOrNull(input.ph), numOrNull(input.nitrogen), numOrNull(input.phosphorus), numOrNull(input.potassium),
        numOrNull(input.organicCarbon), numOrNull(input.electricalConductivity), numOrNull(input.moisture),
        input.soilDrainage || null, input.irrigation || null, input.waterSource || null, input.drainage || null,
        input.rainfall || null, input.temperature || null, input.previousCrop || null, input.season || null,
        certificateUrl || null, certificateName || null, certificateMime || null, JSON.stringify(input), clientUid || null,
      ],
    );

    await pool.execute(
      `INSERT INTO soil_analysis (id, soil_report_id, user_id, suitability_status, score, factors_json, extracted_lab_json, ai_explanation_json, result_json, ai_model)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uid(), reportId, req.auth.sub, result.status, result.score,
        JSON.stringify(result.factors), extractedLab ? JSON.stringify(extractedLab) : null,
        aiExplanation ? JSON.stringify(aiExplanation) : null, JSON.stringify(result), aiModel,
      ],
    );

    res.status(201).json({
      assessment: {
        id: reportId,
        userId: req.auth.sub,
        createdAt: new Date().toISOString(),
        certificateUrl,
        certificateName,
        certificateMime,
        input,
        result,
        extractedLab,
        aiExplanation,
        aiModel,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/soil/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    await getPool().execute('DELETE FROM soil_reports WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ==================== PREP TASKS ====================
router.get('/tasks', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const [rows] = await getPool().execute('SELECT * FROM prep_tasks WHERE user_id = ? ORDER BY due_date ASC', [req.auth.sub]);
    res.json({
      tasks: rows.map((t) => ({
        id: t.id,
        userId: t.user_id,
        stage: t.stage,
        titleKey: t.title_key || undefined,
        title: t.title || undefined,
        descKey: t.desc_key || undefined,
        desc: t.description || undefined,
        priority: t.priority,
        due: toMysqlDate(t.due_date),
        notes: t.notes || '',
        status: t.status,
        completedAt: t.completed_at ? new Date(t.completed_at).toISOString() : undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks/ensure', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const pool = getPool();
    const [existing] = await pool.execute('SELECT COUNT(*) AS cnt FROM prep_tasks WHERE user_id = ?', [req.auth.sub]);
    if (existing[0].cnt === 0) {
      const priorities = ['high', 'medium', 'low'];
      const start = new Date();
      for (let s = 1; s <= 7; s++) {
        for (let i = 0; i < 3; i++) {
          const d = new Date(start);
          d.setDate(d.getDate() + (s - 1) * 7 + i * 2);
          await pool.execute(
            `INSERT INTO prep_tasks (id, user_id, stage, title_key, priority, due_date, notes, status) VALUES (?, ?, ?, ?, ?, ?, '', 'todo')`,
            [uid(), req.auth.sub, s, `task.${s}${['a', 'b', 'c'][i]}`, priorities[i], d.toISOString().slice(0, 10)],
          );
        }
      }
    }
    const [rows] = await pool.execute('SELECT * FROM prep_tasks WHERE user_id = ? ORDER BY due_date ASC', [req.auth.sub]);
    res.json({
      tasks: rows.map((t) => ({
        id: t.id, userId: t.user_id, stage: t.stage, titleKey: t.title_key || undefined, title: t.title || undefined,
        priority: t.priority, due: toMysqlDate(t.due_date), notes: t.notes || '', status: t.status,
        completedAt: t.completed_at ? new Date(t.completed_at).toISOString() : undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const t = req.body;
    const id = t.id || uid();
    await getPool().execute(
      `INSERT INTO prep_tasks (id, user_id, stage, title_key, title, description, priority, due_date, notes, status, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, t.stage || 1, t.titleKey || null, t.title || null, t.desc || null, t.priority || 'medium', toMysqlDate(t.due), t.notes || '', t.status || 'todo', t.completedAt ? new Date(t.completedAt) : null],
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.put('/tasks/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const t = req.body;
    await getPool().execute(
      `UPDATE prep_tasks SET stage = COALESCE(?, stage), title = COALESCE(?, title), priority = COALESCE(?, priority), due_date = COALESCE(?, due_date), notes = COALESCE(?, notes), status = COALESCE(?, status), completed_at = ?
       WHERE id = ? AND user_id = ?`,
      [t.stage ?? null, t.title ?? null, t.priority ?? null, t.due ? toMysqlDate(t.due) : null, t.notes ?? null, t.status ?? null, t.completedAt ? new Date(t.completedAt) : null, req.params.id, req.auth.sub],
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/tasks/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    await getPool().execute('DELETE FROM prep_tasks WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ==================== HOD FEATURES: SEED TREATMENT, IRRIGATION, FERTILIZER, WEED, GROWTH, HEALTH ====================
router.get('/cultivation-details', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const pool = getPool();
    const uidSub = req.auth.sub;
    const [seedTreatments] = await pool.execute('SELECT * FROM seed_treatment WHERE user_id = ? ORDER BY treatment_date DESC', [uidSub]);
    const [irrigations] = await pool.execute('SELECT * FROM irrigation_records WHERE user_id = ? ORDER BY irrigation_date DESC', [uidSub]);
    const [fertilizers] = await pool.execute('SELECT * FROM fertilizer_records WHERE user_id = ? ORDER BY application_date DESC', [uidSub]);
    const [weeds] = await pool.execute('SELECT * FROM weed_management WHERE user_id = ? ORDER BY activity_date DESC', [uidSub]);
    const [growthPhotos] = await pool.execute('SELECT * FROM growth_photos WHERE user_id = ? ORDER BY recorded_date DESC', [uidSub]);
    const [healthRecords] = await pool.execute('SELECT * FROM crop_health_records WHERE user_id = ? ORDER BY recorded_date DESC', [uidSub]);
    const [diary] = await pool.execute('SELECT * FROM work_diary WHERE user_id = ? ORDER BY entry_date DESC, created_at DESC', [uidSub]);
    res.json({ seedTreatments, irrigations, fertilizers, weeds, growthPhotos, healthRecords, diary });
  } catch (err) {
    next(err);
  }
});

router.post('/seed-treatments', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const { variety, treatmentMethod, chemicalOrBio, treatmentDate, notes } = req.body;
    const id = uid();
    const recommendations = {
      'Erode Local': 'Dip seed rhizomes in Trichoderma viride (4 g/kg) or recommended bio-fungicide solution for 30 minutes and shade-dry before planting.',
      Salem: 'Hot-water or Pseudomonas + Trichoderma rhizome treatment helps prevent soft rot and scale insect carry-over.',
    };
    const aiRec = recommendations[variety] || 'Treat healthy, disease-free seed rhizomes (30-40 g) with Trichoderma viride bio-agent and shade-dry; confirm chemical dosages with your Agriculture Officer.';
    await getPool().execute(
      `INSERT INTO seed_treatment (id, user_id, variety, treatment_method, chemical_or_bio, treatment_date, ai_recommendation, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, variety, treatmentMethod, chemicalOrBio || null, toMysqlDate(treatmentDate), aiRec, notes || null],
    );
    res.status(201).json({ id, ai_recommendation: aiRec });
  } catch (err) {
    next(err);
  }
});

router.post('/irrigation', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const { plantingId, irrigationDate, method, waterQuantityLiters, durationMinutes, costInr, notes, clientUid } = req.body;
    const id = uid();
    const suggestion = method === 'drip'
      ? 'Drip irrigation maintains steady moisture without waterlogging. Irrigate lightly every 2-3 days in dry spells and pause if heavy rain occurs.'
      : 'Ensure furrows drain quickly after irrigation; standing water increases rhizome rot risk.';
    await getPool().execute(
      `INSERT IGNORE INTO irrigation_records (id, user_id, planting_id, irrigation_date, method, water_quantity_liters, duration_minutes, cost_inr, ai_suggestion, notes, client_uid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, plantingId || null, toMysqlDate(irrigationDate), method || 'drip', waterQuantityLiters || null, durationMinutes || null, costInr || 0, suggestion, notes || null, clientUid || null],
    );
    if (Number(costInr) > 0) {
      await getPool().execute(
        `INSERT INTO finance_records (id, user_id, record_type, category, amount, record_date, payment_method, note) VALUES (?, ?, 'expense', 'irrigation', ?, ?, 'cash', ?)`,
        [uid(), req.auth.sub, Number(costInr), toMysqlDate(irrigationDate), `Irrigation (${method || 'drip'})`],
      );
    }
    res.status(201).json({ id, ai_suggestion: suggestion });
  } catch (err) {
    next(err);
  }
});

router.post('/fertilizers', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const { plantingId, fertilizerName, quantityKg, applicationDate, costInr, notes, clientUid } = req.body;
    const pool = getPool();
    const [soilRows] = await pool.execute('SELECT ph, nitrogen, phosphorus, potassium FROM soil_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [req.auth.sub]);
    let soilRec = 'No recent soil report found. Upload a soil certificate in AI Soil Suitability for tailored NPK guidance.';
    if (soilRows[0]) {
      const s = soilRows[0];
      soilRec = `Based on your latest soil record (pH: ${s.ph ?? 'N/A'}, N: ${s.nitrogen ?? 'N/A'}, P: ${s.phosphorus ?? 'N/A'}, K: ${s.potassium ?? 'N/A'}), apply split doses with organic manure and confirm exact kg/acre with your local Agriculture Officer.`;
    }
    const id = uid();
    await pool.execute(
      `INSERT IGNORE INTO fertilizer_records (id, user_id, planting_id, fertilizer_name, quantity_kg, application_date, cost_inr, soil_recommendation, notes, client_uid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, plantingId || null, fertilizerName, Number(quantityKg || 0), toMysqlDate(applicationDate), Number(costInr || 0), soilRec, notes || null, clientUid || null],
    );
    if (Number(costInr) > 0) {
      await pool.execute(
        `INSERT INTO finance_records (id, user_id, record_type, category, amount, record_date, payment_method, note) VALUES (?, ?, 'expense', 'fert', ?, ?, 'cash', ?)`,
        [uid(), req.auth.sub, Number(costInr), toMysqlDate(applicationDate), `${fertilizerName} (${quantityKg} kg)`],
      );
    }
    res.status(201).json({ id, soil_recommendation: soilRec });
  } catch (err) {
    next(err);
  }
});

router.post('/weeds', requireAuth, requireRole('farmer'), uploadMiddleware.single('photo'), async (req, res, next) => {
  try {
    const { plantingId, activityDate, method, notes, lang = 'en' } = req.body;
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;
    let aiWeed = null;
    let aiSuggestion = null;
    if (req.file && isGeminiConfigured()) {
      try {
        const ai = await analyzeCropImage({ filePath: req.file.path, mimeType: req.file.mimetype, kind: 'weed', lang });
        aiWeed = ai.identifiedCondition;
        aiSuggestion = [...(ai.recommendedActions || []), ai.disclaimer].filter(Boolean).join(' ');
      } catch { /* graceful fallback */ }
    }
    const id = uid();
    await getPool().execute(
      `INSERT INTO weed_management (id, user_id, planting_id, activity_date, method, photo_url, ai_weed_identification, ai_management_suggestion, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, plantingId || null, toMysqlDate(activityDate), method || 'Manual weeding', photoUrl, aiWeed, aiSuggestion, notes || null],
    );
    res.status(201).json({ id, photoUrl, aiWeed, aiSuggestion, aiConfigured: isGeminiConfigured() });
  } catch (err) {
    next(err);
  }
});

router.post('/growth', requireAuth, requireRole('farmer'), uploadMiddleware.single('photo'), async (req, res, next) => {
  try {
    const { plantingId, recordedDate, plantHeightCm, leafCount, notes, lang = 'en' } = req.body;
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;
    let aiAnalysis = null;
    let aiSuggestions = null;
    if (req.file && isGeminiConfigured()) {
      try {
        const ai = await analyzeCropImage({ filePath: req.file.path, mimeType: req.file.mimetype, kind: 'growth', context: { plantHeightCm, leafCount }, lang });
        aiAnalysis = ai.identifiedCondition;
        aiSuggestions = (ai.recommendedActions || []).join(' ');
      } catch { /* graceful fallback */ }
    }
    const id = uid();
    await getPool().execute(
      `INSERT INTO growth_photos (id, user_id, planting_id, recorded_date, photo_url, plant_height_cm, leaf_count, ai_growth_analysis, ai_suggestions, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, plantingId || null, toMysqlDate(recordedDate), photoUrl, plantHeightCm ? Number(plantHeightCm) : null, leafCount ? Number(leafCount) : null, aiAnalysis, aiSuggestions, notes || null],
    );
    res.status(201).json({ id, photoUrl, aiAnalysis, aiSuggestions, aiConfigured: isGeminiConfigured() });
  } catch (err) {
    next(err);
  }
});

router.post('/health', requireAuth, requireRole('farmer'), uploadMiddleware.single('photo'), async (req, res, next) => {
  try {
    const { plantingId, date, height, leaves, condition, moisture, symptoms, note, lang = 'en', clientUid } = req.body;
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;
    const parsedSymptoms = typeof symptoms === 'string' ? JSON.parse(symptoms || '[]') : (symptoms || []);
    let aiDiagnosis = null;
    let expertConsult = parsedSymptoms.includes('rot') || condition === 'poor';
    if (req.file && isGeminiConfigured()) {
      try {
        aiDiagnosis = await analyzeCropImage({ filePath: req.file.path, mimeType: req.file.mimetype, kind: 'leaf_disease', context: { condition, moisture, symptoms: parsedSymptoms, note }, lang });
        if (aiDiagnosis.expertConsultationRecommended) expertConsult = true;
      } catch { /* graceful fallback */ }
    }
    const id = uid();
    await getPool().execute(
      `INSERT IGNORE INTO crop_health_records (id, user_id, planting_id, recorded_date, plant_height_cm, leaves_count, crop_condition, soil_moisture, symptoms_json, photo_url, ai_diagnosis_json, expert_consult_recommended, notes, client_uid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, plantingId || null, toMysqlDate(date), height ? Number(height) : null, leaves ? Number(leaves) : null, condition || 'healthy', moisture || 'adequate', JSON.stringify(parsedSymptoms), photoUrl, aiDiagnosis ? JSON.stringify(aiDiagnosis) : null, expertConsult, note || null, clientUid || null],
    );
    res.status(201).json({ id, photoUrl, aiDiagnosis, expertConsult, aiConfigured: isGeminiConfigured() });
  } catch (err) {
    next(err);
  }
});

router.delete('/health/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    await getPool().execute('DELETE FROM crop_health_records WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ==================== WORK DIARY (Chat-style daily recorder) ====================
router.get('/diary', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const [rows] = await getPool().execute('SELECT * FROM work_diary WHERE user_id = ? ORDER BY entry_date DESC, created_at DESC', [req.auth.sub]);
    res.json({ diary: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/diary', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const { description, entryDate, activityType, useAiParse, lang = 'en', clientUid } = req.body;
    if (!description || !String(description).trim()) return res.status(400).json({ error: 'Activity note is required' });
    let finalType = activityType || 'general';
    let cleanDesc = String(description).trim();
    let aiParsed = false;

    if (useAiParse && isGeminiConfigured()) {
      try {
        const parsed = await parseDiaryNote({ note: cleanDesc, lang });
        finalType = parsed.activityType || finalType;
        aiParsed = true;
      } catch { /* keep manual */ }
    }

    const id = uid();
    await getPool().execute(
      `INSERT IGNORE INTO work_diary (id, user_id, entry_date, activity_type, description, ai_parsed, client_uid) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, toMysqlDate(entryDate), finalType, cleanDesc, aiParsed, clientUid || null],
    );
    res.status(201).json({ id, entry_date: toMysqlDate(entryDate), activity_type: finalType, description: cleanDesc, ai_parsed: aiParsed });
  } catch (err) {
    next(err);
  }
});

router.delete('/diary/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    await getPool().execute('DELETE FROM work_diary WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ==================== PROCESSING, GRADING, QUALITY & STORAGE ====================
router.get('/processing', requireAuth, async (req, res, next) => {
  try {
    const pool = getPool();
    const [batches] = await pool.execute('SELECT * FROM processing_batches WHERE user_id = ? ORDER BY created_at DESC', [req.auth.sub]);
    const [records] = await pool.execute('SELECT * FROM processing_records WHERE user_id = ? ORDER BY processing_date DESC, created_at DESC', [req.auth.sub]);
    const [grades] = await pool.execute('SELECT * FROM grading_records WHERE user_id = ? ORDER BY graded_on DESC', [req.auth.sub]);
    const [qualityReports] = await pool.execute('SELECT * FROM quality_reports WHERE user_id = ? ORDER BY report_date DESC', [req.auth.sub]);
    res.json({ batches, records, grades, qualityReports });
  } catch (err) {
    next(err);
  }
});

router.post('/processing/batches', requireAuth, async (req, res, next) => {
  try {
    const { batchNumber, variety, rawQtyKg, startedOn, stage, harvestId } = req.body;
    const id = uid();
    await getPool().execute(
      `INSERT INTO processing_batches (id, harvest_id, user_id, batch_number, variety, raw_qty_kg, current_stage, started_on)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, harvestId || null, req.auth.sub, batchNumber || `TF-${Math.floor(1000 + Math.random() * 9000)}`, variety || 'Erode Local', Number(rawQtyKg || 0), stage || 'separation', toMysqlDate(startedOn)],
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.post('/processing/batches/:id/stage', requireAuth, async (req, res, next) => {
  try {
    const { stage, processingDate, inputQtyKg, outputQtyKg, dryingDetails, moisturePct, qualityGrade, storageLocation, notes, lang = 'en' } = req.body;
    const pool = getPool();
    const [batches] = await pool.execute('SELECT * FROM processing_batches WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    if (!batches[0]) return res.status(404).json({ error: 'Batch not found' });
    const batch = batches[0];

    let aiGuidance = null;
    if (isGeminiConfigured()) {
      try {
        const g = await generateProcessingAdvice({ stage, variety: batch.variety, rawQtyKg: batch.raw_qty_kg, dryingDetails, lang });
        aiGuidance = g.advice;
      } catch { /* optional */ }
    }

    await pool.execute(
      `INSERT INTO processing_records (id, batch_id, user_id, stage, processing_date, input_qty_kg, output_qty_kg, drying_details, moisture_pct, ai_guidance, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uid(), batch.id, req.auth.sub, stage, toMysqlDate(processingDate), inputQtyKg || null, outputQtyKg || null, dryingDetails || null, moisturePct || null, aiGuidance, notes || null],
    );

    await pool.execute(
      `UPDATE processing_batches SET current_stage = ?, final_qty_kg = COALESCE(?, final_qty_kg), quality_grade = COALESCE(?, quality_grade), storage_location = COALESCE(?, storage_location) WHERE id = ?`,
      [stage, outputQtyKg || null, qualityGrade || null, storageLocation || null, batch.id],
    );
    res.json({ ok: true, aiGuidance });
  } catch (err) {
    next(err);
  }
});

router.post('/processing/grade-photo', requireAuth, uploadMiddleware.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Please upload a turmeric sample image.' });
    const { batchId, harvestId, grade = 'A', lang = 'en' } = req.body;
    const photoUrl = `/uploads/${req.file.filename}`;
    let aiEstimate = null;
    let estimatedGrade = grade;
    if (isGeminiConfigured()) {
      try {
        aiEstimate = await analyzeCropImage({ filePath: req.file.path, mimeType: req.file.mimetype, kind: 'turmeric_grade', lang });
        if (aiEstimate.estimatedGrade) estimatedGrade = aiEstimate.estimatedGrade;
      } catch { /* optional */ }
    }
    const id = uid();
    await getPool().execute(
      `INSERT INTO grading_records (id, batch_id, harvest_id, user_id, grade, photo_url, ai_grade_estimate, graded_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, batchId || null, harvestId || null, req.auth.sub, estimatedGrade, photoUrl, aiEstimate ? JSON.stringify(aiEstimate) : null, toMysqlDate()],
    );
    res.status(201).json({ id, photoUrl, estimatedGrade, aiEstimate, aiConfigured: isGeminiConfigured() });
  } catch (err) {
    next(err);
  }
});

router.post('/processing/quality', requireAuth, async (req, res, next) => {
  try {
    const { batchId, moisturePct, foreignMatterPct, visualDefects, summary } = req.body;
    const id = uid();
    await getPool().execute(
      `INSERT INTO quality_reports (id, batch_id, user_id, moisture_pct, foreign_matter_pct, visual_defects, ai_quality_summary, is_lab_certified, report_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, FALSE, ?)`,
      [id, batchId || null, req.auth.sub, moisturePct || null, foreignMatterPct || null, visualDefects || null, summary || null, toMysqlDate()],
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

// ==================== FINANCE RECORDS ====================
router.get('/finance', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const [rows] = await getPool().execute('SELECT * FROM finance_records WHERE user_id = ? ORDER BY record_date DESC, created_at DESC', [req.auth.sub]);
    res.json({ records: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/finance', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const { recordType, category, amount, date, paymentMethod, note, metadata, clientUid } = req.body;
    const id = uid();
    await getPool().execute(
      `INSERT IGNORE INTO finance_records (id, user_id, record_type, category, amount, record_date, payment_method, note, metadata_json, client_uid)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, recordType || 'expense', category || 'other', Number(amount || 0), toMysqlDate(date), paymentMethod || 'cash', note || null, metadata ? JSON.stringify(metadata) : null, clientUid || null],
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.delete('/finance/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    await getPool().execute('DELETE FROM finance_records WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
