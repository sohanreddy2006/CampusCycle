const config = require('../config/config');

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const candidate = Number(err.status || err.statusCode);
  let statusCode = Number.isInteger(candidate) && candidate >= 400 && candidate <= 599
    ? candidate
    : 500;
  let message = err.message || 'Something went wrong';

  if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload too large';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload';
  } else if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 404;
    message = 'Resource not found';
  } else if (err.code === 11000) {
    statusCode = 400;
    message = 'Duplicate field value entered';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((val) => val.message);
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Not authorized, token failed';
  }

  const isServerError = statusCode >= 500;
  if (isServerError) {
    console.error(`${req.method} ${req.originalUrl} failed:`, err);
    if (config.NODE_ENV === 'production') {
      message = 'Internal server error';
    }
  }

  const body = { message };
  if (config.NODE_ENV !== 'production' && err.stack) {
    body.stack = err.stack;
  }
  res.status(statusCode).json(body);
};

module.exports = errorHandler;
