const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  requestSignupOtp,
  verifySignupOtp,
  login,
  getMe,
  updateProfile,
  changePassword
} = require('../controllers/authController');

router.post('/signup/request-otp', requestSignupOtp);
router.post('/signup/verify-otp', verifySignupOtp);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.put('/profile', authenticate, updateProfile);
router.put('/password', authenticate, changePassword);

module.exports = router;
