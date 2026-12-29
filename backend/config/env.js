// Loads environment variables for the backend.
// Priority (highest to lowest):
//   1. Existing process.env (shell / Render / CI)
//   2. Project root .env.local (populated by `neon init` / `neon deploy`)
//   3. backend/.env.local
//   4. backend/.env
//   5. Project root .env
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(backendDir, '..');

const candidates = [
  path.join(rootDir, '.env.local'),
  path.join(backendDir, '.env.local'),
  path.join(backendDir, '.env'),
  path.join(rootDir, '.env'),
];

for (const file of candidates) {
  dotenv.config({ path: file });
}
