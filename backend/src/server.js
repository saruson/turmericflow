import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { getPool } from './db.js';
import { seedDatabase } from './initDb.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import authRoutes from './routes/auth.js';
import flowRoutes from './routes/flow.js';
import farmerRoutes from './routes/farmer.js';
import aiRoutes from './routes/ai.js';
import notifRoutes from './routes/notifications.js';
import syncRoutes from './routes/sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT || 4000);

const corsOrigin = (process.env.CORS_ORIGIN || '*').trim();
app.use(
  cors({
    origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()).filter(Boolean),
    credentials: true,
  }),
);
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

app.get('/api/health', async (_req, res) => {
  try {
    await getPool().execute('SELECT 1');
    res.json({ ok: true, db: 'connected', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, db: 'disconnected', error: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/flow', flowRoutes);
app.use('/api/farmer', farmerRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notifRoutes);
app.use('/api/sync', syncRoutes);

app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    code: err.code || undefined,
  });
});

async function start() {
  try {
    await seedDatabase();
  } catch (err) {
    console.warn('Database auto-seed warning:', err.message);
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TurmericFlow API listening on http://0.0.0.0:${PORT}`);
  });
}

start();
