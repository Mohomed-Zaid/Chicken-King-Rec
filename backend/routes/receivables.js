import { Router } from 'express';
import { query } from '../config/database.js';
import { HttpError } from '../utils/errors.js';
import { isUuid, validateNewReceivable, validatePaymentAmount } from '../utils/validation.js';

const router = Router();

const COLUMNS = 'id, customer_name, phone, amount, paid_amount, status, created_at, paid_at';
const ALLOWED_STATUS = new Set(['all', 'paid', 'unpaid']);

// Escape LIKE wildcards so user input is matched literally.
const escapeLike = (value) => value.replace(/[\\%_]/g, (ch) => `\\${ch}`);

/**
 * GET /api/receivables?search=&status=all|paid|unpaid
 * Returns debt records ordered newest first.
 */
router.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const status = typeof req.query.status === 'string' ? req.query.status.toLowerCase() : 'all';

    if (!ALLOWED_STATUS.has(status)) {
      throw new HttpError(400, 'Invalid status filter. Use all, paid or unpaid.');
    }

    const conditions = [];
    const params = [];

    if (status !== 'all') {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    if (search) {
      params.push(`%${escapeLike(search)}%`);
      const p = `$${params.length}`;
      conditions.push(`(customer_name ILIKE ${p} OR phone ILIKE ${p})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT ${COLUMNS} FROM receivables ${where} ORDER BY created_at DESC, id DESC LIMIT 1000`,
      params,
    );

    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/receivables
 * Body: { customer_name, phone?, amount, merge? }
 * When merge is true, adds the amount to the customer's latest unpaid record if one exists.
 */
router.post('/', async (req, res, next) => {
  try {
    const { errors, value } = validateNewReceivable(req.body);
    if (errors) {
      throw new HttpError(400, 'Please correct the highlighted fields.', errors);
    }

    if (req.body?.merge === true) {
      const merged = await query(
        `UPDATE receivables
            SET amount = amount + $2::numeric,
                phone = COALESCE(phone, $3)
          WHERE id = (
            SELECT id
              FROM receivables
             WHERE status = 'unpaid'
               AND LOWER(TRIM(customer_name)) = LOWER($1)
             ORDER BY created_at DESC, id DESC
             LIMIT 1
          )
          RETURNING ${COLUMNS}`,
        [value.customer_name, value.amount, value.phone],
      );
      if (merged.rows.length) {
        return res.status(200).json({ data: merged.rows[0] });
      }
    }

    const { rows } = await query(
      `INSERT INTO receivables (customer_name, phone, amount)
       VALUES ($1, $2, $3)
       RETURNING ${COLUMNS}`,
      [value.customer_name, value.phone, value.amount],
    );

    res.status(201).json({ data: rows[0] });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/receivables/:id/pay
 * Body (optional): { amount }
 * Records a partial or full payment on a single debt.
 * If amount is omitted, pays the full remaining balance.
 * Marks status = 'paid' and sets paid_at when paid_amount reaches amount.
 */
router.patch('/:id/pay', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) {
      throw new HttpError(400, 'Invalid record id.');
    }

    const { amount, error } = validatePaymentAmount(req.body);
    if (error) {
      throw new HttpError(400, error);
    }

    const { rows } = amount === null
      ? await query(
          `UPDATE receivables
              SET paid_amount = amount, status = 'paid', paid_at = NOW()
            WHERE id = $1 AND status = 'unpaid'
            RETURNING ${COLUMNS}`,
          [id],
        )
      : await query(
          `UPDATE receivables
              SET paid_amount = paid_amount + $2::numeric,
                  status = CASE WHEN paid_amount + $2::numeric >= amount THEN 'paid' ELSE 'unpaid' END,
                  paid_at = CASE WHEN paid_amount + $2::numeric >= amount THEN NOW() ELSE NULL END
            WHERE id = $1
              AND status = 'unpaid'
              AND paid_amount + $2::numeric <= amount
            RETURNING ${COLUMNS}`,
          [id, amount],
        );

    if (rows.length) {
      return res.json({ data: rows[0] });
    }

    const existing = await query(`SELECT ${COLUMNS} FROM receivables WHERE id = $1`, [id]);
    if (!existing.rows.length) {
      throw new HttpError(404, 'Debt record not found.');
    }
    const row = existing.rows[0];
    if (row.status === 'paid') {
      throw new HttpError(409, 'This debt has already been marked as paid.', undefined, row);
    }
    const remaining = (Number(row.amount) - Number(row.paid_amount)).toFixed(2);
    throw new HttpError(400, `Payment cannot exceed the remaining balance of LKR ${remaining}.`);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/receivables/:id
 * Deletes a single debt record.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) {
      throw new HttpError(400, 'Invalid record id.');
    }

    const { rows } = await query(`DELETE FROM receivables WHERE id = $1 RETURNING ${COLUMNS}`, [id]);
    if (!rows.length) {
      throw new HttpError(404, 'Debt record not found.');
    }
    res.json({ data: rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
