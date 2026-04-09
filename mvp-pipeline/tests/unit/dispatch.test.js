const dispatchService = require('../../src/services/dispatch.service');
const ingestionService = require('../../src/services/ingestion.service');

jest.mock('../../src/services/email.service', () => ({
  send: jest.fn().mockResolvedValue({ success: true, details: 'Email sent', messageId: 'msg-123' })
}));

describe('DispatchService', () => {
  const mockUser = { id: 'user-123', roles: ['operator'] };

  describe('dispatch', () => {
    it('should create and execute dispatch with direct payload', async () => {
      const data = {
        destination: 'test@example.com',
        destinationType: 'email',
        payload: { message: 'Test dispatch' },
        priority: 'normal'
      };

      const result = await dispatchService.dispatch(data, mockUser);

      expect(result.id).toBeDefined();
      expect(result.status).toBe('delivered');
      expect(result.destination).toBe('test@example.com');
      expect(result.destinationType).toBe('email');
    });

    it('should dispatch using ingestion reference', async () => {
      // First create an ingestion
      const ingestion = await ingestionService.ingest(
        { source: 'test', records: [{ id: 'rec-1', data: 'test' }] },
        mockUser
      );

      const data = {
        ingestionId: ingestion.id,
        destination: 'test@example.com',
        destinationType: 'email'
      };

      const result = await dispatchService.dispatch(data, mockUser);

      expect(result.status).toBe('delivered');
      expect(result.metadata.recordCount).toBe(1);
    });

    it('should throw error for non-existent ingestion', async () => {
      const data = {
        ingestionId: 'non-existent-id',
        destination: 'test@example.com'
      };

      await expect(dispatchService.dispatch(data, mockUser))
        .rejects.toThrow('Ingestion non-existent-id not found');
    });

    it('should handle webhook dispatch type', async () => {
      const data = {
        destination: 'https://webhook.example.com/endpoint',
        destinationType: 'webhook',
        payload: { event: 'test' }
      };

      const result = await dispatchService.dispatch(data, mockUser);

      expect(result.status).toBe('delivered');
      expect(result.destinationType).toBe('webhook');
    });

    it('should handle queue dispatch type', async () => {
      const data = {
        destination: 'my-queue',
        destinationType: 'queue',
        payload: { message: 'queued' }
      };

      const result = await dispatchService.dispatch(data, mockUser);

      expect(result.status).toBe('delivered');
      expect(result.destinationType).toBe('queue');
    });
  });

  describe('getStatus', () => {
    it('should return dispatch status by id', async () => {
      const dispatch = await dispatchService.dispatch(
        { destination: 'test@example.com', payload: {} },
        mockUser
      );

      const status = await dispatchService.getStatus(dispatch.id);

      expect(status).toBeDefined();
      expect(status.id).toBe(dispatch.id);
      expect(status.payloadSize).toBeDefined();
    });

    it('should return null for non-existent dispatch', async () => {
      const status = await dispatchService.getStatus('non-existent');
      expect(status).toBeNull();
    });
  });

  describe('sanitizeDispatch', () => {
    it('should remove payload and add payloadSize', () => {
      const dispatch = {
        id: 'test-id',
        status: 'delivered',
        payload: { sensitive: 'data' }
      };

      const sanitized = dispatchService.sanitizeDispatch(dispatch);

      expect(sanitized.payload).toBeUndefined();
      expect(sanitized.payloadSize).toBeGreaterThan(0);
    });
  });

  describe('list', () => {
    it('should list dispatches with filters', async () => {
      await dispatchService.dispatch(
        { destination: 'a@test.com', destinationType: 'email', payload: {} },
        mockUser
      );
      await dispatchService.dispatch(
        { destination: 'https://hook.com', destinationType: 'webhook', payload: {} },
        mockUser
      );

      const emailDispatches = await dispatchService.list({ destinationType: 'email' });

      expect(emailDispatches.every(d => d.destinationType === 'email')).toBe(true);
    });
  });
});
