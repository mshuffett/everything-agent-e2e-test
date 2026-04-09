const ingestionService = require('../../src/services/ingestion.service');

describe('IngestionService', () => {
  const mockUser = { id: 'user-123', roles: ['operator'] };

  describe('ingest', () => {
    it('should successfully ingest valid data', async () => {
      const data = {
        source: 'test-source',
        records: [
          { id: 'rec-1', type: 'test', data: { value: 1 } },
          { id: 'rec-2', type: 'test', data: { value: 2 } }
        ]
      };

      const result = await ingestionService.ingest(data, mockUser);

      expect(result.id).toBeDefined();
      expect(result.status).toBe('processed');
      expect(result.metadata.recordCount).toBe(2);
      expect(result.metadata.validCount).toBe(2);
      expect(result.metadata.invalidCount).toBe(0);
      expect(result.processingSteps).toHaveLength(2);
    });

    it('should handle records with missing id as invalid', async () => {
      const data = {
        source: 'test-source',
        records: [
          { id: 'valid-1', data: { value: 1 } },
          { data: { value: 2 } } // Missing id
        ]
      };

      const result = await ingestionService.ingest(data, mockUser);

      expect(result.metadata.validCount).toBe(1);
      expect(result.metadata.invalidCount).toBe(1);
    });

    it('should calculate checksum for data', async () => {
      const data = {
        source: 'test-source',
        records: [{ id: 'rec-1' }]
      };

      const result = await ingestionService.ingest(data, mockUser);

      expect(result.metadata.checksum).toBeDefined();
      expect(typeof result.metadata.checksum).toBe('string');
    });

    it('should store and retrieve ingestion by id', async () => {
      const data = {
        source: 'test-source',
        records: [{ id: 'rec-1' }]
      };

      const result = await ingestionService.ingest(data, mockUser);
      const retrieved = await ingestionService.getById(result.id);

      expect(retrieved).toBeDefined();
      expect(retrieved.id).toBe(result.id);
    });
  });

  describe('validateRecords', () => {
    it('should validate records with required fields', async () => {
      const records = [
        { id: '1', name: 'Test' },
        { name: 'No ID' },
        { id: '3', data: {} }
      ];

      const result = await ingestionService.validateRecords(records);

      expect(result.valid).toHaveLength(2);
      expect(result.invalid).toHaveLength(1);
    });
  });

  describe('list', () => {
    it('should filter by status', async () => {
      const data = { source: 'test', records: [{ id: '1' }] };
      await ingestionService.ingest(data, mockUser);

      const results = await ingestionService.list({ status: 'processed' });

      expect(results.every(r => r.status === 'processed')).toBe(true);
    });

    it('should filter by source', async () => {
      await ingestionService.ingest(
        { source: 'source-a', records: [{ id: '1' }] },
        mockUser
      );
      await ingestionService.ingest(
        { source: 'source-b', records: [{ id: '2' }] },
        mockUser
      );

      const results = await ingestionService.list({ source: 'source-a' });

      expect(results.every(r => r.source === 'source-a')).toBe(true);
    });
  });
});
