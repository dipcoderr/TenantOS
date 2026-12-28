export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
}

export function errorHandler(err, req, res, _next) {
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return res.status(409).json({
      error: `Duplicate value for field(s): ${fields.join(', ') || 'unique field'}.`,
      code: 'DUPLICATE_KEY',
    });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      error: messages.join('; ') || 'Validation error.',
      code: 'VALIDATION_ERROR',
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid identifier for "${err.path}".`,
      code: 'INVALID_ID',
    });
  }

  console.error('[TenantOS Error]', err);
  const status = err.statusCode || 500;
  return res.status(status).json({
    error: status === 500 ? 'Internal server error.' : err.message,
    code: err.code || 'INTERNAL_ERROR',
  });
}
