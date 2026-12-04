const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { normalizeEmail } = require('../utils/crypto');
const {
  requestSignupOtp,
  verifySignupOtp,
  login,
  getMe,
  updateProfile,
  changePassword
} = require('../controllers/authController');

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many login attempts. Please wait 15 minutes and try again.',
  keyGenerator: (req) => `login:${req.ip || 'unknown'}:${normalizeEmail(req.body?.email)}`
});

const otpRequestLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many verification code requests. Please wait 15 minutes and try again.'
});

const otpVerifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many OTP verification attempts. Please wait 15 minutes and try again.',
  keyGenerator: (req) => `otp:${req.ip || 'unknown'}:${normalizeEmail(req.body?.email)}`
});

const passwordChangeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many password change attempts. Please try again later.'
});

router.post('/signup/request-otp', otpRequestLimiter, requestSignupOtp);
router.post('/signup/verify-otp', otpVerifyLimiter, verifySignupOtp);
router.post('/login', loginLimiter, login);
router.get('/me', authenticate, getMe);
router.put('/profile', authenticate, updateProfile);
router.put('/password', authenticate, passwordChangeLimiter, changePassword);

module.exports = router;
