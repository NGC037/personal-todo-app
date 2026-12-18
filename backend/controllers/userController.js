const User = require('../models/User');
const Task = require('../models/Task');
const {
  MAX_PASSWORD_LENGTH,
  sendError,
  validateEmail,
  validateName,
  validatePassword,
} = require('../utils/validation');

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
    const body = req.body || {};
    const { name, email } = body;
    const hasName = Object.prototype.hasOwnProperty.call(body, 'name');
    const hasEmail = Object.prototype.hasOwnProperty.call(body, 'email');

    if (!hasName && !hasEmail) {
      return sendError(res, 400, 'Please provide name or email to update');
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 404, 'User not found');
    }

    if (hasName) {
      const nameCheck = validateName(name);
      if (!nameCheck.valid) {
        return sendError(res, 400, nameCheck.message);
      }
      user.name = nameCheck.value;
    }

    if (hasEmail) {
      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) {
        return sendError(res, 400, emailCheck.message);
      }

      const existingUser = await User.findOne({
        email: emailCheck.value,
        _id: { $ne: req.user._id },
      });

      if (existingUser) {
        return sendError(res, 409, 'Email is already in use by another account');
      }

      user.email = emailCheck.value;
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
      currentPassword.length > MAX_PASSWORD_LENGTH
    ) {
      return sendError(res, 400, 'Valid current password is required');
    }

    const newPasswordCheck = validatePassword(newPassword, 'New password');
    if (!newPasswordCheck.valid) {
      return sendError(res, 400, newPasswordCheck.message);
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return sendError(res, 404, 'User not found');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return sendError(res, 400, 'Current password is incorrect');
    }

    user.password = newPasswordCheck.value;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Permanently delete the authenticated user's account and all of their tasks.
 */
async function deleteAccount(req, res, next) {
  try {
    const { password } = req.body || {};

    if (
      typeof password !== 'string' ||
      !password ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      return sendError(res, 400, 'Valid password is required to delete your account');
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return sendError(res, 404, 'User not found');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 400, 'Password is incorrect');
    }

    await Task.deleteMany({ user: req.user._id });
    await User.deleteOne({ _id: req.user._id });

    return res.status(200).json({
      success: true,
      message: 'Account and all associated tasks deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  deleteAccount,
};
