import express from 'express';
import { z } from 'zod';
import { getPool, toMysqlDate, uid } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

async function createNotif(pool, userId, notifType, title, body, vars = {}) {
  await pool.execute(
    `INSERT INTO notifications (id, user_id, notif_type, title, body, vars_json, is_read) VALUES (?, ?, ?, ?, ?, ?, FALSE)`,
    [uid(), userId, notifType, title, body, JSON.stringify(vars)],
  );
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const pool = getPool();
    const [crops] = await pool.execute('SELECT * FROM planting_records ORDER BY created_at DESC');
    const [lots] = await pool.execute('SELECT * FROM harvest_records ORDER BY created_at DESC');
    const [bids] = await pool.execute('SELECT * FROM orders ORDER BY created_at DESC');
    const [shipments] = await pool.execute('SELECT * FROM transport_records ORDER BY created_at DESC');
    const [jobs] = await pool.execute('SELECT * FROM worker_jobs ORDER BY created_at DESC');
    const [advisories] = await pool.execute('SELECT * FROM advisories ORDER BY created_at DESC');
    const [people] = await pool.execute('SELECT id, name, role, district, state FROM users');
    const [prices] = await pool.execute('SELECT * FROM market_prices ORDER BY price_date DESC, updated_at DESC');
    const [predictions] = await pool.execute('SELECT * FROM price_predictions ORDER BY created_at DESC LIMIT 50');

    // Also include Agri dept / Admin database stats ONLY if expert
    let stats = null;
    if (req.auth.role === 'expert') {
      const [[{ cnt: farmerCount }]] = await pool.execute("SELECT COUNT(*) AS cnt FROM users WHERE role = 'farmer'");
      const [[{ cnt: soilCount }]] = await pool.execute('SELECT COUNT(*) AS cnt FROM soil_reports');
      const [[{ cnt: totalUsers }]] = await pool.execute('SELECT COUNT(*) AS cnt FROM users');
      const [recentUsers] = await pool.execute(
        'SELECT id, name, email, mobile, role, state, district, village, created_at FROM users ORDER BY created_at DESC LIMIT 50',
      );
      const [recentSoilReports] = await pool.execute(
        `SELECT r.id, r.farm_name, r.soil_type, r.ph, r.district, r.state, r.created_at, u.name AS farmer_name, a.suitability_status
         FROM soil_reports r
         LEFT JOIN users u ON u.id = r.user_id
         LEFT JOIN soil_analysis a ON a.soil_report_id = r.id
         ORDER BY r.created_at DESC LIMIT 50`,
      );
      stats = {
        farmerCount,
        soilCount,
        totalUsers,
        recentUsers: recentUsers.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          mobile: u.mobile || '',
          role: u.role,
          state: u.state || '',
          district: u.district || '',
          village: u.village || '',
          createdAt: new Date(u.created_at).toISOString(),
        })),
        recentSoilReports: recentSoilReports.map((s) => ({
          id: s.id,
          farmName: s.farm_name,
          farmerName: s.farmer_name || 'Unknown',
          soilType: s.soil_type || '—',
          ph: s.ph != null ? Number(s.ph) : null,
          district: s.district || '',
          state: s.state || '',
          status: s.suitability_status || 'pending',
          createdAt: new Date(s.created_at).toISOString(),
        })),
      };
    }

    res.json({
      crops: crops.map((c) => ({
        id: c.id,
        userId: c.user_id,
        variety: c.variety,
        area: Number(c.area_acres),
        plantedOn: toMysqlDate(c.planted_on),
        stage: c.stage,
        estimatedSeedKg: c.estimated_seed_kg != null ? Number(c.estimated_seed_kg) : undefined,
        logs: typeof c.logs_json === 'string' ? JSON.parse(c.logs_json || '[]') : (c.logs_json || []),
      })),
      lots: lots.map((l) => ({
        id: l.id,
        code: l.code,
        farmerId: l.farmer_id,
        cropId: l.planting_id || undefined,
        variety: l.variety,
        qtyKg: Number(l.qty_kg),
        harvestedOn: toMysqlDate(l.harvested_on),
        processed: Number(l.processed_step),
        grade: l.grade || undefined,
        processorId: l.processor_id || undefined,
        storage: l.storage_status,
        warehouseId: l.warehouse_id || undefined,
        listing: l.listing_status,
        askPrice: l.ask_price != null ? Number(l.ask_price) : undefined,
        buyerId: l.buyer_id || undefined,
        soldPrice: l.sold_price != null ? Number(l.sold_price) : undefined,
      })),
      bids: bids.map((b) => ({
        id: b.id,
        lotId: b.lot_id,
        buyerId: b.buyer_id,
        price: Number(b.price_per_kg),
        status: b.status,
        createdAt: new Date(b.created_at).toISOString(),
      })),
      shipments: shipments.map((s) => ({
        id: s.id,
        lotId: s.lot_id,
        from: s.from_location,
        to: s.to_location,
        transporterId: s.transporter_id || undefined,
        status: s.status,
        fare: Number(s.fare_inr),
      })),
      jobs: jobs.map((j) => ({
        id: j.id,
        farmerId: j.farmer_id,
        title: j.title,
        date: toMysqlDate(j.job_date),
        wage: Number(j.wage_inr),
        kind: j.kind,
        lotId: j.lot_id || undefined,
        workerId: j.worker_id || undefined,
        status: j.status,
      })),
      advisories: advisories.map((a) => ({
        id: a.id,
        authorId: a.author_id,
        kind: a.kind,
        title: a.title,
        body: a.body,
        createdAt: new Date(a.created_at).toISOString(),
      })),
      people,
      prices: prices.map((p) => ({
        id: p.id,
        marketId: p.market_id,
        varietyId: p.variety_id,
        min: Number(p.min_price),
        modal: Number(p.modal_price),
        max: Number(p.max_price),
        date: toMysqlDate(p.price_date),
        source: p.source,
        manual: Boolean(p.is_manual),
        enteredBy: p.entered_by || '',
        updatedAt: new Date(p.updated_at).toISOString(),
      })),
      predictions: predictions.map((pr) => ({
        id: pr.id,
        marketId: pr.market_id,
        varietyId: pr.variety_id,
        predictionDate: toMysqlDate(pr.prediction_date),
        horizonDays: pr.horizon_days,
        predictedModal: Number(pr.predicted_modal),
        direction: pr.direction,
        rationale: pr.rationale,
        aiModel: pr.ai_model,
      })),
      stats,
    });
  } catch (err) {
    next(err);
  }
});

// Crops / Plantings (Farmer)
router.post('/crops', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const d = z.object({
      id: z.string().optional(),
      variety: z.string().min(1),
      area: z.number().positive(),
      plantedOn: z.string(),
      stage: z.enum(['planted', 'growing', 'ready', 'harvested']).optional(),
      estimatedSeedKg: z.number().nonnegative().optional(),
      logs: z.array(z.object({ id: z.string(), date: z.string(), text: z.string() })).optional(),
    }).parse(req.body);
    const id = d.id || uid();
    const estSeed = d.estimatedSeedKg ?? Math.round(d.area * 1000); // ~1000 kg rhizomes/acre
    const pool = getPool();
    await pool.execute(
      `INSERT INTO planting_records (id, user_id, variety, area_acres, planted_on, stage, estimated_seed_kg, logs_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.auth.sub, d.variety, d.area, toMysqlDate(d.plantedOn), d.stage || 'planted', estSeed, JSON.stringify(d.logs || [])],
    );
    res.status(201).json({ id, estimatedSeedKg: estSeed });
  } catch (err) {
    next(err);
  }
});

router.patch('/crops/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute('SELECT * FROM planting_records WHERE id = ? AND user_id = ?', [req.params.id, req.auth.sub]);
    if (!rows[0]) return res.status(404).json({ error: 'Crop not found' });
    const { stage, logs, area, variety } = req.body;
    await pool.execute(
      `UPDATE planting_records SET stage = COALESCE(?, stage), logs_json = COALESCE(?, logs_json), area_acres = COALESCE(?, area_acres), variety = COALESCE(?, variety) WHERE id = ?`,
      [stage ?? null, logs ? JSON.stringify(logs) : null, area ?? null, variety ?? null, req.params.id],
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/harvest', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const d = z.object({ cropId: z.string(), qtyKg: z.number().positive() }).parse(req.body);
    const pool = getPool();
    const [crops] = await pool.execute('SELECT * FROM planting_records WHERE id = ? AND user_id = ?', [d.cropId, req.auth.sub]);
    if (!crops[0]) return res.status(404).json({ error: 'Planting not found' });
    const crop = crops[0];
    await pool.execute("UPDATE planting_records SET stage = 'harvested' WHERE id = ?", [crop.id]);
    const lotId = uid();
    const code = `TF-${1000 + Math.floor(Math.random() * 9000)}`;
    const today = toMysqlDate();
    await pool.execute(
      `INSERT INTO harvest_records (id, code, farmer_id, planting_id, variety, qty_kg, harvested_on, processed_step, storage_status, listing_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'none', 'none')`,
      [lotId, code, req.auth.sub, crop.id, crop.variety, d.qtyKg, today],
    );
    // Also create a linked processing batch in processing_batches
    await pool.execute(
      `INSERT INTO processing_batches (id, harvest_id, user_id, batch_number, variety, raw_qty_kg, current_stage, started_on)
       VALUES (?, ?, ?, ?, ?, ?, 'separation', ?)`,
      [uid(), lotId, req.auth.sub, code, crop.variety, d.qtyKg, today],
    );
    res.status(201).json({ lotId, code });
  } catch (err) {
    next(err);
  }
});

router.patch('/lots/:id', requireAuth, async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute('SELECT * FROM harvest_records WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Lot not found' });
    const lot = rows[0];
    const role = req.auth.role;
    if (role === 'farmer' && lot.farmer_id !== req.auth.sub) return res.status(403).json({ error: 'Forbidden' });
    if (!['farmer', 'warehouse', 'worker'].includes(role)) return res.status(403).json({ error: 'Forbidden' });

    const { processed, grade, storage, warehouseId, listing, askPrice } = req.body;
    await pool.execute(
      `UPDATE harvest_records SET
         processed_step = COALESCE(?, processed_step),
         grade = COALESCE(?, grade),
         storage_status = COALESCE(?, storage_status),
         warehouse_id = ?,
         listing_status = COALESCE(?, listing_status),
         ask_price = COALESCE(?, ask_price)
       WHERE id = ?`,
      [
        processed ?? null,
        grade ?? null,
        storage ?? null,
        warehouseId !== undefined ? warehouseId : lot.warehouse_id,
        listing ?? null,
        askPrice ?? null,
        lot.id,
      ],
    );

    if (storage === 'stored' && warehouseId) {
      await createNotif(pool, lot.farmer_id, 'storage', 'Storage accepted', `Lot ${lot.code} has been stored.`);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/bids', requireAuth, requireRole('buyer'), async (req, res, next) => {
  try {
    const d = z.object({ lotId: z.string(), price: z.number().positive() }).parse(req.body);
    const pool = getPool();
    const [lots] = await pool.execute("SELECT * FROM harvest_records WHERE id = ? AND listing_status = 'listed'", [d.lotId]);
    if (!lots[0]) return res.status(404).json({ error: 'Listed lot not found' });
    const id = uid();
    await pool.execute(
      `INSERT INTO orders (id, lot_id, buyer_id, price_per_kg, status) VALUES (?, ?, ?, ?, 'open')`,
      [id, d.lotId, req.auth.sub, d.price],
    );
    await createNotif(pool, lots[0].farmer_id, 'buyer', 'New buyer bid', `Bid of ₹${d.price}/kg received for lot ${lots[0].code}.`);
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.patch('/bids/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const { action } = z.object({ action: z.enum(['accept', 'reject']) }).parse(req.body);
    const pool = getPool();
    const [bids] = await pool.execute('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!bids[0]) return res.status(404).json({ error: 'Bid not found' });
    const bid = bids[0];
    const [lots] = await pool.execute('SELECT * FROM harvest_records WHERE id = ? AND farmer_id = ?', [bid.lot_id, req.auth.sub]);
    if (!lots[0]) return res.status(403).json({ error: 'Not authorized for this lot' });
    const lot = lots[0];

    if (action === 'reject') {
      await pool.execute("UPDATE orders SET status = 'rejected' WHERE id = ?", [bid.id]);
      return res.json({ ok: true });
    }

    await pool.execute("UPDATE orders SET status = CASE WHEN id = ? THEN 'accepted' ELSE 'rejected' END WHERE lot_id = ? AND status = 'open'", [bid.id, lot.id]);
    await pool.execute("UPDATE harvest_records SET listing_status = 'sold', buyer_id = ?, sold_price = ? WHERE id = ?", [bid.buyer_id, bid.price_per_kg, lot.id]);

    const [fromUsers] = await pool.execute('SELECT district, state FROM users WHERE id = ?', [lot.warehouse_id || lot.farmer_id]);
    const [toUsers] = await pool.execute('SELECT district, state FROM users WHERE id = ?', [bid.buyer_id]);
    const fmtPlace = (r) => (r ? [r.district, r.state].filter(Boolean).join(', ') || 'Origin' : 'Origin');
    const shipId = uid();
    await pool.execute(
      `INSERT INTO transport_records (id, lot_id, from_location, to_location, status, fare_inr) VALUES (?, ?, ?, ?, 'open', ?)`,
      [shipId, lot.id, fmtPlace(fromUsers[0]), fmtPlace(toUsers[0]), Math.round(Number(lot.qty_kg) * 2.5)],
    );
    await createNotif(pool, bid.buyer_id, 'buyer', 'Bid accepted', `Your bid for lot ${lot.code} was accepted.`);
    res.json({ ok: true, shipmentId: shipId });
  } catch (err) {
    next(err);
  }
});

router.patch('/shipments/:id', requireAuth, requireRole('transporter'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['accepted', 'picked', 'delivered']) }).parse(req.body);
    const pool = getPool();
    const [rows] = await pool.execute('SELECT * FROM transport_records WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Shipment not found' });
    await pool.execute('UPDATE transport_records SET status = ?, transporter_id = ? WHERE id = ?', [status, req.auth.sub, req.params.id]);
    const [lots] = await pool.execute('SELECT farmer_id, buyer_id, code FROM harvest_records WHERE id = ?', [rows[0].lot_id]);
    if (lots[0]) {
      await createNotif(pool, lots[0].farmer_id, 'transport', 'Delivery update', `Lot ${lots[0].code} shipment status: ${status}.`);
      if (lots[0].buyer_id) await createNotif(pool, lots[0].buyer_id, 'transport', 'Delivery update', `Lot ${lots[0].code} shipment status: ${status}.`);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/jobs', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const d = z.object({
      title: z.string().min(2),
      date: z.string(),
      wage: z.number().positive(),
      kind: z.enum(['field', 'processing']).default('field'),
      lotId: z.string().optional(),
    }).parse(req.body);
    const id = uid();
    const pool = getPool();
    await pool.execute(
      `INSERT INTO worker_jobs (id, farmer_id, title, job_date, wage_inr, kind, lot_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`,
      [id, req.auth.sub, d.title, toMysqlDate(d.date), d.wage, d.kind, d.lotId || null],
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.patch('/jobs/:id', requireAuth, requireRole('worker'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['taken', 'done']) }).parse(req.body);
    const pool = getPool();
    const [rows] = await pool.execute('SELECT * FROM worker_jobs WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Job not found' });
    const job = rows[0];
    await pool.execute('UPDATE worker_jobs SET status = ?, worker_id = ? WHERE id = ?', [status, req.auth.sub, job.id]);
    if (status === 'done' && job.kind === 'processing' && job.lot_id) {
      await pool.execute('UPDATE harvest_records SET processed_step = LEAST(4, processed_step + 1) WHERE id = ?', [job.lot_id]);
    }
    await createNotif(pool, job.farmer_id, 'activity', 'Worker update', `Job "${job.title}" marked ${status}.`);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/advisories', requireAuth, requireRole('expert'), async (req, res, next) => {
  try {
    const d = z.object({ kind: z.enum(['scheme', 'advisory']), title: z.string().min(2), body: z.string().min(2) }).parse(req.body);
    const id = uid();
    const pool = getPool();
    await pool.execute('INSERT INTO advisories (id, author_id, kind, title, body) VALUES (?, ?, ?, ?, ?)', [id, req.auth.sub, d.kind, d.title, d.body]);
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.delete('/advisories/:id', requireAuth, requireRole('expert'), async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.execute('DELETE FROM advisories WHERE id = ? AND author_id = ?', [req.params.id, req.auth.sub]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/prices', requireAuth, requireRole('expert'), async (req, res, next) => {
  try {
    const d = z.object({
      marketId: z.string().min(1),
      varietyId: z.string().min(1),
      min: z.number().positive(),
      modal: z.number().positive(),
      max: z.number().positive(),
      date: z.string(),
      source: z.string().min(1),
    }).parse(req.body);
    if (!(d.min <= d.modal && d.modal <= d.max)) {
      return res.status(400).json({ error: 'Prices must satisfy minimum <= modal <= maximum' });
    }
    const id = uid();
    const pool = getPool();
    await pool.execute(
      `INSERT INTO market_prices (id, market_id, variety_id, min_price, modal_price, max_price, price_date, source, is_manual, entered_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?)`,
      [id, d.marketId, d.varietyId, d.min, d.modal, d.max, toMysqlDate(d.date), d.source, req.auth.name || 'Agri Dept'],
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

export default router;
