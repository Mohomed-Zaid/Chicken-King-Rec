import { query } from '../config/database.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function formatSubscription(row) {
  const expiresAt = new Date(row.expires_at);
  const diffMs = expiresAt.getTime() - Date.now();
  const isExpired = diffMs <= 0;
  const effective_status = row.status === 'suspended' ? 'suspended' : isExpired ? 'expired' : 'active';
  const days_remaining = isExpired ? 0 : Math.ceil(diffMs / MS_PER_DAY);

  return {
    plan_name: row.plan_name,
    status: row.status,
    effective_status,
    expires_at: expiresAt.toISOString(),
    days_remaining,
    updated_at: new Date(row.updated_at).toISOString(),
    updated_by: row.updated_by || null,
  };
}

export async function getSubscription() {
  const { rows } = await query(
    `SELECT plan_name, status, expires_at, updated_at, updated_by
       FROM subscriptions
      WHERE id = 1`,
  );
  if (rows.length) {
    return formatSubscription(rows[0]);
  }
  // Auto-seed if table was created empty
  const inserted = await query(
    `INSERT INTO subscriptions (id, plan_name, status, expires_at, updated_by)
     VALUES (1, 'Standard Plan', 'active', NOW() + INTERVAL '30 days', 'system')
     ON CONFLICT (id) DO UPDATE SET id = 1
     RETURNING plan_name, status, expires_at, updated_at, updated_by`,
  );
  return formatSubscription(inserted.rows[0]);
}
