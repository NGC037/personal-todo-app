const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const auth = require('../middleware/auth');
const { createAuthRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.post('/register', createAuthRateLimiter(), register);
router.post('/login', createAuthRateLimiter(), login);
router.get('/me', auth, getMe);

module.exports = router;
