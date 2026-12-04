const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { db, getDbMode } = require('../config/db');
const { runDailyBackup, listBackups } = require('../utils/backup');

const adminLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30 });

router.use(authenticate, requireAdmin, adminLimiter);

router.get('/admin/overview', async (req, res) => {
  try {
    const stats = await db.getStats();
    res.json({
      status: 'ok',
      dbMode: getDbMode(),
      environment: process.env.NODE_ENV || 'development',
      stats
    });
  } catch (err) {
    console.error('[ADMIN OVERVIEW ERROR]:', err);
    res.status(500).json({ error: 'Failed to retrieve admin overview' });
  }
});

router.get('/admin/backups', (req, res) => {
  try {
    res.json({ backups: listBackups() });
  } catch (err) {
    console.error('[ADMIN BACKUPS LIST ERROR]:', err);
    res.status(500).json({ error: 'Failed to list backups' });
  }
});

router.post('/admin/backup', async (req, res) => {
  try {
    const result = await runDailyBackup({ force: true });
    res.json({ message: 'Backup completed', ...result });
  } catch (err) {
    console.error('[ADMIN BACKUP ERROR]:', err);
    res.status(500).json({ error: 'Failed to run database backup' });
  }
});

module.exports = router;
