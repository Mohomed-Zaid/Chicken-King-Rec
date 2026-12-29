import './config/env.js';
import { app } from './app.js';
import { pool } from './config/database.js';

const PORT = Number(process.env.PORT || 4000);

const server = app.listen(PORT, () => {
  console.log(`[server] Receivables API listening on port ${PORT}`);
});

// Verify the database connection on startup (non-fatal: Neon may be waking up).
pool
  .query('SELECT 1')
  .then(() => console.log('[database] Connected to PostgreSQL'))
  .catch((err) => console.error('[database] Initial connection failed:', err.message));

const shutdown = (signal) => {
  console.log(`[server] ${signal} received, shutting down...`);
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
