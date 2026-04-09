const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');

const ingestionStore = new Map();

class IngestionService {
  async ingest(data, user) {
    const id = uuidv4();
    const timestamp = new Date().toISOString();
    
    logger.info('Processing ingestion', { id, userId: user.id, recordCount: data.records?.length });
    
    const record = {
      id,
      status: 'received',
      source: data.source,
      records: data.records || [],
      metadata: {
        ingestedAt: timestamp,
        ingestedBy: user.id,
        recordCount: data.records?.length || 0,
        checksum: this.calculateChecksum(data)
      },
      processingSteps: [{
        step: 'received',
        timestamp,
        details: 'Data received and validated'
      }]
    };

    // Validate and transform records
    const validatedRecords = await this.validateRecords(record.records);
    record.records = validatedRecords.valid;
    record.metadata.validCount = validatedRecords.valid.length;
    record.metadata.invalidCount = validatedRecords.invalid.length;

    if (validatedRecords.invalid.length > 0) {
      record.processingSteps.push({
        step: 'validation_warnings',
        timestamp: new Date().toISOString(),
        details: `${validatedRecords.invalid.length} records failed validation`
      });
    }

    // Store and mark as processed
    record.status = 'processed';
    record.processingSteps.push({
      step: 'processed',
      timestamp: new Date().toISOString(),
      details: 'Data processing complete'
    });

    ingestionStore.set(id, record);
    metrics.ingestionRecordsProcessed.inc(validatedRecords.valid.length);
    
    logger.info('Ingestion complete', { 
      id, 
      validCount: validatedRecords.valid.length,
      invalidCount: validatedRecords.invalid.length 
    });

    return {
      id,
      status: record.status,
      metadata: record.metadata,
      processingSteps: record.processingSteps
    };
  }

  async validateRecords(records) {
    const valid = [];
    const invalid = [];

    for (const record of records) {
      if (this.isValidRecord(record)) {
        valid.push({
          ...record,
          validatedAt: new Date().toISOString()
        });
      } else {
        invalid.push({
          record,
          reason: 'Missing required fields or invalid format'
        });
      }
    }

    return { valid, invalid };
  }

  isValidRecord(record) {
    return record && typeof record === 'object' && record.id;
  }

  calculateChecksum(data) {
    const str = JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }

  async getById(id) {
    return ingestionStore.get(id);
  }

  async list(filters = {}) {
    const records = Array.from(ingestionStore.values());
    return records.filter(r => {
      if (filters.status && r.status !== filters.status) return false;
      if (filters.source && r.source !== filters.source) return false;
      return true;
    });
  }
}

module.exports = new IngestionService();
