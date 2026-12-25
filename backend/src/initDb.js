import bcrypt from 'bcryptjs';
import { ensureDatabaseAndSchema, getPool, toMysqlDate, uid } from './db.js';

function addDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedDatabase() {
  await ensureDatabaseAndSchema();
  const pool = getPool();

  const demoPasswordHash = await bcrypt.hash('Turmeric@123', 10);
  const demoUsers = [
    { id: 'demo-farmer', name: 'Murugan Selvam', email: 'farmer@turmericflow.demo', mobile: '9876500001', role: 'farmer', state: 'Tamil Nadu', district: 'Erode', village: 'Bhavani', farmName: 'Green Valley Farm', landArea: 2.5, landUnit: 'acre', experience: 12 },
    { id: 'demo-worker', name: 'Lakshmi Raman', email: 'worker@turmericflow.demo', mobile: '9876500002', role: 'worker', state: 'Tamil Nadu', district: 'Erode', village: 'Bhavani' },
    { id: 'demo-warehouse', name: 'Priya Natarajan', email: 'warehouse@turmericflow.demo', mobile: '9876500004', role: 'warehouse', state: 'Tamil Nadu', district: 'Erode', village: 'Bhavani' },
    { id: 'demo-transporter', name: 'Arjun Mehta', email: 'transporter@turmericflow.demo', mobile: '9876500005', role: 'transporter', state: 'Maharashtra', district: 'Sangli', village: 'Miraj' },
    { id: 'demo-buyer', name: 'Rakesh Sharma', email: 'buyer@turmericflow.demo', mobile: '9876500006', role: 'buyer', state: 'Telangana', district: 'Nizamabad', village: 'Armoor' },
    { id: 'demo-expert', name: 'Dr. Kavitha Rao', email: 'expert@turmericflow.demo', mobile: '9876500007', role: 'expert', state: 'Tamil Nadu', district: 'Erode', village: 'Bhavani' },
  ];

  for (const u of demoUsers) {
    await pool.execute(
      `INSERT INTO users (id, name, email, mobile, password_hash, role, preferred_lang, state, district, village, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 'en', ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE email = VALUES(email), is_demo = TRUE`,
      [u.id, u.name, u.email, u.mobile, demoPasswordHash, u.role, u.state, u.district, u.village],
    );
    if (u.role === 'farmer') {
      await pool.execute(
        `INSERT IGNORE INTO farmer_profiles (user_id, farm_name, land_area, land_unit, experience_years, primary_variety)
         VALUES (?, ?, ?, ?, ?, 'Erode Local')`,
        [u.id, u.farmName, u.landArea, u.landUnit, u.experience],
      );
      await pool.execute(
        `INSERT IGNORE INTO farms (id, user_id, farm_name, state, district, village, land_area, land_unit)
         VALUES ('farm-demo-1', ?, ?, ?, ?, ?, ?, ?)`,
        [u.id, u.farmName, u.state, u.district, u.village, u.landArea, u.landUnit],
      );
    } else if (u.role === 'worker') {
      await pool.execute(`INSERT IGNORE INTO worker_profiles (user_id, skills, daily_wage_expectation) VALUES (?, 'Field & Processing', 550)`, [u.id]);
    } else if (u.role === 'warehouse') {
      await pool.execute(`INSERT IGNORE INTO warehouse_profiles (user_id, facility_name, capacity_kg, storage_type) VALUES (?, 'Erode Spice Cold & Dry Store', 20000, 'Dry ventilated')`, [u.id]);
    } else if (u.role === 'transporter') {
      await pool.execute(`INSERT IGNORE INTO transporter_profiles (user_id, vehicle_type, capacity_kg) VALUES (?, 'Mini Truck', 5000)`, [u.id]);
    } else if (u.role === 'buyer') {
      await pool.execute(`INSERT IGNORE INTO buyer_profiles (user_id, company_name, preferred_varieties) VALUES (?, 'Armoor Turmeric Traders', 'Erode Local, Salem')`, [u.id]);
    } else if (u.role === 'expert') {
      await pool.execute(`INSERT IGNORE INTO agriculture_officers (user_id, department, designation, jurisdiction) VALUES (?, 'Department of Agriculture', 'Senior Horticulture Officer', 'Erode District')`, [u.id]);
    }
  }

  const [existingCrops] = await pool.execute('SELECT COUNT(*) AS cnt FROM planting_records');
  if (existingCrops[0].cnt > 0) {
    console.log('Database verified (demo accounts ensured).');
    return;
  }

  // Seed default prep tasks for demo-farmer
  const priorities = ['high', 'medium', 'low'];
  const start = addDays(-6);
  for (let s = 1; s <= 7; s++) {
    for (let i = 0; i < 3; i++) {
      const suffix = ['a', 'b', 'c'][i];
      const offset = (s - 1) * 7 + i * 2;
      const due = new Date(start + 'T00:00:00Z');
      due.setUTCDate(due.getUTCDate() + offset);
      const dueStr = due.toISOString().slice(0, 10);
      const status = s === 1 ? 'done' : s === 2 && i === 0 ? 'in_progress' : 'todo';
      await pool.execute(
        `INSERT INTO prep_tasks (id, user_id, stage, title_key, priority, due_date, notes, status, completed_at)
         VALUES (?, 'demo-farmer', ?, ?, ?, ?, '', ?, ?)`,
        [uid(), s, `task.${s}${suffix}`, priorities[i], dueStr, status, status === 'done' ? `${dueStr} 10:00:00` : null],
      );
    }
  }

  // Seed sample crop, lots, bid, jobs, advisories
  const cropId = 'crop-demo-1';
  const plantedOn = addDays(-210);
  const logs = JSON.stringify([
    { id: uid(), date: plantedOn, text: 'Planted seed rhizomes on raised beds' },
    { id: uid(), date: addDays(-150), text: 'Earthing up and mulching done' },
    { id: uid(), date: addDays(-30), text: 'Leaves yellowing — near maturity' },
  ]);
  await pool.execute(
    `INSERT INTO planting_records (id, user_id, farm_id, variety, area_acres, planted_on, stage, estimated_seed_kg, logs_json)
     VALUES (?, 'demo-farmer', 'farm-demo-1', 'Erode Local', 1.5, ?, 'ready', 1500, ?)`,
    [cropId, plantedOn, logs],
  );

  const lotA = 'lot-demo-a';
  const lotB = 'lot-demo-b';
  await pool.execute(
    `INSERT INTO harvest_records (id, code, farmer_id, planting_id, variety, qty_kg, harvested_on, processed_step, grade, storage_status, warehouse_id, listing_status, ask_price)
     VALUES (?, 'TF-1042', 'demo-farmer', ?, 'Salem', 1200, ?, 4, 'A', 'stored', 'demo-warehouse', 'listed', 145)`,
    [lotA, cropId, addDays(-40)],
  );
  await pool.execute(
    `INSERT INTO harvest_records (id, code, farmer_id, planting_id, variety, qty_kg, harvested_on, processed_step, storage_status, listing_status)
     VALUES (?, 'TF-1043', 'demo-farmer', ?, 'Erode Local', 800, ?, 2, 'none', 'none')`,
    [lotB, cropId, addDays(-12)],
  );

  await pool.execute(
    `INSERT INTO orders (id, lot_id, buyer_id, price_per_kg, status) VALUES (?, ?, 'demo-buyer', 138, 'open')`,
    [uid(), lotA],
  );

  await pool.execute(
    `INSERT INTO worker_jobs (id, farmer_id, title, job_date, wage_inr, kind, status)
     VALUES (?, 'demo-farmer', 'Harvest digging — 1.5 acres', ?, 600, 'field', 'open')`,
    [uid(), addDays(3)],
  );
  await pool.execute(
    `INSERT INTO worker_jobs (id, farmer_id, title, job_date, wage_inr, kind, lot_id, status)
     VALUES (?, 'demo-farmer', 'Drying lot TF-1043', ?, 500, 'processing', ?, 'open')`,
    [uid(), addDays(1), lotB],
  );

  await pool.execute(
    `INSERT INTO advisories (id, author_id, kind, title, body)
     VALUES (?, 'demo-expert', 'scheme', 'Drip irrigation subsidy open', 'Small farmers can apply at the block office until month end.')`,
    [uid()],
  );
  await pool.execute(
    `INSERT INTO advisories (id, author_id, kind, title, body)
     VALUES (?, 'demo-expert', 'advisory', 'Watch for leaf spot', 'Humid weather ahead. Remove infected leaves early.')`,
    [uid()],
  );

  await pool.execute(
    `INSERT INTO finance_records (id, user_id, record_type, category, amount, record_date, payment_method, note)
     VALUES (?, 'demo-farmer', 'expense', 'clearing', 4500, ?, 'cash', 'Weed removal')`,
    [uid(), addDays(-6)],
  );
  await pool.execute(
    `INSERT INTO finance_records (id, user_id, record_type, category, amount, record_date, payment_method, note)
     VALUES (?, 'demo-farmer', 'expense', 'testing', 900, ?, 'upi', 'District lab sample')`,
    [uid(), addDays(-3)],
  );

  // Seed baseline AGMARKNET-style reference prices (clearly marked)
  const today = toMysqlDate();
  await pool.execute(
    `INSERT INTO market_prices (id, market_id, variety_id, min_price, modal_price, max_price, price_date, source, is_manual, entered_by)
     VALUES (?, 'erode', 'erode-local', 14200, 16800, 18900, ?, 'Erode Regulated Market Reference', TRUE, 'Dr. Kavitha Rao')`,
    [uid(), today],
  );

  console.log('TurmericFlow database seeded successfully.');
}

// Run directly via `npm run db:init`
if (process.argv[1] && process.argv[1].endsWith('initDb.js')) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Database init failed:', err);
      process.exit(1);
    });
}
