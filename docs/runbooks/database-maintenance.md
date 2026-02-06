# Database Maintenance Runbook

## Purpose
Procedures for routine PostgreSQL maintenance operations for the ClearCompliance APGMS database.

## Scheduled Maintenance

| Task | Frequency | Window | Impact |
|------|-----------|--------|--------|
| VACUUM ANALYZE | Weekly | Sunday 02:00-04:00 AEST | Minimal (online operation) |
| Reindex | Monthly | First Sunday 02:00-04:00 AEST | Brief lock per index |
| Statistics refresh | Weekly (with VACUUM) | Automatic | None |
| Backup verification | Monthly | During maintenance window | None (read from backup) |
| Retention purge | Quarterly | Maintenance window | Minimal |
| pg_stat reset | Quarterly | During maintenance window | None |

## VACUUM Operations

### Routine VACUUM ANALYZE

```sql
-- Vacuum and update statistics for all tables
VACUUM ANALYZE;

-- Target specific high-churn tables
VACUUM ANALYZE "LedgerEntry";
VACUUM ANALYZE "AuditLog";
VACUUM ANALYZE "IdempotencyRecord";
```

### Check Tables Needing VACUUM

```sql
SELECT schemaname, relname, n_dead_tup, last_vacuum, last_autovacuum
FROM pg_stat_user_tables
WHERE n_dead_tup > 1000
ORDER BY n_dead_tup DESC;
```

### Autovacuum Tuning

```sql
-- Check autovacuum settings
SHOW autovacuum_vacuum_threshold;
SHOW autovacuum_vacuum_scale_factor;

-- For high-write tables (LedgerEntry, AuditLog), consider per-table settings:
ALTER TABLE "LedgerEntry" SET (autovacuum_vacuum_scale_factor = 0.05);
ALTER TABLE "AuditLog" SET (autovacuum_vacuum_scale_factor = 0.05);
```

## Index Maintenance

### Check Index Health

```sql
-- Identify bloated indexes
SELECT
  schemaname, tablename, indexname,
  pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
FROM pg_stat_user_indexes
ORDER BY pg_relation_size(indexrelid) DESC
LIMIT 20;
```

### Reindex (Online with CONCURRENTLY)

```sql
-- Reindex without blocking writes (PostgreSQL 12+)
REINDEX INDEX CONCURRENTLY "LedgerEntry_pkey";
REINDEX INDEX CONCURRENTLY "AuditLog_pkey";

-- Reindex all indexes on a table
REINDEX TABLE CONCURRENTLY "LedgerEntry";
```

### Check Unused Indexes

```sql
SELECT
  schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
WHERE idx_scan = 0
AND indexrelname NOT LIKE '%pkey%'
ORDER BY pg_relation_size(indexrelid) DESC;
```

## Table Bloat Management

### Check Table Bloat

```sql
SELECT
  schemaname, tablename,
  pg_size_pretty(pg_total_relation_size(schemaname || '.' || tablename)) AS total_size,
  n_live_tup, n_dead_tup,
  CASE WHEN n_live_tup > 0 THEN round(n_dead_tup::numeric / n_live_tup * 100, 1) ELSE 0 END AS dead_pct
FROM pg_stat_user_tables
ORDER BY n_dead_tup DESC;
```

### Full Table Rewrite (if bloat > 50%)

```sql
-- WARNING: Requires exclusive lock; schedule during maintenance window
-- Use pg_repack for online operation (requires extension)
CLUSTER "LedgerEntry" USING "LedgerEntry_pkey";
ANALYZE "LedgerEntry";
```

## Connection Pool Monitoring

```sql
-- Check current connections
SELECT count(*), state
FROM pg_stat_activity
GROUP BY state;

-- Check connection limits
SHOW max_connections;

-- Kill idle connections older than 30 minutes
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE state = 'idle'
AND state_change < now() - interval '30 minutes'
AND pid != pg_backend_pid();
```

## Data Retention Purge

Per Data Retention Policy (DRP-001):

```sql
-- Purge expired idempotency records (> 24 hours)
DELETE FROM "IdempotencyRecord"
WHERE "createdAt" < NOW() - INTERVAL '24 hours';

-- Purge expired regulator tokens (expired + 1 year)
DELETE FROM "RegulatorToken"
WHERE "expiresAt" < NOW() - INTERVAL '1 year';

-- Count soft-deleted records past retention
SELECT 'Account' AS model, COUNT(*) FROM "Account"
WHERE "deletedAt" IS NOT NULL AND "deletedAt" < NOW() - INTERVAL '90 days'
UNION ALL
SELECT 'Obligation', COUNT(*) FROM "Obligation"
WHERE "deletedAt" IS NOT NULL AND "deletedAt" < NOW() - INTERVAL '90 days';
```

## Health Checks

### Database Connectivity

```bash
# Quick connection test
psql -U postgres -d clearcompliance -c "SELECT 1;"

# Check Prisma can connect
cd /home/matth/src/ClearCompliance && npx prisma db execute --stdin <<< "SELECT 1;"
```

### Space Usage

```sql
-- Database size
SELECT pg_size_pretty(pg_database_size('clearcompliance'));

-- Table sizes (top 10)
SELECT
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname || '.' || tablename)) AS total_size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname || '.' || tablename) DESC
LIMIT 10;
```

### Replication Status (if read replicas configured)

```sql
-- On primary
SELECT client_addr, state, sent_lsn, write_lsn, replay_lsn
FROM pg_stat_replication;

-- Replication lag
SELECT EXTRACT(EPOCH FROM replay_lag) AS replay_lag_seconds
FROM pg_stat_replication;
```

## Emergency Procedures

### Lock Contention

```sql
-- Identify blocking queries
SELECT blocked.pid AS blocked_pid,
       blocked.query AS blocked_query,
       blocking.pid AS blocking_pid,
       blocking.query AS blocking_query
FROM pg_stat_activity blocked
JOIN pg_locks bl ON bl.pid = blocked.pid
JOIN pg_locks blk ON blk.locktype = bl.locktype
  AND blk.relation = bl.relation AND blk.pid != bl.pid
JOIN pg_stat_activity blocking ON blk.pid = blocking.pid
WHERE NOT bl.granted;

-- Kill blocking query (use with caution)
SELECT pg_terminate_backend(<blocking_pid>);
```

### Runaway Query

```sql
-- Find long-running queries
SELECT pid, now() - pg_stat_activity.query_start AS duration, query
FROM pg_stat_activity
WHERE state = 'active' AND (now() - pg_stat_activity.query_start) > interval '5 minutes';

-- Cancel query (graceful)
SELECT pg_cancel_backend(<pid>);

-- Terminate connection (force)
SELECT pg_terminate_backend(<pid>);
```

## Pre-Maintenance Checklist

- [ ] Notify stakeholders of maintenance window
- [ ] Verify latest backup exists and is restorable
- [ ] Confirm no active BAS filing operations
- [ ] Enable enhanced monitoring
- [ ] Have rollback plan ready

## Post-Maintenance Verification

- [ ] Run health check queries
- [ ] Verify application connectivity
- [ ] Check API health endpoint
- [ ] Review error logs for anomalies
- [ ] Confirm autovacuum is running

---
*Runbook version 1.0 — ClearCompliance APGMS*
