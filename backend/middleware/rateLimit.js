/**
 * Lightweight Sliding-Window Rate Limiter (zero external dependencies)
 */

const createRateLimiter = ({
  windowMs = 60 * 1000,
  max = 15,
  message = 'Too many AI requests. Please wait a moment and try again.'
} = {}) => {
  const hits = new Map();

  return (req, res, next) => {
    const userId = req.user?.userId || req.user?.id;
    const key = userId ? `u:${userId}` : `ip:${req.ip || 'unknown'}`;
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

    // Periodic cleanup to prevent unbounded memory growth
    if (hits.size > 5000) {
      for (const [k, timestamps] of hits.entries()) {
        if (timestamps.every((ts) => ts <= cutoff)) {
          hits.delete(k);
        }
      }
    }

    next();
  };
};

module.exports = { createRateLimiter };
