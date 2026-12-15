# Failure Recovery Procedures

| Field | Value |
|-------|-------|
| **Document ID** | OPS-FR-001 |
| **Version** | 1.37.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Operations |
| **Owner** | Platform Engineering |

---

## Table of Contents

1. [Database Failure](#1-database-failure)
2. [Redis Failure](#2-redis-failure)
3. [Application Failure](#3-application-failure)
4. [Authentication Failure](#4-authentication-failure)
5. [Data Integrity Failure](#5-data-integrity-failure)
6. [Tenant Isolation Breach (P0)](#6-tenant-isolation-breach-p0)
7. [Evidence Signing Key Compromise](#7-evidence-signing-key-compromise)
8. [Connector Secret Key Compromise](#8-connector-secret-key-compromise)
9. [DNS and CDN Failure](#9-dns-and-cdn-failure)
10. [Complete Environment Recovery](#10-complete-environment-recovery)

---

## 1. Database Failure

### 1.1 Failure Modes

| Failure Mode | Impact | Detection |
|-------------|--------|-----------|
| Primary instance unavailable | All write operations fail; reads fail | `/health/ready` returns 503 |
| Replication lag (Multi-AZ) | Potential stale reads during failover | CloudWatch `ReplicaLag` metric |
| Storage exhaustion | All operations fail | CloudWatch `FreeStorageSpace` alarm |
| Connection pool exhaustion | New requests timeout | Application error logs, CloudWatch `DatabaseConnections` |
| Corrupted data | Incorrect query results | Application-level validation failures |

### 1.2 RDS Multi-AZ Automatic Failover

RDS Multi-AZ deployments provide automatic failover with the following characteristics:

| Property | Value |
|----------|-------|
| Failover trigger | Primary instance failure, AZ outage, manual reboot with failover |
| Failover duration | 60-120 seconds (typical), up to 300 seconds |
| DNS update | Automatic (CNAME record flipped to standby) |
| Application action required | None (Prisma reconnects automatically) |
| Data loss | None (synchronous replication to standby) |

### 1.3 Recovery Procedure (Automatic Failover)

1. **Detect**: `/health/ready` returns `{"ok": false, "db": "disconnected"}`.
2. **Wait**: RDS automatic failover completes (60-120 seconds).
3. **Verify**: `/health/ready` returns `{"ok": true, "db": "connected"}`.
4. **Validate**: Execute a test query against a known endpoint (e.g., `GET /v1/periods`).
5. **Investigate**: Review RDS events in AWS Console for root cause.

### 1.4 Point-in-Time Recovery

If data recovery to a specific point in time is required:

1. Identify the recovery timestamp (before the corruption event).
2. Create a point-in-time restoration via AWS Console or CLI:
   ```bash
   aws rds restore-db-instance-to-point-in-time \
     --source-db-instance-identifier clearcompliance-prod \
     --target-db-instance-identifier clearcompliance-prod-pitr \
     --restore-time "2026-02-13T10:30:00Z"
   ```
3. Update `DATABASE_URL` in Secrets Manager to point to the restored instance.
4. Deploy a new ECS task revision to pick up the new connection string.
5. Run schema verification: `npx prisma migrate status`.
6. Verify data integrity (see Section 5).

### 1.5 Connection Pool Recovery

If the application reports connection pool exhaustion:

1. Check current connections: `SELECT count(*) FROM pg_stat_activity WHERE datname = 'clearcompliance';`
2. Identify long-running queries: `SELECT pid, now() - pg_stat_activity.query_start AS duration, query FROM pg_stat_activity WHERE state != 'idle' ORDER BY duration DESC;`
3. Terminate long-running queries if necessary: `SELECT pg_terminate_backend(<pid>);`
4. If Prisma pool is saturated, restart API tasks (ECS service update with force new deployment).

---

## 2. Redis Failure

### 2.1 Failure Modes

| Failure Mode | Impact | Detection |
|-------------|--------|-----------|
| Redis instance unavailable | Rate limiting falls back to in-memory; cache misses | Warning log: "Redis rate limiter unavailable" |
| ElastiCache cluster failure | Same as instance unavailable (single node) | CloudWatch ElastiCache alarms |
| Memory exhaustion | Evictions, potential key loss | CloudWatch `Evictions` metric |

### 2.2 Graceful Degradation

The application is designed to operate without Redis. When Redis is unavailable:

| Feature | Degraded Behavior | User Impact |
|---------|-------------------|-------------|
| Rate limiting | Falls back to `InMemoryRateLimitStore` | Per-instance limits (not distributed); may allow higher aggregate throughput |
| Caching | Cache misses; all requests hit the database | Higher database load, increased response latency |

**No data loss occurs** when Redis fails. Redis stores only ephemeral data:
- Rate limit counters (auto-expire)
- Response caches (TTL-based)

### 2.3 Recovery Procedure

1. **Detect**: Application logs warning about Redis unavailability.
2. **Assess**: Check ElastiCache cluster status in AWS Console.
3. **Restart**: If node is unhealthy, initiate reboot via AWS Console.
4. **Verify**: Confirm the application reconnects (Redis store log warnings stop).
5. **Monitor**: Verify rate limit headers (`X-RateLimit-*`) are present on responses.

### 2.4 Full Redis Replacement

If the ElastiCache cluster is unrecoverable:

1. Provision a new ElastiCache cluster (via Terraform or AWS Console).
2. Update `REDIS_HOST` in the ECS task definition.
3. Deploy a new task revision.
4. No data migration required (all Redis data is ephemeral).

---

## 3. Application Failure

### 3.1 Failure Modes

| Failure Mode | Impact | Detection |
|-------------|--------|-----------|
| Process crash (uncaught exception) | Individual request fails; task restarts | Sentry alert, ECS task replacement |
| Out-of-memory (OOM) | Task killed by ECS | CloudWatch `MemoryUtilization` alarm |
| Deadlock / infinite loop | Task unresponsive | Health check failure, ALB deregistration |
| Configuration error | Server fails to start | ECS task in STOPPED state, `loadConfigOrExit` error in logs |

### 3.2 Automatic Recovery

ECS Fargate provides automatic recovery through the following mechanisms:

| Mechanism | Trigger | Action |
|-----------|---------|--------|
| ECS Service desired count | Task stops or crashes | ECS launches replacement task |
| ALB health check | `/health` fails 3 consecutive times | ALB removes task from target group; ECS replaces task |
| ECS deployment circuit breaker | >50% of tasks fail during deployment | Automatic rollback to previous task definition |

### 3.3 Manual Recovery

If automatic recovery is insufficient:

1. **Check task status**: `aws ecs describe-services --cluster clearcompliance --services api-gateway`
2. **Check task logs**: Review CloudWatch Logs for the failing task.
3. **Force new deployment**: `aws ecs update-service --cluster clearcompliance --service api-gateway --force-new-deployment`
4. **Verify**: Wait for new tasks to pass health checks, then confirm `/health/ready` returns 200.

### 3.4 Rollback Procedure

If a new deployment introduced the failure:

1. Identify the last known good task definition revision.
2. Update the ECS service to use the previous revision:
   ```bash
   aws ecs update-service \
     --cluster clearcompliance \
     --service api-gateway \
     --task-definition clearcompliance-api:<previous-revision>
   ```
3. Or via Kubernetes — **FROZEN (ADR-0013)**: the k8s path is frozen and
   `deploy.yml` is parked; there is no cluster to roll back on. Roll back
   by redeploying the previous image tag via `deploy-aws.yml` instead.
   ```bash
   # FROZEN — do not run:
   # kubectl rollout undo deployment/api-gateway -n clearcompliance-prod
   ```
4. Verify health endpoints.
5. Investigate the failing deployment before re-attempting.

---

## 4. Authentication Failure

### 4.1 JWT Secret Compromise

If the JWT signing secret (`JWT_SECRET`) is suspected to be compromised:

**Severity**: P0 -- Immediate action required.

**Impact**: An attacker with the JWT secret can forge valid access tokens for any user.

**Recovery**:

1. **Generate new secret immediately**:
   ```bash
   openssl rand -base64 48
   ```
2. **Update Secrets Manager**:
   ```bash
   aws secretsmanager update-secret \
     --secret-id clearcompliance/prod/jwt-secret \
     --secret-string "<new-secret>"
   ```
3. **Deploy new API revision**: This causes all ECS tasks to restart with the new secret.
4. **Impact assessment**: All existing access tokens signed with the old secret become invalid immediately. Users must re-authenticate.
5. **Refresh token impact**: Existing refresh tokens remain valid (they are stored in the database, not JWTs). However, if the attacker used the old secret to forge tokens, they may have obtained refresh tokens. Consider mass revocation (Step 6).
6. **Mass revocation (if warranted)**:
   ```sql
   DELETE FROM "RefreshToken";
   ```
   This forces all users to log in again.
7. **Monitor**: Watch auth failure rate -- it will spike as old tokens are rejected, then return to normal as users re-authenticate.

### 4.2 JWT Secret Rotation (Planned)

For planned rotation (no compromise):

1. Generate new secret: `openssl rand -base64 48`
2. Update Secrets Manager with the new value.
3. Deploy new API revision.
4. Existing access tokens remain valid until their natural expiry (default: 15 minutes).
5. After 15 minutes, all old access tokens have expired. Only tokens signed with the new secret are in circulation.
6. Monitor auth failure rate (should be near zero; users transparently refresh).

### 4.3 Refresh Token Compromise (Single User)

If a specific user's refresh token is compromised:

1. Revoke all refresh tokens for the user:
   ```sql
   DELETE FROM "RefreshToken" WHERE "userId" = '<user-id>';
   ```
2. Notify the user to change their password and log in again.
3. Review the AuditLog for suspicious activity by the user during the compromised period.

### 4.4 Mass Token Revocation (Organisation-Level)

If an entire organisation's tokens may be compromised:

```sql
DELETE FROM "RefreshToken"
WHERE "userId" IN (
  SELECT id FROM "User" WHERE "organisationId" = '<org-id>'
);
```

All users in the organisation must log in again.

---

## 5. Data Integrity Failure

### 5.1 Audit Chain Integrity

The audit trail is an append-only chain protected by the Prisma immutability middleware. If chain integrity is compromised:

**Detection**: Call `verifyChain()` -- returns `false` if any break is detected.

**Recovery**:

1. Identify the point of chain break (first record where the previous hash does not match).
2. Determine if the break is due to:
   - **Database-level tampering**: Direct SQL modification bypassing Prisma middleware.
   - **Application bug**: Middleware bypass during a specific code path.
   - **Backup restoration**: Records added after the backup point are missing.
3. If caused by database-level tampering: treat as a P0 security incident (Section 6).
4. If caused by backup restoration: the chain break is expected. Document the gap and re-establish the chain from the restoration point.
5. Report the integrity gap in any regulatory evidence pack generated for the affected period.

### 5.2 Ledger Entry Corruption

Ledger entries are protected by the immutability middleware, which blocks all `update` and `delete` operations via Prisma.

**If corruption is detected despite immutability protections**:

1. This indicates the middleware was bypassed (direct SQL or raw query).
2. Treat as a P0 security incident.
3. Identify all affected entries by comparing against the audit log.
4. Restore the database from backup to a point before the corruption.
5. Re-apply any legitimate transactions that occurred after the corruption.

### 5.3 Period Snapshot Mismatch

Period snapshots contain a `rootHash` that summarizes the financial state at the time of period locking.

**If a snapshot does not match expected values**:

1. Regenerate the snapshot from current data.
2. Compare the new `rootHash` with the stored value.
3. If they differ, determine which data changed:
   - Ledger entries (should be immutable)
   - Account balances (should be derived from ledger)
   - Tax calculations (should be deterministic)
4. Investigate the root cause of the discrepancy.
5. If the stored snapshot is correct and current data is wrong: restore from backup.
6. If current data is correct and the snapshot was wrong: update the snapshot and document the correction.

### 5.4 Soft-Deleted Record Recovery

Records in the soft-delete-protected models (`Account`, `Obligation`, `Alert`, `Incident`) are not physically deleted. To recover a soft-deleted record:

```sql
UPDATE "<ModelName>"
SET "deletedAt" = NULL
WHERE "id" = '<record-id>';
```

---

## 6. Tenant Isolation Breach (P0)

### 6.1 Classification

A tenant isolation breach is always P0 regardless of scope. It means one organisation's data was accessible to another organisation's users.

### 6.2 Immediate Response (< 15 minutes)

1. **Acknowledge** the incident and notify the engineering lead.
2. **Isolate** affected tenants:
   - If the breach is ongoing: enable maintenance mode or block the affected endpoint.
   - Revoke all refresh tokens for affected organisations:
     ```sql
     DELETE FROM "RefreshToken"
     WHERE "userId" IN (
       SELECT id FROM "User" WHERE "organisationId" IN ('<org-1>', '<org-2>')
     );
     ```
3. **Preserve evidence**: Take a snapshot of application logs, database state, and the SecurityAuditLog.

### 6.3 Investigation (< 4 hours)

1. **Identify the breach vector**:
   - Missing `organisationId` filter in a query (tenant isolation middleware bypass).
   - Race condition in `AsyncLocalStorage` tenant context.
   - Raw SQL query without tenant filter.
   - Agent client access with incorrect scope.
2. **Determine blast radius**:
   - Which organisations were affected?
   - Which data was exposed (periods, accounts, ledger entries, BAS, evidence packs)?
   - What financial amounts were visible?
   - How many requests exploited the breach?
3. **Correlate via requestId**: Use the `requestId` to trace the exact request path through middleware, handlers, and database queries.

### 6.4 Remediation

1. **Deploy fix**: Patch the isolation gap and deploy immediately.
2. **Recalculate**: If any financial data was modified by an unauthorized party, recalculate affected periods and allocations.
3. **Re-sign evidence packs**: If evidence packs for affected periods were generated during the breach window, regenerate and re-sign them.

### 6.5 Notification

Under the **Privacy Act 1988** (Cth) and the **Notifiable Data Breaches (NDB) scheme**:

1. If the breach involves personal information and is likely to result in serious harm: notify the Office of the Australian Information Commissioner (OAIC) within 30 days.
2. Notify affected individuals with:
   - Description of the breach
   - Type of information involved
   - Steps being taken to address the breach
   - Recommended actions for individuals

### 6.6 Post-Incident Review

Conduct a post-incident review within 72 hours covering:

1. Timeline of events (detection to resolution).
2. Root cause analysis.
3. Impact assessment (organisations, data types, financial exposure).
4. Remediation actions taken.
5. Preventive measures to avoid recurrence.
6. Any regulatory notification requirements.

---

## 7. Evidence Signing Key Compromise

### 7.1 Impact Assessment

If the Ed25519 private key used for signing evidence packs (`EVIDENCE_SIGNING_KEY`) is compromised:

- An attacker can sign fraudulent evidence packs that pass verification.
- All previously signed evidence packs remain valid but their provenance is questionable.
- Regulatory submissions based on compromised evidence packs may need to be resubmitted.

### 7.2 Recovery Procedure

1. **Generate a new Ed25519 key pair**:
   ```bash
   node -e "import('@clearcompliance/shared').then(m => console.log(m.generateSigningKeyPair()))"
   ```

2. **Update Secrets Manager** with the new private key:
   ```bash
   aws secretsmanager update-secret \
     --secret-id clearcompliance/prod/evidence-signing-key \
     --secret-string "<new-private-key>"
   ```

3. **Deploy new API revision** to pick up the new key.

4. **Re-sign all evidence packs** generated with the compromised key:
   - Query all evidence packs signed during the compromised period.
   - Regenerate each pack with the new key.
   - Update the `signature` and `signedAt` fields.

5. **Invalidate old public key**: Notify any regulators or auditors who hold the old public key that it has been revoked. Provide the new public key.

6. **Audit**: Review access logs to determine how the key was compromised and close the vulnerability.

---

## 8. Connector Secret Key Compromise

### 8.1 Impact Assessment

If the AES-256-GCM key used for encrypting connector credentials (`CONNECTOR_SECRET_KEY`) is compromised:

- An attacker can decrypt stored connector credentials (API keys, OAuth tokens).
- Third-party integrations (Xero, MYOB, QuickBooks, banks) may be accessed.

### 8.2 Recovery Procedure

1. **Rotate all connector credentials**: For each connected connector, revoke the existing credentials at the third-party service and issue new ones.
2. **Generate a new encryption key**: `openssl rand -hex 32`
3. **Update Secrets Manager** with the new key.
4. **Re-encrypt**: Update all stored connector credentials with the new key.
5. **Deploy** the new configuration.
6. **Verify**: Test each connector connection to ensure re-encrypted credentials work.

---

## 9. DNS and CDN Failure

### 9.1 CloudFront Failure

If CloudFront is returning errors:

1. Check CloudFront distribution status in AWS Console.
2. Verify the origin (S3 or ALB) is accessible directly.
3. If origin is healthy but CloudFront is unhealthy: wait for AWS to resolve (CloudFront is a global service with built-in redundancy).
4. If origin is unhealthy: investigate the underlying service (ALB, S3).

### 9.2 DNS Propagation Issues

If DNS changes are not propagating:

1. Check Route 53 record status.
2. Verify TTL values (lower TTL for faster propagation during incidents).
3. Test resolution from multiple regions: `dig +short api.clearcompliance.example.com`

---

## 10. Complete Environment Recovery

### 10.1 Prerequisites

To recover the entire environment from scratch, you need:

| Item | Storage Location | Required For |
|------|-----------------|-------------|
| Terraform state | S3 bucket | Infrastructure recreation |
| Database backup | RDS automated backups | Data recovery |
| Secrets | AWS Secrets Manager | Application configuration |
| Container images | GHCR | Application deployment |
| Source code | GitHub | Rebuild if images unavailable |

### 10.2 Recovery Procedure

1. **Infrastructure**: `terraform apply` from the production environment configuration.
2. **Database**: Restore from the most recent RDS automated backup or manual snapshot.
3. **Secrets**: Verify all secrets are present in Secrets Manager (or regenerate if needed).
4. **Deploy**: Push the latest stable tag to trigger the release pipeline, or manually deploy:
   ```bash
   aws ecs update-service \
     --cluster clearcompliance \
     --service api-gateway \
     --task-definition clearcompliance-api:latest
   ```
5. **Verify**: Run the full pre-flight checklist (see `docs/operations/deployment.md`, Section 5).
6. **Data integrity**: Verify audit chain integrity, period snapshot hashes, and ledger consistency.

### 10.3 Recovery Time Objectives

| Component | RTO | RPO | Notes |
|-----------|-----|-----|-------|
| Infrastructure (Terraform) | 30 minutes | N/A | Fully reproducible from code |
| Database (RDS) | 30 minutes | 5 minutes | Point-in-time recovery, 5-minute backup granularity |
| Application (ECS) | 10 minutes | N/A | Stateless; deploy from container registry |
| Redis (ElastiCache) | 10 minutes | N/A | Ephemeral data; no recovery needed |
| Full environment | 60 minutes | 5 minutes | End-to-end recovery including verification |

---

*End of document OPS-FR-001*
