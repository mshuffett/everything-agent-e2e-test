require('dotenv').config();
const app = require('./app');
const logger = require('./utils/logger');
const metrics = require('./utils/metrics');

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  logger.info(`Server started on port ${PORT}`, { 
    environment: process.env.NODE_ENV,
    version: process.env.npm_package_version 
  });
  metrics.serverStartTime.setToCurrentTime();
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  metrics.errorCounter.inc({ type: 'uncaught_exception' });
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', { reason });
  metrics.errorCounter.inc({ type: 'unhandled_rejection' });
});

module.exports = server;
