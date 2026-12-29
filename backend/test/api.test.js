// End-to-end API tests against a real PostgreSQL engine (PGlite) over the
// Postgres wire protocol, using the same `pg` driver as production.
// Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const DB_PORT = 54329;
let db, dbServer, httpServer, base, pool, adminToken, superToken;

before(async () => {
  db = await PGlite.create({ extensions: { pgcrypto } });
  dbServer = new PGLiteSocketServer({ db, port: DB_PORT, host: '127.0.0.1' });
  await dbServer.start();

  process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`;
  process.env.DB_POOL_MAX = '1';
  process.env.CORS_ORIGIN = 'http://allowed.test';
  process.env.AUTH_SECRET = 'test-secret-key';
  process.env.ADMIN_USERNAME = 'admin';
  process.env.ADMIN_PASSWORD = 'admin123';
  process.env.SUPER_ADMIN_USERNAME = 'superadmin';
  process.env.SUPER_ADMIN_PASSWORD = 'superadmin123';

  const schema = await readFile(new URL('../../database/schema.sql', import.meta.url), 'utf8');
  ({ pool } = await import('../config/database.js'));
  await pool.query(schema);
  await pool.query(schema); // idempotent

  const { app } = await import('../app.js');
  httpServer = app.listen(0);
  await new Promise((r) => httpServer.once('listening', r));
  base = `http://127.0.0.1:${httpServer.address().port}/api`;

  const aRes = await fetch(base + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  adminToken = (await aRes.json()).data.token;

  const sRes = await fetch(base + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'superadmin', password: 'superadmin123' }),
  });
  superToken = (await sRes.json()).data.token;
});

after(async () => {
  await new Promise((r) => httpServer.close(r));
  await pool.end();
  await dbServer.stop();
  await db.close();
});

const api = async (path, opts = {}) => {
  const token = opts.token === undefined ? adminToken : opts.token;
  const auth = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(base + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...auth, ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
};

const stats = async () => (await api('/dashboard/stats')).body.data;

test('health check reports database connected', async () => {
  const r = await api('/health');
  assert.equal(r.status, 200);
  assert.equal(r.body.database, 'connected');
});

test('empty dashboard returns zeros', async () => {
  assert.deepEqual(await stats(), {
    total_outstanding: 0, unpaid_count: 0, paid_count: 0, total_collected: 0,
  });
});

const ids = {};

test('adds a new debt and stores the correct amount', async () => {
  const r = await api('/receivables', {
    method: 'POST',
    body: { customer_name: '  Mohamed   Rizwan ', phone: '077 123 4567', amount: '2000.50' },
  });
  assert.equal(r.status, 201);
  assert.equal(r.body.data.customer_name, 'Mohamed Rizwan');
  assert.equal(r.body.data.phone, '077 123 4567');
  assert.equal(r.body.data.amount, 2000.5);
  assert.equal(r.body.data.status, 'unpaid');
  assert.equal(r.body.data.paid_at, null);
  assert.ok(r.body.data.created_at);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  ids.a = r.body.data.id;
});

test('adds multiple debts for the same customer as separate records', async () => {
  const b = await api('/receivables', { method: 'POST', body: { customer_name: 'Mohamed Rizwan', amount: 1500 } });
  const c = await api('/receivables', { method: 'POST', body: { customer_name: 'Mohamed Rizwan', phone: '', amount: '3000' } });
  const d = await api('/receivables', { method: 'POST', body: { customer_name: 'Kamal Perera', phone: '+94711234567', amount: '750.25' } });
  assert.equal(b.status, 201);
  assert.equal(c.status, 201);
  assert.equal(d.status, 201);
  assert.equal(c.body.data.phone, null);
  ids.b = b.body.data.id; ids.c = c.body.data.id; ids.d = d.body.data.id;

  const list = await api('/receivables?search=mohamed');
  assert.equal(list.body.data.length, 3);
});

test('dashboard totals reflect added debts', async () => {
  assert.deepEqual(await stats(), {
    total_outstanding: 7250.75, unpaid_count: 4, paid_count: 0, total_collected: 0,
  });
});

test('rejects invalid debt input', async () => {
  const cases = [
    [{ amount: '100' }, 'customer_name'],
    [{ customer_name: '   ', amount: '100' }, 'customer_name'],
    [{ customer_name: 'A' }, 'amount'],
    [{ customer_name: 'A', amount: '-5' }, 'amount'],
    [{ customer_name: 'A', amount: '0' }, 'amount'],
    [{ customer_name: 'A', amount: 'abc' }, 'amount'],
    [{ customer_name: 'A', amount: '10.999' }, 'amount'],
    [{ customer_name: 'A', amount: '99999999999' }, 'amount'],
    [{ customer_name: 'A'.repeat(151), amount: '1' }, 'customer_name'],
    [{ customer_name: 'A', amount: '1', phone: 'call me' }, 'phone'],
  ];
  for (const [body, field] of cases) {
    const r = await api('/receivables', { method: 'POST', body });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.body.fields[field], `expected error on ${field} for ${JSON.stringify(body)}`);
  }
  const bad = await fetch(`${base}/receivables`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(bad.status, 400);
  assert.equal((await stats()).unpaid_count, 4);
});

test('marks an individual debt as paid with timestamp, leaving others unpaid', async () => {
  const before = Date.now();
  const r = await api(`/receivables/${ids.b}/pay`, { method: 'PATCH' });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.status, 'paid');
  assert.equal(r.body.data.paid_amount, 1500);
  const paidAt = new Date(r.body.data.paid_at).getTime();
  assert.ok(Math.abs(paidAt - before) < 60_000, 'paid_at should be now');

  const list = (await api('/receivables?search=Mohamed')).body.data;
  const byId = Object.fromEntries(list.map((x) => [x.id, x]));
  assert.equal(byId[ids.a].status, 'unpaid');
  assert.equal(byId[ids.b].status, 'paid');
  assert.equal(byId[ids.c].status, 'unpaid');
});

test('supports partial payments and settles when remaining reaches zero', async () => {
  // Pay 1000 of Mohamed's 3000 debt (ids.c)
  const p1 = await api(`/receivables/${ids.c}/pay`, { method: 'PATCH', body: { amount: '1000' } });
  assert.equal(p1.status, 200);
  assert.equal(p1.body.data.status, 'unpaid');
  assert.equal(p1.body.data.paid_amount, 1000);
  assert.equal(p1.body.data.paid_at, null);

  // Reject invalid or overpaying amounts
  assert.equal((await api(`/receivables/${ids.c}/pay`, { method: 'PATCH', body: { amount: '-50' } })).status, 400);
  assert.equal((await api(`/receivables/${ids.c}/pay`, { method: 'PATCH', body: { amount: '0' } })).status, 400);
  assert.equal((await api(`/receivables/${ids.c}/pay`, { method: 'PATCH', body: { amount: '2000.01' } })).status, 400);

  // Dashboard reflects partial payment in both outstanding and collected
  assert.deepEqual(await stats(), {
    total_outstanding: 4750.75, unpaid_count: 3, paid_count: 1, total_collected: 2500,
  });

  // Pay remaining 2000 -> marks as paid with timestamp
  const p2 = await api(`/receivables/${ids.c}/pay`, { method: 'PATCH', body: { amount: '2000' } });
  assert.equal(p2.status, 200);
  assert.equal(p2.body.data.status, 'paid');
  assert.equal(p2.body.data.paid_amount, 3000);
  assert.ok(p2.body.data.paid_at);
});

test('prevents duplicate payment actions (sequential and concurrent)', async () => {
  const again = await api(`/receivables/${ids.b}/pay`, { method: 'PATCH' });
  assert.equal(again.status, 409);

  const results = await Promise.all(
    Array.from({ length: 5 }, () => api(`/receivables/${ids.d}/pay`, { method: 'PATCH' })),
  );
  const codes = results.map((x) => x.status).sort();
  assert.deepEqual(codes, [200, 409, 409, 409, 409]);
});

test('pay endpoint validates id', async () => {
  assert.equal((await api('/receivables/not-a-uuid/pay', { method: 'PATCH' })).status, 400);
  assert.equal((await api('/receivables/8f14e45f-ceea-4e7a-9c4f-1a2b3c4d5e6f/pay', { method: 'PATCH' })).status, 404);
});

test('dashboard totals reflect payments', async () => {
  assert.deepEqual(await stats(), {
    total_outstanding: 2000.5, unpaid_count: 1, paid_count: 3, total_collected: 5250.25,
  });
});

test('search by name, phone and filter by status, newest first', async () => {
  const byPhone = (await api('/receivables?search=0711234')).body.data;
  assert.equal(byPhone.length, 0);
  const byPhone2 = (await api('/receivables?search=%2B9471')).body.data;
  assert.equal(byPhone2.length, 1);
  assert.equal(byPhone2[0].customer_name, 'Kamal Perera');
  const byPhone3 = (await api('/receivables?search=123%204567')).body.data;
  assert.equal(byPhone3.length, 1);

  const byName = (await api('/receivables?search=kamal')).body.data;
  assert.equal(byName.length, 1);

  const unpaid = (await api('/receivables?status=unpaid')).body.data;
  assert.equal(unpaid.length, 1);
  assert.ok(unpaid.every((x) => x.status === 'unpaid'));

  const paid = (await api('/receivables?status=paid')).body.data;
  assert.equal(paid.length, 3);
  assert.ok(paid.every((x) => x.status === 'paid'));

  const combo = (await api('/receivables?status=paid&search=mohamed')).body.data;
  assert.equal(combo.length, 2);

  const all = (await api('/receivables?status=all')).body.data;
  assert.equal(all.length, 4);
  for (let i = 1; i < all.length; i++) {
    assert.ok(new Date(all[i - 1].created_at) >= new Date(all[i].created_at));
  }

  // LIKE wildcards are treated literally
  assert.equal((await api('/receivables?search=%25')).body.data.length, 0);
  assert.equal((await api('/receivables?status=bogus')).status, 400);
});

test('CORS allows configured origin only', async () => {
  const ok = await fetch(`${base}/dashboard/stats`, { headers: { Origin: 'http://allowed.test' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'http://allowed.test');
  const bad = await fetch(`${base}/dashboard/stats`, { headers: { Origin: 'http://evil.test' } });
  assert.equal(bad.status, 403);
});

test('unknown endpoints return 404 JSON', async () => {
  const r = await api('/nope');
  assert.equal(r.status, 404);
});

test('auth and super admin subscription management', async () => {
  // Unauthenticated requests are rejected
  assert.equal((await api('/receivables', { token: null })).status, 401);
  assert.equal((await api('/auth/login', { token: null, method: 'POST', body: { username: 'admin', password: 'wrong' } })).status, 401);

  // Admin cannot manage subscriptions
  assert.equal((await api('/subscription')).status, 403);

  // Super Admin can suspend access -> Admin is blocked with 403 SUBSCRIPTION_EXPIRED
  const sus = await api('/subscription', { token: superToken, method: 'PATCH', body: { action: 'suspend' } });
  assert.equal(sus.status, 200);
  assert.equal(sus.body.data.effective_status, 'suspended');

  const blocked = await api('/receivables');
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'SUBSCRIPTION_EXPIRED');

  // Super Admin allows 30 days -> Admin regains access
  const allow = await api('/subscription', { token: superToken, method: 'PATCH', body: { action: 'allow_days', days: 30 } });
  assert.equal(allow.status, 200);
  assert.equal(allow.body.data.effective_status, 'active');
  assert.equal(allow.body.data.days_remaining, 30);

  const ext = await api('/subscription', { token: superToken, method: 'PATCH', body: { action: 'extend_days', days: 15 } });
  assert.equal(ext.status, 200);
  assert.equal(ext.body.data.days_remaining, 45);

  assert.equal((await api('/receivables')).status, 200);
});

test('deletes a single debt record', async () => {
  const created = await api('/receivables', {
    method: 'POST',
    body: { customer_name: 'Temp Delete', amount: '250' },
  });
  assert.equal(created.status, 201);

  const del = await api(`/receivables/${created.body.data.id}`, { method: 'DELETE' });
  assert.equal(del.status, 200);
  assert.equal(del.body.data.id, created.body.data.id);

  assert.equal((await api(`/receivables/${created.body.data.id}`, { method: 'DELETE' })).status, 404);
  assert.equal((await api('/receivables/not-a-uuid', { method: 'DELETE' })).status, 400);
});

test('merges credit bill into existing unpaid customer record when merge is true', async () => {
  const first = await api('/receivables', {
    method: 'POST',
    body: { customer_name: 'Riyas', amount: '1500', merge: true },
  });
  assert.equal(first.status, 201);

  const second = await api('/receivables', {
    method: 'POST',
    body: { customer_name: 'riyas', phone: '0771112222', amount: '2000', merge: true },
  });
  assert.equal(second.status, 200);
  assert.equal(second.body.data.id, first.body.data.id);
  assert.equal(second.body.data.amount, 3500);
  assert.equal(second.body.data.phone, '0771112222');

  await api(`/receivables/${first.body.data.id}`, { method: 'DELETE' });
});

test('saves, lists, filters, and deletes invoice history', async () => {
  const inv1 = await api('/invoices', {
    method: 'POST',
    body: {
      bill_no: 'INV-100001',
      payment_mode: 'cash',
      customer_name: 'Walk-in Customer',
      items: [{ description: 'Chicken', qty: 1.5, price: 2400, unit: 'kg' }],
      sub_total: 2400,
      discount: 0,
      grand_total: 2400,
      cash_paid: 2500,
      credit_amount: 0,
      previous_due: 0,
    },
  });
  assert.equal(inv1.status, 201);

  const inv2 = await api('/invoices', {
    method: 'POST',
    body: {
      bill_no: 'INV-100002',
      payment_mode: 'credit',
      customer_name: 'Riyas',
      phone: '0771234567',
      items: [{ description: 'Egg Large', qty: 12, price: 600, unit: 'qty' }],
      sub_total: 600,
      discount: 0,
      grand_total: 600,
      cash_paid: 0,
      credit_amount: 600,
      previous_due: 0,
    },
  });
  assert.equal(inv2.status, 201);

  const all = await api('/invoices');
  assert.equal(all.status, 200);
  assert.equal(all.body.data.length, 2);

  const creditOnly = await api('/invoices?mode=credit&search=riyas');
  assert.equal(creditOnly.body.data.length, 1);
  assert.equal(creditOnly.body.data[0].bill_no, 'INV-100002');

  assert.equal((await api(`/invoices/${inv1.body.data.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await api(`/invoices/${inv2.body.data.id}`, { method: 'DELETE' })).status, 200);
});
