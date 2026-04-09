# Dispatch Pipeline MVP

Production-ready data ingestion and dispatch pipeline with comprehensive security, monitoring, and operational support.

## Features

- **Data Ingestion**: Process and validate incoming data records
- **Multi-Channel Dispatch**: Email, webhook, and queue delivery
- **Security**: JWT authentication, RBAC, PII masking
- **Observability**: Prometheus metrics, structured logging, audit trail
- **Reliability**: Input validation, error handling, health checks

## Quick Start

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your settings

# Run tests
npm test

# Start server
npm start

# Development mode
npm run dev
```

## API Endpoints

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/health` | GET | No | Health check |
| `/health/ready` | GET | No | Readiness probe |
| `/health/live` | GET | No | Liveness probe |
| `/health/metrics` | GET | No | Prometheus metrics |
| `/api/ingest` | POST | Yes | Ingest data records |
| `/api/dispatch` | POST | Yes | Dispatch to destination |
| `/api/dispatch/:id` | GET | Yes | Get dispatch status |
| `/api/audit` | GET | Yes | Query audit logs |

## Authentication

Include JWT token in Authorization header:

```bash
curl -X POST http://localhost:3000/api/ingest \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"source":"test","records":[{"id":"1","data":"value"}]}'
```

## Roles

| Role | Permissions |
|------|-------------|
| admin | Full access |
| operator | Ingest and dispatch |
| auditor | View audit logs |
| viewer | Read-only access |

## Project Structure

```
├── src/
│   ├── api/           # Route handlers
│   ├── middleware/    # Auth, RBAC, PII, metrics
│   ├── services/      # Business logic
│   └── utils/         # Logger, metrics, validators
├── tests/
│   ├── unit/          # Unit tests
│   ├── integration/   # Integration tests
│   └── e2e/           # End-to-end tests
├── docs/              # Documentation
├── monitoring/        # Alerts and dashboards
└── scripts/           # Operational scripts
```

## Scripts

```bash
npm test              # Run all tests
npm run test:unit     # Unit tests only
npm run test:e2e      # E2E tests only
npm run security:audit # Security checks
npm run metrics:check  # Verify metrics
npm run health:check   # Health verification
```

## Documentation

- [Launch Checklist](docs/LAUNCH_CHECKLIST.md)
- [Operations Runbook](docs/RUNBOOK.md)
- [Rollback Procedure](docs/ROLLBACK.md)
- [Security Guide](docs/SECURITY.md)

## Monitoring

Metrics available at `/health/metrics` in Prometheus format:

- `http_request_duration_seconds` - Request latency
- `ingestion_operations_total` - Ingestion count
- `dispatch_operations_total` - Dispatch count
- `auth_failures_total` - Auth failures
- `errors_total` - Error count

Import `monitoring/dashboard.json` into Grafana for visualization.

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | 3000 | Server port |
| `NODE_ENV` | No | development | Environment |
| `JWT_SECRET` | Yes | - | JWT signing secret |
| `JWT_EXPIRY` | No | 1h | Token expiration |
| `SMTP_HOST` | No | localhost | Email server |
| `LOG_LEVEL` | No | info | Logging level |

## License

MIT
