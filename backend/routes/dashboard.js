import { Router } from 'express';
import { query } from '../config/database.js';

const router = Router();

/**
 * GET /api/dashboard/stats
 * All figures are computed from the receivables table in a single query.
 */
router.get('/stats', async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT
        COALESCE(SUM(amount - paid_amount) FILTER (WHERE status = 'unpaid'), 0) AS total_outstanding,
        COUNT(*)                           FILTER (WHERE status = 'unpaid')      AS unpaid_count,
        COUNT(*)                           FILTER (WHERE status = 'paid')        AS paid_count,
        COALESCE(SUM(paid_amount), 0)                                            AS total_collected
      FROM receivables
    `);

    const r = rows[0];
    res.json({
      data: {
        total_outstanding: Number(r.total_outstanding),
        unpaid_count: Number(r.unpaid_count),
        paid_count: Number(r.paid_count),
        total_collected: Number(r.total_collected),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
