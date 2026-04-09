const metrics = require('../utils/metrics');

function metricsMiddleware(req, res, next) {
  const start = process.hrtime.bigint();
  
  // Increment active requests
  metrics.activeRequests.inc({ method: req.method });

  // Track request
  res.on('finish', () => {
    const duration = Number(process.hrtime.bigint() - start) / 1e9;
    
    metrics.httpRequestDuration.observe(
      { 
        method: req.method, 
        route: req.route?.path || req.path,
        status: res.statusCode 
      },
      duration
    );

    metrics.httpRequestsTotal.inc({
      method: req.method,
      route: req.route?.path || req.path,
      status: res.statusCode
    });

    // Decrement active requests
    metrics.activeRequests.dec({ method: req.method });
  });

  next();
}

module.exports = metricsMiddleware;
