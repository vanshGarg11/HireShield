const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const {
  submitFeedback,
  getStats,
  getModelInfo
} = require('../controllers/statsController');

const feedbackLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 20 });

router.post('/feedback', authenticate, feedbackLimiter, submitFeedback);
router.get('/stats', authenticate, requireAdmin, getStats);
router.get('/model-info', getModelInfo);

module.exports = router;
