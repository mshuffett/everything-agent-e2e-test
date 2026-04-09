const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');
const auditService = require('../services/audit.service');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '1h';

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    metrics.authFailures.inc({ reason: 'missing_token' });
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Check token expiration
    if (decoded.exp && Date.now() >= decoded.exp * 1000) {
      metrics.authFailures.inc({ reason: 'expired_token' });
      return res.status(401).json({ error: 'Token expired' });
    }

    req.user = {
      id: decoded.sub || decoded.userId,
      email: decoded.email,
      roles: decoded.roles || ['viewer'],
      permissions: decoded.permissions || []
    };

    metrics.authSuccesses.inc();
    next();
  } catch (err) {
    logger.warn('Authentication failed', { 
      error: err.message,
      ip: req.ip 
    });
    
    metrics.authFailures.inc({ reason: 'invalid_token' });
    
    await auditService.log({
      action: 'AUTH_FAILURE',
      userId: 'unknown',
      details: { reason: err.message, ip: req.ip },
      outcome: 'failure'
    });

    return res.status(401).json({ error: 'Invalid token' });
  }
}

function generateToken(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    roles: user.roles,
    permissions: user.permissions,
    iat: Math.floor(Date.now() / 1000)
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}

function refreshToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { ignoreExpiration: true });
    const issuedAt = decoded.iat * 1000;
    const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
    
    if (Date.now() - issuedAt > maxAge) {
      throw new Error('Token too old for refresh');
    }

    return generateToken({
      id: decoded.sub,
      email: decoded.email,
      roles: decoded.roles,
      permissions: decoded.permissions
    });
  } catch (err) {
    logger.warn('Token refresh failed', { error: err.message });
    throw err;
  }
}

function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    req.user = null;
    return next();
  }

  return authenticate(req, res, next);
}

module.exports = {
  authenticate,
  generateToken,
  refreshToken,
  optionalAuth,
  JWT_SECRET,
  JWT_EXPIRY
};
