# Performance Guide

> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** Content verified

Performance targets, optimization strategies, and benchmarking for ClearCompliance APGMS.

## Performance Targets

### API Response Times

| Metric | Target | Description |
|--------|--------|-------------|
| p50 | < 100ms | 50th percentile (median) response time |
| p95 | < 500ms | 95th percentile response time |
| p99 | < 1000ms | 99th percentile response time |

### Throughput

| Metric | Target | Description |
|--------|--------|-------------|
| Sustained | > 100 req/s | Minimum sustained request rate |
| Peak | > 500 req/s | Peak request rate with acceptable degradation |

### Error Rate

| Metric | Target | Description |
|--------|--------|-------------|
| Normal load | < 0.1% | Error rate under normal conditions |
| Peak load | < 1% | Error rate under peak conditions |

### Database

| Metric | Target | Description |
|--------|--------|-------------|
| Query avg | < 50ms | Average query execution time |
| Connection pool | < 80% | Connection utilization |

## Optimization Strategies

### 1. Response Compression

Enabled via `@fastify/compress`:
- Gzip/deflate compression for responses > 1KB
- Reduces bandwidth by 60-80% for JSON responses
- Configured in `server.ts`

### 2. Redis Caching

Cache service in `services/cacheService.ts`:
- Period summaries (5 min TTL)
- Tax calculations (24 hour TTL - immutable for same inputs)
- Account lists (5 min TTL)

**Cache Keys:**
```typescript
CacheKeys.period(orgId, periodId)      // period:org-1:period-1
CacheKeys.periodList(orgId)            // periods:org-1
CacheKeys.taxCalculation(input)        // tax:abc123... (hash-based)
CacheKeys.accountBalance(orgId, accId, periodId)
```

**Cache Invalidation:**
- Tag-based invalidation for related data
- Pattern-based invalidation for bulk updates
- Automatic TTL expiry

### 3. Database Indexes

Optimized indexes in `migrations/20260205110000_add_performance_indexes`:

**Periods:**
- `idx_periods_org_status_start` - Dashboard listing
- `idx_periods_open_only` - Partial index for open periods

**Ledger Entries:**
- `idx_ledger_period_type_posted` - Period queries
- `idx_ledger_account_period` - Balance calculations
- `idx_ledger_recent` - Partial index for recent entries

**General:**
- Increased statistics targets for better query planning
- Composite indexes for common JOIN patterns

### 4. Connection Pooling

Prisma connection pool configured via `DATABASE_URL`:
```
?connection_limit=20&pool_timeout=10
```

For high-load production, consider PgBouncer:
```ini
[pgbouncer]
pool_mode = transaction
max_client_conn = 1000
default_pool_size = 20
```

### 5. Request Limiting

Rate limiting configured per endpoint category:
- Authentication: 20/min
- Regulator access: 60/min
- Evidence download: 30/min
- General API: 100/min

## Load Testing

### Test Suite

Located in `tests/load/`:

| Test | Purpose | Duration |
|------|---------|----------|
| `baseline.js` | Establish baseline metrics | 2 min |
| `load-test.js` | Sustained load testing | 18 min |
| `stress-test.js` | Find breaking point | 40 min |
| `spike-test.js` | Test sudden traffic spikes | 10 min |

### Running Tests

```bash
# Install k6
brew install k6  # macOS

# Run baseline test
k6 run tests/load/baseline.js

# Run load test with JSON output
k6 run --out json=results.json tests/load/load-test.js

# Test against staging
K6_BASE_URL=https://staging.example.com k6 run tests/load/load-test.js
```

### Interpreting Results

**Good Results:**
```
p95 < 500ms    ✓ PASS
Error Rate < 0.1%  ✓ PASS
```

**Warning Signs:**
- p95 > 500ms consistently
- Error rate > 1%
- Memory usage increasing over time
- Database connections near pool limit

## Monitoring

### Key Metrics to Track

**Application:**
- Request rate (req/s)
- Response time percentiles (p50, p95, p99)
- Error rate by endpoint
- Active connections

**Database:**
- Query execution time
- Connection pool utilization
- Slow query log
- Lock wait time

**Cache:**
- Hit rate (target > 80%)
- Memory usage
- Eviction rate

**System:**
- CPU utilization
- Memory usage
- Network I/O
- Disk I/O

### Alerting Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| p95 latency | > 500ms | > 1000ms |
| Error rate | > 1% | > 5% |
| CPU | > 70% | > 90% |
| Memory | > 80% | > 95% |
| DB connections | > 70% | > 90% |

## Troubleshooting

### Slow Queries

1. Enable slow query logging:
   ```sql
   ALTER SYSTEM SET log_min_duration_statement = 100;
   ```

2. Analyze query plans:
   ```sql
   EXPLAIN ANALYZE SELECT ...
   ```

3. Check for missing indexes:
   ```sql
   SELECT relname, seq_scan, idx_scan
   FROM pg_stat_user_tables
   WHERE seq_scan > idx_scan;
   ```

### High Memory Usage

1. Check for memory leaks in long-running processes
2. Review cache size and TTL settings
3. Monitor connection pool size
4. Check for large response payloads

### Cache Issues

1. Verify Redis connection:
   ```bash
   redis-cli ping
   ```

2. Check cache hit rate:
   ```bash
   redis-cli INFO stats | grep hit
   ```

3. Review TTL settings for hot keys

## Best Practices

### API Design

- Use pagination for list endpoints (default: 50, max: 100)
- Include only necessary fields in responses
- Use ETags for cache validation
- Implement request coalescing for identical concurrent requests

### Database

- Use parameterized queries (Prisma handles this)
- Avoid N+1 queries (use includes/joins)
- Use transactions for related writes
- Partition large tables by date

### Caching

- Cache at the appropriate level (response, query, computation)
- Set appropriate TTLs based on data volatility
- Use cache warming for predictable access patterns
- Implement circuit breaker for cache failures

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-02-05 | Initial performance guide (Phase AA) |
