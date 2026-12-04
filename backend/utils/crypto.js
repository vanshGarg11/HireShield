const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const isProd = process.env.NODE_ENV === 'production';
const configuredSecret = (process.env.JWT_SECRET || '').trim();

if (isProd && (!configuredSecret || configuredSecret.length < 32 || /change-in-production|super-secret/i.test(configuredSecret))) {
  throw new Error('[SECURITY FATAL] A strong JWT_SECRET (>= 32 characters) must be set in production.');
}

// In non-production, generate an ephemeral per-process secret if none is configured (never a hardcoded string)
const JWT_SECRET = configuredSecret || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedPassword) => {
  if (!storedPassword || typeof storedPassword !== 'string' || !storedPassword.includes(':')) {
    return false;
  }
  const [salt, originalHash] = storedPassword.split(':');
  if (!salt || !originalHash) return false;
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  const originalBuf = Buffer.from(originalHash, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
};

const createToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      fullName: user.full_name || user.fullName,
      role: user.role,
      isAdmin: Boolean(user.is_admin)
    },
    JWT_SECRET,
    { algorithm: 'HS256', expiresIn: JWT_EXPIRES_IN }
  );
};

const verifyToken = (token) => {
  return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
};

const generateOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

const hashOtp = (otp) => {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
};

const verifyOtpHash = (otp, expectedHash) => {
  if (!otp || !expectedHash) return false;
  const candidateBuf = Buffer.from(hashOtp(otp), 'hex');
  const expectedBuf = Buffer.from(String(expectedHash), 'hex');
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
};

module.exports = {
  JWT_SECRET,
  normalizeEmail,
  hashPassword,
  verifyPassword,
  createToken,
  verifyToken,
  generateOtp,
  hashOtp,
  verifyOtpHash
};
