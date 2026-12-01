const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  submitFeedback,
  getStats,
  getModelInfo
} = require('../controllers/statsController');

router.post('/feedback', authenticate, submitFeedback);
router.get('/stats', getStats);
router.get('/model-info', getModelInfo);

module.exports = router;
