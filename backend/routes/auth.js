import { Router } from 'express';
import { authenticateUser, requireAuth, signToken } from '../utils/auth.js';
import { HttpError } from '../utils/errors.js';
import { getSubscription } from '../utils/subscription.js';

const router = Router();

/**
 * POST /api/auth/login
 * Body: { username, password }
 */
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
      throw new HttpError(400, 'Username and password are required.');
    }

    const user = authenticateUser(username, password);
    if (!user) {
      throw new HttpError(401, 'Invalid username or password.');
    }

    const [token, subscription] = await Promise.all([signToken(user), getSubscription()]);
    res.json({ data: { token, user, subscription } });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Returns current authenticated user and latest subscription state.
 */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const subscription = await getSubscription();
    res.json({ data: { user: req.user, subscription } });
  } catch (err) {
    next(err);
  }
});

export default router;
