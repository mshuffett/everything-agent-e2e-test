#!/usr/bin/env node

const http = require('http');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

console.log('=== System Health Check ===\n');

const endpoints = [
  { path: '/health', name: 'Basic Health' },
  { path: '/health/ready', name: 'Readiness' },
  { path: '/health/live', name: 'Liveness' },
  { path: '/health/metrics', name: 'Metrics Endpoint' }
];

async function checkEndpoint(endpoint) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    
    http.get(`${BASE_URL}${endpoint.path}`, (res) => {
      const latency = Date.now() - startTime;
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          name: endpoint.name,
          path: endpoint.path,
          status: res.statusCode,
          latency,
          healthy: res.statusCode === 200
        });
      });
    }).on('error', (err) => {
      resolve({
        name: endpoint.name,
        path: endpoint.path,
        status: 'ERROR',
        error: err.message,
        healthy: false
      });
    });
  });
}

async function main() {
  const results = await Promise.all(endpoints.map(checkEndpoint));
  
  console.log('Endpoint Health:');
  console.log('-'.repeat(60));
  
  results.forEach(result => {
    const icon = result.healthy ? '✓' : '✗';
    const status = result.error || `${result.status} (${result.latency}ms)`;
    console.log(`${icon} ${result.name.padEnd(20)} ${result.path.padEnd(20)} ${status}`);
  });

  const allHealthy = results.every(r => r.healthy);
  const avgLatency = results.filter(r => r.latency).reduce((a, b) => a + b.latency, 0) / results.length;

  console.log('\n' + '='.repeat(60));
  console.log(`Overall Status: ${allHealthy ? 'HEALTHY' : 'UNHEALTHY'}`);
  console.log(`Average Latency: ${avgLatency.toFixed(0)}ms`);
  console.log('='.repeat(60));

  process.exit(allHealthy ? 0 : 1);
}

main();
