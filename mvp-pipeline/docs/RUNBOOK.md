# Operations Runbook

## Service Overview

**Service Name:** Dispatch Pipeline MVP  
**Purpose:** Ingest data, process it, and dispatch to various destinations (email, webhook, queue)  
**Owner:** Engineering Team  
**On-Call:** See PagerDuty schedule

---

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Client    │────▶│  API Server  │────▶│  Dispatch   │
│  (UI/API)   │     │  (Express)   │     │  Services   │
└─────────────┘     └──────────────┘     └─────────────┘
                           │                    │
                    ┌──────┴──────┐      ┌──────┴──────┐
                    │             │      │             │
                    ▼             ▼      ▼             ▼
              ┌──────────┐  ┌─────────┐  ┌─────────┐  ┌───────┐
              │  Metrics │  │  Audit  │  │  Email  │  │Webhook│
              │(Prometheus)│  │  Logs  │  │  SMTP   │  │  API  │
              └──────────┘  └─────────┘  └─────────┘  └───────┘
```

---

## Key Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/health` | GET | Basic health check |
| `/health/ready` | GET | Readiness probe |
| `/health/live` | GET | Liveness probe |
| `/health/metrics` | GET | Prometheus metrics |
| `/api/ingest` | POST | Data ingestion |
| `/api/dispatch` | POST | Dispatch execution |
| `/api/dispatch/:id` | GET | Dispatch status |
| `/api/audit` | GET | Audit log query |

---

## Common Operations

### Starting the Service

```bash
# Production
NODE_ENV=production npm start

# Development
npm run dev
```

### Checking Service Health

```bash
# Quick health check
curl http://localhost:3000/health

# Detailed readiness
curl http://localhost:3000/health/ready

# View metrics
curl http://localhost:3000/health/metrics
```

### Viewing Logs

```bash
# Application logs
tail -f logs/combined.log

# Error logs only
tail -f logs/error.log

# Audit logs
tail -f logs/audit.log

# Structured log parsing
cat logs/combined.log | jq '.message'
```

### Running Tests

```bash
# All tests
npm test

# Unit tests only
npm run test:unit

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e
```

### Security Checks

```bash
# Run security audit
npm run security:audit

# Check npm vulnerabilities
npm audit

# Fix vulnerabilities
npm audit fix
```

---

## Troubleshooting Guide

### High Error Rate

**Symptoms:**
- Alert: `HighErrorRate`
- Increased errors in dashboard
- Client complaints

**Investigation:**
1. Check error logs: `tail -f logs/error.log`
2. Review recent deployments
3. Check external dependencies (SMTP, webhooks)
4. Review rate limiting status

**Resolution:**
1. Identify error pattern from logs
2. If external service issue, check service status
3. If code issue, consider rollback
4. If rate limiting, adjust limits or scale

### High Latency

**Symptoms:**
- Alert: `HighLatency`
- P95 latency > 2s on dashboard
- Slow API responses

**Investigation:**
1. Check `/health/metrics` for latency breakdown
2. Review active requests: `http_active_requests`
3. Check memory usage: `process_resident_memory_bytes`
4. Review recent traffic patterns

**Resolution:**
1. If memory issue, restart service
2. If traffic spike, scale horizontally
3. If specific endpoint slow, review code
4. Enable caching if appropriate

### Authentication Failures

**Symptoms:**
- Alert: `HighAuthFailures`
- Spike in `auth_failures_total`
- User login complaints

**Investigation:**
1. Check auth failure reasons in logs
2. Review IP addresses of failures
3. Check for expired tokens
4. Verify JWT secret configuration

**Resolution:**
1. If brute force, implement IP blocking
2. If token issues, verify JWT_SECRET
3. If widespread, check auth service
4. Consider token refresh issues

### Dispatch Failures

**Symptoms:**
- Alert: `DispatchFailureRate`
- `dispatch_operations_total{status="error"}` increasing
- Email/webhook not delivered

**Investigation:**
1. Check dispatch error logs
2. Verify SMTP configuration
3. Test webhook endpoints manually
4. Review payload sizes

**Resolution:**
1. For email: Check SMTP credentials, server status
2. For webhooks: Verify endpoint availability
3. For queues: Check queue service health
4. Consider retry with backoff

### Service Unresponsive

**Symptoms:**
- Alert: `ServiceDown`
- Health check failing
- No metrics being collected

**Investigation:**
1. Check if process is running: `ps aux | grep node`
2. Check port binding: `lsof -i :3000`
3. Review system resources (CPU, memory, disk)
4. Check for crash in logs

**Resolution:**
1. Restart service: `npm start`
2. If crash loop, check error logs
3. If resource issue, scale resources
4. If persistent, rollback last deployment

---

## Monitoring & Alerts

### Key Metrics to Watch

| Metric | Warning Threshold | Critical Threshold |
|--------|-------------------|-------------------|
| Error Rate | > 1% | > 5% |
| P95 Latency | > 1s | > 5s |
| Auth Failures | > 10/min | > 50/min |
| Dispatch Failures | > 5% | > 10% |
| Memory Usage | > 400MB | > 512MB |

### Alert Response SLAs

| Severity | Response Time | Resolution Time |
|----------|---------------|-----------------|
| Critical | 5 minutes | 30 minutes |
| Warning | 15 minutes | 2 hours |
| Info | 1 hour | Next business day |

---

## Maintenance Procedures

### Scheduled Maintenance

1. Notify stakeholders 24 hours in advance
2. Update status page
3. Perform maintenance during low-traffic window
4. Verify health after maintenance
5. Update stakeholders on completion

### Log Rotation

Logs rotate automatically when reaching size limits:
- `combined.log`: 10MB, keep 10 files
- `error.log`: 10MB, keep 5 files
- `audit.log`: 100MB, keep 90 files (compliance)

### Database Maintenance

Currently using in-memory storage. For production:
- Schedule regular backups
- Monitor storage usage
- Plan capacity for growth

---

## Escalation Path

1. **L1 - On-Call Engineer**
   - First responder
   - Initial triage and common fixes
   
2. **L2 - Engineering Lead**
   - Complex issues
   - Architecture decisions
   
3. **L3 - Security/Infrastructure**
   - Security incidents
   - Infrastructure failures
   
4. **Management**
   - Major outages (>30 min)
   - Data breaches
   - Customer escalations

---

## Useful Commands

```bash
# Check service status
curl -s localhost:3000/health | jq

# Get metrics summary
curl -s localhost:3000/health/metrics | grep -E "^(http_requests|errors)"

# Test ingestion
curl -X POST localhost:3000/api/ingest \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"source":"test","records":[{"id":"1"}]}'

# View active connections
netstat -an | grep 3000

# Check memory usage
ps -o pid,rss,command -p $(pgrep -f "node src/index.js")
```
