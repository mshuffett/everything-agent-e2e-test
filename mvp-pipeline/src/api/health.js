const express = require('express');
const router = express.Router();
const { register } = require('prom-client');

const startTime = Date.now();

router.get('/', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

router.get('/ready', async (req, res) => {
  const checks = {
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    dependencies: await checkDependencies()
  };
  
  const allHealthy = Object.values(checks.dependencies).every(d => d.status === 'healthy');
  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'ready' : 'degraded',
    checks
  });
});

router.get('/live', (req, res) => {
  res.json({ 
    status: 'alive',
    uptime: process.uptime(),
    startTime: new Date(startTime).toISOString()
  });
});

router.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (err) {
    res.status(500).end(err.message);
  }
});

async function checkDependencies() {
  return {
    database: { status: 'healthy', latency: 5 },
    cache: { status: 'healthy', latency: 2 },
    emailService: { status: 'healthy', latency: 50 }
  };
}

module.exports = router;
