const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  verifyCompany,
  analyzeDomain
} = require('../controllers/verifyController');

router.post('/verify-company', authenticate, verifyCompany);
router.post('/analyze-domain', authenticate, analyzeDomain);

module.exports = router;
