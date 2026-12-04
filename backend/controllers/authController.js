const { db } = require('../config/db');
const { sendOtpEmail } = require('../config/mailer');
const {
  normalizeEmail,
  hashPassword,
  verifyPassword,
  createToken,
  generateOtp,
  hashOtp,
  verifyOtpHash
} = require('../utils/crypto');
const { isValidEmail, validatePassword, cleanString } = require('../utils/validate');

const OTP_TTL_MS = Math.max(1, Number(process.env.OTP_TTL_MINUTES || 10)) * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const MAX_PENDING_OTPS = 5000;
const pendingSignupOtps = new Map();

const requestSignupOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const { password, fullName, phone, organization, role, usageIntent } = req.body || {};

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }

    const cleanFullName = cleanString(fullName, 120);
    const cleanPhone = cleanString(phone, 30);
    const cleanOrg = cleanString(organization, 120);
    const cleanRole = cleanString(role, 80);
    const cleanIntent = cleanString(usageIntent, 120);

    if (!password || !cleanFullName || !cleanPhone || !cleanOrg || !cleanRole || !cleanIntent) {
      return res.status(400).json({ error: 'All signup fields are required' });
    }

    const pwError = validatePassword(password);
    if (pwError) {
      return res.status(400).json({ error: pwError });
    }

    const existingUser = await db.findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Evict expired entries if map grows large
    if (pendingSignupOtps.size >= MAX_PENDING_OTPS) {
      const now = Date.now();
      for (const [k, v] of pendingSignupOtps.entries()) {
        if (v.expiresAt < now) pendingSignupOtps.delete(k);
      }
      if (pendingSignupOtps.size >= MAX_PENDING_OTPS) {
        const oldestKey = pendingSignupOtps.keys().next().value;
        if (oldestKey) pendingSignupOtps.delete(oldestKey);
      }
    }

    const otp = generateOtp();
    const otpHash = hashOtp(otp);

    pendingSignupOtps.set(email, {
      otpHash,
      attempts: 0,
      passwordHash: hashPassword(password),
      profile: {
        fullName: cleanFullName,
        phone: cleanPhone,
        organization: cleanOrg,
        role: cleanRole,
        usageIntent: cleanIntent
      },
      expiresAt: Date.now() + OTP_TTL_MS
    });

    const mailResult = await sendOtpEmail(email, otp, 'Signup Verification');

    if (!mailResult.sent && process.env.NODE_ENV === 'production') {
      pendingSignupOtps.delete(email);
      return res.status(503).json({
        error: 'Unable to send verification email right now. Please try again in a moment.'
      });
    }

    return res.status(200).json({
      message: mailResult.sent
        ? 'Verification code sent to your email address.'
        : 'Verification code generated (local dev mode).',
      expiresInMinutes: Math.round(OTP_TTL_MS / 60000),
      ...(process.env.NODE_ENV !== 'production' && mailResult.devOtp ? { devOtp: mailResult.devOtp } : {})
    });
  } catch (err) {
    console.error('Request signup OTP error:', err);
    res.status(500).json({ error: 'Failed to initiate signup verification' });
  }
};

const verifySignupOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = cleanString(req.body?.otp, 12);
    const pending = pendingSignupOtps.get(email);

    if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Valid email and 6-digit OTP are required' });
    }

    if (!pending || pending.expiresAt < Date.now()) {
      pendingSignupOtps.delete(email);
      return res.status(400).json({ error: 'OTP expired or not found. Please request a new code.' });
    }

    if (!verifyOtpHash(otp, pending.otpHash)) {
      pending.attempts = (pending.attempts || 0) + 1;
      if (pending.attempts >= MAX_OTP_ATTEMPTS) {
        pendingSignupOtps.delete(email);
        return res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new code.' });
      }
      return res.status(400).json({ error: 'Invalid OTP code' });
    }

    const user = await db.createUser({
      email,
      passwordHash: pending.passwordHash,
      fullName: pending.profile.fullName,
      phone: pending.profile.phone,
      organization: pending.profile.organization,
      role: pending.profile.role,
      usageIntent: pending.profile.usageIntent
    });

    const token = createToken(user);
    pendingSignupOtps.delete(email);

    res.status(201).json({
      message: 'Email verified and account created successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        organization: user.organization,
        role: user.role,
        isAdmin: Boolean(user.is_admin)
      }
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Internal server error during account creation' });
  }
};

const login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Valid email and password required' });
    }

    const user = await db.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const storedPassword = user.password_hash || user.password;
    if (!verifyPassword(password, storedPassword)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = createToken(user);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        organization: user.organization,
        role: user.role,
        isAdmin: Boolean(user.is_admin)
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const normalizeUser = (user) => ({
  id: user.id,
  email: user.email,
  fullName: user.full_name || user.fullName || '',
  full_name: user.full_name || user.fullName || '',
  phone: user.phone || '',
  organization: user.organization || '',
  role: user.role || '',
  usage_intent: user.usage_intent || '',
  isAdmin: Boolean(user.is_admin),
  created_at: user.created_at || ''
});

const getMe = async (req, res) => {
  try {
    const user = await db.findUserById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(normalizeUser(user));
  } catch (err) {
    console.error('Fetch profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const body = req.body || {};
    const fullName = body.fullName !== undefined ? cleanString(body.fullName, 120) : undefined;
    const phone = body.phone !== undefined ? cleanString(body.phone, 30) : undefined;
    const organization = body.organization !== undefined ? cleanString(body.organization, 120) : undefined;
    const role = body.role !== undefined ? cleanString(body.role, 80) : undefined;
    const usageIntent = body.usageIntent !== undefined ? cleanString(body.usageIntent, 120) : undefined;

    const updatedUser = await db.updateUserProfile(req.user.userId, {
      fullName,
      phone,
      organization,
      role,
      usageIntent
    });
    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'Profile updated successfully', user: normalizeUser(updatedUser) });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string' || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    const pwError = validatePassword(newPassword);
    if (pwError) {
      return res.status(400).json({ error: pwError });
    }

    const user = await db.findUserByEmail(req.user.email);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const storedPassword = user.password_hash || user.password;
    if (!verifyPassword(currentPassword, storedPassword)) {
      return res.status(401).json({ error: 'Incorrect current password' });
    }

    const newHash = hashPassword(newPassword);
    await db.updateUserPassword(req.user.userId, newHash);

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    console.error('Update password error:', err);
    res.status(500).json({ error: 'Failed to change password' });
  }
};

module.exports = {
  requestSignupOtp,
  verifySignupOtp,
  login,
  getMe,
  updateProfile,
  changePassword
};
