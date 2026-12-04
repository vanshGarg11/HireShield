const express = require('express');
const router = express.Router();
const {
  createOrder,
  verifyPayment,
  markPaymentFailedOrCancelled,
  getPremiumStatus
} = require('../controllers/paymentController');
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');

const paymentRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 15 });

router.post('/payments/create-order', authenticate, paymentRateLimiter, createOrder);
router.post('/payments/verify', authenticate, paymentRateLimiter, verifyPayment);
router.post('/payments/failed', authenticate, paymentRateLimiter, markPaymentFailedOrCancelled);
router.get('/payments/status', authenticate, getPremiumStatus);

module.exports = router;
