const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// Ensure data directory and fallback db.json exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const loadFileDb = () => {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.warn('[DB] Could not parse db.json, re-initializing fallback:', err.message);
  }
  const defaultDb = {
    users: [],
    scans: [],
    feedback: [],
    nextUserId: 1,
    nextScanId: 1,
    nextFeedbackId: 1
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(defaultDb, null, 2), 'utf8');
  return defaultDb;
};

const saveFileDb = (dbState) => {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(dbState, null, 2), { encoding: 'utf8', mode: 0o600 });
  } catch (err) {
    console.error('[DB] Failed to save file DB:', err.message);
  }
};

let fileDb = loadFileDb();

// PostgreSQL Connection Pool (supports DATABASE_URL or discrete DB_* vars)
const isProd = process.env.NODE_ENV === 'production';
const useSsl =
  process.env.DB_SSL === 'true' ||
  (Boolean(process.env.DATABASE_URL) &&
    !/localhost|127\.0\.0\.1|@db:/i.test(process.env.DATABASE_URL));
const sslRejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false';

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: sslRejectUnauthorized } : false,
      connectionTimeoutMillis: 15000
    })
  : new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'fake_job_detection',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || (isProd ? undefined : 'password'),
      ssl: useSsl ? { rejectUnauthorized: sslRejectUnauthorized } : false,
      connectionTimeoutMillis: 3000
    });

let isPgConnected = false;
const getDbMode = () => (isPgConnected ? 'postgresql' : 'file-fallback');

const initDb = async () => {
  try {
    const client = await pool.connect();
    isPgConnected = true;
    console.log('[DB] PostgreSQL connected successfully.');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(255),
        phone VARCHAR(50),
        organization VARCHAR(255),
        role VARCHAR(100),
        usage_intent VARCHAR(255),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS scans (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        input_text TEXT NOT NULL,
        input_type VARCHAR(50) DEFAULT 'text',
        verdict VARCHAR(50) NOT NULL,
        confidence_score NUMERIC(5, 2),
        red_flags JSONB,
        shap_explanation JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS feedback (
        id SERIAL PRIMARY KEY,
        scan_id INTEGER REFERENCES scans(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        was_correct BOOLEAN NOT NULL,
        comment TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_premium BOOLEAN DEFAULT FALSE;`);
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;`);

    await client.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        order_id VARCHAR(255) UNIQUE NOT NULL,
        payment_id VARCHAR(255),
        amount INTEGER NOT NULL,
        currency VARCHAR(10) DEFAULT 'INR',
        status VARCHAR(50) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS resumes (
        id SERIAL PRIMARY KEY,
        user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255) DEFAULT 'My Resume',
        template_id VARCHAR(64) DEFAULT 'clean_ats',
        accent_hex VARCHAR(16) DEFAULT '#1e3a5f',
        paper_size VARCHAR(16) DEFAULT 'A4',
        builder_data JSONB NOT NULL,
        resume_text TEXT DEFAULT '',
        job_text TEXT DEFAULT '',
        job_title VARCHAR(255) DEFAULT '',
        ats_score INTEGER,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`ALTER TABLE scans ADD COLUMN IF NOT EXISTS application_status VARCHAR(32) DEFAULT 'none';`);

    await client.query(`
      CREATE TABLE IF NOT EXISTS resume_profiles (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255) DEFAULT 'Untitled Resume',
        template_id VARCHAR(64) DEFAULT 'clean_ats',
        accent_hex VARCHAR(16) DEFAULT '#1e3a5f',
        paper_size VARCHAR(16) DEFAULT 'A4',
        builder_data JSONB NOT NULL,
        resume_text TEXT DEFAULT '',
        job_text TEXT DEFAULT '',
        job_title VARCHAR(255) DEFAULT '',
        ats_score INTEGER,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    client.release();
  } catch (err) {
    isPgConnected = false;
    if (process.env.DATABASE_URL) {
      console.warn('[DB] PostgreSQL connection failed:', err.message);
    }
    console.log('[DB] PostgreSQL server not detected locally. Operating seamlessly on persistent file storage (data/db.json).');
  }
};

// Hybrid Database Interface (Postgres-first, db.json fallback)
const db = {
  async findUserByEmail(email) {
    if (isPgConnected) {
      const res = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      return res.rows[0] || null;
    }
    return fileDb.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  },

  async findUserById(id) {
    if (isPgConnected) {
      const res = await pool.query(
        'SELECT id, email, full_name, phone, organization, role, usage_intent, is_admin, created_at FROM users WHERE id = $1',
        [id]
      );
      return res.rows[0] || null;
    }
    const user = fileDb.users.find((u) => u.id === Number(id));
    if (!user) return null;
    const { password_hash, ...safeUser } = user;
    return safeUser;
  },

  async isUserAdmin(id) {
    if (!id) return false;
    if (isPgConnected) {
      const res = await pool.query('SELECT is_admin FROM users WHERE id = $1', [id]);
      return Boolean(res.rows[0]?.is_admin);
    }
    const user = fileDb.users.find((u) => u.id === Number(id));
    return Boolean(user?.is_admin);
  },

  async createUser(userData) {
    if (isPgConnected) {
      const result = await pool.query(
        `INSERT INTO users (
          email, password_hash, full_name, phone, organization, role, usage_intent, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        RETURNING id, email, full_name, phone, organization, role, usage_intent, created_at`,
        [
          userData.email,
          userData.passwordHash,
          userData.fullName,
          userData.phone,
          userData.organization,
          userData.role,
          userData.usageIntent
        ]
      );
      return result.rows[0];
    }

    const newUser = {
      id: fileDb.nextUserId++,
      email: userData.email,
      password_hash: userData.passwordHash,
      full_name: userData.fullName,
      phone: userData.phone,
      organization: userData.organization,
      role: userData.role,
      usage_intent: userData.usageIntent,
      created_at: new Date().toISOString()
    };
    fileDb.users.push(newUser);
    saveFileDb(fileDb);
    return newUser;
  },

  async updateUserProfile(userId, { fullName, phone, organization, role, usageIntent }) {
    if (isPgConnected) {
      const result = await pool.query(
        `UPDATE users
         SET full_name = COALESCE($1, full_name),
             phone = COALESCE($2, phone),
             organization = COALESCE($3, organization),
             role = COALESCE($4, role),
             usage_intent = COALESCE($5, usage_intent)
         WHERE id = $6
         RETURNING id, email, full_name, phone, organization, role, usage_intent, created_at`,
        [fullName, phone, organization, role, usageIntent, userId]
      );
      return result.rows[0];
    }

    const user = fileDb.users.find((u) => u.id === Number(userId));
    if (!user) return null;
    if (fullName !== undefined) user.full_name = fullName;
    if (phone !== undefined) user.phone = phone;
    if (organization !== undefined) user.organization = organization;
    if (role !== undefined) user.role = role;
    if (usageIntent !== undefined) user.usage_intent = usageIntent;
    saveFileDb(fileDb);
    const { password_hash, ...safeUser } = user;
    return safeUser;
  },

  async updateUserPassword(userId, newPasswordHash) {
    if (isPgConnected) {
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newPasswordHash, userId]);
      return true;
    }
    const user = fileDb.users.find((u) => u.id === Number(userId));
    if (!user) return false;
    user.password_hash = newPasswordHash;
    saveFileDb(fileDb);
    return true;
  },

  async createScan(scanData) {
    if (isPgConnected) {
      const result = await pool.query(
        `INSERT INTO scans (user_id, input_text, input_type, verdict, confidence_score, red_flags, shap_explanation, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
         RETURNING *`,
        [
          scanData.userId,
          scanData.inputText,
          scanData.inputType,
          scanData.verdict,
          scanData.confidence,
          JSON.stringify(scanData.redFlags || []),
          JSON.stringify(scanData.shapExplanation || [])
        ]
      );
      return result.rows[0];
    }

    const newScan = {
      id: fileDb.nextScanId++,
      user_id: scanData.userId,
      input_text: scanData.inputText,
      input_type: scanData.inputType,
      verdict: scanData.verdict,
      confidence_score: scanData.confidence,
      red_flags: scanData.redFlags || [],
      shap_explanation: scanData.shapExplanation || [],
      created_at: new Date().toISOString()
    };
    fileDb.scans.push(newScan);
    saveFileDb(fileDb);
    return newScan;
  },

  async getScansByUserId(userId) {
    if (isPgConnected) {
      const result = await pool.query(
        'SELECT * FROM scans WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
        [userId]
      );
      return result.rows;
    }
    return fileDb.scans
      .filter((s) => s.user_id === Number(userId))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 50);
  },

  async deleteScan(scanId, userId) {
    if (isPgConnected) {
      const res = await pool.query('DELETE FROM scans WHERE id = $1 AND user_id = $2', [scanId, userId]);
      return res.rowCount > 0;
    }
    const idx = fileDb.scans.findIndex((s) => s.id === Number(scanId) && s.user_id === Number(userId));
    if (idx !== -1) {
      fileDb.scans.splice(idx, 1);
      saveFileDb(fileDb);
      return true;
    }
    return false;
  },

  async updateScanStatus(scanId, userId, applicationStatus) {
    const allowed = ['none', 'safe_to_apply', 'applied', 'reported_scam', 'avoided'];
    const cleanStatus = allowed.includes(applicationStatus) ? applicationStatus : 'none';
    if (isPgConnected) {
      const res = await pool.query(
        'UPDATE scans SET application_status = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
        [cleanStatus, scanId, userId]
      );
      return res.rows[0] || null;
    }
    const scan = fileDb.scans.find((s) => s.id === Number(scanId) && s.user_id === Number(userId));
    if (!scan) return null;
    scan.application_status = cleanStatus;
    saveFileDb(fileDb);
    return scan;
  },

  async createFeedback(feedbackData) {
    if (isPgConnected) {
      await pool.query(
        `INSERT INTO feedback (scan_id, user_id, was_correct, comment, created_at)
         VALUES ($1, $2, $3, $4, NOW())`,
        [feedbackData.scanId, feedbackData.userId, feedbackData.wasCorrect, feedbackData.comment]
      );
      return true;
    }
    const newFeedback = {
      id: fileDb.nextFeedbackId++,
      scan_id: feedbackData.scanId,
      user_id: feedbackData.userId,
      was_correct: feedbackData.wasCorrect,
      comment: feedbackData.comment,
      created_at: new Date().toISOString()
    };
    fileDb.feedback.push(newFeedback);
    saveFileDb(fileDb);
    return true;
  },

  async getStats() {
    if (isPgConnected) {
      const totalScans = await pool.query('SELECT COUNT(*) as count FROM scans');
      const ratioResult = await pool.query(`
        SELECT verdict, COUNT(*) as count 
        FROM scans 
        GROUP BY verdict
      `);
      const recentScans = await pool.query(
        'SELECT id, input_type, verdict, confidence_score, created_at FROM scans ORDER BY created_at DESC LIMIT 10'
      );
      const feedbackStats = await pool.query(`
        SELECT was_correct, COUNT(*) as count FROM feedback GROUP BY was_correct
      `);
      return {
        total_scans: parseInt(totalScans.rows[0]?.count || 0),
        verdict_breakdown: ratioResult.rows,
        recent_scans: recentScans.rows,
        feedback_summary: feedbackStats.rows
      };
    }

    const total = fileDb.scans.length;
    const verdicts = {};
    for (const scan of fileDb.scans) {
      verdicts[scan.verdict] = (verdicts[scan.verdict] || 0) + 1;
    }
    const verdict_breakdown = Object.entries(verdicts).map(([verdict, count]) => ({ verdict, count }));
    const recent_scans = fileDb.scans
      .slice(-10)
      .reverse()
      .map((s) => ({
        id: s.id,
        input_type: s.input_type,
        verdict: s.verdict,
        confidence_score: s.confidence_score,
        created_at: s.created_at
      }));

    const feedbackCounts = { true: 0, false: 0 };
    for (const fb of (fileDb.feedback || [])) {
      if (fb.was_correct) feedbackCounts.true += 1;
      else feedbackCounts.false += 1;
    }
    const feedback_summary = Object.entries(feedbackCounts)
      .filter(([, count]) => count > 0)
      .map(([was_correct, count]) => ({ was_correct: was_correct === 'true', count }));

    return {
      total_scans: total,
      verdict_breakdown,
      recent_scans,
      feedback_summary
    };
  },

  async createPayment({ userId, orderId, amount, currency = 'INR', status = 'created' }) {
    if (isPgConnected) {
      const res = await pool.query(
        `INSERT INTO payments (user_id, order_id, amount, currency, status)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (order_id) DO NOTHING
         RETURNING *`,
        [userId, orderId, amount, currency, status]
      );
      return res.rows[0] || null;
    }

    if (!Array.isArray(fileDb.payments)) fileDb.payments = [];
    const existing = fileDb.payments.find((p) => p.order_id === orderId);
    if (existing) return existing;

    const record = {
      id: (fileDb.nextPaymentId = (fileDb.nextPaymentId || 1) + 1) - 1,
      user_id: Number(userId),
      order_id: orderId,
      payment_id: null,
      amount,
      currency,
      status,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    fileDb.payments.push(record);
    saveFileDb(fileDb);
    return record;
  },

  async getPaymentByOrderId(orderId) {
    if (isPgConnected) {
      const res = await pool.query('SELECT * FROM payments WHERE order_id = $1', [orderId]);
      return res.rows[0] || null;
    }
    return (fileDb.payments || []).find((p) => p.order_id === orderId) || null;
  },

  async updatePaymentByOrderId(orderId, { paymentId, status }) {
    if (isPgConnected) {
      const res = await pool.query(
        `UPDATE payments
         SET payment_id = COALESCE($1, payment_id),
             status = $2,
             updated_at = NOW()
         WHERE order_id = $3
         RETURNING *`,
        [paymentId || null, status, orderId]
      );
      return res.rows[0] || null;
    }

    if (!Array.isArray(fileDb.payments)) fileDb.payments = [];
    const record = fileDb.payments.find((p) => p.order_id === orderId);
    if (!record) return null;
    if (paymentId) record.payment_id = paymentId;
    record.status = status;
    record.updated_at = new Date().toISOString();
    saveFileDb(fileDb);
    return record;
  },

  async grantUserPremium(userId) {
    if (isPgConnected) {
      await pool.query('UPDATE users SET is_premium = TRUE WHERE id = $1', [userId]);
      return true;
    }
    const user = fileDb.users.find((u) => u.id === Number(userId));
    if (user) {
      user.is_premium = true;
      saveFileDb(fileDb);
    }
    return true;
  },

  async getLatestPaymentByUserId(userId) {
    if (!userId) return null;
    if (isPgConnected) {
      const res = await pool.query(
        `SELECT order_id, payment_id, amount, currency, status, created_at, updated_at
         FROM payments WHERE user_id = $1 AND status IN ('paid', 'captured')
         ORDER BY updated_at DESC LIMIT 1`,
        [userId]
      );
      return res.rows[0] || null;
    }
    const matches = (fileDb.payments || [])
      .filter((p) => p.user_id === Number(userId) && (p.status === 'paid' || p.status === 'captured'))
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
    return matches[0] || null;
  },

  async isUserPremium(userId) {
    if (!userId) return false;
    if (isPgConnected) {
      const res = await pool.query('SELECT is_premium FROM users WHERE id = $1', [userId]);
      if (res.rows[0]?.is_premium) return true;
      const payRes = await pool.query(
        `SELECT id FROM payments WHERE user_id = $1 AND status IN ('paid', 'captured') LIMIT 1`,
        [userId]
      );
      return payRes.rows.length > 0;
    }
    const user = fileDb.users.find((u) => u.id === Number(userId));
    if (user?.is_premium) return true;
    return (fileDb.payments || []).some(
      (p) => p.user_id === Number(userId) && (p.status === 'paid' || p.status === 'captured')
    );
  },

  async getUserResume(userId) {
    if (!userId) return null;
    if (isPgConnected) {
      const res = await pool.query('SELECT * FROM resumes WHERE user_id = $1 LIMIT 1', [userId]);
      return res.rows[0] || null;
    }
    return (fileDb.resumes || []).find((r) => r.user_id === Number(userId)) || null;
  },

  async saveUserResume(userId, payload) {
    if (!userId) throw new Error('userId required');
    const now = new Date().toISOString();
    const {
      title = 'My Resume',
      templateId = 'clean_ats',
      accentHex = '#1e3a5f',
      paperSize = 'A4',
      builderData = {},
      resumeText = '',
      jobText = '',
      jobTitle = '',
      atsScore = null
    } = payload || {};

    if (isPgConnected) {
      const res = await pool.query(
        `INSERT INTO resumes (
          user_id, title, template_id, accent_hex, paper_size,
          builder_data, resume_text, job_text, job_title, ats_score, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
        ON CONFLICT (user_id) DO UPDATE SET
          title = EXCLUDED.title,
          template_id = EXCLUDED.template_id,
          accent_hex = EXCLUDED.accent_hex,
          paper_size = EXCLUDED.paper_size,
          builder_data = EXCLUDED.builder_data,
          resume_text = EXCLUDED.resume_text,
          job_text = EXCLUDED.job_text,
          job_title = EXCLUDED.job_title,
          ats_score = EXCLUDED.ats_score,
          updated_at = CURRENT_TIMESTAMP
        RETURNING *`,
        [
          userId,
          String(title).slice(0, 255),
          String(templateId).slice(0, 64),
          String(accentHex).slice(0, 16),
          String(paperSize).slice(0, 16),
          JSON.stringify(builderData),
          String(resumeText),
          String(jobText),
          String(jobTitle).slice(0, 255),
          atsScore !== null && atsScore !== undefined ? Number(atsScore) : null
        ]
      );
      return res.rows[0];
    }

    if (!fileDb.resumes) fileDb.resumes = [];
    const idx = fileDb.resumes.findIndex((r) => r.user_id === Number(userId));
    const record = {
      id: idx >= 0 ? fileDb.resumes[idx].id : fileDb.resumes.length + 1,
      user_id: Number(userId),
      title: String(title).slice(0, 255),
      template_id: String(templateId).slice(0, 64),
      accent_hex: String(accentHex).slice(0, 16),
      paper_size: String(paperSize).slice(0, 16),
      builder_data: builderData,
      resume_text: String(resumeText),
      job_text: String(jobText),
      job_title: String(jobTitle).slice(0, 255),
      ats_score: atsScore !== null && atsScore !== undefined ? Number(atsScore) : null,
      updated_at: now
    };
    if (idx >= 0) fileDb.resumes[idx] = record;
    else fileDb.resumes.push(record);
    saveFileDb(fileDb);
    return record;
  },

  async listUserResumeProfiles(userId) {
    if (!userId) return [];
    if (isPgConnected) {
      const res = await pool.query(
        'SELECT * FROM resume_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 20',
        [userId]
      );
      return res.rows;
    }
    return (fileDb.resumeProfiles || [])
      .filter((r) => r.user_id === Number(userId))
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      .slice(0, 20);
  },

  async saveUserResumeProfile(userId, payload) {
    if (!userId) throw new Error('userId required');
    const now = new Date().toISOString();
    const {
      id = null,
      title = 'Untitled Resume',
      templateId = 'clean_ats',
      accentHex = '#1e3a5f',
      paperSize = 'A4',
      builderData = {},
      resumeText = '',
      jobText = '',
      jobTitle = '',
      atsScore = null
    } = payload || {};

    if (isPgConnected) {
      if (id) {
        const updated = await pool.query(
          `UPDATE resume_profiles SET
            title = $1, template_id = $2, accent_hex = $3, paper_size = $4,
            builder_data = $5, resume_text = $6, job_text = $7, job_title = $8,
            ats_score = $9, updated_at = CURRENT_TIMESTAMP
           WHERE id = $10 AND user_id = $11
           RETURNING *`,
          [
            String(title).slice(0, 255),
            String(templateId).slice(0, 64),
            String(accentHex).slice(0, 16),
            String(paperSize).slice(0, 16),
            JSON.stringify(builderData),
            String(resumeText),
            String(jobText),
            String(jobTitle).slice(0, 255),
            atsScore !== null && atsScore !== undefined ? Number(atsScore) : null,
            Number(id),
            userId
          ]
        );
        if (updated.rows[0]) return updated.rows[0];
      }
      const inserted = await pool.query(
        `INSERT INTO resume_profiles (
          user_id, title, template_id, accent_hex, paper_size,
          builder_data, resume_text, job_text, job_title, ats_score, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
        RETURNING *`,
        [
          userId,
          String(title).slice(0, 255),
          String(templateId).slice(0, 64),
          String(accentHex).slice(0, 16),
          String(paperSize).slice(0, 16),
          JSON.stringify(builderData),
          String(resumeText),
          String(jobText),
          String(jobTitle).slice(0, 255),
          atsScore !== null && atsScore !== undefined ? Number(atsScore) : null
        ]
      );
      return inserted.rows[0];
    }

    if (!fileDb.resumeProfiles) fileDb.resumeProfiles = [];
    const existingIdx = id
      ? fileDb.resumeProfiles.findIndex((r) => r.id === Number(id) && r.user_id === Number(userId))
      : -1;
    const nextId =
      existingIdx >= 0
        ? fileDb.resumeProfiles[existingIdx].id
        : fileDb.resumeProfiles.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
    const record = {
      id: nextId,
      user_id: Number(userId),
      title: String(title).slice(0, 255),
      template_id: String(templateId).slice(0, 64),
      accent_hex: String(accentHex).slice(0, 16),
      paper_size: String(paperSize).slice(0, 16),
      builder_data: builderData,
      resume_text: String(resumeText),
      job_text: String(jobText),
      job_title: String(jobTitle).slice(0, 255),
      ats_score: atsScore !== null && atsScore !== undefined ? Number(atsScore) : null,
      updated_at: now
    };
    if (existingIdx >= 0) fileDb.resumeProfiles[existingIdx] = record;
    else fileDb.resumeProfiles.push(record);
    saveFileDb(fileDb);
    return record;
  },

  async deleteUserResumeProfile(profileId, userId) {
    if (!profileId || !userId) return false;
    if (isPgConnected) {
      const res = await pool.query('DELETE FROM resume_profiles WHERE id = $1 AND user_id = $2', [profileId, userId]);
      return res.rowCount > 0;
    }
    if (!fileDb.resumeProfiles) return false;
    const idx = fileDb.resumeProfiles.findIndex((r) => r.id === Number(profileId) && r.user_id === Number(userId));
    if (idx === -1) return false;
    fileDb.resumeProfiles.splice(idx, 1);
    saveFileDb(fileDb);
    return true;
  },

  async exportSnapshot() {
    if (isPgConnected) {
      const [usersRes, scansRes, feedbackRes, paymentsRes, resumesRes, profilesRes] = await Promise.all([
        pool.query('SELECT id, email, full_name, phone, organization, role, usage_intent, is_premium, is_admin, created_at FROM users ORDER BY id'),
        pool.query('SELECT * FROM scans ORDER BY id'),
        pool.query('SELECT * FROM feedback ORDER BY id'),
        pool.query('SELECT * FROM payments ORDER BY id'),
        pool.query('SELECT * FROM resumes ORDER BY id'),
        pool.query('SELECT * FROM resume_profiles ORDER BY id')
      ]);
      return {
        exportedAt: new Date().toISOString(),
        mode: 'postgresql',
        tables: {
          users: usersRes.rows,
          scans: scansRes.rows,
          feedback: feedbackRes.rows,
          payments: paymentsRes.rows,
          resumes: resumesRes.rows,
          resume_profiles: profilesRes.rows
        }
      };
    }

    return {
      exportedAt: new Date().toISOString(),
      mode: 'file-fallback',
      tables: {
        users: (fileDb.users || []).map(({ password_hash, ...safe }) => safe),
        scans: fileDb.scans || [],
        feedback: fileDb.feedback || [],
        payments: fileDb.payments || [],
        resumes: fileDb.resumes || [],
        resume_profiles: fileDb.resumeProfiles || []
      }
    };
  }
};

module.exports = {
  db,
  initDb,
  getDbMode,
  pool
};
