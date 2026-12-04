const { verifyToken } = require('../utils/crypto');
const { db } = require('../config/db');

const normalizePrincipal = (decoded) => {
  const uid = decoded.userId || decoded.id;
  return {
    ...decoded,
    id: uid,
    userId: uid
  };
};

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyToken(token);
    req.user = normalizePrincipal(decoded);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const optionalAuthenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyToken(token);
    req.user = normalizePrincipal(decoded);
  } catch {
    req.user = null;
  }
  next();
};

const requireAdmin = async (req, res, next) => {
  try {
    const userId = req.user?.userId || req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const isAdmin = await db.isUserAdmin(userId);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    next();
  } catch (err) {
    console.error('[AUTH] Admin check failed:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = {
  authenticate,
  optionalAuthenticate,
  requireAdmin
};
