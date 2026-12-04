const fs = require('fs');
const path = require('path');
const { db } = require('../config/db');

const BACKUP_DIR = path.join(__dirname, '..', 'backups');
const RETENTION_DAYS = Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS || 14));
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const ensureBackupDir = () => {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  }
};

const getTodayStamp = () => new Date().toISOString().slice(0, 10);

const pruneOldBackups = () => {
  ensureBackupDir();
  const cutoff = Date.now() - RETENTION_DAYS * ONE_DAY_MS;
  for (const name of fs.readdirSync(BACKUP_DIR)) {
    if (!name.startsWith('backup-') || !name.endsWith('.json')) continue;
    const fullPath = path.join(BACKUP_DIR, name);
    try {
      const stat = fs.statSync(fullPath);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(fullPath);
      }
    } catch {
      // Ignore transient file stat errors
    }
  }
};

const runDailyBackup = async ({ force = false } = {}) => {
  ensureBackupDir();
  const stamp = getTodayStamp();
  const fileName = `backup-${stamp}.json`;
  const targetPath = path.join(BACKUP_DIR, fileName);

  if (!force && fs.existsSync(targetPath)) {
    return { skipped: true, fileName, reason: 'Daily backup already exists' };
  }

  const snapshot = await db.exportSnapshot();
  fs.writeFileSync(targetPath, JSON.stringify(snapshot, null, 2), { encoding: 'utf8', mode: 0o600 });
  pruneOldBackups();

  console.log(`[BACKUP] Database snapshot saved to backups/${fileName} (${snapshot.mode})`);
  return { skipped: false, fileName, mode: snapshot.mode, exportedAt: snapshot.exportedAt };
};

const listBackups = () => {
  ensureBackupDir();
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((n) => n.startsWith('backup-') && n.endsWith('.json'))
    .sort()
    .reverse()
    .map((fileName) => {
      const stat = fs.statSync(path.join(BACKUP_DIR, fileName));
      return {
        fileName,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString()
      };
    });
};

const startBackupScheduler = () => {
  runDailyBackup({ force: false }).catch((err) => {
    console.error('[BACKUP] Startup backup check failed:', err.message);
  });

  const timer = setInterval(() => {
    runDailyBackup({ force: false }).catch((err) => {
      console.error('[BACKUP] Scheduled daily backup failed:', err.message);
    });
  }, ONE_DAY_MS);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  return timer;
};

module.exports = {
  runDailyBackup,
  listBackups,
  startBackupScheduler
};
