const logger = require('../utils/logger');
const metrics = require('../utils/metrics');
const auditService = require('../services/audit.service');

const ROLE_HIERARCHY = {
  admin: ['admin', 'operator', 'auditor', 'viewer'],
  operator: ['operator', 'viewer'],
  auditor: ['auditor', 'viewer'],
  viewer: ['viewer']
};

const PERMISSIONS = {
  'ingest:create': ['admin', 'operator'],
  'ingest:read': ['admin', 'operator', 'viewer'],
  'dispatch:create': ['admin', 'operator'],
  'dispatch:read': ['admin', 'operator', 'viewer'],
  'dispatch:retry': ['admin', 'operator'],
  'audit:read': ['admin', 'auditor'],
  'audit:export': ['admin', 'auditor'],
  'user:manage': ['admin'],
  'config:manage': ['admin']
};

function authorize(allowedRoles) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userRoles = req.user.roles || [];
    const hasRole = allowedRoles.some(role => {
      return userRoles.some(userRole => {
        const effectiveRoles = ROLE_HIERARCHY[userRole] || [userRole];
        return effectiveRoles.includes(role);
      });
    });

    if (!hasRole) {
      metrics.authorizationFailures.inc({ 
        requiredRoles: allowedRoles.join(','),
        userRoles: userRoles.join(',')
      });

      await auditService.log({
        action: 'AUTHORIZATION_FAILURE',
        userId: req.user.id,
        details: {
          requiredRoles: allowedRoles,
          userRoles,
          path: req.path,
          method: req.method
        },
        outcome: 'failure'
      });

      logger.warn('Authorization denied', {
        userId: req.user.id,
        requiredRoles: allowedRoles,
        userRoles
      });

      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
}

function requirePermission(permission) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userRoles = req.user.roles || [];
    const userPermissions = req.user.permissions || [];
    
    // Check direct permissions
    if (userPermissions.includes(permission)) {
      return next();
    }

    // Check role-based permissions
    const allowedRoles = PERMISSIONS[permission] || [];
    const hasPermission = userRoles.some(role => allowedRoles.includes(role));

    if (!hasPermission) {
      metrics.authorizationFailures.inc({ permission });

      await auditService.log({
        action: 'PERMISSION_DENIED',
        userId: req.user.id,
        details: {
          requiredPermission: permission,
          userRoles,
          userPermissions
        },
        outcome: 'failure'
      });

      return res.status(403).json({ error: 'Permission denied' });
    }

    next();
  };
}

function checkResourceOwnership(resourceGetter) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Admins bypass ownership check
    if (req.user.roles.includes('admin')) {
      return next();
    }

    try {
      const resource = await resourceGetter(req);
      if (!resource) {
        return res.status(404).json({ error: 'Resource not found' });
      }

      if (resource.ownerId !== req.user.id && resource.createdBy !== req.user.id) {
        await auditService.log({
          action: 'OWNERSHIP_VIOLATION',
          userId: req.user.id,
          resourceId: resource.id,
          details: { ownerId: resource.ownerId },
          outcome: 'failure'
        });

        return res.status(403).json({ error: 'Access denied' });
      }

      req.resource = resource;
      next();
    } catch (err) {
      next(err);
    }
  };
}

function getRolesForUser(user) {
  const roles = new Set(user.roles || []);
  
  // Expand role hierarchy
  for (const role of roles) {
    const inheritedRoles = ROLE_HIERARCHY[role] || [];
    inheritedRoles.forEach(r => roles.add(r));
  }

  return Array.from(roles);
}

function getPermissionsForRoles(roles) {
  const permissions = new Set();
  
  for (const [permission, allowedRoles] of Object.entries(PERMISSIONS)) {
    if (roles.some(role => allowedRoles.includes(role))) {
      permissions.add(permission);
    }
  }

  return Array.from(permissions);
}

module.exports = {
  authorize,
  requirePermission,
  checkResourceOwnership,
  getRolesForUser,
  getPermissionsForRoles,
  ROLE_HIERARCHY,
  PERMISSIONS
};
