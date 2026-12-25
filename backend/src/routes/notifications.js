import express from 'express';
import { getPool, uid } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await getPool().execute(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100',
      [req.auth.sub],
    );
    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        userId: n.user_id,
        type: n.notif_type,
        title: n.title || undefined,
        body: n.body || undefined,
        vars: typeof n.vars_json === 'string' ? JSON.parse(n.vars_json || '{}') : (n.vars_json || {}),
        dedupe: n.dedupe_key || undefined,
        read: Boolean(n.is_read),
        createdAt: new Date(n.created_at).toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { type, title, body, vars, dedupe } = req.body;
    const pool = getPool();
    if (dedupe) {
      const [dup] = await pool.execute('SELECT id FROM notifications WHERE user_id = ? AND dedupe_key = ? LIMIT 1', [req.auth.sub, dedupe]);
      if (dup[0]) return res.json({ id: dup[0].id, duplicate: true });
    }
    const id = uid();
    await pool.execute(
      `INSERT INTO notifications (id, user_id, notif_type, title, body, vars_json, dedupe_key, is_read)
       VALUES (?, ?, ?, ?, ?, ?, ?, FALSE)`,
      [id, req.auth.sub, type || 'activity', title || null, body || null, vars ? JSON.stringify(vars) : null, dedupe || null],
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.put('/read-all', requireAuth, async (req, res, next) => {
  try {
    await getPool().execute('UPDATE notifications SET is_read = TRUE WHERE user_id = ?', [req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/read', requireAuth, async (req, res, next) => {
  try {
    await getPool().execute('UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
