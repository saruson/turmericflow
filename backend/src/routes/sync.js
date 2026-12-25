import express from 'express';
import { getPool, toMysqlDate, uid } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

/**
 * Batch offline sync endpoint.
 * Each item includes a `clientUid` which maps to UNIQUE `client_uid` columns in MySQL,
 * strictly preventing duplicate records if the mobile app retries synchronization.
 */
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { items = [] } = req.body;
    const pool = getPool();
    const results = [];

    for (const item of items) {
      const { kind, clientUid, payload } = item;
      if (!clientUid || !payload) continue;
      try {
        if (kind === 'work_diary') {
          await pool.execute(
            `INSERT IGNORE INTO work_diary (id, user_id, entry_date, activity_type, description, ai_parsed, client_uid)
             VALUES (?, ?, ?, ?, ?, FALSE, ?)`,
            [uid(), req.auth.sub, toMysqlDate(payload.entryDate), payload.activityType || 'general', payload.description || '', clientUid],
          );
          results.push({ clientUid, ok: true });
        } else if (kind === 'finance') {
          await pool.execute(
            `INSERT IGNORE INTO finance_records (id, user_id, record_type, category, amount, record_date, payment_method, note, metadata_json, client_uid)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [uid(), req.auth.sub, payload.recordType || 'expense', payload.category || 'other', Number(payload.amount || 0), toMysqlDate(payload.date), payload.paymentMethod || 'cash', payload.note || null, payload.metadata ? JSON.stringify(payload.metadata) : null, clientUid],
          );
          results.push({ clientUid, ok: true });
        } else if (kind === 'irrigation') {
          await pool.execute(
            `INSERT IGNORE INTO irrigation_records (id, user_id, planting_id, irrigation_date, method, water_quantity_liters, notes, client_uid)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [uid(), req.auth.sub, payload.plantingId || null, toMysqlDate(payload.irrigationDate), payload.method || 'drip', payload.waterQuantityLiters || null, payload.notes || null, clientUid],
          );
          results.push({ clientUid, ok: true });
        } else if (kind === 'fertilizer') {
          await pool.execute(
            `INSERT IGNORE INTO fertilizer_records (id, user_id, planting_id, fertilizer_name, quantity_kg, application_date, cost_inr, notes, client_uid)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [uid(), req.auth.sub, payload.plantingId || null, payload.fertilizerName || 'Fertilizer', Number(payload.quantityKg || 0), toMysqlDate(payload.applicationDate), Number(payload.costInr || 0), payload.notes || null, clientUid],
          );
          results.push({ clientUid, ok: true });
        } else if (kind === 'crop_health') {
          await pool.execute(
            `INSERT IGNORE INTO crop_health_records (id, user_id, planting_id, recorded_date, plant_height_cm, leaves_count, crop_condition, soil_moisture, symptoms_json, notes, client_uid)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [uid(), req.auth.sub, payload.plantingId || null, toMysqlDate(payload.date), payload.height || null, payload.leaves || null, payload.condition || 'healthy', payload.moisture || 'adequate', JSON.stringify(payload.symptoms || []), payload.note || null, clientUid],
          );
          results.push({ clientUid, ok: true });
        } else {
          results.push({ clientUid, ok: false, error: `Unknown sync kind: ${kind}` });
        }
      } catch (e) {
        results.push({ clientUid, ok: false, error: e.message });
      }
    }

    res.json({ synced: results.filter((r) => r.ok).length, results });
  } catch (err) {
    next(err);
  }
});

export default router;
