/**
 * Recursively removes MongoDB operators ($-prefixed keys and keys containing dots)
 * in place so Express 5 read-only req.query getters are safely sanitized.
 */
const sanitizeObjectInPlace = (obj) => {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      sanitizeObjectInPlace(obj[i]);
    }
    return;
  }
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
      continue;
    }
    sanitizeObjectInPlace(obj[key]);
  }
};

export const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object') sanitizeObjectInPlace(req.body);
  if (req.params && typeof req.params === 'object') sanitizeObjectInPlace(req.params);
  if (req.query && typeof req.query === 'object') sanitizeObjectInPlace(req.query);
  next();
};

export const notFound = (req, res, next) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  // Multer file upload errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'File size exceeds the allowed limit (max 5 MB for images, 10 MB for spreadsheets).' });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ message: err.message });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'record';
    return res.status(409).json({
      message: `Duplicate ${field} detected. This value already exists in the system.`,
    });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: messages.join(', ') });
  }

  // Invalid ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid identifier format for ${err.path}` });
  }

  const statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  res.status(statusCode).json({
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
  });
};
