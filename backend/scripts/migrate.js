// Applies database/schema.sql to Neon PostgreSQL.
// Prefers DATABASE_URL_UNPOOLED (direct connection) over DATABASE_URL (pooled)
// per Neon migration best practices.
// Usage: npm run migrate
import '../config/env.js';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createPool } from '../config/database.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(__dirname, '../../database/schema.sql');

const directUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const pool = createPool(directUrl);

try {
  const sql = await readFile(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('[migrate] Schema applied successfully.');
} catch (err) {
  console.error('[migrate] Failed:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
