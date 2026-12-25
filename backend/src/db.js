import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const config = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'turmericflow',
  waitForConnections: true,
  connectionLimit: 10,
  multipleStatements: true,
  timezone: 'Z',
  ...(process.env.MYSQL_HOST && process.env.MYSQL_HOST !== '127.0.0.1' && process.env.MYSQL_HOST !== 'localhost'
    ? { ssl: { rejectUnauthorized: false } }
    : {}),
};

let pool;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool(config);
  }
  return pool;
}

export async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

export async function ensureDatabaseAndSchema() {
  const conn = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    multipleStatements: true,
    ...(config.ssl ? { ssl: config.ssl } : {}),
  });
  try {
    const schemaPath = path.resolve(__dirname, '../schema.sql');
    let sql = fs.readFileSync(schemaPath, 'utf8');
    if (config.database && config.database !== 'turmericflow') {
      await conn.query(`USE \`${config.database}\``);
      sql = sql
        .replace(/CREATE DATABASE IF NOT EXISTS\s+turmericflow[^;]*;/i, '')
        .replace(/USE\s+turmericflow\s*;/i, '');
    }
    await conn.query(sql);
  } finally {
    await conn.end();
  }
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const toMysqlDate = (d) => (d ? String(d).slice(0, 10) : new Date().toISOString().slice(0, 10));
export const toMysqlDateTime = (d) => (d ? new Date(d).toISOString().slice(0, 19).replace('T', ' ') : new Date().toISOString().slice(0, 19).replace('T', ' '));
