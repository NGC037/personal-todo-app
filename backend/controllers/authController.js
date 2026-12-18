const jwt = require('jsonwebtoken');
const User = require('../models/User');
const {
  MAX_PASSWORD_LENGTH,
  sendError,
  validateEmail,
  validateName,
  validatePassword,
} = require('../utils/validation');

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

/**
 * Register a new user account and return a signed JWT.
 */
async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};

    const nameCheck = validateName(name);
    if (!nameCheck.valid) {
      return sendError(res, 400, nameCheck.message);
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return sendError(res, 400, emailCheck.message);
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return sendError(res, 400, passwordCheck.message);
    }

    const existingUser = await User.findOne({ email: emailCheck.value });
    if (existingUser) {
      return sendError(res, 409, 'An account with this email already exists');
    }

    const user = await User.create({
      name: nameCheck.value,
      email: emailCheck.value,
      password: passwordCheck.value,
    });

    const token = signToken(user._id);
    return res.status(201).json({
      success: true,
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Authenticate an existing user and return a signed JWT.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      return sendError(res, 400, 'Valid email and password are required');
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return sendError(res, 400, emailCheck.message);
    }

    const user = await User.findOne({ email: emailCheck.value }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return sendError(res, 401, 'Invalid email or password');
    }

    const token = signToken(user._id);
    return res.status(200).json({
      success: true,
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Return the currently authenticated user.
 */
function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toJSON ? req.user.toJSON() : req.user,
  });
}

module.exports = { register, login, getMe };
