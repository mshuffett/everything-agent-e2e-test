const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

const auditStore = [];

class AuditService {
  async log(entry) {
    const auditEntry = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      action: entry.action,
      userId: entry.userId,
      resourceId: entry.resourceId,
      resourceType: entry.resourceType || this.inferResourceType(entry.action),
      details: entry.details || {},
      ipAddress: entry.ipAddress,
      userAgent: entry.userAgent,
      outcome: entry.outcome || 'success',
      metadata: {
        version: '1.0',
        service: 'dispatch-pipeline'
      }
    };

    auditStore.push(auditEntry);
    
    logger.info('Audit log created', {
      auditId: auditEntry.id,
      action: auditEntry.action,
      userId: auditEntry.userId,
      resourceId: auditEntry.resourceId
    });

    // Retention policy: keep last 10000 entries in memory
    if (auditStore.length > 10000) {
      auditStore.shift();
    }

    return auditEntry;
  }

  inferResourceType(action) {
    const mapping = {
      'INGEST': 'ingestion',
      'DISPATCH': 'dispatch',
      'LOGIN': 'session',
      'LOGOUT': 'session',
      'CREATE_USER': 'user',
      'UPDATE_USER': 'user',
      'DELETE_USER': 'user'
    };
    return mapping[action] || 'unknown';
  }

  async query({ page = 1, limit = 50, action, userId, resourceId, startDate, endDate }) {
    let results = [...auditStore];

    if (action) {
      results = results.filter(e => e.action === action);
    }
    if (userId) {
      results = results.filter(e => e.userId === userId);
    }
    if (resourceId) {
      results = results.filter(e => e.resourceId === resourceId);
    }
    if (startDate) {
      results = results.filter(e => new Date(e.timestamp) >= new Date(startDate));
    }
    if (endDate) {
      results = results.filter(e => new Date(e.timestamp) <= new Date(endDate));
    }

    // Sort by timestamp descending
    results.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    const start = (page - 1) * limit;
    const end = start + limit;
    const paginatedResults = results.slice(start, end);

    return {
      data: paginatedResults,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: results.length,
        totalPages: Math.ceil(results.length / limit)
      }
    };
  }

  async getById(id) {
    return auditStore.find(e => e.id === id);
  }

  async getByUser(userId, limit = 100) {
    return auditStore
      .filter(e => e.userId === userId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  }

  async getByResource(resourceId) {
    return auditStore
      .filter(e => e.resourceId === resourceId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  async getSummary(startDate, endDate) {
    let results = [...auditStore];
    
    if (startDate) {
      results = results.filter(e => new Date(e.timestamp) >= new Date(startDate));
    }
    if (endDate) {
      results = results.filter(e => new Date(e.timestamp) <= new Date(endDate));
    }

    const summary = {
      totalEvents: results.length,
      byAction: {},
      byOutcome: { success: 0, failure: 0 },
      byUser: {}
    };

    for (const entry of results) {
      summary.byAction[entry.action] = (summary.byAction[entry.action] || 0) + 1;
      summary.byOutcome[entry.outcome] = (summary.byOutcome[entry.outcome] || 0) + 1;
      summary.byUser[entry.userId] = (summary.byUser[entry.userId] || 0) + 1;
    }

    return summary;
  }

  async exportForCompliance(startDate, endDate, format = 'json') {
    const results = await this.query({ startDate, endDate, limit: 100000 });
    
    if (format === 'csv') {
      const headers = ['id', 'timestamp', 'action', 'userId', 'resourceId', 'resourceType', 'outcome'];
      const rows = results.data.map(e => 
        headers.map(h => JSON.stringify(e[h] || '')).join(',')
      );
      return [headers.join(','), ...rows].join('\n');
    }

    return results.data;
  }
}

module.exports = new AuditService();
