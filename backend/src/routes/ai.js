import express from 'express';
import { getPool, toMysqlDate, uid } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { chatWithFarmer, generateAssistantBrief, generateMarketOutlook, isGeminiConfigured } from '../services/gemini.js';

const router = express.Router();

async function loadUserFarmContext(pool, userId, role) {
  const [users] = await pool.execute('SELECT name, role, state, district, village, preferred_lang FROM users WHERE id = ?', [userId]);
  const [prices] = await pool.execute('SELECT market_id, variety_id, min_price, modal_price, max_price, price_date, source FROM market_prices ORDER BY price_date DESC LIMIT 10');
  if (role !== 'farmer') {
    return { user: users[0] || {}, latestVerifiedPrices: prices };
  }
  const [fp] = await pool.execute('SELECT farm_name, land_area, land_unit, experience_years FROM farmer_profiles WHERE user_id = ?', [userId]);
  const [soil] = await pool.execute('SELECT farm_name, soil_type, ph, nitrogen, phosphorus, potassium, organic_carbon, electrical_conductivity, created_at FROM soil_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 2', [userId]);
  const [plantings] = await pool.execute('SELECT variety, area_acres, planted_on, stage FROM planting_records WHERE user_id = ? ORDER BY planted_on DESC LIMIT 5', [userId]);
  const [seeds] = await pool.execute('SELECT variety, treatment_method, treatment_date FROM seed_treatment WHERE user_id = ? ORDER BY treatment_date DESC LIMIT 5', [userId]);
  const [irrigations] = await pool.execute('SELECT irrigation_date, method, water_quantity_liters FROM irrigation_records WHERE user_id = ? ORDER BY irrigation_date DESC LIMIT 5', [userId]);
  const [fertilizers] = await pool.execute('SELECT fertilizer_name, quantity_kg, application_date FROM fertilizer_records WHERE user_id = ? ORDER BY application_date DESC LIMIT 5', [userId]);
  const [growth] = await pool.execute('SELECT recorded_date, plant_height_cm, leaf_count, ai_growth_analysis FROM growth_photos WHERE user_id = ? ORDER BY recorded_date DESC LIMIT 5', [userId]);
  const [health] = await pool.execute('SELECT recorded_date, crop_condition, soil_moisture, symptoms_json, notes FROM crop_health_records WHERE user_id = ? ORDER BY recorded_date DESC LIMIT 5', [userId]);

  return {
    user: users[0] || {},
    farmProfile: fp[0] || null,
    soilReports: soil,
    plantings,
    seedTreatments: seeds,
    recentIrrigations: irrigations,
    recentFertilizers: fertilizers,
    recentGrowth: growth,
    recentCropHealth: health,
    latestVerifiedPrices: prices,
  };
}

router.get('/status', requireAuth, (_req, res) => {
  res.json({
    configured: isGeminiConfigured(),
    model: process.env.GEMINI_MODEL && process.env.GEMINI_MODEL !== 'gemini-3.8-flash' ? process.env.GEMINI_MODEL : 'gemini-3.5-flash',
  });
});

router.get('/conversations', requireAuth, async (req, res, next) => {
  try {
    const [convs] = await getPool().execute('SELECT * FROM chatbot_conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 20', [req.auth.sub]);
    res.json({ conversations: convs });
  } catch (err) {
    next(err);
  }
});

router.get('/conversations/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const [msgs] = await getPool().execute(
      'SELECT * FROM chatbot_messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at ASC',
      [req.params.id, req.auth.sub],
    );
    res.json({ messages: msgs });
  } catch (err) {
    next(err);
  }
});

router.delete('/conversations/:id', requireAuth, async (req, res, next) => {
  try {
    await getPool().execute('DELETE FROM chatbot_conversations WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/chat', requireAuth, async (req, res, next) => {
  try {
    const { message, conversationId, lang = 'en' } = req.body;
    if (!message || !String(message).trim()) return res.status(400).json({ error: 'Message is required' });
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        error: 'Gemini API is not configured yet. Please add GEMINI_API_KEY to backend/.env.',
        aiConfigured: false,
      });
    }

    const pool = getPool();
    let convId = conversationId;
    if (!convId) {
      convId = uid();
      await pool.execute(
        'INSERT INTO chatbot_conversations (id, user_id, title, lang) VALUES (?, ?, ?, ?)',
        [convId, req.auth.sub, String(message).trim().slice(0, 60), lang],
      );
    }

    const [history] = await pool.execute(
      'SELECT sender, message_text FROM chatbot_messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at ASC LIMIT 20',
      [convId, req.auth.sub],
    );

    const context = await loadUserFarmContext(pool, req.auth.sub, req.auth.role);
    const { reply, aiModel } = await chatWithFarmer({
      message: String(message).trim(),
      history,
      context,
      lang,
      role: req.auth.role,
    });

    const userMsgId = uid();
    const botMsgId = uid();
    await pool.execute(
      `INSERT INTO chatbot_messages (id, conversation_id, user_id, sender, message_text, lang) VALUES (?, ?, ?, 'user', ?, ?)`,
      [userMsgId, convId, req.auth.sub, String(message).trim(), lang],
    );
    await pool.execute(
      `INSERT INTO chatbot_messages (id, conversation_id, user_id, sender, message_text, lang) VALUES (?, ?, ?, 'assistant', ?, ?)`,
      [botMsgId, convId, req.auth.sub, reply, lang],
    );
    await pool.execute('UPDATE chatbot_conversations SET updated_at = CURRENT_TIMESTAMP, lang = ? WHERE id = ?', [lang, convId]);

    res.json({ conversationId: convId, userMessageId: userMsgId, botMessageId: botMsgId, reply, aiModel });
  } catch (err) {
    next(err);
  }
});

router.get('/assistant-brief', requireAuth, async (req, res, next) => {
  try {
    const lang = req.query.lang || 'en';
    const pool = getPool();
    const context = await loadUserFarmContext(pool, req.auth.sub, req.auth.role);
    if (!isGeminiConfigured()) {
      return res.json({ aiConfigured: false, context });
    }
    const brief = await generateAssistantBrief({ context, lang });
    res.json({ aiConfigured: true, brief, context });
  } catch (err) {
    next(err);
  }
});

router.post('/market-outlook', requireAuth, async (req, res, next) => {
  try {
    const { marketId, marketName, varietyId, varietyName, recentPrices, lang = 'en' } = req.body;
    if (!isGeminiConfigured()) {
      return res.status(503).json({ error: 'Gemini API is not configured in backend/.env', aiConfigured: false });
    }
    const outlook = await generateMarketOutlook({ marketName, varietyName, recentPrices, lang });
    const predId = uid();
    await getPool().execute(
      `INSERT INTO price_predictions (id, market_id, variety_id, prediction_date, horizon_days, predicted_modal, direction, rationale, ai_model)
       VALUES (?, ?, ?, ?, 7, ?, ?, ?, ?)`,
      [predId, marketId, varietyId, toMysqlDate(), Number(outlook.predictedModal || 0), outlook.direction || 'steady', outlook.rationale || '', outlook.aiModel],
    );
    res.json({ id: predId, ...outlook, aiConfigured: true });
  } catch (err) {
    next(err);
  }
});

export default router;
