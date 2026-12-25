import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getPool, uid } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';

const router = express.Router();
const ROLES = ['farmer', 'worker', 'warehouse', 'transporter', 'buyer', 'expert'];
const LANGS = ['en', 'ta', 'hi', 'th'];

async function hydrateUser(pool, userRow) {
  if (!userRow) return null;
  let extra = {};
  if (userRow.role === 'farmer') {
    const [rows] = await pool.execute('SELECT farm_name, land_area, land_unit, experience_years FROM farmer_profiles WHERE user_id = ?', [userRow.id]);
    if (rows[0]) {
      extra = {
        farmName: rows[0].farm_name || undefined,
        landArea: rows[0].land_area != null ? Number(rows[0].land_area) : undefined,
        landUnit: rows[0].land_unit || 'acre',
        experience: rows[0].experience_years != null ? Number(rows[0].experience_years) : undefined,
      };
    }
  }
  return {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    mobile: userRow.mobile || '',
    role: userRow.role,
    lang: userRow.preferred_lang || 'en',
    state: userRow.state || '',
    district: userRow.district || '',
    village: userRow.village || '',
    photo: userRow.photo_url || undefined,
    isDemo: Boolean(userRow.is_demo),
    createdAt: new Date(userRow.created_at).toISOString(),
    ...extra,
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(150),
      email: z.string().email(),
      mobile: z.string().regex(/^[6-9]\d{9}$/),
      password: z.string().min(8),
      role: z.enum(ROLES),
      state: z.string().min(1),
      district: z.string().min(1),
      village: z.string().min(1),
      lang: z.enum(LANGS).optional(),
      farmName: z.string().optional(),
      landArea: z.number().positive().max(10000).optional(),
      landUnit: z.enum(['acre', 'hectare']).optional(),
      experience: z.number().min(0).max(80).optional(),
      adminCode: z.string().optional(),
    });
    const data = schema.parse(req.body);
    if (data.role === 'expert') {
      const expected = (process.env.ADMIN_ACCESS_CODE || 'TFADMIN2026').trim();
      if ((data.adminCode || '').trim() !== expected) {
        return res.status(403).json({ error: 'Invalid Admin / Agri Dept access code.' });
      }
    }
    const pool = getPool();
    const email = data.email.trim().toLowerCase();

    const [dupEmail] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (dupEmail.length) return res.status(409).json({ error: 'err.emailTaken' });

    const [dupMobile] = await pool.execute('SELECT id FROM users WHERE mobile = ?', [data.mobile]);
    if (dupMobile.length) return res.status(409).json({ error: 'err.mobileTaken' });

    const id = uid();
    const hash = await bcrypt.hash(data.password, 10);
    await pool.execute(
      `INSERT INTO users (id, name, email, mobile, password_hash, role, preferred_lang, state, district, village, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE)`,
      [id, data.name.trim(), email, data.mobile, hash, data.role, data.lang || 'en', data.state.trim(), data.district.trim(), data.village.trim()],
    );

    if (data.role === 'farmer') {
      await pool.execute(
        `INSERT INTO farmer_profiles (user_id, farm_name, land_area, land_unit, experience_years) VALUES (?, ?, ?, ?, ?)`,
        [id, data.farmName?.trim() || null, data.landArea ?? null, data.landUnit || 'acre', data.experience ?? null],
      );
      if (data.farmName) {
        await pool.execute(
          `INSERT INTO farms (id, user_id, farm_name, state, district, village, land_area, land_unit) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [uid(), id, data.farmName.trim(), data.state.trim(), data.district.trim(), data.village.trim(), data.landArea ?? 1, data.landUnit || 'acre'],
        );
      }
    } else if (data.role === 'worker') {
      await pool.execute('INSERT INTO worker_profiles (user_id) VALUES (?)', [id]);
    } else if (data.role === 'warehouse') {
      await pool.execute('INSERT INTO warehouse_profiles (user_id) VALUES (?)', [id]);
    } else if (data.role === 'transporter') {
      await pool.execute('INSERT INTO transporter_profiles (user_id) VALUES (?)', [id]);
    } else if (data.role === 'buyer') {
      await pool.execute('INSERT INTO buyer_profiles (user_id) VALUES (?)', [id]);
    } else if (data.role === 'expert') {
      await pool.execute('INSERT INTO agriculture_officers (user_id) VALUES (?)', [id]);
    }

    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [id]);
    const user = await hydrateUser(pool, rows[0]);
    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors[0]?.message || 'Validation error' });
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const schema = z.object({
      identifier: z.string().min(1),
      password: z.string().min(1),
      role: z.enum(ROLES),
    });
    const { identifier, password, role } = schema.parse(req.body);
    const pool = getPool();
    const trimmed = identifier.trim().toLowerCase();
    const digits = trimmed.replace(/\D/g, '');

    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE LOWER(email) = ? OR (mobile IS NOT NULL AND mobile = ?) LIMIT 1',
      [trimmed, digits || '__none__'],
    );
    const row = rows[0];
    if (!row) return res.status(401).json({ error: 'err.credentials' });

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) return res.status(401).json({ error: 'err.credentials' });

    if (row.role !== role) {
      return res.status(403).json({ error: 'err.roleMismatch', actualRole: row.role });
    }

    const user = await hydrateUser(pool, row);
    const token = signToken(user);
    res.json({ token, user });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: 'Invalid login payload' });
    next(err);
  }
});

router.post('/demo-login', async (req, res, next) => {
  try {
    const { email, role } = z.object({ email: z.string().email(), role: z.enum(ROLES).optional() }).parse(req.body);
    const pool = getPool();
    const demoId = role ? `demo-${role}` : null;
    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE (LOWER(email) = ? OR (? IS NOT NULL AND id = ?)) AND is_demo = TRUE LIMIT 1',
      [email.toLowerCase(), demoId, demoId],
    );
    if (!rows[0]) return res.status(404).json({ error: 'err.notFound' });
    const user = await hydrateUser(pool, rows[0]);
    const token = signToken(user);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const schema = z.object({ identifier: z.string().min(1), newPassword: z.string().min(8) });
    const { identifier, newPassword } = schema.parse(req.body);
    const pool = getPool();
    const trimmed = identifier.trim().toLowerCase();
    const digits = trimmed.replace(/\D/g, '');
    const [rows] = await pool.execute('SELECT id FROM users WHERE LOWER(email) = ? OR mobile = ? LIMIT 1', [trimmed, digits || '__none__']);
    if (!rows[0]) return res.status(404).json({ error: 'err.notFound' });
    const hash = await bcrypt.hash(newPassword, 10);
    await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, rows[0].id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, (_req, res) => {
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [req.auth.sub]);
    if (!rows[0]) return res.status(404).json({ error: 'err.notFound' });
    const user = await hydrateUser(pool, rows[0]);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(150).optional(),
      email: z.string().email().optional(),
      mobile: z.string().regex(/^[6-9]\d{9}$/).optional(),
      state: z.string().min(1).optional(),
      district: z.string().min(1).optional(),
      village: z.string().min(1).optional(),
      lang: z.enum(LANGS).optional(),
      farmName: z.string().optional().nullable(),
      landArea: z.number().positive().max(10000).optional().nullable(),
      landUnit: z.enum(['acre', 'hectare']).optional(),
      experience: z.number().min(0).max(80).optional().nullable(),
      photo: z.string().optional().nullable(),
    });
    const d = schema.parse(req.body);
    const pool = getPool();
    const userId = req.auth.sub;

    if (d.email) {
      const [dup] = await pool.execute('SELECT id FROM users WHERE email = ? AND id <> ?', [d.email.toLowerCase(), userId]);
      if (dup.length) return res.status(409).json({ error: 'err.emailTaken' });
    }
    if (d.mobile) {
      const [dup] = await pool.execute('SELECT id FROM users WHERE mobile = ? AND id <> ?', [d.mobile, userId]);
      if (dup.length) return res.status(409).json({ error: 'err.mobileTaken' });
    }

    const sets = [];
    const vals = [];
    if (d.name !== undefined) { sets.push('name = ?'); vals.push(d.name.trim()); }
    if (d.email !== undefined) { sets.push('email = ?'); vals.push(d.email.trim().toLowerCase()); }
    if (d.mobile !== undefined) { sets.push('mobile = ?'); vals.push(d.mobile); }
    if (d.state !== undefined) { sets.push('state = ?'); vals.push(d.state.trim()); }
    if (d.district !== undefined) { sets.push('district = ?'); vals.push(d.district.trim()); }
    if (d.village !== undefined) { sets.push('village = ?'); vals.push(d.village.trim()); }
    if (d.lang !== undefined) { sets.push('preferred_lang = ?'); vals.push(d.lang); }
    if (d.photo !== undefined) { sets.push('photo_url = ?'); vals.push(d.photo); }

    if (sets.length) {
      vals.push(userId);
      await pool.execute(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, vals);
    }

    if (req.auth.role === 'farmer' && (d.farmName !== undefined || d.landArea !== undefined || d.landUnit !== undefined || d.experience !== undefined)) {
      await pool.execute(
        `INSERT INTO farmer_profiles (user_id, farm_name, land_area, land_unit, experience_years)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           farm_name = COALESCE(VALUES(farm_name), farm_name),
           land_area = COALESCE(VALUES(land_area), land_area),
           land_unit = COALESCE(VALUES(land_unit), land_unit),
           experience_years = COALESCE(VALUES(experience_years), experience_years)`,
        [userId, d.farmName ?? null, d.landArea ?? null, d.landUnit || 'acre', d.experience ?? null],
      );
    }

    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [userId]);
    const user = await hydrateUser(pool, rows[0]);
    res.json({ user });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors[0]?.message || 'Validation error' });
    next(err);
  }
});

router.post('/photo', requireAuth, uploadMiddleware.single('photo'), async (req, res, next) => {
  try {
    const pool = getPool();
    const url = req.file ? `/uploads/${req.file.filename}` : req.body.photo || null;
    await pool.execute('UPDATE users SET photo_url = ? WHERE id = ?', [url, req.auth.sub]);
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [req.auth.sub]);
    const user = await hydrateUser(pool, rows[0]);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.put('/password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8) }).parse(req.body);
    const pool = getPool();
    const [rows] = await pool.execute('SELECT password_hash FROM users WHERE id = ?', [req.auth.sub]);
    if (!rows[0]) return res.status(404).json({ error: 'err.notFound' });
    const ok = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!ok) return res.status(400).json({ error: 'err.wrongPw' });
    const hash = await bcrypt.hash(newPassword, 10);
    await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
