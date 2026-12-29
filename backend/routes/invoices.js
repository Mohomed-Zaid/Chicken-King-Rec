import { Router } from 'express';
import { query } from '../config/database.js';
import { HttpError } from '../utils/errors.js';
import { isUuid } from '../utils/validation.js';

const router = Router();

const COLUMNS =
  'id, bill_no, payment_mode, customer_name, phone, items, sub_total, discount, grand_total, cash_paid, credit_amount, previous_due, cashier, created_at';
const ALLOWED_MODE = new Set(['all', 'cash', 'credit']);

const escapeLike = (value) => value.replace(/[\\%_]/g, (ch) => `\\${ch}`);

const toMoney = (val) => {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
};

/**
 * GET /api/invoices?search=&mode=all|cash|credit
 * Returns saved invoices ordered newest first.
 */
router.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const mode = typeof req.query.mode === 'string' ? req.query.mode.toLowerCase() : 'all';

    if (!ALLOWED_MODE.has(mode)) {
      throw new HttpError(400, 'Invalid mode filter. Use all, cash, or credit.');
    }

    const conditions = [];
    const params = [];

    if (mode !== 'all') {
      params.push(mode);
      conditions.push(`payment_mode = $${params.length}`);
    }

    if (search) {
      params.push(`%${escapeLike(search)}%`);
      const p = `$${params.length}`;
      conditions.push(`(bill_no ILIKE ${p} OR customer_name ILIKE ${p} OR phone ILIKE ${p})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT ${COLUMNS} FROM invoices ${where} ORDER BY created_at DESC, id DESC LIMIT 500`,
      params,
    );

    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/invoices
 * Saves a Cash or Credit invoice to Neon PostgreSQL.
 */
router.post('/', async (req, res, next) => {
  try {
    const b = req.body && typeof req.body === 'object' ? req.body : {};
    const billNo = typeof b.bill_no === 'string' ? b.bill_no.trim().slice(0, 40) : '';
    const paymentMode = b.payment_mode === 'credit' ? 'credit' : b.payment_mode === 'cash' ? 'cash' : null;
    const customerName =
      typeof b.customer_name === 'string' && b.customer_name.trim()
        ? b.customer_name.trim().slice(0, 150)
        : 'Walk-in Customer';
    const phone = typeof b.phone === 'string' && b.phone.trim() ? b.phone.trim().slice(0, 20) : null;
    const items = Array.isArray(b.items) ? b.items : [];

    if (!billNo) {
      throw new HttpError(400, 'Bill number is required.');
    }
    if (!paymentMode) {
      throw new HttpError(400, 'Payment mode must be cash or credit.');
    }
    if (!items.length) {
      throw new HttpError(400, 'At least one item is required.');
    }

    const cleanItems = items
      .map((it) => ({
        description: String(it?.description || '').trim().slice(0, 100),
        qty: Number(it?.qty) || 0,
        price: toMoney(it?.price),
        unit: it?.unit === 'kg' ? 'kg' : 'qty',
      }))
      .filter((it) => it.description && it.qty > 0);

    if (!cleanItems.length) {
      throw new HttpError(400, 'At least one valid item is required.');
    }

    const subTotal = toMoney(b.sub_total);
    const discount = toMoney(b.discount);
    const grandTotal = toMoney(b.grand_total);
    const cashPaid = toMoney(b.cash_paid);
    const creditAmount = toMoney(b.credit_amount);
    const previousDue = toMoney(b.previous_due);
    const cashier = typeof req.user?.username === 'string' ? req.user.username.slice(0, 150) : null;

    const { rows } = await query(
      `INSERT INTO invoices
         (bill_no, payment_mode, customer_name, phone, items, sub_total, discount, grand_total, cash_paid, credit_amount, previous_due, cashier)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12)
       RETURNING ${COLUMNS}`,
      [
        billNo,
        paymentMode,
        customerName,
        phone,
        JSON.stringify(cleanItems),
        subTotal,
        discount,
        grandTotal,
        cashPaid,
        creditAmount,
        previousDue,
        cashier,
      ],
    );

    res.status(201).json({ data: rows[0] });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/invoices/:id
 * Deletes a single invoice from history.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) {
      throw new HttpError(400, 'Invalid invoice id.');
    }
    const { rows } = await query(`DELETE FROM invoices WHERE id = $1 RETURNING ${COLUMNS}`, [id]);
    if (!rows.length) {
      throw new HttpError(404, 'Invoice not found.');
    }
    res.json({ data: rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
