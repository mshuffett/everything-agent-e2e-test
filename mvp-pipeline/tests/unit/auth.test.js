const jwt = require('jsonwebtoken');
const { authenticate, generateToken, refreshToken, JWT_SECRET } = require('../../src/middleware/auth.middleware');
const { authorize, requirePermission, PERMISSIONS, ROLE_HIERARCHY } = require('../../src/middleware/rbac.middleware');

describe('Authentication Middleware', () => {
  let mockReq, mockRes, mockNext;

  beforeEach(() => {
    mockReq = { headers: {} };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    mockNext = jest.fn();
  });

  describe('authenticate', () => {
    it('should reject requests without authorization header', async () => {
      await authenticate(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Authentication required' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject requests with invalid token format', async () => {
      mockReq.headers.authorization = 'InvalidFormat token123';

      await authenticate(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
    });

    it('should reject requests with invalid JWT', async () => {
      mockReq.headers.authorization = 'Bearer invalid.jwt.token';

      await authenticate(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Invalid token' });
    });

    it('should accept valid JWT and set user on request', async () => {
      const token = generateToken({
        id: 'user-123',
        email: 'test@example.com',
        roles: ['admin']
      });
      mockReq.headers.authorization = `Bearer ${token}`;

      await authenticate(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.user).toBeDefined();
      expect(mockReq.user.id).toBe('user-123');
      expect(mockReq.user.roles).toContain('admin');
    });
  });

  describe('generateToken', () => {
    it('should generate valid JWT', () => {
      const user = { id: 'test-id', email: 'test@example.com', roles: ['viewer'] };
      const token = generateToken(user);

      const decoded = jwt.verify(token, JWT_SECRET);
      expect(decoded.sub).toBe('test-id');
      expect(decoded.email).toBe('test@example.com');
    });
  });

  describe('refreshToken', () => {
    it('should refresh a valid token', () => {
      const originalToken = generateToken({
        id: 'user-123',
        email: 'test@example.com',
        roles: ['viewer']
      });

      const newToken = refreshToken(originalToken);

      expect(newToken).toBeDefined();
      expect(newToken).not.toBe(originalToken);
    });
  });
});

describe('RBAC Middleware', () => {
  let mockReq, mockRes, mockNext;

  beforeEach(() => {
    mockReq = { user: null, path: '/test', method: 'GET' };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    mockNext = jest.fn();
  });

  describe('authorize', () => {
    it('should reject unauthenticated requests', async () => {
      const middleware = authorize(['admin']);
      await middleware(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
    });

    it('should reject users without required role', async () => {
      mockReq.user = { id: 'user-1', roles: ['viewer'] };
      const middleware = authorize(['admin']);

      await middleware(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Insufficient permissions' });
    });

    it('should allow users with required role', async () => {
      mockReq.user = { id: 'user-1', roles: ['admin'] };
      const middleware = authorize(['admin']);

      await middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should support role hierarchy', async () => {
      mockReq.user = { id: 'user-1', roles: ['admin'] };
      const middleware = authorize(['viewer']); // Admin should have viewer permissions

      await middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should allow any of multiple roles', async () => {
      mockReq.user = { id: 'user-1', roles: ['operator'] };
      const middleware = authorize(['admin', 'operator']);

      await middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requirePermission', () => {
    it('should check role-based permissions', async () => {
      mockReq.user = { id: 'user-1', roles: ['admin'], permissions: [] };
      const middleware = requirePermission('user:manage');

      await middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should check direct permissions', async () => {
      mockReq.user = { id: 'user-1', roles: [], permissions: ['custom:permission'] };
      const middleware = requirePermission('custom:permission');

      await middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should deny without required permission', async () => {
      mockReq.user = { id: 'user-1', roles: ['viewer'], permissions: [] };
      const middleware = requirePermission('user:manage');

      await middleware(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
    });
  });

  describe('ROLE_HIERARCHY', () => {
    it('admin should include all roles', () => {
      expect(ROLE_HIERARCHY.admin).toContain('admin');
      expect(ROLE_HIERARCHY.admin).toContain('operator');
      expect(ROLE_HIERARCHY.admin).toContain('viewer');
    });

    it('operator should include viewer', () => {
      expect(ROLE_HIERARCHY.operator).toContain('viewer');
      expect(ROLE_HIERARCHY.operator).not.toContain('admin');
    });
  });

  describe('PERMISSIONS', () => {
    it('should define standard permissions', () => {
      expect(PERMISSIONS['ingest:create']).toBeDefined();
      expect(PERMISSIONS['dispatch:create']).toBeDefined();
      expect(PERMISSIONS['audit:read']).toBeDefined();
    });
  });
});
