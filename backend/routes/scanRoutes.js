const express = require('express');
const router = express.Router();
const { authenticate, optionalAuthenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const {
  scanPosting,
  scanBatch,
  getScans,
  deleteScan,
  updateScanStatus,
  extractUrl,
  exportScans
} = require('../controllers/scanController');

const scanRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30 });
const extractRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 15 });

router.post('/scan', optionalAuthenticate, scanRateLimiter, scanPosting);
router.post('/scan-batch', authenticate, scanRateLimiter, scanBatch);
router.get('/scans', authenticate, getScans);
router.get('/scan/history', authenticate, getScans);
router.get('/scan/export', authenticate, exportScans);
router.get('/scans/export', authenticate, exportScans);
router.delete('/scans/:id', authenticate, deleteScan);
router.delete('/scan/:id', authenticate, deleteScan);
router.patch('/scans/:id/status', authenticate, updateScanStatus);
router.patch('/scan/:id/status', authenticate, updateScanStatus);
router.post('/extract-url', authenticate, extractRateLimiter, extractUrl);

module.exports = router;
