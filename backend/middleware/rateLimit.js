const { rateLimit } = require('express-rate-limit');

function createJsonRateLimiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });
}

/**
 * Rate limiter for authentication endpoints (login and register).
 */
function createAuthRateLimiter() {
  return createJsonRateLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: 'Too many authentication attempts. Please try again later.',
  });
}

/**
 * Rate limiter for task endpoints.
 */
function createTaskRateLimiter() {
  return createJsonRateLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    message: 'Too many task requests. Please try again later.',
  });
}

module.exports = { createAuthRateLimiter, createTaskRateLimiter };
