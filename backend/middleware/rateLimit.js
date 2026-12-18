const { rateLimit } = require('express-rate-limit');

/**
 * Create a rate limiter for authentication endpoints (login and register).
 */
function createAuthRateLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: 'Too many authentication attempts. Please try again later.',
      });
    },
  });
}

module.exports = { createAuthRateLimiter };
