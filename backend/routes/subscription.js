import { Router } from 'express';
import { query } from '../config/database.js';
import { requireAuth, requireSuperAdmin } from '../utils/auth.js';
import { HttpError } from '../utils/errors.js';
import { formatSubscription, getSubscription } from '../utils/subscription.js';

const router = Router();

router.use(requireAuth, requireSuperAdmin);

/**
 * GET /api/subscription
 * Returns the current shop subscription details.
 */
router.get('/', async (req, res, next) => {
  try {
    const subscription = await getSubscription();
    res.json({ data: subscription });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/subscription
 * Body: { action: 'allow_days' | 'extend_days' | 'suspend' | 'activate', days?: number, plan_name?: string }
 */
router.patch('/', async (req, res, next) => {
  try {
    const { action, days, plan_name } = req.body || {};
    const updatedBy = req.user.username;
    const cleanPlan = typeof plan_name === 'string' && plan_name.trim() ? plan_name.trim().slice(0, 100) : null;

    if (action === 'allow_days' || action === 'extend_days') {
      const n = Number(days);
      if (!Number.isInteger(n) || n < 1 || n > 3650) {
        throw new HttpError(400, 'Days must be a whole number between 1 and 3650.');
      }

      // allow_days sets expiry to NOW() + N days; extend_days adds N days to max(expires_at, NOW()).
      const sql =
        action === 'allow_days'
          ? `UPDATE subscriptions
                SET status = 'active',
                    expires_at = NOW() + ($1 * INTERVAL '1 day'),
                    plan_name = COALESCE($2, plan_name),
                    updated_at = NOW(),
                    updated_by = $3
              WHERE id = 1
              RETURNING plan_name, status, expires_at, updated_at, updated_by`
          : `UPDATE subscriptions
                SET status = 'active',
                    expires_at = GREATEST(expires_at, NOW()) + ($1 * INTERVAL '1 day'),
                    plan_name = COALESCE($2, plan_name),
                    updated_at = NOW(),
                    updated_by = $3
              WHERE id = 1
              RETURNING plan_name, status, expires_at, updated_at, updated_by`;

      await getSubscription(); // ensure row exists
      const { rows } = await query(sql, [n, cleanPlan, updatedBy]);
      return res.json({ data: formatSubscription(rows[0]) });
    }

    if (action === 'suspend' || action === 'activate') {
      const nextStatus = action === 'suspend' ? 'suspended' : 'active';
      await getSubscription();
      const { rows } = await query(
        `UPDATE subscriptions
            SET status = $1,
                plan_name = COALESCE($2, plan_name),
                updated_at = NOW(),
                updated_by = $3
          WHERE id = 1
          RETURNING plan_name, status, expires_at, updated_at, updated_by`,
        [nextStatus, cleanPlan, updatedBy],
      );
      return res.json({ data: formatSubscription(rows[0]) });
    }

    throw new HttpError(400, 'Invalid action. Use allow_days, extend_days, suspend, or activate.');
  } catch (err) {
    next(err);
  }
});

export default router;
