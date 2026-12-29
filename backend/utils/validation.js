const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;
const AMOUNT_RE = /^\d{1,10}(\.\d{1,2})?$/;
const MAX_AMOUNT = 9_999_999_999.99; // NUMERIC(12,2)

export const isUuid = (value) => typeof value === 'string' && UUID_RE.test(value);

/**
 * Validates and normalises a new debt payload.
 * Returns { errors } (object keyed by field) or { value }.
 */
export function validateNewReceivable(body) {
  const errors = {};
  const input = body && typeof body === 'object' ? body : {};

  // Customer name
  let customerName = typeof input.customer_name === 'string' ? input.customer_name : '';
  customerName = customerName.replace(/\s+/g, ' ').trim();
  if (!customerName) {
    errors.customer_name = 'Customer name is required.';
  } else if (customerName.length > 150) {
    errors.customer_name = 'Customer name must be 150 characters or fewer.';
  }

  // Phone (optional)
  let phone = null;
  if (input.phone !== undefined && input.phone !== null && input.phone !== '') {
    if (typeof input.phone !== 'string') {
      errors.phone = 'Phone number must be text.';
    } else {
      const trimmed = input.phone.trim();
      if (trimmed && !PHONE_RE.test(trimmed)) {
        errors.phone = 'Enter a valid phone number (digits, spaces, + or -).';
      } else {
        phone = trimmed || null;
      }
    }
  }

  // Amount
  let amount = null;
  const raw = typeof input.amount === 'number' ? String(input.amount) : input.amount;
  if (raw === undefined || raw === null || raw === '') {
    errors.amount = 'Debt amount is required.';
  } else if (typeof raw !== 'string' || !AMOUNT_RE.test(raw.trim())) {
    errors.amount = 'Enter a valid amount with up to 2 decimal places.';
  } else {
    const n = Number(raw.trim());
    if (!Number.isFinite(n) || n <= 0) {
      errors.amount = 'Amount must be greater than zero.';
    } else if (n > MAX_AMOUNT) {
      errors.amount = 'Amount is too large.';
    } else {
      amount = raw.trim();
    }
  }

  if (Object.keys(errors).length) return { errors };
  return { value: { customer_name: customerName, phone, amount } };
}

/**
 * Validates an optional partial payment amount.
 * If omitted/undefined/null, returns { amount: null } meaning "pay full remaining".
 */
export function validatePaymentAmount(body) {
  const input = body && typeof body === 'object' ? body : {};
  const raw = typeof input.amount === 'number' ? String(input.amount) : input.amount;

  if (raw === undefined || raw === null || raw === '') {
    return { amount: null };
  }
  if (typeof raw !== 'string' || !AMOUNT_RE.test(raw.trim())) {
    return { error: 'Enter a valid payment amount with up to 2 decimal places.' };
  }
  const n = Number(raw.trim());
  if (!Number.isFinite(n) || n <= 0) {
    return { error: 'Payment amount must be greater than zero.' };
  }
  if (n > MAX_AMOUNT) {
    return { error: 'Payment amount is too large.' };
  }
  return { amount: raw.trim() };
}
