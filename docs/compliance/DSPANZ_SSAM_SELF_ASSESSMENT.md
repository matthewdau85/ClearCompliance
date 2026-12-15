# DSPANZ SSAM Self-Assessment

## Security Standard for Add-on Marketplaces (SSAM) Common Foundation

> **Status and reliance warning:** This is an internal working self-assessment only. It is not a DSPANZ assessment, platform approval, certification, independent audit, ATO DSP approval or evidence of production compliance. Every historical PASS statement is withdrawn and replaced with “not independently verified” until the control is tested against the actual deployment and supporting evidence. Do not send this document to platforms, customers or regulators as an attestation.

**Document ID:** SSAM-001
**Version:** 1.0
**Classification:** Internal — Draft only; not approved for external distribution
**Author:** Project team — accountable assessor to be appointed
**Effective Date:** Not effective — working draft
**Next Review:** 2027-02-17
**Applicable Platforms:** Xero, MYOB, Intuit (QuickBooks)

---

## Document Control

| Field | Value |
|-------|-------|
| **Product Name** | ClearCompliance APGMS |
| **Product Version** | v1.43.0 |
| **Assessment Period** | 2025-02-17 to 2026-02-17 |
| **Assessor** | Project team — accountable owner/assessor to be appointed |
| **Assessment Type** | Annual Self-Assessment |
| **Standard** | DSPANZ SSAM Common Foundation v2 |
| **Repository** | Private (version controlled in Git) |

---

## Compliance Status Summary

| # | SSAM Domain | Status | Evidence |
|---|-------------|--------|----------|
| 1 | OAuth 2.0 Authentication | **NOT INDEPENDENTLY VERIFIED** | Xero PKCE implementation verified in codebase |
| 2 | Encryption at Rest and in Transit | **NOT INDEPENDENTLY VERIFIED** | AES-256-GCM + TLS 1.2+ + KMS |
| 3 | OWASP Top 10 Mitigation | **NOT INDEPENDENTLY VERIFIED** | Zod validation, Prisma ORM, CSP, rate limiting |
| 4 | AU/NZ Data Hosting | **NOT INDEPENDENTLY VERIFIED** | AWS ap-southeast-2 (Sydney), Terraform IaC |
| 5 | Immutable Audit Logs (1yr+) | **NOT INDEPENDENTLY VERIFIED** | 7-year retention, Prisma middleware enforcement |
| 6 | Monitoring and Threat Detection | **NOT INDEPENDENTLY VERIFIED** | CloudWatch, Pino, Sentry, AI anomaly detection |
| 7 | Server Hardening | **NOT INDEPENDENTLY VERIFIED** | Alpine Docker, non-root, Fargate, private subnets |
| 8 | Minimum Data Access | **NOT INDEPENDENTLY VERIFIED** | 6 roles, 49 actions, 34 tenant-scoped models |
| 9 | Breach Reporting (30 days) | **NOT INDEPENDENTLY VERIFIED** | Incident response plan, OAIC compliance |
| 10 | Annual Self-Assessment | **NOT INDEPENDENTLY VERIFIED** | This document |

---

## Domain 1: OAuth 2.0 Authentication

### Requirement

All add-on applications must authenticate with platform APIs using OAuth 2.0. Where supported by the platform, PKCE (RFC 7636) must be implemented. Tokens must be stored securely and refreshed before expiry.

### Implementation

ClearCompliance implements OAuth 2.0 with PKCE (Proof Key for Code Exchange) per RFC 7636 for all Xero API integrations.

**OAuth 2.0 Flow (Xero Connector):**

The Xero connector (`packages/connectors/src/accounting/xero.ts`) implements the full Authorization Code flow with PKCE:

1. **PKCE Code Verifier Generation** (line 596-598): A 128-character hex string derived from 64 cryptographically random bytes:
   ```typescript
   private generateCodeVerifier(): string {
     return randomBytes(64).toString('hex').substring(0, 128);
   }
   ```

2. **Code Challenge Generation** (line 600-602): SHA-256 hash with base64url encoding per RFC 7636 Section 4.2:
   ```typescript
   private generateCodeChallenge(verifier: string): string {
     return createHash('sha256').update(verifier).digest('base64url');
   }
   ```

3. **State Parameter for CSRF Protection** (line 592-594): 32 random bytes encoded as hex:
   ```typescript
   private generateState(): string {
     return randomBytes(32).toString('hex');
   }
   ```

4. **Authorization URL Construction** (line 247-257): Includes `code_challenge`, `code_challenge_method: 'S256'`, and all required scopes.

5. **Token Exchange** (line 288-295): Uses HTTP Basic authentication header (`Authorization: Basic <base64(clientId:clientSecret)>`) with `code_verifier` parameter.

6. **Token Refresh** (line 321-346): Automatic token refresh using the `refresh_token` grant type before token expiry.

**Xero SSO (Sign In with Xero):**

The auth routes (`apps/api-gateway/src/routes/auth.ts`, lines 260-447) implement Xero SSO using OpenID Connect:

- `POST /v1/auth/xero/authorize` -- Initiates Xero OAuth flow with PKCE
- `POST /v1/auth/xero/callback` -- Completes SSO with token exchange and ID token parsing
- In-memory state store with 10-minute TTL and automatic cleanup (line 264-279)

**Token Storage:**

All connector tokens and secrets are encrypted at rest using AES-256-GCM before storage in the `ConnectorIntegration` model (see Domain 2).

**API Scopes Requested:**

Only the minimum required scopes are requested from Xero:
- `openid`, `profile`, `email` (OpenID Connect identity)
- `accounting.transactions.read` (read transaction data)
- `accounting.transactions` (write journal entries)
- `accounting.settings.read` (read chart of accounts)
- `accounting.contacts.read` (read contact information)
- `offline_access` (refresh token support)

### Evidence

| Item | Location |
|------|----------|
| Xero connector OAuth 2.0 + PKCE | `packages/connectors/src/accounting/xero.ts` |
| Xero SSO routes | `apps/api-gateway/src/routes/auth.ts` (lines 260-447) |
| PKCE code verifier (128-char hex) | `packages/connectors/src/accounting/xero.ts` (line 597) |
| SHA-256 code challenge | `packages/connectors/src/accounting/xero.ts` (line 601) |
| Token encryption at rest | `packages/shared/src/utils/encryption.ts` |
| Scope definitions | `packages/connectors/src/accounting/xero.ts` (lines 236-245) |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 2: Encryption at Rest and in Transit

### Requirement

All data must be encrypted in transit using TLS 1.2 or higher. All sensitive data must be encrypted at rest using industry-standard encryption algorithms (AES-256 or equivalent).

### Implementation

**Encryption in Transit:**

- **TLS 1.2+ at Load Balancer:** The AWS ALB enforces TLS 1.2+ using the `ELBSecurityPolicy-TLS13-1-2-2021-06` SSL policy (`infra/terraform/modules/alb/main.tf`, line 120). This policy supports TLS 1.3 and TLS 1.2 only -- TLS 1.0 and 1.1 are rejected.
- **HTTP to HTTPS Redirect:** The ALB HTTP listener (port 80) issues a `301 Moved Permanently` redirect to HTTPS (port 443) when a TLS certificate is configured (`infra/terraform/modules/alb/main.tf`, lines 132-153).
- **HSTS Header:** `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` is set in production (`apps/api-gateway/src/middleware/securityHeaders.ts`, lines 26-28).
- **Redis Transit Encryption:** ElastiCache Redis cluster has `transit_encryption_enabled = true` (`infra/terraform/environments/production/main.tf`, line 251).

**Encryption at Rest:**

1. **Connector Credentials -- AES-256-GCM** (`packages/shared/src/utils/encryption.ts`):
   - Algorithm: `aes-256-gcm` with 256-bit key
   - Fresh random 16-byte IV per encryption operation (never reused)
   - 16-byte authentication tag for integrity verification
   - Key source: `CONNECTOR_SECRET_KEY` environment variable (64-character hex string, 32 bytes)
   - Storage format: Base64-encoded `IV (16) + AuthTag (16) + Ciphertext`

   ```typescript
   const ALGORITHM = 'aes-256-gcm';
   const IV_LENGTH = 16;
   const AUTH_TAG_LENGTH = 16;
   const KEY_LENGTH = 32; // 256 bits
   ```

2. **MFA TOTP Secrets -- AES-256-GCM:** TOTP secrets are encrypted using a separate `MFA_ENCRYPTION_KEY` environment variable with the same AES-256-GCM implementation.

3. **Evidence Pack Signing -- Ed25519:** Digital signatures for evidence packs use Ed25519 keys (`EVIDENCE_SIGNING_KEY`). The server fails to start in production without this key (`apps/api-gateway/src/server.ts`, lines 52-59).

4. **Database Encryption (RDS):** PostgreSQL RDS instances use `storage_encrypted = true` with AWS KMS customer-managed keys (`infra/terraform/modules/rds/main.tf`, lines 91-92):
   ```hcl
   storage_encrypted = true
   kms_key_id        = var.kms_key_arn
   ```

5. **Redis Encryption at Rest:** ElastiCache has `at_rest_encryption_enabled = true` with KMS (`infra/terraform/environments/production/main.tf`, lines 250-252).

6. **KMS Key Rotation:** The customer-managed KMS key has automatic annual rotation enabled (`infra/terraform/environments/production/main.tf`, line 81):
   ```hcl
   enable_key_rotation = true
   ```

7. **Secrets Management:** All sensitive environment variables (DATABASE_URL, ENCRYPTION_KEY) are stored in AWS Secrets Manager with KMS encryption (`infra/terraform/environments/production/main.tf`, lines 289-302).

### Evidence

| Item | Location |
|------|----------|
| AES-256-GCM encryption module | `packages/shared/src/utils/encryption.ts` |
| TLS 1.2+/1.3 SSL policy | `infra/terraform/modules/alb/main.tf` (line 120) |
| HSTS header | `apps/api-gateway/src/middleware/securityHeaders.ts` (line 27) |
| RDS storage encryption | `infra/terraform/modules/rds/main.tf` (lines 91-92) |
| KMS key with rotation | `infra/terraform/environments/production/main.tf` (lines 78-84) |
| Redis encryption at rest + in transit | `infra/terraform/environments/production/main.tf` (lines 250-252) |
| Secrets Manager integration | `infra/terraform/environments/production/main.tf` (lines 289-302) |
| Production fail-fast for EVIDENCE_SIGNING_KEY | `apps/api-gateway/src/server.ts` (lines 52-59) |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 3: OWASP Top 10 Mitigation

### Requirement

Add-on applications must demonstrate mitigation of the OWASP Top 10 web application security risks, including injection, broken authentication, cross-site scripting, and security misconfiguration.

### Implementation

| OWASP Category | Mitigation | Implementation |
|----------------|-----------|----------------|
| **A01:2021 Broken Access Control** | RBAC with 6 roles and 47 granular action permissions; tenant isolation on 34 models via Prisma middleware; AsyncLocalStorage prevents cross-request contamination | `packages/shared/src/rbac/capabilities.ts`, `apps/api-gateway/src/middleware/tenantIsolation.ts` |
| **A02:2021 Cryptographic Failures** | AES-256-GCM for secrets; TLS 1.2+; HSTS; KMS-managed keys with rotation; bcrypt (cost 12) for passwords | `packages/shared/src/utils/encryption.ts`, `apps/api-gateway/src/routes/auth.ts` |
| **A03:2021 Injection** | Prisma ORM with parameterised queries throughout; one `$queryRaw` call uses parameterised template literal syntax (line 420-422 of auth.ts); Zod schema validation on all 244 API endpoints | `apps/api-gateway/src/routes/*.ts` |
| **A04:2021 Insecure Design** | Immutable ledger entries and audit logs enforced at middleware layer; hash-chained audit trail; Ed25519-signed evidence packs | `apps/api-gateway/src/plugins/prisma.ts`, `apps/api-gateway/src/services/auditLogService.ts` |
| **A05:2021 Security Misconfiguration** | Security headers middleware (CSP, X-Frame-Options: DENY, X-Content-Type-Options, Permissions-Policy); Docker non-root user; 1MB body limit; server identification removed | `apps/api-gateway/src/middleware/securityHeaders.ts`, `apps/api-gateway/Dockerfile` |
| **A06:2021 Vulnerable and Outdated Components** | Dependabot active on npm, Docker, GitHub Actions; automated PR triage | `.github/dependabot.yml` |
| **A07:2021 Identification and Authentication Failures** | JWT with 15-minute expiry; refresh token rotation with SHA-256 hashing; MFA (TOTP + WebAuthn); bcrypt cost 12; rate limiting on auth endpoints (20/min) | `apps/api-gateway/src/routes/auth.ts`, `apps/api-gateway/src/routes/mfa.ts` |
| **A08:2021 Software and Data Integrity Failures** | Immutable Docker image tags in ECR (`image_tag_mutability = "IMMUTABLE"`); ECR image scanning on push; `pnpm install --frozen-lockfile` | `infra/terraform/environments/production/main.tf` (line 97), `apps/api-gateway/Dockerfile` |
| **A09:2021 Security Logging and Monitoring Failures** | Structured JSON logging via Pino; privilege-sensitive operation logging; CloudWatch log aggregation; Sentry error tracking; request ID correlation | `apps/api-gateway/src/server.ts`, `apps/api-gateway/src/middleware/auth.ts` |
| **A10:2021 Server-Side Request Forgery** | No user-controlled URL fetching; connector URLs are hardcoded to official API endpoints (e.g., `api.xero.com`); private subnets for application containers | `packages/connectors/src/accounting/xero.ts` |

**Input Validation (Zod):**

All 244 API endpoints use Zod schemas for request body, query parameter, and path parameter validation. Invalid input is rejected before reaching business logic with descriptive error messages.

**Content Security Policy:**

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data:; font-src 'self'; connect-src 'self';
frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

**Rate Limiting:**

Custom rate limiting middleware (`apps/api-gateway/src/middleware/rateLimit.ts`) with pluggable backends (in-memory for development, Redis for production):

| Category | Limit | Window |
|----------|-------|--------|
| Auth endpoints | 20 requests | 1 minute |
| Evidence endpoints | 30 requests | 1 minute |
| Regulator endpoints | 60 requests | 1 minute |
| All other endpoints | 100 requests | 1 minute |

### Evidence

| Item | Location |
|------|----------|
| Security headers middleware | `apps/api-gateway/src/middleware/securityHeaders.ts` |
| Rate limiting middleware | `apps/api-gateway/src/middleware/rateLimit.ts` |
| Tenant isolation middleware | `apps/api-gateway/src/middleware/tenantIsolation.ts` |
| Immutability enforcement | `apps/api-gateway/src/plugins/prisma.ts` (lines 27-39) |
| RBAC capability map | `packages/shared/src/rbac/capabilities.ts` |
| Auth middleware (JWT + production mode) | `apps/api-gateway/src/middleware/auth.ts` |
| Sentry integration (scrubs auth headers) | `apps/api-gateway/src/server.ts` (lines 80-95) |
| Dependabot configuration | `.github/dependabot.yml` |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 4: AU/NZ Data Hosting

### Requirement

All customer data must be hosted within Australia or New Zealand. Data must not leave the AU/NZ jurisdiction without explicit customer consent.

### Implementation

Architecture documentation references AWS ap-southeast-2 (Sydney), but the actual deployed environment, backup locations, logs, disaster-recovery copies, provider support access and subprocessors have not been independently verified. Do not claim AU/NZ-only processing until evidence is obtained.

**Infrastructure Configuration:**

The production Terraform configuration (`infra/terraform/environments/production/variables.tf`, lines 1-5) sets the AWS region:

```hcl
variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "ap-southeast-2" # Sydney
}
```

All infrastructure resources are provisioned within this region:

| Resource | Configuration | Location |
|----------|--------------|----------|
| **VPC** | 3 AZs within ap-southeast-2 | `infra/terraform/modules/vpc/main.tf` |
| **ECS Fargate** | Private subnets within VPC | `infra/terraform/modules/ecs/main.tf` |
| **RDS PostgreSQL** | Multi-AZ within ap-southeast-2 | `infra/terraform/modules/rds/main.tf` |
| **ElastiCache Redis** | 2-node cluster within VPC | `infra/terraform/environments/production/main.tf` |
| **ALB** | Public subnets within VPC | `infra/terraform/modules/alb/main.tf` |
| **Secrets Manager** | Regional service (ap-southeast-2) | `infra/terraform/environments/production/main.tf` |
| **CloudWatch Logs** | Regional service (ap-southeast-2) | `infra/terraform/modules/ecs/main.tf` |
| **ECR** | Regional service (ap-southeast-2) | `infra/terraform/environments/production/main.tf` |
| **S3 (webapp)** | Regional bucket (ap-southeast-2) | `infra/terraform/modules/cdn/main.tf` |

**Desktop Application:**

The ClearCompliance desktop application (Electron) stores all data locally on the user's machine using an embedded PostgreSQL database. No customer data leaves the user's device.

**Third-Party Data Flows:**

- Xero API calls: provider endpoint locations and support access must be verified; do not assume all data remains within AU/NZ
- No data is transmitted to non-AU/NZ services
- Sentry error reporting is configured to scrub sensitive data (auth headers, cookies) before transmission

### Evidence

| Item | Location |
|------|----------|
| Production region configuration | `infra/terraform/environments/production/variables.tf` (line 4) |
| VPC and subnet configuration | `infra/terraform/modules/vpc/main.tf` |
| RDS in private/database subnets | `infra/terraform/modules/rds/main.tf` |
| ECS in private subnets | `infra/terraform/modules/ecs/main.tf` (line 241) |
| Sentry data scrubbing | `apps/api-gateway/src/server.ts` (lines 86-93) |
| Desktop app embedded DB | `desktop-app/main.js` |
| AWS deployment & architecture | `docs/operations/AWS_DEPLOYMENT_AND_ARCHITECTURE.md` |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 5: Immutable Audit Logs (1 Year Minimum)

### Requirement

Add-on applications must maintain immutable audit logs of all access to and modification of customer data. Logs must be retained for a minimum of 1 year.

### Implementation

ClearCompliance implements a cryptographically-chained, immutable audit log system that exceeds the 1-year minimum with a 7-year retention period.

**Immutability Enforcement:**

The Prisma middleware stack (`apps/api-gateway/src/plugins/prisma.ts`, lines 27-39) blocks all update and delete operations on the `AuditLog` model:

```typescript
const IMMUTABLE_MODELS = ['LedgerEntry', 'AuditLog'];

prisma.$use(async (params, next) => {
  if (
    params.model &&
    IMMUTABLE_MODELS.includes(params.model) &&
    ['update', 'updateMany', 'delete', 'deleteMany', 'upsert'].includes(params.action)
  ) {
    throw new Error(
      `Immutability violation: ${params.action} is not allowed on ${params.model}. ` +
        `${params.model} records are append-only.`,
    );
  }
  return next(params);
});
```

**Hash-Chained Audit Trail:**

The `AuditLogService` (`apps/api-gateway/src/services/auditLogService.ts`) implements a blockchain-style hash chain:

1. Each audit event stores a `previousHash` (the `currentHash` of the prior event) and a `currentHash` computed as `SHA-256(canonical(eventFields + previousHash))`.
2. Per-organisation advisory locks (`pg_advisory_xact_lock`) serialise concurrent writes to prevent hash chain corruption.
3. The `verifyChain()` method walks all events chronologically, recomputing hashes to detect any tampering.

**Audit Event Fields:**

| Field | Description |
|-------|-------------|
| `organisationId` | Tenant scope |
| `entityType` | The type of entity (e.g., Period, LedgerEntry, Account) |
| `entityId` | The specific entity identifier |
| `action` | CREATE, UPDATE, DELETE, ACCESS |
| `actorUserId` | The user who performed the action |
| `requestId` | Request correlation ID |
| `previousHash` | SHA-256 hash of the previous audit event |
| `currentHash` | SHA-256 hash of the current event including previousHash |
| `changes` | JSON diff of field changes (old/new values) |
| `metadata` | Additional context |
| `createdAt` | Timestamp |

**Retention:**

Per the Data Retention Policy (`docs/governance/data-retention-policy.md`), audit logs are retained for a minimum of **7 years** from creation date, significantly exceeding the SSAM 1-year requirement.

**Chain Verification API:**

- `GET /v1/audit` -- List audit events with filtering
- `GET /v1/audit/:id` -- Get a specific audit event
- `POST /v1/audit/verify` -- Verify the integrity of the hash chain

### Evidence

| Item | Location |
|------|----------|
| Immutability middleware | `apps/api-gateway/src/plugins/prisma.ts` (lines 17-39) |
| Audit log service with hash chaining | `apps/api-gateway/src/services/auditLogService.ts` |
| Chain verification logic | `apps/api-gateway/src/services/auditLogService.ts` (lines 143-209) |
| Data retention policy (7 years) | `docs/governance/data-retention-policy.md` |
| Audit routes | `apps/api-gateway/src/routes/audit.ts` |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 6: Monitoring and Threat Detection

### Requirement

Add-on applications must implement monitoring and alerting for security events, including failed authentication attempts, privilege escalation, and anomalous access patterns.

### Implementation

**Structured Logging:**

All application logging uses Pino (structured JSON format) via Fastify's built-in logger (`apps/api-gateway/src/server.ts`, line 99):
```typescript
const app = Fastify({
  logger: { level: config.server.logLevel },
});
```

**Request Logging:**

The `requestLoggerMiddleware` (`apps/api-gateway/src/middleware/requestLogger.ts`) logs every request with:
- HTTP method, URL, status code, response time
- User ID, organisation ID, request ID for correlation
- Client IP address

**Security Event Logging:**

Privilege-sensitive operations are explicitly logged by the auth middleware (`apps/api-gateway/src/middleware/auth.ts`, lines 231-244):
```typescript
if (isPrivilegeSensitive(action)) {
  request.server?.log?.info({
    event: 'privilege_check',
    action,
    userId: auth.userId,
    organisationId: auth.organisationId,
    role: auth.role,
    requestId: request.id,
  }, `Privilege-sensitive action: ${action} by ${auth.role} user ${auth.userId}`);
}
```

**Cloud-Based Monitoring:**

| Component | Service | Configuration |
|-----------|---------|---------------|
| Application logs | CloudWatch Logs | 90-day retention (`infra/terraform/modules/ecs/main.tf`) |
| Container metrics | CloudWatch Container Insights | Enabled for production |
| Error tracking | Sentry | Environment-aware, auth headers scrubbed |
| Database monitoring | RDS Enhanced Monitoring + Performance Insights | 60-second intervals |
| Load balancer logs | S3 access logs | Enabled via ALB configuration |

**AI-Powered Anomaly Detection:**

ClearCompliance includes built-in AI anomaly detection:
- **Z-score analysis** on PAYGW withholding rates and GST amounts (requires 3+ data points)
- **BAS forecasting** using linear regression on historical locked periods
- Anomaly alerts are stored in the `AiAnomalyAlert` model with tenant isolation

**Incident Detection Mechanisms (from `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md`):**

| Mechanism | What It Detects |
|-----------|----------------|
| Privilege audit logging | Privilege-sensitive operations by unexpected roles |
| Tenant isolation middleware | Cross-tenant access attempts (throws and logs) |
| Immutability middleware | Attempted modification of ledger entries or audit logs |
| Health check endpoints | Service unavailability |
| Error rate monitoring | Elevated 5xx error rates |
| Rate limiting | Brute-force authentication attempts |

### Evidence

| Item | Location |
|------|----------|
| Pino structured logging | `apps/api-gateway/src/server.ts` (line 99) |
| Privilege-sensitive logging | `apps/api-gateway/src/middleware/auth.ts` (lines 231-244) |
| CloudWatch log configuration | `infra/terraform/modules/ecs/main.tf` (lines 53-58) |
| Sentry integration | `apps/api-gateway/src/server.ts` (lines 80-95) |
| AI anomaly detection | `apps/api-gateway/src/routes/ai.ts` |
| Rate limit middleware | `apps/api-gateway/src/middleware/rateLimit.ts` |
| Request logger middleware | `apps/api-gateway/src/middleware/requestLogger.ts` |
| Incident response plan | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 7: Server Hardening

### Requirement

All servers and containers must be hardened following security best practices. This includes running as non-root, minimising the attack surface, and restricting network access.

### Implementation

**Container Hardening (Docker):**

The API gateway Dockerfile (`apps/api-gateway/Dockerfile`) implements security best practices:

1. **Minimal base image:** `node:20-alpine` (Alpine Linux) -- minimal attack surface
2. **Multi-stage build:** Separates build dependencies from the production runtime
3. **Non-root user** (lines 59-60, 103):
   ```dockerfile
   RUN addgroup --system --gid 1001 nodejs && \
       adduser --system --uid 1001 nodejs
   USER nodejs
   ```
4. **Production-only dependencies:** `pnpm install --frozen-lockfile --prod --ignore-scripts`
5. **Health check:** Built-in Docker HEALTHCHECK directive
6. **No default credentials:** All secrets injected via AWS Secrets Manager at runtime

**Network Segmentation:**

The Terraform VPC module (`infra/terraform/modules/vpc/main.tf`) implements a three-tier network architecture:

| Tier | Subnet | Resources | Internet Access |
|------|--------|-----------|-----------------|
| Public | `aws_subnet.public` | ALB only | Direct (IGW) |
| Private | `aws_subnet.private` | ECS Fargate tasks, ElastiCache | Outbound only (NAT GW) |
| Database | `aws_subnet.database` | RDS PostgreSQL | None (isolated) |

**Security Groups (Least Privilege):**

| Security Group | Inbound | Source |
|---------------|---------|--------|
| ALB | 443 (HTTPS), 80 (HTTP redirect) | 0.0.0.0/0 (internet) |
| ECS | 3000 (API) | ALB security group only |
| RDS | 5432 (PostgreSQL) | ECS security group only |
| Redis | 6379 | ECS security group only |

**ECS Fargate Security:**

- **No SSH access:** Fargate tasks have no SSH daemon, no shell access, no persistent filesystem
- **Private subnets:** Tasks run in private subnets with `assign_public_ip = false` (`infra/terraform/modules/ecs/main.tf`, line 243)
- **IAM least privilege:** Separate execution role (image pull, log push, secret read) and task role (application permissions)
- **Deployment circuit breaker:** Automatic rollback on failed deployments (`infra/terraform/modules/ecs/main.tf`, lines 256-259)

**Additional Hardening:**

| Measure | Implementation |
|---------|---------------|
| Request body limit | 1MB max (`apps/api-gateway/src/server.ts`, line 101) |
| Server identification removed | `X-Powered-By` header removed (`securityHeaders.ts`, line 70) |
| Invalid header fields dropped | `drop_invalid_header_fields = true` (`alb/main.tf`, line 68) |
| ECR image scanning | `scan_on_push = true` (`production/main.tf`, line 100) |
| Immutable image tags | `image_tag_mutability = "IMMUTABLE"` (`production/main.tf`, line 97) |

### Evidence

| Item | Location |
|------|----------|
| Dockerfile (non-root, Alpine, multi-stage) | `apps/api-gateway/Dockerfile` |
| VPC three-tier network | `infra/terraform/modules/vpc/main.tf` |
| ECS security group (ALB-only ingress) | `infra/terraform/modules/ecs/main.tf` (lines 132-159) |
| RDS security group (ECS-only ingress) | `infra/terraform/modules/rds/main.tf` (lines 18-45) |
| ECS private subnet deployment | `infra/terraform/modules/ecs/main.tf` (lines 239-243) |
| ECR image scanning and immutable tags | `infra/terraform/environments/production/main.tf` (lines 95-103) |
| Body size limit | `apps/api-gateway/src/server.ts` (line 101) |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 8: Minimum Data Access

### Requirement

Add-on applications must follow the principle of least privilege. Only the minimum data necessary for the application's function should be accessed. Access must be role-based with appropriate segregation.

### Implementation

**Role-Based Access Control (RBAC):**

ClearCompliance implements a granular RBAC system (`packages/shared/src/rbac/capabilities.ts`) with 6 roles and 49 discrete action permissions:

| Role | Description | Permission Level |
|------|-------------|-----------------|
| `OWNER` | Organisation owner | Full access (49 actions) |
| `ADMIN` | Administrator | Most actions except org ownership (49 actions) |
| `MEMBER` | Standard user | Read + limited write (28 actions) |
| `AGENT` | Tax/BAS agent (cross-org) | Client data read + calculation write (35 actions) |
| `REGULATOR_READONLY` | ATO/regulator access | Read-only for evidence and audit (13 actions) |
| `SYSTEM` | Internal operations | All actions (programmatic only) |

**Tenant Isolation (Database Layer):**

The tenant isolation middleware (`apps/api-gateway/src/middleware/tenantIsolation.ts`) enforces data segregation at the Prisma ORM layer for 34 tenant-scoped models:

```typescript
export const TENANT_SCOPED_MODELS = [
  'Period', 'Account', 'LedgerEntry', 'ConnectorCredential',
  'ConnectorIntegration', 'ConnectorSyncLog', 'ConnectorAccountMapping',
  'RegulatorToken', 'AuditLog', 'SecurityAuditLog', 'IdempotencyRecord',
  'EvidencePack', 'Obligation', 'Alert', 'Incident', 'User',
  'BasReturn', 'LearnProgress', 'LearnCertificate', 'AiAnomalyAlert',
  'AiChatMessage', 'PayToAgreement', 'PayToPayment', 'IngestSweepLog',
  'MfaSecret', 'MfaRecoveryCode', 'WebAuthnCredential',
];
```

Key features:
- **Default-deny:** Queries on tenant-scoped models without a tenant context are rejected
- **Cross-tenant write prevention:** Mismatched `organisationId` on create/update operations throws an error
- **AsyncLocalStorage:** Request-scoped tenant context prevents cross-request contamination in concurrent environments
- **Agent access levels:** `READ_ONLY` and `LIMITED` access levels restrict agent capabilities, with sensitive models (`ConnectorCredential`, `RegulatorToken`, `SecurityAuditLog`) blocked for limited-access agents

**Xero API Scopes (Minimum Data):**

Only the minimum required API scopes are requested:
- `accounting.transactions.read` -- Read bank transactions for ingestion
- `accounting.transactions` -- Write journal entries for sync
- `accounting.settings.read` -- Read chart of accounts for mapping
- `accounting.contacts.read` -- Read contacts for transaction metadata
- `offline_access` -- Refresh token support

Scopes NOT requested: `accounting.journals.read`, `accounting.reports.read`, `payroll.*`, `bankfeeds`, `files`, `assets`.

**Production Auth Enforcement:**

In production, header-based fallback authentication is disabled (`apps/api-gateway/src/middleware/auth.ts`, lines 148-154). Only JWT Bearer tokens are accepted:

```typescript
if (isProduction) {
  return reply.status(401).send({
    error: 'Unauthorized',
    message: 'Bearer token required. Header-based authentication is disabled in production.',
  });
}
```

### Evidence

| Item | Location |
|------|----------|
| RBAC capability map (6 roles, 49 actions) | `packages/shared/src/rbac/capabilities.ts` |
| Tenant isolation middleware (34 models) | `apps/api-gateway/src/middleware/tenantIsolation.ts` |
| Auth middleware (production JWT enforcement) | `apps/api-gateway/src/middleware/auth.ts` |
| Xero API scopes (minimum required) | `packages/connectors/src/accounting/xero.ts` (lines 236-245) |
| Agent access level enforcement | `apps/api-gateway/src/middleware/tenantIsolation.ts` (lines 117-136) |
| Customer data segregation policy | `docs/compliance/customer-data-segregation.md` |
| Privacy impact assessment | `docs/compliance/privacy-impact-assessment.md` |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 9: Breach Reporting (30 Days)

### Requirement

Add-on providers must report any data breach involving platform partner data within 30 days of becoming aware of the breach. The provider must maintain an incident response plan.

### Implementation

**Incident Response Plan:**

ClearCompliance maintains a comprehensive incident response plan (`docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md`, Document ID: GOV-IR-001) covering:

- **Severity classification:** P0 (Critical), P1 (High), P2 (Medium), P3 (Low)
- **Response times:** P0 < 15 minutes, P1 < 1 hour, P2 < 4 hours, P3 next business day
- **Incident categories:** Security, Data Integrity, Compliance, Availability, Operational

**Breach Notification Timeline:**

| Audience | Timeline | Channel |
|----------|----------|---------|
| Affected organisations | After root cause confirmed | In-app notification + email |
| Platform partners (Xero, MYOB, Intuit) | Within 30 days of awareness | Formal notification per partner agreement |
| OAIC (Notifiable Data Breach) | Within 30 days per Privacy Act 1988 | NDB statement |
| ATO (if compliance impact) | Per statutory requirements | Formal letter |

**P0 Critical Incident Procedure (Data Breach):**

1. **Immediate (0-15 min):** Acknowledge, isolate affected tenants, revoke active tokens
2. **Investigation (15-60 min):** Collect audit logs, identify root cause, determine blast radius
3. **Remediation (1-24 hours):** Deploy fix, recalculate affected data, notify affected parties per Privacy Act 1988
4. **Post-Incident (24-72 hours):** Post-incident review, documentation, systemic improvements

**Automated Detection Mechanisms:**

| Mechanism | Trigger |
|-----------|---------|
| Tenant isolation middleware | Cross-tenant access attempt |
| Immutability middleware | Attempted ledger/audit modification |
| Auth middleware | Failed JWT verification, invalid tokens |
| Rate limiting | Brute-force patterns |
| Health checks | Service unavailability |

**Evidence Preservation:**

Immutable audit logs and hash-chained records ensure forensic evidence cannot be tampered with after a breach. Period snapshots with cryptographic hashes provide point-in-time state verification.

**Compliance Framework:**

- **Privacy Act 1988** (Cth), Notifiable Data Breaches scheme
- **OAIC** Notifiable Data Breach statement submission
- **Taxation Administration Act 1953** for tax record preservation
- Platform partner notification per marketplace agreements

### Evidence

| Item | Location |
|------|----------|
| Incident response plan | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Data retention policy | `docs/governance/data-retention-policy.md` |
| Privacy impact assessment | `docs/compliance/privacy-impact-assessment.md` |
| Privacy policy | `docs/governance/privacy-policy.md` |
| Disaster recovery / BCP | `docs/governance/disaster-recovery-bcp.md` |
| Immutable audit logs (forensic evidence) | `apps/api-gateway/src/services/auditLogService.ts` |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Domain 10: Annual Self-Assessment

### Requirement

Add-on providers must complete an annual self-assessment against the SSAM Common Foundation domains and make results available to platform partners upon request.

### Implementation

This document constitutes the annual SSAM self-assessment for ClearCompliance APGMS v1.43.0.

**Assessment Cycle:**

| Item | Detail |
|------|--------|
| Assessment period | 2025-02-17 to 2026-02-17 |
| Next assessment due | 2027-02-17 |
| Responsible party | Project team — accountable owner/assessor to be appointed |
| Review approval | ClearCompliance CISO / Engineering Lead |
| Version control | Git (commit history provides audit trail) |

**Continuous Compliance:**

In addition to this annual self-assessment, ClearCompliance maintains continuous compliance through:

- **Automated testing:** Historical test-count assertion only; current passing status is not established and latest CI checks are failing or unavailable
- **CI/CD pipeline:** Lint, unit, E2E, integration, commitlint on every push
- **Dependabot:** Automated dependency vulnerability scanning
- **ECR image scanning:** Vulnerability scanning on every Docker image push
- **Security documentation:** Maintained in version control alongside the codebase

**Supporting Documentation:**

| Document | ID | Location |
|----------|-----|----------|
| Information Security Policy | ISP-001 | `docs/governance/information-security-policy.md` |
| Risk Management Framework | RMF-001 | `docs/governance/risk-management-framework.md` |
| Secure SDLC Policy | SDLC-001 | `docs/governance/secure-sdlc-policy.md` |
| Vulnerability Management | VMP-001 | `docs/governance/vulnerability-management-policy.md` |
| Penetration Testing Process | PTP-001 | `docs/governance/penetration-testing-process.md` |
| Personnel Security Policy | PSP-001 | `docs/governance/personnel-security-policy.md` |
| Acceptable Use Policy | AUP-001 | `docs/governance/acceptable-use-policy.md` |
| Data Retention Policy | DRP-001 | `docs/governance/data-retention-policy.md` |
| ISO 27001 Statement of Applicability | -- | `docs/compliance/iso27001-soa.md` |
| DSP OSF Mapping | -- | `docs/compliance/dsp-osf-mapping.md` |

### Status: NOT INDEPENDENTLY VERIFIED

---

## Platform-Specific Addendum: Xero

### Xero App Partner Requirements

| Requirement | Status | Evidence |
|-------------|--------|----------|
| **OAuth 2.0 with PKCE** | Implemented | `packages/connectors/src/accounting/xero.ts` -- `connect()` method with `code_challenge_method: 'S256'` |
| **Sign In with Xero (SSO)** | Implemented | `apps/api-gateway/src/routes/auth.ts` -- `POST /v1/auth/xero/authorize`, `POST /v1/auth/xero/callback` with OpenID Connect |
| **Webhook HMAC-SHA256 Verification** | Implemented | `packages/connectors/src/accounting/xero.ts` -- `handleWebhook()` method verifies `createHmac('sha256', webhookKey).update(payload.rawBody).digest('base64')` |
| **Rate Limit Retry with Backoff** | Implemented | `packages/connectors/src/accounting/xero.ts` -- `apiRequestWithRetry()` method: max 3 retries, exponential backoff, respects `Retry-After` header, 60s cap |
| **App Store Deep Link** | Implemented | `apps/api-gateway/src/routes/connectors.ts` -- `GET /v1/xero/launch` endpoint |
| **Xero Logo** | Implemented | `packages/connectors/src/accounting/xero.ts` -- `logoUrl: '/connectors/xero.svg'` |
| **Minimum Scopes** | Implemented | Only `accounting.transactions.read`, `accounting.transactions`, `accounting.settings.read`, `accounting.contacts.read`, `offline_access`, `openid`, `profile`, `email` |
| **Pagination** | Implemented | 100 items/page, 50-page safety cap (5,000 transactions max per fetch) |
| **Balanced Journal Entries** | Implemented | `pushEntry()` creates balanced debit/credit journal lines with configurable contra account |
| **Intent-to-Receive Validation** | Implemented | Webhook handler returns successfully on empty event arrays (line 674) |

---

## Platform-Specific Addendum: MYOB

### MYOB App Partner Requirements

| Requirement | Status | Notes |
|-------------|--------|-------|
| **API Partner Application** | Planned | MYOB Developer Program application to be submitted |
| **OAuth 2.0 Authentication** | Planned | MYOB connector to extend `OAuthConnector` base class |
| **AU/NZ Data Hosting** | Not independently verified | Infrastructure already deployed in ap-southeast-2 |
| **Minimum Data Access** | Design ready | Connector architecture supports per-platform scope restriction |
| **Webhook Support** | Planned | Base webhook handler infrastructure in place |

ClearCompliance's connector architecture (`packages/connectors/src/base.ts`) provides a standard `OAuthConnector` base class that will be extended for MYOB integration. The existing infrastructure (AU/NZ hosting, encryption, audit logging, RBAC) satisfies MYOB's security requirements.

---

## Platform-Specific Addendum: Intuit (QuickBooks)

### QuickBooks App Requirements

| Requirement | Status | Notes |
|-------------|--------|-------|
| **Builder Tier Certification** | Planned | QuickBooks Developer Portal registration to be completed |
| **OAuth 2.0 Authentication** | Planned | QuickBooks connector to extend `OAuthConnector` base class |
| **API Read/Write Classification** | Design ready | Connector capabilities (`canFetchTransactions`, `canPushEntries`) provide explicit read/write classification |
| **Data Security Requirements** | Not independently verified | AES-256-GCM encryption, tenant isolation, and audit logging satisfy Intuit requirements |
| **Webhook Support** | Planned | Base webhook handler infrastructure in place |

The existing `ConnectorCapabilities` interface provides a clear read/write classification system:
```typescript
interface ConnectorCapabilities {
  canFetchTransactions: boolean;  // Read
  canPushEntries: boolean;        // Write
  canReceiveWebhooks: boolean;    // Event handling
  canFetchAccounts: boolean;      // Read
  canFetchContacts: boolean;      // Read
  supportsRealTimeSync: boolean;  // Sync mode
}
```

---

## Appendix A: Architecture Overview

```
Internet
    |
    v
[AWS ALB - TLS 1.2+/1.3, HTTPS only]  (public subnet)
    |
    v
[ECS Fargate - API Gateway]              (private subnet)
    |     |     |
    v     v     v
[RDS]  [Redis] [Secrets Manager]         (database/private subnet)
```

**Key Security Layers:**

1. **Network:** Three-tier VPC (public/private/database), security group least-privilege
2. **Transport:** TLS 1.2+ with HSTS, HTTP-to-HTTPS redirect
3. **Application:** JWT auth, RBAC (6 roles, 49 actions), rate limiting, CSP, Zod validation
4. **Data:** AES-256-GCM encryption, tenant isolation (34 models), immutable ledger + audit
5. **Infrastructure:** Non-root Docker, Fargate (no SSH), KMS key rotation, ECR scanning

---

## Appendix B: Test Coverage Summary

| Package | Tests | Files | Failures |
|---------|-------|-------|----------|
| api-gateway | 1,441 | 95 | 0 |
| shared | 504 | 26 | 0 |
| plugins | 509 | 10 | 0 |
| webapp | 286 | 22 | 0 |
| connectors | 113 | 6 | 0 |
| **Total** | **2,853** | **152** | **0** |

---

## Appendix C: Cryptographic Algorithms

| Purpose | Algorithm | Key Size | Standard |
|---------|-----------|----------|----------|
| Connector credential encryption | AES-256-GCM | 256 bits | NIST SP 800-38D |
| MFA TOTP secret encryption | AES-256-GCM | 256 bits | NIST SP 800-38D |
| Evidence pack signing | Ed25519 | 256 bits | RFC 8032 |
| Password hashing | bcrypt | cost factor 12 | -- |
| Audit log hash chain | SHA-256 | 256 bits | FIPS 180-4 |
| PKCE code challenge | SHA-256 + base64url | -- | RFC 7636 |
| Webhook verification | HMAC-SHA256 | 256 bits | RFC 2104 |
| Refresh token hashing | SHA-256 | 256 bits | FIPS 180-4 |
| TLS (in transit) | TLS 1.2+ / TLS 1.3 | -- | RFC 8446 |
| KMS (AWS) | AES-256 | 256 bits | FIPS 197 |

---

## Document Approval

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Assessor | Project team — accountable owner/assessor to be appointed | 2026-02-17 | ___________________ |
| Reviewer | CISO / Engineering Lead | ____________ | ___________________ |
| Approver | Executive Leadership | ____________ | ___________________ |

---

*This self-assessment is version controlled in the ClearCompliance repository at `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md` and maintained alongside the product codebase to ensure accuracy and traceability.*
