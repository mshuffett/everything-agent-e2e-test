# Security Documentation

## Security Architecture

### Authentication

The system uses JWT (JSON Web Tokens) for authentication:

- **Token Generation**: Tokens are signed with HS256 algorithm
- **Token Expiry**: Default 1 hour (configurable via `JWT_EXPIRY`)
- **Token Refresh**: Supported within 7-day window
- **Secret Requirements**: Minimum 32 characters, stored in environment variable

```javascript
// Token structure
{
  "sub": "user-id",
  "email": "user@example.com",
  "roles": ["operator"],
  "iat": 1234567890,
  "exp": 1234571490
}
```

### Authorization (RBAC)

Role-Based Access Control with hierarchical permissions:

| Role | Inherits | Permissions |
|------|----------|-------------|
| `admin` | operator, auditor, viewer | All operations, user management |
| `operator` | viewer | Ingest, dispatch operations |
| `auditor` | viewer | Audit log access |
| `viewer` | - | Read-only access |

**Permission Matrix:**

| Permission | Admin | Operator | Auditor | Viewer |
|------------|-------|----------|---------|--------|
| ingest:create | ✓ | ✓ | | |
| ingest:read | ✓ | ✓ | | ✓ |
| dispatch:create | ✓ | ✓ | | |
| dispatch:read | ✓ | ✓ | | ✓ |
| audit:read | ✓ | | ✓ | |
| audit:export | ✓ | | ✓ | |
| user:manage | ✓ | | | |

---

## PII Handling

### Detected PII Types

| Type | Pattern | Masking Format |
|------|---------|----------------|
| Email | `*@*.com` | `j***@domain.com` |
| Phone | `555-123-4567` | `***-***-4567` |
| SSN | `123-45-6789` | `***-**-6789` |
| Credit Card | `4111-1111-1111-1111` | `**** **** **** 1111` |
| IP Address | `192.168.1.1` | `***.***1.1` |

### PII-Sensitive Fields

The following field names trigger automatic masking:
- `ssn`, `socialSecurityNumber`
- `password`, `pwd`, `pass`
- `creditCard`, `cardNumber`, `cvv`
- `dob`, `dateOfBirth`
- `phone`, `mobile`
- `bankAccount`, `accountNumber`

### Data Handling Practices

1. **In Transit**: All PII is masked before logging
2. **At Rest**: Sensitive fields are redacted in storage
3. **In Logs**: PII patterns automatically detected and masked
4. **In Responses**: Original data preserved for authorized users

---

## Audit Trail

### Logged Events

| Event | Data Captured |
|-------|---------------|
| Authentication | userId, timestamp, success/failure, IP |
| Authorization Failure | userId, requiredRoles, resource |
| Ingestion | userId, recordCount, source |
| Dispatch | userId, destination, status |
| Configuration Change | userId, setting, oldValue, newValue |

### Audit Log Format

```json
{
  "id": "uuid",
  "timestamp": "ISO-8601",
  "action": "INGEST",
  "userId": "user-123",
  "resourceId": "resource-456",
  "resourceType": "ingestion",
  "details": {},
  "outcome": "success",
  "ipAddress": "192.168.1.1"
}
```

### Retention

- **Standard Logs**: 30 days
- **Audit Logs**: 90 days (compliance requirement)
- **Security Events**: 1 year

---

## Security Controls

### Network Security

- **CORS**: Restricted to allowed origins only
- **Rate Limiting**: 100 requests per 15 minutes per IP
- **Headers**: Helmet.js security headers enabled
  - X-Content-Type-Options: nosniff
  - X-Frame-Options: DENY
  - X-XSS-Protection: 1; mode=block
  - Strict-Transport-Security (in production)

### Input Validation

All inputs validated using Joi schemas:
- Type checking
- Length limits
- Pattern matching
- Required field enforcement

### Error Handling

- Production: Generic error messages (no stack traces)
- Development: Detailed errors for debugging
- All errors logged with context

---

## Security Checklist

### Deployment

- [ ] JWT_SECRET is unique and > 32 characters
- [ ] HTTPS enabled (TLS 1.2+)
- [ ] Environment variables not in code
- [ ] .env file not committed
- [ ] npm dependencies audited
- [ ] Security headers enabled

### Operations

- [ ] Audit logs backed up
- [ ] Log access restricted
- [ ] Secrets rotated quarterly
- [ ] Access reviews performed monthly
- [ ] Vulnerability scans weekly

### Incident Response

- [ ] Security contact defined
- [ ] Incident response plan documented
- [ ] Data breach procedure established
- [ ] Communication templates ready

---

## Vulnerability Management

### Dependency Scanning

```bash
# Check for vulnerabilities
npm audit

# Auto-fix where possible
npm audit fix

# Force fix (may break things)
npm audit fix --force
```

### Security Updates

1. Monitor npm advisories
2. Subscribe to security mailing lists
3. Apply critical patches within 24 hours
4. Apply high severity within 1 week

---

## Compliance

### Data Protection

- PII detection and masking
- Data minimization practices
- Right to deletion support (via API)
- Audit trail for data access

### Access Control

- Role-based permissions
- Principle of least privilege
- Session timeout enforcement
- Failed login tracking

### Logging & Monitoring

- Tamper-evident audit logs
- Real-time security alerts
- Access pattern monitoring
- Anomaly detection

---

## Security Contacts

| Role | Contact |
|------|---------|
| Security Lead | security@company.com |
| Incident Response | incident@company.com |
| Compliance | compliance@company.com |

**Report vulnerabilities to**: security@company.com

---

## Appendix: Security Configuration

### Recommended Environment Variables

```bash
# Authentication
JWT_SECRET=<random-32+-char-string>
JWT_EXPIRY=1h

# Network
ALLOWED_ORIGINS=https://app.yourdomain.com
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW_MS=900000

# Logging
LOG_LEVEL=info
AUDIT_RETENTION_DAYS=90
```

### Helmet Configuration

```javascript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));
```
