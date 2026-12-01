const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const DEFAULT_JWT_SECRET = 'jobverify-secure-jwt-secret-key-prod-2026';
const JWT_SECRET = process.env.JWT_SECRET || DEFAULT_JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET === DEFAULT_JWT_SECRET)) {
  console.warn('[SECURITY WARNING] JWT_SECRET is using a default value in production. Set a strong JWT_SECRET in your environment.');
}

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedPassword) => {
  if (!storedPassword) return false;
  if (!storedPassword.includes(':')) {
    return password === storedPassword; // fallback for plain legacy
  }
  const [salt, originalHash] = storedPassword.split(':');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return hash === originalHash;
};

const createToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      fullName: user.full_name || user.fullName,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const hashOtp = (otp) => {
  return crypto.createHash('sha256').update(otp).digest('hex');
};

module.exports = {
  JWT_SECRET,
  normalizeEmail,
  hashPassword,
  verifyPassword,
  createToken,
  generateOtp,
  hashOtp
};
