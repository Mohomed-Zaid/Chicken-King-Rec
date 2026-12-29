import pg from 'pg';

const { Pool, types } = pg;

// Return NUMERIC (OID 1700) values as JS numbers instead of strings.
// NUMERIC(12,2) fits safely inside a double for display/arithmetic purposes.
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));

export function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    console.error('[database] DATABASE_URL is not set. Run `neon deploy` or copy .env.example to .env.');
  }

  const isLocal = /@(localhost|127\.0\.0\.1)(:\d+)?\//.test(connectionString || '');

  const p = new Pool({
    connectionString,
    // Neon requires TLS. Local test databases do not.
    ssl: isLocal || process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: true },
    max: Number(process.env.DB_POOL_MAX || 5),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  // Prevent idle-client errors (e.g. Neon suspending compute) from crashing the process.
  p.on('error', (err) => {
    console.error('[database] Idle client error:', err.message);
  });

  return p;
}

export const pool = createPool();
export const query = (text, params) => pool.query(text, params);
