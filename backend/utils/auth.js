import crypto from 'node:crypto';
import { HttpError } from './errors.js';
import { getSubscription } from './subscription.js';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const getSecret = () => process.env.AUTH_SECRET || 'dev-only-insecure-secret-change-in-production';

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies username + password against configured Admin and Super Admin accounts.
 * Returns { username, role } or null.
 */
export function authenticateUser(username, password) {
  const user = typeof username === 'string' ? username.trim() : '';
  const pass = typeof password === 'string' ? password : '';
  if (!user || !pass) return null;

  const superUser = process.env.SUPER_ADMIN_USERNAME || 'superadmin';
  const superPass = process.env.SUPER_ADMIN_PASSWORD || 'superadmin123';
  if (safeEqual(user.toLowerCase(), superUser.toLowerCase()) && safeEqual(pass, superPass)) {
    return { username: superUser, role: 'super_admin' };
  }

  const adminUser = process.env.ADMIN_USERNAME || 'admin';
  const adminPass = process.env.ADMIN_PASSWORD || 'admin123';
  if (safeEqual(user.toLowerCase(), adminUser.toLowerCase()) && safeEqual(pass, adminPass)) {
    return { username: adminUser, role: 'admin' };
  }

  return null;
}

export function signToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.username,
      role: user.role,
      exp: Date.now() + TOKEN_TTL_MS,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.sub || !data?.role || typeof data.exp !== 'number' || Date.now() > data.exp) {
      return null;
    }
    return { username: data.sub, role: data.role };
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const user = verifyToken(token);
  if (!user) {
    return next(new HttpError(401, 'Please sign in to continue.'));
  }
  req.user = user;
  return next();
}

export function requireSuperAdmin(req, res, next) {
  if (req.user?.role !== 'super_admin') {
    return next(new HttpError(403, 'Super Admin access is required.'));
  }
  return next();
}

export async function requireActiveSubscription(req, res, next) {
  try {
    // Super Admin can always inspect/access even if the shop's plan is expired.
    if (req.user?.role === 'super_admin') {
      return next();
    }
    const sub = await getSubscription();
    if (sub.effective_status !== 'active') {
      const msg =
        sub.effective_status === 'suspended'
          ? 'Your shop access has been suspended. Please contact the Super Admin.'
          : 'Your 30-day subscription has expired. Please contact the Super Admin to renew.';
      return res.status(403).json({
        error: msg,
        code: 'SUBSCRIPTION_EXPIRED',
        data: { subscription: sub },
      });
    }
    req.subscription = sub;
    return next();
  } catch (err) {
    return next(err);
  }
}
