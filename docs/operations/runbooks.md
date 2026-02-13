# Operational Runbooks

| Field | Value |
|-------|-------|
| **Document ID** | OPS-RB-001 |
| **Version** | 1.10.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Operations |
| **Owner** | Platform Engineering |

---

## Table of Contents

1. [Runbook 1: Deploy to Production](#runbook-1-deploy-to-production)
2. [Runbook 2: Database Migration](#runbook-2-database-migration)
3. [Runbook 3: JWT Secret Rotation](#runbook-3-jwt-secret-rotation)
4. [Runbook 4: Incident Response (P0)](#runbook-4-incident-response-p0)
5. [Runbook 5: Restore from Backup](#runbook-5-restore-from-backup)
6. [Runbook 6: Scale for Load](#runbook-6-scale-for-load)
7. [Runbook 7: Demo Environment Reset](#runbook-7-demo-environment-reset)

---

## Runbook 1: Deploy to Production

**Trigger**: New features, bug fixes, or security patches ready for production release.

**Prerequisites**: All tests passing on the `dev` branch. No unresolved P0/P1 incidents.

**Estimated Duration**: 15-30 minutes (excluding canary verification).

### Steps

| Step | Command / Action | Verification |
|------|-----------------|--------------|
| 1 | Verify all tests pass on `dev` branch. | CI pipeline shows green on latest commit. |
| 2 | Merge `dev` to `main`: | Merge commit visible on `main`. |
| | `git checkout main && git merge dev && git push` | |
| 3 | Determine the release version (strict SemVer). | Follows `vMAJOR.MINOR.PATCH` convention. |
| 4 | Create annotated tag: | Tag exists locally. |
| | `git tag -a vX.Y.Z -m "Release vX.Y.Z"` | |
| 5 | Push tag to origin: | Tag visible on GitHub. |
| | `git push origin vX.Y.Z` | |
| 6 | Create GitHub Release: | Release page shows on GitHub. |
| | `gh release create vX.Y.Z --generate-notes` | |
| 7 | Verify `release.yml` workflow triggers. | Workflow run appears in Actions tab. Check: test gate passes, release created, Docker images pushed to GHCR. |
| 8 | Monitor deployment in AWS ECS console. | New task definition revision deployed. Tasks reach RUNNING state. |
| 9 | Verify liveness probe: | Response: `{"ok": true}` |
| | `curl -f https://api.clearcompliance.example.com/health` | |
| 10 | Verify readiness probe: | Response: `{"ok": true, "db": "connected"}` |
| | `curl -f https://api.clearcompliance.example.com/health/ready` | |
| 11 | Verify webapp loads: | Response: HTTP 200 |
| | `curl -f https://app.clearcompliance.example.com/health` | |
| 12 | Sync `dev` branch with `main`: | `dev` and `main` are at the same commit. |
| | `git checkout dev && git merge main && git push` | |

### Rollback

If any verification step fails:

1. Identify the last known good tag/version.
2. Rollback ECS to the previous task definition revision:
   ```bash
   aws ecs update-service --cluster clearcompliance \
     --service api-gateway \
     --task-definition clearcompliance-api:<previous-revision>
   ```
3. Investigate the failure before re-attempting deployment.

### Post-Deployment

- Monitor error rate for 30 minutes after deployment.
- Verify Sentry shows no new error types.
- Check rate limit headers are present on API responses.

---

## Runbook 2: Database Migration

**Trigger**: Schema change introduced in a new release.

**Prerequisites**: Migration SQL reviewed and approved. Backward compatibility assessed.

**Estimated Duration**: 5-15 minutes (depending on migration complexity).

### Risk Assessment

Before executing, classify the migration:

| Category | Examples | Risk Level | Procedure |
|----------|----------|------------|-----------|
| Additive | New table, new column (nullable), new index | Low | Apply directly |
| Modify | Column type change, rename, constraint change | Medium | Test on staging first |
| Destructive | Drop table, drop column, remove constraint | High | Requires maintenance window |

### Steps

| Step | Command / Action | Verification |
|------|-----------------|--------------|
| 1 | Review migration SQL in `infra/prisma/migrations/`. | SQL is correct, no destructive operations without review. |
| 2 | Assess backward compatibility: can the current application code work with the new schema AND the old schema? | If no: requires coordinated deployment. |
| 3 | **Staging**: Run migration against staging database. | `npx prisma migrate status` shows all migrations applied. |
| 4 | **Staging**: Test affected endpoints against staging. | No regressions detected. |
| 5 | **Production**: Run migration: | Migration completes without errors. |
| | `DATABASE_URL="<prod-url>" npx prisma migrate deploy` | |
| 6 | Verify schema state: | All migrations show as "applied". |
| | `DATABASE_URL="<prod-url>" npx prisma migrate status` | |
| 7 | Test affected production endpoints. | Responses are correct with expected data shapes. |
| 8 | Verify `/health/ready` returns 200. | Database connectivity confirmed post-migration. |

### Rollback

Prisma does not support automatic migration rollback. If a migration causes issues:

1. Write a manual reverse migration SQL script.
2. Execute against the database.
3. Alternatively, restore from backup (see Runbook 5).

### Notes

- The Prisma middleware stack (immutability, soft delete, tenant isolation) is applied at the ORM level. Direct SQL migrations bypass these protections. Exercise caution with data manipulation in migration scripts.
- The `migrate` Docker Compose service (under the `migrate` profile) runs `pnpm exec prisma migrate deploy --schema=infra/prisma/schema.prisma` for local environments.

---

## Runbook 3: JWT Secret Rotation

**Trigger**: Scheduled rotation (recommended quarterly) or suspected compromise.

**Prerequisites**: Coordinate with the team -- all users will need to re-authenticate after their current access tokens expire.

**Estimated Duration**: 10 minutes (active), 15 minutes (settling period for token expiry).

### Steps

| Step | Command / Action | Verification |
|------|-----------------|--------------|
| 1 | Generate a new JWT secret (minimum 32 characters): | Secret generated. |
| | `openssl rand -base64 48` | |
| 2 | Update the secret in AWS Secrets Manager: | Secret version updated. |
| | `aws secretsmanager update-secret --secret-id clearcompliance/prod/jwt-secret --secret-string "<new-secret>"` | |
| 3 | Deploy a new API task revision to pick up the new secret: | New task definition revision created and deployed. |
| | `aws ecs update-service --cluster clearcompliance --service api-gateway --force-new-deployment` | |
| 4 | Monitor authentication failure rate. | During the transition (0-15 minutes), existing access tokens signed with the old secret will fail. This is expected. Users will transparently obtain new tokens via their refresh tokens. |
| 5 | After 15 minutes (default `JWT_EXPIRES_IN`), all old access tokens have expired. | Auth failure rate returns to baseline. |
| 6 | Verify a new login produces a valid token: | Login succeeds, subsequent authenticated requests work. |
| | `curl -X POST https://api.clearcompliance.example.com/v1/auth/login -H 'Content-Type: application/json' -d '{"email":"test@example.com","password":"<password>"}'` | |

### Impact

| Time Window | Impact |
|-------------|--------|
| 0-15 minutes after deployment | Users with active sessions experience a brief authentication failure on their next API call. The frontend `AuthProvider` transparently refreshes the token using the refresh token endpoint. |
| After 15 minutes | All tokens in circulation are signed with the new secret. No further impact. |

### Emergency Rotation (Suspected Compromise)

If compromise is suspected, additionally:

1. After Step 3, immediately revoke all refresh tokens:
   ```sql
   DELETE FROM "RefreshToken";
   ```
2. This forces all users to log in again with their credentials.
3. Notify users of the forced re-authentication.
4. Refer to `docs/operations/failure-recovery.md`, Section 4.1 for full compromise response.

---

## Runbook 4: Incident Response (P0)

**Trigger**: Tenant isolation breach, data breach, authentication bypass, or evidence signing compromise.

**Prerequisites**: On-call engineer has access to AWS Console, database, and application logs.

**Estimated Duration**: Variable (target: acknowledge < 15 min, mitigate < 1 hour).

### Phase 1: Acknowledge (< 15 minutes)

| Step | Action | Owner |
|------|--------|-------|
| 1 | Acknowledge the alert and notify the engineering lead. | On-call engineer |
| 2 | Create an incident channel (Slack) and set severity to P0. | On-call engineer |
| 3 | If the incident is a data breach: immediately assess whether personal information is involved. | On-call engineer |

### Phase 2: Contain (< 30 minutes)

| Step | Action | Verification |
|------|--------|--------------|
| 4 | If authentication bypass: revoke all refresh tokens for affected organisations. | `DELETE FROM "RefreshToken" WHERE "userId" IN (SELECT id FROM "User" WHERE "organisationId" IN ('<affected-org-ids>'));` |
| 5 | If tenant isolation breach: isolate affected tenants by blocking their API access (if possible) or enabling maintenance mode. | Affected endpoints return 503. |
| 6 | If evidence signing compromise: note the current timestamp as the "last trusted" time. | Documented in incident channel. |
| 7 | Preserve forensic evidence: snapshot application logs, database state, and SecurityAuditLog for the affected timeframe. | Logs exported to S3 or local storage. |

### Phase 3: Investigate (< 4 hours)

| Step | Action | Output |
|------|--------|--------|
| 8 | Collect audit logs for the affected timeframe: `SELECT * FROM "AuditLog" WHERE "createdAt" BETWEEN '<start>' AND '<end>' ORDER BY "createdAt";` | Chronological audit trail. |
| 9 | Correlate using `requestId`: trace the offending request through structured logs, request audit log, and database audit log. | Full request lifecycle documented. |
| 10 | Identify root cause. Common causes: missing tenant filter in a query, `AsyncLocalStorage` context loss, raw SQL without `organisationId`, agent access scope misconfiguration. | Root cause documented. |
| 11 | Determine blast radius: which organisations were affected, which data types were exposed, what financial amounts were at risk. | Impact assessment documented. |

### Phase 4: Remediate

| Step | Action | Verification |
|------|--------|--------------|
| 12 | Develop and test the fix on a branch. | Fix passes all tests including the specific scenario that caused the incident. |
| 13 | Deploy the fix (follow Runbook 1, expedited). | Fix is live in production. |
| 14 | If financial data was affected: recalculate affected periods and allocations. | Recalculated values match expected state. |
| 15 | If evidence packs were affected: regenerate and re-sign affected packs. | New packs pass `verifyChain()`. |
| 16 | Restore access for isolated tenants. | Affected organisations can access the system. |

### Phase 5: Post-Incident

| Step | Action | Timeline |
|------|--------|----------|
| 17 | Notify affected parties if required under Privacy Act 1988 (NDB scheme). | Within 30 days of breach confirmation. |
| 18 | Conduct a post-incident review. | Within 72 hours. |
| 19 | Document findings and publish post-mortem. | Within 1 week. |
| 20 | Create follow-up issues for preventive measures. | During post-incident review. |
| 21 | Apply relevant GitHub labels to the incident issue (`security`, `api`, etc.). | Immediately after issue creation. |

---

## Runbook 5: Restore from Backup

**Trigger**: Data corruption, accidental deletion, or failed migration requiring rollback.

**Prerequisites**: Identify the target recovery point (timestamp). RDS automated backups are retained for 7 days with point-in-time recovery granularity of 5 minutes.

**Estimated Duration**: 30-60 minutes.

### Steps

| Step | Command / Action | Verification |
|------|-----------------|--------------|
| 1 | Identify the recovery point timestamp (UTC). Must be within the 7-day backup retention window. | Timestamp documented and confirmed. |
| 2 | Create a point-in-time restoration: | New RDS instance provisioning begins. |
| | `aws rds restore-db-instance-to-point-in-time --source-db-instance-identifier clearcompliance-prod --target-db-instance-identifier clearcompliance-prod-pitr --restore-time "<YYYY-MM-DDThh:mm:ssZ>"` | |
| 3 | Wait for the restored instance to become available (typically 15-30 minutes). | Instance status: `available`. |
| | `aws rds wait db-instance-available --db-instance-identifier clearcompliance-prod-pitr` | |
| 4 | Obtain the new endpoint: | New endpoint hostname noted. |
| | `aws rds describe-db-instances --db-instance-identifier clearcompliance-prod-pitr --query 'DBInstances[0].Endpoint.Address'` | |
| 5 | Update `DATABASE_URL` in Secrets Manager with the new endpoint. | Secret updated. |
| 6 | Run schema verification: | All migrations show as "applied". |
| | `DATABASE_URL="<new-url>" npx prisma migrate status` | |
| 7 | Deploy a new API task revision to pick up the new connection string. | New tasks start and pass health checks. |
| 8 | Verify `/health/ready`: | Response: `{"ok": true, "db": "connected"}` |
| | `curl -f https://api.clearcompliance.example.com/health/ready` | |
| 9 | Verify data integrity: | |
| | a. Check audit chain: call `verifyChain()`. | Chain is intact. |
| | b. Verify period snapshot hashes for recent periods. | Hashes match expected values. |
| | c. Spot-check ledger entry counts against known totals. | Counts are consistent. |
| 10 | Once verified, decommission the old database instance (or retain for investigation). | Old instance deleted or stopped. |

### Data Loss Assessment

Any transactions committed after the recovery point timestamp are lost. To assess:

1. Query the old database (if still accessible) for records created after the recovery timestamp.
2. Compare with the restored database.
3. Manually re-apply critical transactions if necessary.

---

## Runbook 6: Scale for Load

**Trigger**: Anticipated traffic increase (e.g., BAS lodgement deadline period) or observed performance degradation.

**Prerequisites**: Current resource utilization metrics from CloudWatch.

**Estimated Duration**: 5-15 minutes.

### Horizontal Scaling (API Tasks)

| Step | Command / Action | Verification |
|------|-----------------|--------------|
| 1 | Assess current utilization: | CPU and memory utilization documented. |
| | Check CloudWatch: ECS `CPUUtilization`, `MemoryUtilization` | |
| 2 | Update ECS service desired count: | Service update acknowledged. |
| | `aws ecs update-service --cluster clearcompliance --service api-gateway --desired-count <N>` | |
| 3 | Wait for new tasks to reach RUNNING state. | All tasks registered in ALB target group. |
| | `aws ecs wait services-stable --cluster clearcompliance --services api-gateway` | |
| 4 | Verify ALB target group health: | All targets show "healthy". |
| | `aws elbv2 describe-target-health --target-group-arn <arn>` | |
| 5 | Monitor response times over the next 15 minutes. | p95 response time within acceptable range (< 500ms). |

### Vertical Scaling (Task Resources)

If horizontal scaling is insufficient, increase task CPU/memory:

1. Create a new task definition revision with higher resource allocations.
2. Update the ECS service to use the new task definition.
3. ECS will perform a rolling replacement of tasks.

**Task resource options (Fargate)**:

| CPU (units) | Memory Options (MB) |
|-------------|-------------------|
| 256 | 512, 1024, 2048 |
| 512 | 1024, 2048, 3072, 4096 |
| 1024 | 2048, 3072, 4096, 5120, 6144, 7168, 8192 |
| 2048 | 4096 through 16384 (in 1024 increments) |
| 4096 | 8192 through 30720 (in 1024 increments) |

### Redis Scaling

If Redis becomes a bottleneck (high `CurrConnections`, elevated latency):

| Step | Action | Verification |
|------|--------|--------------|
| 1 | Provision a larger ElastiCache node type. | Node available. |
| 2 | Update `REDIS_HOST` in the ECS task definition. | Configuration updated. |
| 3 | Deploy new task revision. | Tasks connect to new Redis endpoint. |

### Database Scaling

If the database is the bottleneck:

| Approach | When to Use | Procedure |
|----------|-------------|-----------|
| Scale up (instance class) | CPU or memory bound | Modify RDS instance class (causes 5-10 min downtime with Multi-AZ) |
| Read replicas | Read-heavy workload | Create RDS read replica (requires application code changes) |
| Connection pool tuning | Connection saturation | Adjust Prisma connection pool settings |

---

## Runbook 7: Demo Environment Reset

**Trigger**: Demo data has become stale or inconsistent. Preparing for a product demonstration or sales engagement.

**Prerequisites**: API server is running and accessible. Valid authentication credentials available.

**Estimated Duration**: 1-2 minutes.

### Steps

| Step | Command / Action | Verification |
|------|-----------------|--------------|
| 1 | Reset demo data (clears all existing demo data): | Response: `200 OK` with reset confirmation. |
| | `curl -X POST https://<api-host>/v1/demo/reset -H "Authorization: Bearer <token>"` | |
| 2 | Seed fresh demo data: | Response: `200 OK` with seed confirmation. |
| | `curl -X POST https://<api-host>/v1/demo/seed -H "Authorization: Bearer <token>"` | |
| 3 | Verify dashboard displays demo data: | Dashboard shows demo periods and accounts. |
| | Navigate to the webapp and confirm periods, accounts, and financial data are present. | |
| 4 | Verify key pages: | |
| | a. Dashboard -- summary cards populated. | Data visible. |
| | b. Periods page -- demo periods listed. | Periods with correct statuses. |
| | c. Accounts page -- chart of accounts populated. | Account types and balances displayed. |
| | d. BAS page -- BAS preparation available. | BAS data reflects demo periods. |

### Local Development Reset

For local Docker Compose environments:

```bash
# Option 1: API endpoints (if server is running)
curl -X POST http://localhost:3000/v1/demo/reset \
  -H "X-Organisation-Id: <org-id>" \
  -H "X-User-Id: <user-id>"

curl -X POST http://localhost:3000/v1/demo/seed \
  -H "X-Organisation-Id: <org-id>" \
  -H "X-User-Id: <user-id>"

# Option 2: Full database reset (nuclear option)
docker compose down -v
docker compose --profile migrate up migrate
docker compose up -d
```

### Notes

- The demo reset endpoint (`POST /v1/demo/reset`) clears all demo-specific data for the authenticated organisation.
- The demo seed endpoint (`POST /v1/demo/seed`) creates a comprehensive set of demo data including periods, accounts, ledger entries, obligations, and compliance records.
- These endpoints require authentication and operate within the tenant isolation context (they only affect the authenticated organisation's data).

---

*End of document OPS-RB-001*
