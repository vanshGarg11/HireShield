const path = require('path');
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { initDb, getDbMode, pool } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const scanRoutes = require('./routes/scanRoutes');
const verifyRoutes = require('./routes/verifyRoutes');
const statsRoutes = require('./routes/statsRoutes');
const resumeRoutes = require('./routes/resumeRoutes');
const chatRoutes = require('./routes/chatRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const { handleWebhook } = require('./controllers/paymentController');

const app = express();
const PORT = process.env.PORT || 3001;
const isProd = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.set('trust proxy', 1);

// ── Security Headers ──
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ── Global Middleware ──
const allowedOrigins = (process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const isLocalOrLanOrigin = (origin) => {
  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol !== 'http:' && protocol !== 'https:') return false;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
      return true;
    }
    if (/^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})$/.test(hostname)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

const isAllowedOrigin = (origin) => {
  if (!origin || !isProd || allowedOrigins.length === 0) {
    return true;
  }
  return (
    allowedOrigins.includes(origin) ||
    origin.startsWith('chrome-extension://') ||
    origin.endsWith('.devtunnels.ms') ||
    isLocalOrLanOrigin(origin)
  );
};

app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    const err = new Error(`Origin not allowed by CORS: ${origin}`);
    err.status = 403;
    return callback(err);
  },
  credentials: true
}));
// Raw body required for Razorpay webhook HMAC-SHA256 verification
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), handleWebhook);
app.use(bodyParser.json({ limit: '10mb' }));

// ── API Route Handlers ──
app.use('/api/auth', authRoutes);
app.use('/api', scanRoutes);
app.use('/api', verifyRoutes);
app.use('/api', statsRoutes);
app.use('/api', resumeRoutes);
app.use('/api', chatRoutes);
app.use('/api', paymentRoutes);

// ── System Health Check ──
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'jobverify-backend',
    version: '2.0.0',
    environment: process.env.NODE_ENV || 'development',
    dbMode: getDbMode(),
    timestamp: new Date().toISOString()
  });
});

// ── Global Error Handling ──
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[UNHANDLED ERROR]', err);
  } else {
    console.warn(`[HTTP ${status}] ${err.message}`);
  }
  res.status(status).json({
    error: status >= 500 ? 'Internal server error' : err.message,
    ...(isProd || status < 500 ? {} : { message: err.message })
  });
});

// ── Initialize & Start Server ──
let server = null;
initDb()
  .then(() => {
    server = app.listen(PORT, () => {
      console.log(`[SERVER] JobVerify Enterprise Gateway running on port ${PORT} (${getDbMode()})`);
    });
  })
  .catch((err) => {
    console.error('[STARTUP ERROR] Fatal failure during initialization:', err);
    process.exit(1);
  });

const shutdown = async (signal) => {
  console.log(`[SERVER] Received ${signal}, shutting down gracefully...`);
  if (server) {
    server.close(() => console.log('[SERVER] HTTP server closed.'));
  }
  await pool.end().catch(() => {});
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = app;