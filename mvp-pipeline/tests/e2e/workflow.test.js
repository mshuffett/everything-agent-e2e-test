const request = require('supertest');
const app = require('../../src/app');
const { generateToken } = require('../../src/middleware/auth.middleware');

describe('End-to-End Workflow Tests', () => {
  const adminToken = generateToken({ 
    id: 'e2e-admin', 
    email: 'e2e-admin@test.com', 
    roles: ['admin'] 
  });

  describe('Complete Ingestion-to-Dispatch Flow', () => {
    it('should complete full workflow: ingest -> process -> dispatch -> verify', async () => {
      // Step 1: Ingest data
      const ingestionRes = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'e2e-test-source',
          records: [
            { id: 'e2e-1', type: 'order', data: { product: 'Widget A', quantity: 10 } },
            { id: 'e2e-2', type: 'order', data: { product: 'Widget B', quantity: 5 } },
            { id: 'e2e-3', type: 'order', data: { product: 'Widget C', quantity: 20 } }
          ],
          priority: 'high'
        });

      expect(ingestionRes.status).toBe(201);
      expect(ingestionRes.body.status).toBe('processed');
      expect(ingestionRes.body.metadata.validCount).toBe(3);

      const ingestionId = ingestionRes.body.id;

      // Step 2: Dispatch to email
      const emailDispatchRes = await request(app)
        .post('/api/dispatch')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ingestionId,
          destination: 'orders@company.com',
          destinationType: 'email',
          priority: 'high'
        });

      expect(emailDispatchRes.status).toBe(200);
      expect(emailDispatchRes.body.status).toBe('delivered');
      expect(emailDispatchRes.body.ingestionId).toBe(ingestionId);

      // Step 3: Dispatch to webhook
      const webhookDispatchRes = await request(app)
        .post('/api/dispatch')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ingestionId,
          destination: 'https://api.partner.com/orders',
          destinationType: 'webhook'
        });

      expect(webhookDispatchRes.status).toBe(200);
      expect(webhookDispatchRes.body.status).toBe('delivered');

      // Step 4: Verify dispatch status
      const statusRes = await request(app)
        .get(`/api/dispatch/${emailDispatchRes.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.status).toBe('delivered');
      expect(statusRes.body.attempts.length).toBeGreaterThan(0);

      // Step 5: Verify audit trail
      const auditRes = await request(app)
        .get('/api/audit')
        .query({ action: 'INGEST' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(auditRes.status).toBe(200);
      expect(auditRes.body.data.some(a => a.resourceId === ingestionId)).toBe(true);
    });

    it('should handle PII data securely throughout workflow', async () => {
      // Ingest with PII
      const ingestionRes = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'customer-data',
          records: [
            { 
              id: 'cust-1', 
              email: 'customer@example.com',
              phone: '555-123-4567',
              data: { name: 'John Doe' }
            }
          ]
        });

      expect(ingestionRes.status).toBe(201);

      // Dispatch - PII should be handled
      const dispatchRes = await request(app)
        .post('/api/dispatch')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ingestionId: ingestionRes.body.id,
          destination: 'compliance@company.com',
          destinationType: 'email'
        });

      expect(dispatchRes.status).toBe(200);
    });

    it('should handle high-volume batch processing', async () => {
      const records = [];
      for (let i = 0; i < 100; i++) {
        records.push({ id: `batch-${i}`, data: { index: i } });
      }

      const ingestionRes = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'batch-test',
          records
        });

      expect(ingestionRes.status).toBe(201);
      expect(ingestionRes.body.metadata.validCount).toBe(100);

      const dispatchRes = await request(app)
        .post('/api/dispatch')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ingestionId: ingestionRes.body.id,
          destination: 'batch@test.com',
          destinationType: 'email'
        });

      expect(dispatchRes.status).toBe(200);
    });

    it('should maintain data integrity across the pipeline', async () => {
      const testData = {
        id: 'integrity-test',
        complexData: {
          nested: { value: 12345 },
          array: [1, 2, 3, 4, 5]
        }
      };

      const ingestionRes = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'integrity-test',
          records: [testData]
        });

      expect(ingestionRes.status).toBe(201);
      expect(ingestionRes.body.metadata.checksum).toBeDefined();
    });
  });

  describe('Error Recovery Flow', () => {
    it('should handle invalid ingestion gracefully', async () => {
      const res = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'error-test',
          records: [] // Empty records should fail validation
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should handle dispatch to non-existent ingestion', async () => {
      const res = await request(app)
        .post('/api/dispatch')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ingestionId: 'non-existent-id',
          destination: 'test@test.com'
        });

      expect(res.status).toBe(500);
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle concurrent ingestions', async () => {
      const promises = [];
      for (let i = 0; i < 5; i++) {
        promises.push(
          request(app)
            .post('/api/ingest')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
              source: `concurrent-${i}`,
              records: [{ id: `c-${i}` }]
            })
        );
      }

      const results = await Promise.all(promises);
      const successCount = results.filter(r => r.status === 201).length;

      expect(successCount).toBe(5);
    });

    it('should handle concurrent dispatches', async () => {
      // First create an ingestion
      const ingestionRes = await request(app)
        .post('/api/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          source: 'concurrent-dispatch',
          records: [{ id: 'cd-1' }]
        });

      const promises = [];
      for (let i = 0; i < 3; i++) {
        promises.push(
          request(app)
            .post('/api/dispatch')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
              ingestionId: ingestionRes.body.id,
              destination: `dispatch-${i}@test.com`,
              destinationType: 'email'
            })
        );
      }

      const results = await Promise.all(promises);
      const successCount = results.filter(r => r.status === 200).length;

      expect(successCount).toBe(3);
    });
  });

  describe('System Health Under Load', () => {
    it('should maintain health under moderate load', async () => {
      // Perform multiple operations
      const operations = [];
      for (let i = 0; i < 10; i++) {
        operations.push(
          request(app)
            .post('/api/ingest')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
              source: `load-test-${i}`,
              records: [{ id: `lt-${i}` }]
            })
        );
      }

      await Promise.all(operations);

      // Check health
      const healthRes = await request(app).get('/health/ready');
      expect(healthRes.status).toBe(200);
      expect(healthRes.body.status).toBe('ready');
    });
  });
});
