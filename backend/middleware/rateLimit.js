/**
 * Lightweight Sliding-Window Rate Limiter (zero external dependencies)
 */

const createRateLimiter = ({
  windowMs = 60 * 1000,
  max = 15,
  message = 'Too many requests. Please wait a moment and try again.',
  keyGenerator = null
} = {}) => {
  const hits = new Map();

  // Periodic background sweep to prevent unbounded memory growth
  const sweepInterval = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, timestamps] of hits.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        hits.delete(k);
      } else {
        hits.set(k, active);
      }
    }
  }, Math.max(windowMs, 60 * 1000));
  if (typeof sweepInterval.unref === 'function') {
    sweepInterval.unref();
  }

  return (req, res, next) => {
    const userId = req.user?.userId || req.user?.id;
    const defaultKey = userId ? `u:${userId}` : `ip:${req.ip || 'unknown'}`;
    const key = typeof keyGenerator === 'function' ? keyGenerator(req) : defaultKey;
    const now = Date.now();
    const cutoff = now - windowMs;

    const recent = (hits.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({ error: message, retryAfterSec });
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
};

module.exports = { createRateLimiter };
