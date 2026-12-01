const express = require('express');
const router = express.Router();
const {
  createOrder,
  verifyPayment,
  markPaymentFailedOrCancelled,
  getPremiumStatus
} = require('../controllers/paymentController');
const { authenticate } = require('../middleware/auth');

router.post('/payments/create-order', authenticate, createOrder);
router.post('/payments/verify', authenticate, verifyPayment);
router.post('/payments/failed', authenticate, markPaymentFailedOrCancelled);
router.get('/payments/status', authenticate, getPremiumStatus);

module.exports = router;
