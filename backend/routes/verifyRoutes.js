const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const {
  verifyCompany,
  analyzeDomain
} = require('../controllers/verifyController');

const verifyRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 20 });

router.post('/verify-company', authenticate, verifyRateLimiter, verifyCompany);
router.post('/analyze-domain', authenticate, verifyRateLimiter, analyzeDomain);

module.exports = router;
