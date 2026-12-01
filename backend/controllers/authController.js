const { db } = require('../config/db');
const { sendOtpEmail } = require('../config/mailer');
const {
  normalizeEmail,
  hashPassword,
  verifyPassword,
  createToken,
  generateOtp,
  hashOtp
} = require('../utils/crypto');

const OTP_TTL_MS = 10 * 60 * 1000;
const pendingSignupOtps = new Map();

const requestSignupOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password, fullName, phone, organization, role, usageIntent } = req.body;

    if (!email || !password || !fullName || !phone || !organization || !role || !usageIntent) {
      return res.status(400).json({ error: 'All signup fields are required' });
    }

    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    const existingUser = await db.findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    const otp = generateOtp();
    const otpHash = hashOtp(otp);

    pendingSignupOtps.set(email, {
      otpHash,
      passwordHash: hashPassword(password),
      profile: {
        fullName: String(fullName).trim(),
        phone: String(phone).trim(),
        organization: String(organization).trim(),
        role: String(role).trim(),
        usageIntent: String(usageIntent).trim()
      },
      expiresAt: Date.now() + OTP_TTL_MS
    });

    const mailResult = await sendOtpEmail(email, otp, 'Signup Verification');

    return res.status(200).json({
      message: 'Verification code sent to your email address.',
      expiresInMinutes: 10,
      devOtp: mailResult.devOtp
    });
  } catch (err) {
    console.error('Request signup OTP error:', err);
    res.status(500).json({ error: 'Failed to initiate signup verification' });
  }
};

const verifySignupOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '').trim();
    const pending = pendingSignupOtps.get(email);

    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and OTP are required' });
    }

    if (!pending || pending.expiresAt < Date.now()) {
      pendingSignupOtps.delete(email);
      return res.status(400).json({ error: 'OTP expired or not found. Please request a new code.' });
    }

    const otpHash = hashOtp(otp);
    if (otpHash !== pending.otpHash) {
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
        role: user.role
      }
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Internal server error during account creation' });
  }
};

const login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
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
        role: user.role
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
    const { fullName, phone, organization, role, usageIntent } = req.body;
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
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    if (newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters' });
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
