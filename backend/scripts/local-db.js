// Local development database WITHOUT Neon.
// Starts an embedded PostgreSQL engine (PGlite) speaking the Postgres wire
// protocol on 127.0.0.1:54320 and applies the schema. Data is persisted in
// backend/.localdb/. For production always use Neon (DATABASE_URL).
//
// Usage:
//   npm run db:local
//   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54320/postgres DB_POOL_MAX=1 npm run dev
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const PORT = Number(process.env.LOCAL_DB_PORT || 54320);
const db = await PGlite.create({
  dataDir: fileURLToPath(new URL('../.localdb', import.meta.url)),
  extensions: { pgcrypto },
});
await db.exec(await readFile(new URL('../../database/schema.sql', import.meta.url), 'utf8'));

const server = new PGLiteSocketServer({ db, port: PORT, host: '127.0.0.1' });
await server.start();
console.log(`[local-db] PostgreSQL (PGlite) ready at postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
