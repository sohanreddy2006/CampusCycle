const config = require('../config/config');

// MongoDB operators ($where, $ne, ...) and dotted paths must never arrive from request bodies.
const UNSAFE_KEY = /^\$|\./;

// Iterative so deeply nested JSON cannot overflow the call stack.
const stripUnsafeKeys = (root) => {
  if (!root || typeof root !== 'object') return;
  const stack = [root];

  while (stack.length > 0) {
    const value = stack.pop();
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === 'object') stack.push(item);
      }
      continue;
    }
    for (const key of Object.keys(value)) {
      if (UNSAFE_KEY.test(key)) {
        delete value[key];
        continue;
      }
      const child = value[key];
      if (child && typeof child === 'object') stack.push(child);
    }
  }
};

const sanitizeRequest = (req, res, next) => {
  if (!req.body || typeof req.body !== 'object') {
    req.body = {};
  } else {
    stripUnsafeKeys(req.body);
  }
  next();
};

const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (config.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  next();
};

const notFound = (req, res) => {
  res.status(404).json({ message: 'Route not found' });
};

module.exports = { securityHeaders, sanitizeRequest, notFound };
