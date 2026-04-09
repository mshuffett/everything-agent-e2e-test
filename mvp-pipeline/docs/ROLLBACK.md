# Rollback Procedure

## When to Rollback

Initiate rollback if ANY of these conditions are met:

| Condition | Threshold | Duration |
|-----------|-----------|----------|
| Error Rate | > 5% | 5 minutes |
| P95 Latency | > 5 seconds | 10 minutes |
| Service Outage | Complete | 2 minutes |
| Security Incident | Any | Immediate |
| Data Integrity | Any | Immediate |

---

## Pre-Rollback Checklist

- [ ] Confirm rollback criteria met
- [ ] Notify on-call team lead
- [ ] Document current state (errors, metrics)
- [ ] Identify rollback target version
- [ ] Verify rollback target is stable

---

## Rollback Procedure

### Step 1: Assess Situation (2 minutes)

```bash
# Check current error rate
curl -s localhost:3000/health/metrics | grep errors_total

# Check current health
curl -s localhost:3000/health/ready

# Get current version
cat package.json | grep version
```

### Step 2: Notify Stakeholders (1 minute)

1. Post to #incidents Slack channel:
   ```
   🚨 INCIDENT: Initiating rollback for Dispatch Pipeline
   Reason: [ERROR_RATE/LATENCY/OUTAGE/SECURITY]
   Current version: X.X.X
   Target version: Y.Y.Y
   ```

2. Update status page to "Degraded"

### Step 3: Execute Rollback (5 minutes)

#### Option A: Container/Docker Rollback

```bash
# List available versions
docker images dispatch-pipeline

# Stop current container
docker stop dispatch-pipeline-current

# Start previous version
docker run -d \
  --name dispatch-pipeline-rollback \
  -p 3000:3000 \
  --env-file .env.production \
  dispatch-pipeline:previous-stable

# Verify health
curl -s http://localhost:3000/health/ready
```

#### Option B: Git-Based Rollback

```bash
# Identify stable commit
git log --oneline -10

# Checkout stable version
git checkout <stable-commit-hash>

# Install dependencies
npm ci --production

# Restart service
pm2 restart dispatch-pipeline
# OR
systemctl restart dispatch-pipeline
```

#### Option C: Blue-Green Rollback

```bash
# Switch load balancer to green (previous) environment
./scripts/switch-environment.sh green

# Verify green environment health
curl -s http://green.internal:3000/health/ready

# Update DNS/routing if needed
```

### Step 4: Verify Rollback (5 minutes)

```bash
# Check service health
curl -s localhost:3000/health | jq

# Verify error rate dropping
watch -n 5 'curl -s localhost:3000/health/metrics | grep errors_total'

# Run smoke tests
./scripts/smoke-test.sh

# Check critical paths
curl -X POST localhost:3000/api/ingest \
  -H "Authorization: Bearer $TEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"source":"rollback-test","records":[{"id":"1"}]}'
```

### Step 5: Post-Rollback (10 minutes)

1. **Update Status Page**
   - Change to "Monitoring" status
   - Add incident update

2. **Notify Stakeholders**
   ```
   ✅ Rollback complete for Dispatch Pipeline
   Current version: Y.Y.Y (rolled back from X.X.X)
   Status: Monitoring
   Next steps: Root cause analysis
   ```

3. **Monitor for 30 minutes**
   - Watch error rates
   - Check latency metrics
   - Verify all dispatches succeeding

4. **Create Incident Ticket**
   - Document timeline
   - Attach metrics screenshots
   - Assign for root cause analysis

---

## Rollback Decision Matrix

| Symptom | Severity | Action |
|---------|----------|--------|
| Single endpoint errors | Low | Debug, no rollback |
| Widespread 5xx errors | High | Rollback |
| Memory leak | Medium | Restart first, then rollback |
| Security vulnerability | Critical | Immediate rollback |
| Data corruption | Critical | Rollback + data restore |
| Performance degradation | Medium | Scale first, then rollback |

---

## Failed Rollback Procedure

If rollback fails:

1. **Escalate Immediately**
   - Contact L3 support
   - Page infrastructure team

2. **Enable Maintenance Mode**
   ```bash
   # Return maintenance page
   ./scripts/maintenance-mode.sh on
   ```

3. **Manual Recovery**
   - Use backup deployment
   - Consider full environment rebuild

4. **Communication**
   - Update status page to "Major Outage"
   - Send executive notification
   - Prepare customer communication

---

## Post-Incident Requirements

Within 24 hours:
- [ ] Complete incident timeline
- [ ] Identify root cause
- [ ] Document contributing factors
- [ ] Propose preventive measures
- [ ] Schedule post-mortem meeting

Within 1 week:
- [ ] Publish post-mortem
- [ ] Implement quick fixes
- [ ] Update runbook if needed
- [ ] Review monitoring/alerting gaps

---

## Emergency Contacts

| Role | Name | Contact |
|------|------|---------|
| On-Call Primary | | |
| On-Call Secondary | | |
| Engineering Manager | | |
| VP Engineering | | |
| Security (if breach) | | |

---

## Rollback Scripts Location

```
/scripts/rollback/
├── docker-rollback.sh
├── git-rollback.sh
├── blue-green-switch.sh
├── maintenance-mode.sh
└── smoke-test.sh
```

Ensure all scripts are tested monthly as part of disaster recovery drills.
