# MVP Launch Checklist

## Pre-Launch Requirements

### 1. Security Review ✅

- [ ] **RBAC Configuration**
  - [ ] Role hierarchy validated (admin > operator > viewer)
  - [ ] Permission mappings reviewed
  - [ ] Default roles assigned correctly
  - [ ] Admin accounts use strong passwords

- [ ] **Authentication**
  - [ ] JWT secret is production-grade (min 32 characters)
  - [ ] Token expiration configured appropriately
  - [ ] Refresh token mechanism tested

- [ ] **PII Handling**
  - [ ] PII patterns cover all required data types
  - [ ] Masking verified in logs and responses
  - [ ] Data retention policies documented

- [ ] **Audit Trail**
  - [ ] All critical operations logged
  - [ ] Audit logs tamper-evident
  - [ ] Retention period configured (90 days minimum)

### 2. Quality Assurance ✅

- [ ] **Test Coverage**
  - [ ] Unit tests passing (>80% coverage)
  - [ ] Integration tests passing
  - [ ] E2E tests passing
  - [ ] Security tests passing

- [ ] **Code Quality**
  - [ ] No critical linting errors
  - [ ] Dependencies audited (`npm audit`)
  - [ ] No hardcoded secrets in codebase

### 3. Observability ✅

- [ ] **Metrics**
  - [ ] Prometheus metrics exposed at `/health/metrics`
  - [ ] Business metrics tracked (ingestion, dispatch)
  - [ ] Error metrics tracked
  - [ ] Latency histograms configured

- [ ] **Logging**
  - [ ] Structured logging enabled
  - [ ] Log levels appropriate for production
  - [ ] Sensitive data excluded from logs
  - [ ] Log rotation configured

- [ ] **Alerting**
  - [ ] High error rate alert configured
  - [ ] High latency alert configured
  - [ ] Service down alert configured
  - [ ] Auth failure alert configured

- [ ] **Dashboards**
  - [ ] Grafana dashboard deployed
  - [ ] Key metrics visible
  - [ ] SLA tracking enabled

### 4. Infrastructure ✅

- [ ] **Environment Configuration**
  - [ ] Production `.env` file secured
  - [ ] Environment variables validated
  - [ ] Secrets managed properly (not in code)

- [ ] **Network Security**
  - [ ] HTTPS/TLS enabled
  - [ ] CORS configured for allowed origins only
  - [ ] Rate limiting enabled
  - [ ] Security headers (helmet) enabled

- [ ] **Scaling & Reliability**
  - [ ] Health checks configured (`/health/ready`, `/health/live`)
  - [ ] Graceful shutdown implemented
  - [ ] Error handling comprehensive
  - [ ] Retry logic for external services

### 5. Documentation ✅

- [ ] **Operational**
  - [ ] Runbook completed
  - [ ] Rollback procedure documented
  - [ ] On-call escalation path defined

- [ ] **API**
  - [ ] API endpoints documented
  - [ ] Authentication flow documented
  - [ ] Error codes documented

---

## Launch Day Procedure

### T-24 Hours
- [ ] Final security scan
- [ ] Backup current state
- [ ] Notify stakeholders
- [ ] Confirm on-call schedule

### T-1 Hour
- [ ] Verify all systems healthy
- [ ] Confirm monitoring active
- [ ] Test rollback procedure
- [ ] Stage deployment artifacts

### Launch (T-0)
- [ ] Deploy to production
- [ ] Verify health endpoints
- [ ] Smoke test critical paths
- [ ] Monitor error rates

### T+1 Hour
- [ ] Review metrics dashboard
- [ ] Check for anomalies
- [ ] Validate audit logs
- [ ] Confirm email delivery working

### T+24 Hours
- [ ] Full system review
- [ ] Performance baseline established
- [ ] Document any issues
- [ ] Update runbook if needed

---

## Sign-Off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Engineering Lead | | | |
| Security | | | |
| Operations | | | |
| Product Owner | | | |

---

## Emergency Contacts

| Role | Contact | Phone |
|------|---------|-------|
| On-Call Engineer | | |
| Security Lead | | |
| Infrastructure | | |
| Escalation Manager | | |

---

## Rollback Trigger Criteria

Initiate rollback if ANY of the following occur:
1. Error rate exceeds 5% for more than 5 minutes
2. P95 latency exceeds 5 seconds for more than 10 minutes
3. Complete service outage lasting more than 2 minutes
4. Security incident detected
5. Data integrity issues identified

See [ROLLBACK.md](./ROLLBACK.md) for rollback procedure.
