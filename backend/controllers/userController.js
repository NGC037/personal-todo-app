const User = require('../models/User');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sendError(res, statusCode, message) {
  return res.status(statusCode).json({
    success: false,
    message,
  });
}

/**
 * Return the authenticated user's profile.
 */
function getProfile(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toJSON ? req.user.toJSON() : req.user,
  });
}

/**
 * Update the authenticated user's name and/or email.
 */
async function updateProfile(req, res, next) {
  try {
    const { name, email } = req.body || {};
    const hasName = Object.prototype.hasOwnProperty.call(req.body || {}, 'name');
    const hasEmail = Object.prototype.hasOwnProperty.call(req.body || {}, 'email');

    if (!hasName && !hasEmail) {
      return sendError(res, 400, 'Please provide name or email to update');
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 404, 'User not found');
    }

    if (hasName) {
      if (typeof name !== 'string' || !name.trim()) {
        return sendError(res, 400, 'Name is required');
      }
      user.name = name.trim();
    }

    if (hasEmail) {
      if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        return sendError(res, 400, 'Please provide a valid email address');
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existingUser = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: req.user._id },
      });

      if (existingUser) {
        return sendError(res, 409, 'Email is already in use by another account');
      }

      user.email = normalizedEmail;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Change the authenticated user's password after verifying the current password.
 */
async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (
      typeof currentPassword !== 'string' ||
      !currentPassword ||
      typeof newPassword !== 'string' ||
      !newPassword
    ) {
      return sendError(res, 400, 'Current password and new password are required');
    }

    if (newPassword.length < 6) {
      return sendError(res, 400, 'New password must be at least 6 characters long');
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return sendError(res, 404, 'User not found');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return sendError(res, 400, 'Current password is incorrect');
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
};
