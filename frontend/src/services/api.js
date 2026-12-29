// Thin REST client for the receivables backend.
// All requests bypass HTTP caches; financial data is never stored client-side.

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'ck_auth_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore storage errors */
  }
}

export class ApiError extends Error {
  constructor(message, { status = 0, code, fields, data, offline = false } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.data = data;
    this.offline = offline;
  }
}

async function request(path, { method = 'GET', body, signal, auth = true } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('You are offline. Please check your internet connection.', { offline: true });
  }

  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getStoredToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      signal,
      cache: 'no-store',
      headers: Object.keys(headers).length ? headers : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. Please check your internet connection and try again.', {
      offline: true,
    });
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (!res.ok) {
    throw new ApiError(payload?.error || `Request failed (${res.status}).`, {
      status: res.status,
      code: payload?.code,
      fields: payload?.fields,
      data: payload?.data,
    });
  }
  return payload?.data;
}

export function login(username, password) {
  return request('/auth/login', { method: 'POST', body: { username, password }, auth: false });
}

export function getMe(signal) {
  return request('/auth/me', { signal });
}

export function getSubscription(signal) {
  return request('/subscription', { signal });
}

export function updateSubscription({ action, days, plan_name }) {
  return request('/subscription', { method: 'PATCH', body: { action, days, plan_name } });
}

export function getReceivables({ search = '', status = 'all' } = {}, signal) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (status && status !== 'all') params.set('status', status);
  const qs = params.toString();
  return request(`/receivables${qs ? `?${qs}` : ''}`, { signal });
}

export function createReceivable({ customer_name, phone, amount, merge = false }) {
  return request('/receivables', { method: 'POST', body: { customer_name, phone, amount, merge } });
}

export function markReceivablePaid(id, amount) {
  return request(`/receivables/${encodeURIComponent(id)}/pay`, {
    method: 'PATCH',
    body: amount !== undefined && amount !== null && amount !== '' ? { amount } : undefined,
  });
}

export function deleteReceivable(id) {
  return request(`/receivables/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getDashboardStats(signal) {
  return request('/dashboard/stats', { signal });
}

export function getInvoices({ search = '', mode = 'all' } = {}, signal) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (mode && mode !== 'all') params.set('mode', mode);
  const qs = params.toString();
  return request(`/invoices${qs ? `?${qs}` : ''}`, { signal });
}

export function createInvoice(payload) {
  return request('/invoices', { method: 'POST', body: payload });
}

export function deleteInvoice(id) {
  return request(`/invoices/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
