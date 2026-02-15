# Observability

This document describes the observability setup for ClearCompliance.

---

## Logging

### Log Format

All logs are structured JSON (Pino format via Fastify):

```json
{
  "level": 30,
  "time": 1706620800000,
  "pid": 12345,
  "hostname": "api-gateway",
  "reqId": "abc123",
  "req": {
    "method": "POST",
    "url": "/periods",
    "headers": {...}
  },
  "res": {
    "statusCode": 201
  },
  "responseTime": 45.67,
  "msg": "request completed"
}
```

### Log Levels

| Level | Value | When to Use |
|-------|-------|-------------|
| `fatal` | 60 | Unrecoverable errors |
| `error` | 50 | Errors that need attention |
| `warn` | 40 | Unusual but handled situations |
| `info` | 30 | Normal operations (default) |
| `debug` | 20 | Detailed debugging info |
| `trace` | 10 | Very detailed tracing |
| `silent` | - | No logging |

### Configuration

Set via `LOG_LEVEL` environment variable:

```bash
export LOG_LEVEL=debug  # For development
export LOG_LEVEL=info   # For production (default)
```

---

## Request Tracing

### Request ID

Every request gets a unique identifier for correlation:

1. Client can send `X-Request-ID` header
2. If not provided, server generates UUID
3. ID is included in all logs for that request
4. ID is stored in audit events for tracing

### Flow

```
Client -> X-Request-ID: abc123
           |
           v
     requestIdMiddleware
           |
           v
     request.requestId = "abc123"
           |
           v
     All logs include reqId: "abc123"
           |
           v
     Response includes X-Request-ID: abc123
```

### Audit Correlation

Audit events include the request ID:

```typescript
await auditService.emitAuditEvent({
  organisationId,
  entityType: 'Period',
  entityId: period.id,
  action: 'LOCK',
  actorUserId: auth.userId,
  requestId: request.requestId, // From middleware
  metadata: { version: period.version }
});
```

---

## Metrics (Future)

### Planned Metrics

| Metric | Type | Description |
|--------|------|-------------|
| `http_requests_total` | Counter | Total HTTP requests |
| `http_request_duration_seconds` | Histogram | Request latency |
| `db_query_duration_seconds` | Histogram | Database query time |
| `audit_events_total` | Counter | Audit events emitted |
| `evidence_packs_generated` | Counter | Evidence packs created |

### Implementation Plan

1. Add Prom-client or similar library
2. Expose `/metrics` endpoint
3. Configure Prometheus scraping
4. Create Grafana dashboards

---

## Health Checks

### Endpoints

| Endpoint | Purpose | Response |
|----------|---------|----------|
| `GET /health` | Basic health | `{"ok": true}` |

### Future Improvements

```json
{
  "status": "healthy",
  "checks": {
    "database": "healthy",
    "redis": "healthy"
  },
  "version": "0.1.0",
  "uptime": 3600
}
```

---

## Error Tracking (Future)

### Planned Integration

- Sentry or similar for error aggregation
- Automatic error grouping
- Release tracking
- Source maps for stack traces

### Error Context

Errors should include:

- Request ID
- Organisation ID (if authenticated)
- User ID (if authenticated)
- Action being performed
- Relevant entity IDs

---

## Audit Trail

### Audit Events

All significant operations are logged to the `AuditLog` table:

| Field | Purpose |
|-------|---------|
| `organisationId` | Tenant scoping |
| `entityType` | What was affected |
| `entityId` | Which record |
| `action` | What happened |
| `actorUserId` | Who did it |
| `requestId` | Request correlation |
| `currentHash` | Integrity verification |
| `previousHash` | Chain continuity |
| `changes` | Before/after values |
| `metadata` | Additional context |

### Query Endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /audit/logs` | List audit events |
| `GET /audit/logs/:id` | Get specific event |
| `GET /audit/verify` | Verify chain integrity |

---

## Production Recommendations

### Log Aggregation

1. Ship logs to centralized system (ELK, CloudWatch, etc.)
2. Set up log retention policy
3. Create alerts for error spikes

### Dashboards

1. Request rate and latency
2. Error rate by endpoint
3. Authentication failures
4. Audit event volume
5. Evidence pack generation

### Alerting

| Alert | Condition | Priority |
|-------|-----------|----------|
| High error rate | >1% 5xx in 5min | P1 |
| Slow responses | p99 > 5s | P2 |
| Auth failures spike | >10x normal | P1 |
| Database connection loss | Pool exhausted | P1 |
| Audit chain broken | Verification fails | P1 |

---

## References

- **Request ID Middleware:** `apps/api-gateway/src/middleware/requestId.ts`
- **Audit Service:** `apps/api-gateway/src/services/auditLogService.ts`
- **Fastify Logging:** https://www.fastify.io/docs/latest/Reference/Logging/
- **Pino:** https://getpino.io/
