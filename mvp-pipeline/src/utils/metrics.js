const promClient = require('prom-client');

// Create a Registry
const register = new promClient.Registry();

// Add default metrics
promClient.collectDefaultMetrics({ register });

// HTTP metrics
const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10]
});

const httpRequestsTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status']
});

const activeRequests = new promClient.Gauge({
  name: 'http_active_requests',
  help: 'Number of active HTTP requests',
  labelNames: ['method']
});

// Business metrics
const ingestionCounter = new promClient.Counter({
  name: 'ingestion_operations_total',
  help: 'Total number of ingestion operations',
  labelNames: ['status']
});

const ingestionRecordsProcessed = new promClient.Counter({
  name: 'ingestion_records_processed_total',
  help: 'Total number of records processed during ingestion'
});

const dispatchCounter = new promClient.Counter({
  name: 'dispatch_operations_total',
  help: 'Total number of dispatch operations',
  labelNames: ['status']
});

const dispatchLatency = new promClient.Histogram({
  name: 'dispatch_latency_milliseconds',
  help: 'Dispatch operation latency in milliseconds',
  buckets: [10, 50, 100, 500, 1000, 5000, 10000]
});

const dispatchErrors = new promClient.Counter({
  name: 'dispatch_errors_total',
  help: 'Total number of dispatch errors',
  labelNames: ['type']
});

const requestDuration = new promClient.Histogram({
  name: 'operation_duration_seconds',
  help: 'Duration of operations in seconds',
  labelNames: ['operation', 'status'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5]
});

// Security metrics
const authFailures = new promClient.Counter({
  name: 'auth_failures_total',
  help: 'Total number of authentication failures',
  labelNames: ['reason']
});

const authSuccesses = new promClient.Counter({
  name: 'auth_successes_total',
  help: 'Total number of successful authentications'
});

const authorizationFailures = new promClient.Counter({
  name: 'authorization_failures_total',
  help: 'Total number of authorization failures',
  labelNames: ['requiredRoles', 'userRoles', 'permission']
});

const piiDetected = new promClient.Counter({
  name: 'pii_detected_total',
  help: 'Total instances of PII detected',
  labelNames: ['count']
});

// Error metrics
const errorCounter = new promClient.Counter({
  name: 'errors_total',
  help: 'Total number of errors',
  labelNames: ['type', 'code']
});

const validationErrors = new promClient.Counter({
  name: 'validation_errors_total',
  help: 'Total number of validation errors',
  labelNames: ['endpoint']
});

const notFoundCounter = new promClient.Counter({
  name: 'not_found_total',
  help: 'Total number of 404 errors',
  labelNames: ['path']
});

// Email metrics
const emailsSent = new promClient.Counter({
  name: 'emails_sent_total',
  help: 'Total number of emails sent',
  labelNames: ['status']
});

const emailSendDuration = new promClient.Histogram({
  name: 'email_send_duration_seconds',
  help: 'Duration of email send operations',
  labelNames: ['status'],
  buckets: [0.1, 0.5, 1, 2, 5, 10]
});

// System metrics
const serverStartTime = new promClient.Gauge({
  name: 'server_start_timestamp',
  help: 'Timestamp when the server started'
});

// Register all metrics
[
  httpRequestDuration, httpRequestsTotal, activeRequests,
  ingestionCounter, ingestionRecordsProcessed,
  dispatchCounter, dispatchLatency, dispatchErrors,
  requestDuration,
  authFailures, authSuccesses, authorizationFailures, piiDetected,
  errorCounter, validationErrors, notFoundCounter,
  emailsSent, emailSendDuration,
  serverStartTime
].forEach(metric => register.registerMetric(metric));

module.exports = {
  register,
  httpRequestDuration,
  httpRequestsTotal,
  activeRequests,
  ingestionCounter,
  ingestionRecordsProcessed,
  dispatchCounter,
  dispatchLatency,
  dispatchErrors,
  requestDuration,
  authFailures,
  authSuccesses,
  authorizationFailures,
  piiDetected,
  errorCounter,
  validationErrors,
  notFoundCounter,
  emailsSent,
  emailSendDuration,
  serverStartTime
};
