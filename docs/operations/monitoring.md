# Monitoring and Observability

| Field | Value |
|-------|-------|
| **Document ID** | OPS-MON-001 |
| **Version** | 1.37.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Operations |
| **Owner** | Platform Engineering |

---

## Table of Contents

1. [Health Check Endpoints](#1-health-check-endpoints)
2. [Structured Logging](#2-structured-logging)
3. [Request Audit Logging](#3-request-audit-logging)
4. [Error Monitoring (Sentry)](#4-error-monitoring-sentry)
5. [Rate Limiting Observability](#5-rate-limiting-observability)
6. [Application Metrics](#6-application-metrics)
7. [Database Monitoring](#7-database-monitoring)
8. [Infrastructure Monitoring (AWS)](#8-infrastructure-monitoring-aws)
9. [Alert Thresholds and Escalation](#9-alert-thresholds-and-escalation)
10. [Security Event Monitoring](#10-security-event-monitoring)

---

## 1. Health Check Endpoints

The API Gateway exposes two health check endpoints at the root level (outside the `/v1/` prefix). These endpoints bypass authentication, rate limiting, and tenant isolation middleware.

### 1.1 Liveness Probe

```
GET /health
```

| Property | Value |
|----------|-------|
| **Purpose** | Confirms the process is running and accepting HTTP connections |
| **Response (healthy)** | `200 OK` -- `{"ok": true}` |
| **Response (unhealthy)** | No response (process crashed) |
| **Used by** | ALB health checks, ECS task health, Docker Compose health check |

This is a shallow check. It does not verify database or Redis connectivity. It confirms only that the Fastify HTTP server is accepting connections.

### 1.2 Readiness Probe

```
GET /health/ready
```

| Property | Value |
|----------|-------|
| **Purpose** | Confirms the application can serve business requests (database connected) |
| **Response (ready)** | `200 OK` -- `{"ok": true, "db": "connected"}` |
| **Response (not ready)** | `503 Service Unavailable` -- `{"ok": false, "db": "disconnected"}` |
| **Verification method** | Executes `SELECT 1` via Prisma raw query |
| **Used by** | ALB target group health checks, Kubernetes readiness probes |

### 1.3 Health Check Configuration

| Platform | Endpoint | Interval | Timeout | Failure Threshold |
|----------|----------|----------|---------|-------------------|
| Docker Compose (API) | `/health` | 30s | 10s | 3 consecutive |
| Docker Compose (Webapp) | `/health` | 30s | 10s | 3 consecutive |
| Docker Compose (Redis) | `redis-cli ping` | 10s | 5s | 5 consecutive |
| Docker Compose (PostgreSQL) | `pg_isready` | 10s | 5s | 5 consecutive |
| ALB Target Group | `/health` | 30s | 5s | 3 consecutive |
| ECS Task Health | `/health` | 30s | 5s | 3 consecutive |

---

## 2. Structured Logging

### 2.1 Logging Framework

The API Gateway uses **Pino** (via Fastify's built-in logger integration) for structured JSON logging. Every log entry is a JSON object written to stdout, suitable for ingestion by log aggregation systems (CloudWatch Logs, Datadog, ELK).

### 2.2 Log Levels

Log verbosity is controlled by the `LOG_LEVEL` environment variable, validated at startup by the Zod configuration schema.

| Level | Priority | Usage |
|-------|----------|-------|
| `fatal` | 60 | Unrecoverable errors; process will exit |
| `error` | 50 | Operation failures requiring investigation |
| `warn` | 40 | Degraded behavior (e.g., Redis unavailable, fallback activated) |
| `info` | 30 | Normal operational events (default level) |
| `debug` | 20 | Detailed diagnostic information |
| `trace` | 10 | Fine-grained tracing (Prisma queries, middleware execution) |
| `silent` | -- | Suppresses all output |

**Recommended production setting**: `info` (default). Use `warn` for high-throughput environments where log volume is a concern.

### 2.3 Standard Log Fields

Every Fastify request log entry includes:

| Field | Type | Description |
|-------|------|-------------|
| `level` | number | Pino log level |
| `time` | number | Unix timestamp (milliseconds) |
| `msg` | string | Human-readable message |
| `reqId` | string | Fastify-assigned request ID |
| `req.method` | string | HTTP method |
| `req.url` | string | Request URL |
| `res.statusCode` | number | Response status code |
| `responseTime` | number | Response time in milliseconds |

### 2.4 Privilege-Sensitive Operation Logging

When a privilege-sensitive RBAC action is performed (e.g., BAS lodgment, period locking, regulator token creation), the auth middleware emits an additional structured log entry:

| Field | Type | Description |
|-------|------|-------------|
| `event` | string | Always `"privilege_check"` |
| `action` | string | RBAC action name (e.g., `BAS_LODGE`, `PERIOD_LOCK`) |
| `userId` | string | Authenticated user ID |
| `organisationId` | string | Tenant organisation ID |
| `role` | string | User's role (`OWNER`, `ADMIN`, `MEMBER`, `REGULATOR`) |
| `homeOrgId` | string | Agent's home organisation (if operating on a client org) |
| `requestId` | string | Correlation ID for request tracing |

These log entries are emitted at `info` level and are critical for security audit trails.

---

## 3. Request Audit Logging

### 3.1 In-Memory Request Log

The `requestLoggerMiddleware` (registered as a Fastify `onResponse` hook) captures a structured record for every completed HTTP request. Records are stored in a ring buffer of up to 10,000 entries.

Each entry contains:

| Field | Type | Description |
|-------|------|-------------|
| `timestamp` | string | ISO 8601 timestamp |
| `requestId` | string | Unique request correlation ID |
| `method` | string | HTTP method |
| `url` | string | Request URL |
| `statusCode` | number | HTTP response status code |
| `durationMs` | number | Response time (rounded to 2 decimal places) |
| `organisationId` | string | Tenant ID (from auth context) |
| `userId` | string | Authenticated user ID (from auth context) |
| `userAgent` | string | Client User-Agent header |
| `ip` | string | Client IP address |
| `contentLength` | number | Response Content-Length header |

### 3.2 Exclusions

Health check requests (`/health`) are excluded from the request log to reduce noise.

### 3.3 Persistent Audit Log (Database)

In addition to the in-memory request log, the application writes audit entries to the `AuditLog` database table for compliance-relevant operations. The `AuditLog` model is protected by the immutability middleware: once written, records cannot be updated or deleted via Prisma.

---

## 4. Error Monitoring (Sentry)

### 4.1 Configuration

Sentry integration is optional and activated only when the `SENTRY_DSN` environment variable is set.

```typescript
Sentry.init({
  dsn: sentryDsn,
  environment: config.nodeEnv,
  tracesSampleRate: config.nodeEnv === 'production' ? 0.1 : 1.0,
});
```

| Parameter | Production | Development |
|-----------|-----------|-------------|
| Trace sample rate | 10% | 100% |
| Environment tag | `production` | `development` |
| Sensitive header scrubbing | Enabled | Enabled |

### 4.2 Sensitive Data Scrubbing

The `beforeSend` hook removes sensitive headers before transmitting error events to Sentry:

| Header | Action |
|--------|--------|
| `authorization` | Deleted from event |
| `cookie` | Deleted from event |

### 4.3 Captured Events

Sentry captures:
- Unhandled exceptions reaching the Fastify error handler
- Generic `Error` instances (not operational errors with known status codes)
- Performance traces at the configured sample rate

### 4.4 Integration with Alert Thresholds

Configure Sentry alert rules to trigger notifications when:
- Error count exceeds baseline by 2x in a 5-minute window
- New error types (first-seen issues) appear in production
- Error rate exceeds 5% of total requests

---

## 5. Rate Limiting Observability

### 5.1 Rate Limit Categories

The rate limiter classifies requests into categories with distinct thresholds:

| Category | Route Pattern | Limit | Window |
|----------|--------------|-------|--------|
| `auth` | `/v1/auth/*` | 20 requests | 60 seconds |
| `regulator` | `/v1/regulator/*` | 60 requests | 60 seconds |
| `evidence` | `*/evidence*` | 30 requests | 60 seconds |
| `default` | All other routes | 100 requests | 60 seconds |

### 5.2 Response Headers

Every non-health-check response includes rate limit headers:

| Header | Description |
|--------|-------------|
| `X-RateLimit-Limit` | Maximum requests allowed in the window |
| `X-RateLimit-Remaining` | Requests remaining in the current window |
| `X-RateLimit-Reset` | Seconds until the window resets |
| `Retry-After` | Seconds to wait (only on 429 responses) |

### 5.3 Backend Selection

| Backend | Condition | Use Case |
|---------|-----------|----------|
| In-memory (`InMemoryRateLimitStore`) | Default, or Redis unavailable | Single-instance, development |
| Redis (`RedisRateLimitStore`) | `REDIS_URL` environment variable set | Multi-instance production |

If the Redis backend fails to connect, it gracefully falls back to in-memory rate limiting with a warning log:

```
WARNING: Redis rate limiter unavailable, falling back to in-memory
```

### 5.4 Rate Limit Violations

When a client exceeds the rate limit, the server responds with:

```json
{
  "error": "Too Many Requests",
  "message": "Rate limit exceeded. Try again in <N> seconds.",
  "retryAfter": <N>
}
```

Monitor the frequency of 429 responses as an indicator of potential abuse or misconfigured clients.

---

## 6. Application Metrics

The following metrics are derivable from structured logs and the request audit log:

### 6.1 Request Metrics

| Metric | Source | Computation |
|--------|--------|-------------|
| Request count by endpoint | Request log | Count entries grouped by `method` + `url` |
| Response time distribution (p50, p95, p99) | Request log | Percentile calculation on `durationMs` |
| Error rate (4xx) | Request log | Count where `statusCode` 400-499 / total |
| Error rate (5xx) | Request log | Count where `statusCode` 500-599 / total |
| Throughput (req/sec) | Request log | Count per second over sliding window |

### 6.2 Authentication Metrics

| Metric | Source | Computation |
|--------|--------|-------------|
| Auth failure rate | Request log | Count where `statusCode` = 401 per minute |
| JWT token expiry rejections | Sentry / structured logs | Count of "Invalid or expired token" errors |
| Refresh token usage | AuditLog | Count of refresh token rotation events |

### 6.3 Business Metrics

| Metric | Source | Computation |
|--------|--------|-------------|
| BAS preparations | AuditLog | Count where `entityType` = 'BAS' and `action` = 'PREPARE' |
| Period lock operations | AuditLog | Count where `action` = 'LOCK' |
| Evidence pack generations | AuditLog | Count where `entityType` = 'Evidence' |
| AI feature usage | AuditLog | Count where `entityType` in AI-related types |

### 6.4 Tenant Isolation Metrics

| Metric | Severity | Source |
|--------|----------|--------|
| Tenant isolation violation | P0 (Critical) | Application error logs, SecurityAuditLog |
| Cross-tenant query attempt | P0 (Critical) | Prisma middleware logs |

Any tenant isolation violation must be treated as a P0 incident regardless of volume.

---

## 7. Database Monitoring

### 7.1 Prisma Query Logging

At `debug` log level, Prisma emits query-level logs including:
- SQL statement (parameterized)
- Execution duration
- Connection pool status

### 7.2 Connection Pool

Prisma manages a connection pool to PostgreSQL. Monitor:

| Metric | Warning Threshold | Critical Threshold |
|--------|-------------------|-------------------|
| Active connections | >80% of pool max | >95% of pool max |
| Query wait time | >100ms | >500ms |
| Connection errors | Any | Sustained |

### 7.3 Migration Status

Verify migration status after any deployment:

```bash
npx prisma migrate status
```

A healthy system reports all migrations as applied. Any pending migrations indicate a deployment issue.

### 7.4 Immutability Enforcement

The Prisma middleware stack (registered in `prisma.ts`) enforces:

1. **Immutability**: Blocks `update` and `delete` operations on `LedgerEntry`, `AuditLog`, and `SecurityAuditLog` models.
2. **Soft Delete**: Converts `delete` to `update(deletedAt)` for `Account`, `Obligation`, `Alert`, and `Incident` models.
3. **Tenant Isolation**: Auto-injects `organisationId` filter on all queries for 34 tenant-scoped models.

Any attempt to bypass these constraints generates an error that should be logged and investigated.

---

## 8. Infrastructure Monitoring (AWS)

### 8.1 CloudWatch Metrics

| Service | Key Metrics | Namespace |
|---------|------------|-----------|
| ECS Fargate | CPUUtilization, MemoryUtilization, RunningTaskCount | AWS/ECS |
| RDS PostgreSQL | CPUUtilization, FreeableMemory, DatabaseConnections, ReadLatency, WriteLatency | AWS/RDS |
| ALB | RequestCount, TargetResponseTime, HTTPCode_Target_5XX_Count, HealthyHostCount, UnHealthyHostCount | AWS/ApplicationELB |
| ElastiCache | CPUUtilization, CurrConnections, CacheHitRate, Evictions | AWS/ElastiCache |
| CloudFront | Requests, BytesDownloaded, 4xxErrorRate, 5xxErrorRate | AWS/CloudFront |

### 8.2 CloudWatch Alarms

| Alarm | Metric | Threshold | Period | Action |
|-------|--------|-----------|--------|--------|
| High 5xx Rate | `HTTPCode_Target_5XX_Count` | > 10 in 5 minutes | 5 min | SNS notification to on-call |
| Unhealthy Targets | `UnHealthyHostCount` | > 0 for 3 periods | 1 min | SNS notification to on-call |
| High CPU (API) | ECS `CPUUtilization` | > 80% for 5 minutes | 1 min | Auto-scaling trigger |
| High Memory (API) | ECS `MemoryUtilization` | > 85% for 5 minutes | 1 min | Auto-scaling trigger |
| RDS High CPU | RDS `CPUUtilization` | > 80% for 10 minutes | 5 min | SNS notification to on-call |
| RDS Low Memory | RDS `FreeableMemory` | < 256 MB | 5 min | SNS notification to on-call |
| RDS Connection Saturation | RDS `DatabaseConnections` | > 80% of max | 5 min | SNS notification to on-call |

### 8.3 Log Aggregation

ECS Fargate tasks are configured to send container stdout/stderr to CloudWatch Logs:

| Log Group | Source | Retention |
|-----------|--------|-----------|
| `/ecs/clearcompliance-api` | API Gateway container | 30 days |
| `/ecs/clearcompliance-webapp` | Webapp (Nginx) container | 14 days |

Use CloudWatch Logs Insights for ad-hoc queries:

```
# Find all 5xx errors in the last hour
fields @timestamp, @message
| filter @message like /statusCode.*5\d\d/
| sort @timestamp desc
| limit 50
```

---

## 9. Alert Thresholds and Escalation

### 9.1 Alert Severity Matrix

| Metric | Warning | Critical | Response Time | Action |
|--------|---------|----------|---------------|--------|
| 5xx error rate | > 1% of requests | > 5% of requests | 15 min | Page on-call, investigate root cause |
| Response time p95 | > 500ms | > 2s | 30 min | Investigate slow queries, check DB load |
| Auth failure rate | > 10/min | > 50/min | 15 min | Check for brute force attack, review logs |
| Rate limit triggers (429s) | > 50/min | > 200/min | 30 min | Identify abusive client, consider block |
| Tenant isolation violation | Any occurrence | Any occurrence | Immediate | P0 incident (see Section 10) |
| Health check failure | 1 consecutive failure | 3 consecutive failures | Automatic | Auto-restart (ECS), investigate if recurring |
| Database connection errors | Any occurrence | > 5 in 1 min | 15 min | Check RDS status, connection pool |
| Redis connection failure | Any occurrence | Sustained > 5 min | 30 min | Check ElastiCache, verify fallback active |

### 9.2 Escalation Path

| Severity | First Responder | Escalation | SLA |
|----------|----------------|------------|-----|
| P0 (Critical) | On-call engineer | Engineering lead within 15 min | Acknowledge < 15 min, mitigate < 1 hour |
| P1 (High) | On-call engineer | Team lead within 1 hour | Acknowledge < 30 min, resolve < 4 hours |
| P2 (Medium) | On-call engineer | -- | Acknowledge < 2 hours, resolve < 24 hours |
| P3 (Low) | Backlog triage | -- | Next sprint |

---

## 10. Security Event Monitoring

### 10.1 Events Requiring Immediate Investigation

| Event | Detection Method | Severity |
|-------|-----------------|----------|
| Tenant isolation violation | Prisma middleware error + SecurityAuditLog | P0 |
| Authentication bypass attempt | 401 responses to production header-based auth | P1 |
| Evidence signing key compromise indicator | Verification failures on previously-signed packs | P0 |
| Mass token revocation | Spike in refresh token deletions | P1 |
| Privilege escalation attempt | Authorization errors for sensitive actions | P1 |
| Anomalous data access patterns | Unusual volume of reads for a single tenant | P2 |

### 10.2 Security Audit Log (Database)

The `SecurityAuditLog` model records security-relevant events with risk scores. Query for high-risk events:

```sql
SELECT * FROM "SecurityAuditLog"
WHERE "riskScore" >= 70
ORDER BY "createdAt" DESC
LIMIT 100;
```

### 10.3 Correlation

All log entries include a `requestId` field that serves as a correlation ID across:
- Pino structured logs
- Request audit log entries
- AuditLog database records
- Sentry error events

Use this ID to trace a single request across all observability layers.

---

*End of document OPS-MON-001*
