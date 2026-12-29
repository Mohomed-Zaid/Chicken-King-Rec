export class HttpError extends Error {
  constructor(status, message, fields, data) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.data = data;
  }
}

// Postgres error codes that indicate the database is unreachable/unavailable.
const CONNECTION_CODES = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT', 'EAI_AGAIN',
  '57P01', '57P02', '57P03', '53300', '08000', '08001', '08003', '08004', '08006',
]);

export function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Endpoint not found.' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    const body = { error: err.message };
    if (err.fields) body.fields = err.fields;
    if (err.data) body.data = err.data;
    return res.status(err.status).json(body);
  }

  // Malformed JSON body from express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large.' });
  }

  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }

  // Check-constraint / invalid-input violations from Postgres
  if (['23514', '22P02', '22003', '22001'].includes(err.code)) {
    return res.status(400).json({ error: 'Invalid data supplied.' });
  }

  const isConnection =
    CONNECTION_CODES.has(err.code) || /timeout|terminated|connect/i.test(err.message || '');

  // Log full details server-side only; never leak DB internals to clients.
  console.error('[error]', err.code || '', err.message);

  if (isConnection) {
    return res.status(503).json({ error: 'Database is temporarily unavailable. Please try again.' });
  }
  return res.status(500).json({ error: 'Something went wrong on the server.' });
}
