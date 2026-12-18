const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 128;

function sendError(res, statusCode, message) {
  return res.status(statusCode).json({
    success: false,
    message,
  });
}

function validateName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    return { valid: false, message: 'Name is required' };
  }
  const trimmed = name.trim();
  if (trimmed.length > MAX_NAME_LENGTH) {
    return {
      valid: false,
      message: `Name must not exceed ${MAX_NAME_LENGTH} characters`,
    };
  }
  return { valid: true, value: trimmed };
}

function validateEmail(email) {
  if (typeof email !== 'string' || !email.trim()) {
    return { valid: false, message: 'Email is required' };
  }
  const normalized = email.trim().toLowerCase();
  if (normalized.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(normalized)) {
    return { valid: false, message: 'Please provide a valid email address' };
  }
  return { valid: true, value: normalized };
}

function validatePassword(password, label = 'Password') {
  if (typeof password !== 'string' || !password) {
    return { valid: false, message: `${label} is required` };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      message: `${label} must be at least ${MIN_PASSWORD_LENGTH} characters long`,
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      message: `${label} must not exceed ${MAX_PASSWORD_LENGTH} characters`,
    };
  }
  return { valid: true, value: password };
}

module.exports = {
  EMAIL_REGEX,
  MAX_PASSWORD_LENGTH,
  sendError,
  validateName,
  validateEmail,
  validatePassword,
};
