const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { maskPII } = require('../middleware/pii.middleware');
const ingestionService = require('../services/ingestion.service');
const dispatchService = require('../services/dispatch.service');
const auditService = require('../services/audit.service');
const { validateIngestion, validateDispatch } = require('../utils/validators');
const metrics = require('../utils/metrics');

// Ingestion endpoint
router.post('/ingest', 
  authenticate,
  authorize(['admin', 'operator']),
  maskPII,
  async (req, res, next) => {
    const timer = metrics.requestDuration.startTimer({ operation: 'ingest' });
    try {
      const { error, value } = validateIngestion(req.body);
      if (error) {
        metrics.validationErrors.inc({ endpoint: 'ingest' });
        return res.status(400).json({ error: error.details[0].message });
      }

      const result = await ingestionService.ingest(value, req.user);
      await auditService.log({
        action: 'INGEST',
        userId: req.user.id,
        resourceId: result.id,
        details: { recordCount: value.records?.length || 1 }
      });

      metrics.ingestionCounter.inc({ status: 'success' });
      timer({ status: 'success' });
      res.status(201).json(result);
    } catch (err) {
      metrics.ingestionCounter.inc({ status: 'error' });
      timer({ status: 'error' });
      next(err);
    }
  }
);

// Dispatch endpoint
router.post('/dispatch',
  authenticate,
  authorize(['admin', 'operator']),
  async (req, res, next) => {
    const timer = metrics.requestDuration.startTimer({ operation: 'dispatch' });
    try {
      const { error, value } = validateDispatch(req.body);
      if (error) {
        metrics.validationErrors.inc({ endpoint: 'dispatch' });
        return res.status(400).json({ error: error.details[0].message });
      }

      const result = await dispatchService.dispatch(value, req.user);
      await auditService.log({
        action: 'DISPATCH',
        userId: req.user.id,
        resourceId: result.id,
        details: { destination: value.destination, status: result.status }
      });

      metrics.dispatchCounter.inc({ status: result.status });
      timer({ status: 'success' });
      res.status(200).json(result);
    } catch (err) {
      metrics.dispatchCounter.inc({ status: 'error' });
      timer({ status: 'error' });
      next(err);
    }
  }
);

// Get dispatch status
router.get('/dispatch/:id',
  authenticate,
  authorize(['admin', 'operator', 'viewer']),
  async (req, res, next) => {
    try {
      const result = await dispatchService.getStatus(req.params.id);
      if (!result) {
        return res.status(404).json({ error: 'Dispatch not found' });
      }
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

// List audit logs
router.get('/audit',
  authenticate,
  authorize(['admin', 'auditor']),
  async (req, res, next) => {
    try {
      const { page = 1, limit = 50, action, userId, startDate, endDate } = req.query;
      const logs = await auditService.query({ page, limit, action, userId, startDate, endDate });
      res.json(logs);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
