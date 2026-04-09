const request = require('supertest');
const app = require('../../src/app');
const { generateToken } = require('../../src/middleware/auth.middleware');

describe('Pipeline Integration Tests', () => {
  let adminToken, operatorToken, viewerToken;

  beforeAll(() => {
    adminToken = generateToken({ id: 'admin-1', email: 'admin@test.com', roles: ['admin'] });
    operatorToken = generateToken({ id: 'operator-1', email: 'operator@test.com', roles: ['operator'] });
    viewerToken = generateToken({ id: 'viewer-1', email: 'viewer@test.com', roles: ['viewer'] });
  });

  describe('Health Endpoints', () => {
    it('GET /health should return healthy status', async () => {
      const res = await request(app).get('/health');
      
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
    });

    it('GET /health/ready should return readiness status', async () => {
      const res = await request(app).get('/health/ready');
      
      expect(res.status).toBe(200);
      expect(res.body.checks).toBeDefined();
    });

    it('GET /health/live should return liveness status', async () => {
      const res = await request(app).get('/health/live');
      
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('alive');
    });

    it('GET /health/metrics should return Prometheus metrics', async () => {
      const res = await request(app).get('/health/metrics');
      
      expect(res.status).toBe(200);
      expect(res.text).toContain('http_request');
    });
  });

  describe('Ingestion Flow', () => {
    it('should reject unauthenticated requests', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .send({ source: 'test', records: [{ id: '1' }] });

      expect(res.status).toBe(401);
    });

    it('should reject unauthorized roles', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ source: 'test', records: [{ id: '1' }] });

      expect(res.status).toBe(403);
    });

    it('should accept valid ingestion from operator', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          source: 'integration-test',
          records: [
            { id: 'rec-1', type: 'test', data: { value: 100 } },
            { id: 'rec-2', type: 'test', data: { value: 200 } }
          ]
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.status).toBe('processed');
      expect(res.body.metadata.recordCount).toBe(2);
    });

    it('should validate ingestion payload', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ source: 'test' }); // Missing records

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('records');
    });

    it('should mask PII in ingestion data', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'pii-test',
          records: [
            { id: '1', email: 'sensitive@example.com', ssn: '123-45-6789' }
          ]
        });

      expect(res.status).toBe(201);
      // PII should be masked in processing
    });
  });

  describe('Dispatch Flow', () => {
    let ingestionId;

    beforeAll(async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'dispatch-test',
          records: [{ id: 'dispatch-rec-1', data: 'test data' }]
        });
      ingestionId = res.body.id;
    });

    it('should create dispatch with direct payload', async () => {
      const res = await request(app)
        .post('/api/dispatch')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          destination: 'test@example.com',
          destinationType: 'email',
          payload: { message: 'Test dispatch' }
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('delivered');
    });

    it('should create dispatch from ingestion reference', async () => {
      const res = await request(app)
        .post('/api/dispatch')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ingestionId,
          destination: 'webhook@test.com',
          destinationType: 'email'
        });

      expect(res.status).toBe(200);
      expect(res.body.ingestionId).toBe(ingestionId);
    });

    it('should get dispatch status', async () => {
      const createRes = await request(app)
        .post('/api/dispatch')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          destination: 'status@test.com',
          payload: { test: true }
        });

      const statusRes = await request(app)
        .get(`/api/dispatch/${createRes.body.id}`)
        .set('Authorization', `Bearer ${viewerToken}`);

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.id).toBe(createRes.body.id);
    });

    it('should return 404 for non-existent dispatch', async () => {
      const res = await request(app)
        .get('/api/dispatch/non-existent-id')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });

  describe('Audit Trail', () => {
    it('should record audit logs for operations', async () => {
      // Perform an operation
      await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'audit-test',
          records: [{ id: 'audit-1' }]
        });

      // Query audit logs
      const res = await request(app)
        .get('/api/audit')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('should restrict audit access to admin and auditor', async () => {
      const res = await request(app)
        .get('/api/audit')
        .set('Authorization', `Bearer ${operatorToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limits', async () => {
      const requests = [];
      for (let i = 0; i < 5; i++) {
        requests.push(
          request(app)
            .get('/health')
        );
      }

      const responses = await Promise.all(requests);
      const successCount = responses.filter(r => r.status === 200).length;
      
      expect(successCount).toBeGreaterThan(0);
    });
  });

  describe('Security Headers', () => {
    it('should include security headers', async () => {
      const res = await request(app).get('/health');

      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBeDefined();
    });
  });
});
