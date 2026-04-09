const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');
const emailService = require('./email.service');
const ingestionService = require('./ingestion.service');

const dispatchStore = new Map();

class DispatchService {
  async dispatch(data, user) {
    const id = uuidv4();
    const timestamp = new Date().toISOString();
    
    logger.info('Starting dispatch', { id, userId: user.id, destination: data.destination });
    
    const dispatchRecord = {
      id,
      status: 'pending',
      ingestionId: data.ingestionId,
      destination: data.destination,
      destinationType: data.destinationType || 'email',
      priority: data.priority || 'normal',
      createdAt: timestamp,
      createdBy: user.id,
      attempts: [],
      metadata: {}
    };

    // Fetch ingestion data if reference provided
    if (data.ingestionId) {
      const ingestion = await ingestionService.getById(data.ingestionId);
      if (!ingestion) {
        throw new Error(`Ingestion ${data.ingestionId} not found`);
      }
      dispatchRecord.metadata.recordCount = ingestion.metadata.recordCount;
      dispatchRecord.payload = ingestion.records;
    } else {
      dispatchRecord.payload = data.payload;
    }

    dispatchStore.set(id, dispatchRecord);

    // Execute dispatch based on destination type
    try {
      const result = await this.executeDispatch(dispatchRecord);
      dispatchRecord.status = result.success ? 'delivered' : 'failed';
      dispatchRecord.completedAt = new Date().toISOString();
      dispatchRecord.attempts.push({
        timestamp: new Date().toISOString(),
        success: result.success,
        details: result.details
      });

      metrics.dispatchLatency.observe(
        Date.now() - new Date(timestamp).getTime()
      );

      logger.info('Dispatch completed', { id, status: dispatchRecord.status });
    } catch (err) {
      dispatchRecord.status = 'failed';
      dispatchRecord.attempts.push({
        timestamp: new Date().toISOString(),
        success: false,
        error: err.message
      });
      
      logger.error('Dispatch failed', { id, error: err.message });
      metrics.dispatchErrors.inc({ type: dispatchRecord.destinationType });
    }

    dispatchStore.set(id, dispatchRecord);
    return this.sanitizeDispatch(dispatchRecord);
  }

  async executeDispatch(dispatch) {
    switch (dispatch.destinationType) {
      case 'email':
        return await emailService.send({
          to: dispatch.destination,
          subject: `Dispatch ${dispatch.id}`,
          payload: dispatch.payload,
          priority: dispatch.priority
        });
      
      case 'webhook':
        return await this.sendWebhook(dispatch);
      
      case 'queue':
        return await this.sendToQueue(dispatch);
      
      default:
        throw new Error(`Unknown destination type: ${dispatch.destinationType}`);
    }
  }

  async sendWebhook(dispatch) {
    logger.info('Sending webhook', { id: dispatch.id, url: dispatch.destination });
    return { success: true, details: 'Webhook delivered' };
  }

  async sendToQueue(dispatch) {
    logger.info('Sending to queue', { id: dispatch.id, queue: dispatch.destination });
    return { success: true, details: 'Message queued' };
  }

  async getStatus(id) {
    const dispatch = dispatchStore.get(id);
    return dispatch ? this.sanitizeDispatch(dispatch) : null;
  }

  async retry(id, user) {
    const dispatch = dispatchStore.get(id);
    if (!dispatch) {
      throw new Error('Dispatch not found');
    }
    
    if (dispatch.status !== 'failed') {
      throw new Error('Can only retry failed dispatches');
    }

    dispatch.status = 'pending';
    return this.dispatch({ ...dispatch, retryOf: id }, user);
  }

  sanitizeDispatch(dispatch) {
    const { payload, ...safe } = dispatch;
    return {
      ...safe,
      payloadSize: payload ? JSON.stringify(payload).length : 0
    };
  }

  async list(filters = {}) {
    const dispatches = Array.from(dispatchStore.values());
    return dispatches
      .filter(d => {
        if (filters.status && d.status !== filters.status) return false;
        if (filters.destinationType && d.destinationType !== filters.destinationType) return false;
        return true;
      })
      .map(d => this.sanitizeDispatch(d));
  }
}

module.exports = new DispatchService();
