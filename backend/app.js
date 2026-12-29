import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import receivablesRouter from './routes/receivables.js';
import dashboardRouter from './routes/dashboard.js';
import invoicesRouter from './routes/invoices.js';
import authRouter from './routes/auth.js';
import subscriptionRouter from './routes/subscription.js';
import { pool } from './config/database.js';
import { requireActiveSubscription, requireAuth } from './utils/auth.js';
import { errorHandler, notFoundHandler } from './utils/errors.js';

const vercelOrigins = [
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '',
];

const allowedOrigins = [
  ...(process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, '')),
  ...vercelOrigins,
].filter(Boolean);

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // Render / Vercel sit behind a proxy

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (curl, health checks) that send no Origin.
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  }),
);
app.use(express.json({ limit: '10kb' }));

// Financial data must never be cached by browsers, proxies or service workers.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/subscription', subscriptionRouter);
app.use('/api/receivables', requireAuth, requireActiveSubscription, receivablesRouter);
app.use('/api/dashboard', requireAuth, requireActiveSubscription, dashboardRouter);
app.use('/api/invoices', requireAuth, requireActiveSubscription, invoicesRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
