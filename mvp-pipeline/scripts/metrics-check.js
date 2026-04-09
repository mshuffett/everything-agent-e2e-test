#!/usr/bin/env node

const http = require('http');

const METRICS_URL = process.env.METRICS_URL || 'http://localhost:3000/health/metrics';

console.log('=== Metrics Health Check ===\n');

const requiredMetrics = [
  'http_request_duration_seconds',
  'http_requests_total',
  'ingestion_operations_total',
  'dispatch_operations_total',
  'auth_failures_total',
  'errors_total'
];

async function checkMetrics() {
  return new Promise((resolve) => {
    http.get(METRICS_URL, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const results = [];
        
        requiredMetrics.forEach(metric => {
          const found = data.includes(metric);
          results.push({
            metric,
            status: found ? 'FOUND' : 'MISSING'
          });
        });

        // Parse some metrics for current values
        const lines = data.split('\n');
        const metricValues = {};
        lines.forEach(line => {
          if (line.startsWith('#')) return;
          const match = line.match(/^([a-z_]+)({.*?})?\s+([\d.e+-]+)/);
          if (match) {
            const [, name, , value] = match;
            if (!metricValues[name]) metricValues[name] = [];
            metricValues[name].push(parseFloat(value));
          }
        });

        resolve({ results, metricValues, raw: data });
      });
    }).on('error', (err) => {
      console.error(`Failed to fetch metrics: ${err.message}`);
      console.log('Make sure the server is running on port 3000');
      resolve({ results: [], metricValues: {}, error: err.message });
    });
  });
}

async function main() {
  const { results, metricValues, error } = await checkMetrics();

  if (error) {
    console.log(`Error: ${error}`);
    console.log('\nTo test metrics:');
    console.log('1. Start the server: npm start');
    console.log('2. Run this check: npm run metrics:check');
    process.exit(1);
  }

  console.log('Required Metrics:');
  console.log('-'.repeat(50));
  
  let allFound = true;
  results.forEach(({ metric, status }) => {
    const icon = status === 'FOUND' ? '✓' : '✗';
    console.log(`${icon} ${metric}: ${status}`);
    if (status === 'MISSING') allFound = false;
  });

  console.log('\n' + '='.repeat(50));
  console.log('Current Metric Values:');
  console.log('-'.repeat(50));

  Object.entries(metricValues).slice(0, 10).forEach(([name, values]) => {
    const sum = values.reduce((a, b) => a + b, 0);
    console.log(`${name}: ${sum.toFixed(2)}`);
  });

  console.log('\n' + '='.repeat(50));
  
  if (allFound) {
    console.log('✓ All required metrics are being collected');
    process.exit(0);
  } else {
    console.log('✗ Some required metrics are missing');
    process.exit(1);
  }
}

main();
