# Security Architecture Audit: APGMS (ClearCompliance)

**Auditor:** Independent Security Architecture Review
**Date:** 2026-03-09
**Scope:** Evaluate the claim that APGMS qualifies as "a least-privilege program with redundant audit trails and access controls"
**Method:** Static analysis of full codebase — schema, middleware, services, migrations, routes, tests

---

## 1. Definitions and Technical Criteria

### 1.1 Least Privilege

A system qualifies as least-privilege when:

- Every identity (user, service, agent) is granted only the minimum permissions required for its function
- Permissions are deny-by-default: access is blocked unless explicitly granted
- There is a formal permission matrix mapping roles to actions
- Privilege escalation is structurally prevented (no path from lower to higher privilege without external authorization)
- Tenant isolation prevents lateral movement between organisations
- Session scope is bounded (timeouts, token expiry)
- Write access requires higher privilege than read access for the same resource

### 1.2 Redundant Audit Trails

A system has redundant audit trails when:

- Multiple independent logging mechanisms capture the same operations
- At least one audit trail is cryptographically tamper-evident (hash chain or equivalent)
- Audit logs are append-only: no UPDATE or DELETE is possible at the storage layer
- Audit trail integrity can be independently verified without trusting the application
- Privilege-sensitive operations are explicitly identified and logged at elevated detail
- Log coverage is comprehensive: all state-changing operations are captured

### 1.3 Access Controls

A system has access controls when:

- Authentication is enforced on all non-public endpoints
- Authorization checks occur on every protected route (not just at the gateway)
- Multi-tenant data isolation is enforced at multiple layers (application + database)
- Rate limiting prevents abuse
- Session management includes expiry and inactivity timeout
- Agent/third-party access is scoped and revocable

---

## 2. Findings

### 2.1 Least Privilege — PRESENT

**Evidence examined:**
- `packages/shared/src/rbac/capabilities.ts` — full RBAC capability map
- `packages/shared/src/rbac/authorize.ts` — authorization enforcement
- `apps/api-gateway/src/middleware/auth.ts` — authentication middleware
- `apps/api-gateway/src/middleware/tenantIsolation.ts` — tenant scoping
- All route files in `apps/api-gateway/src/routes/`

**What exists:**

| Control | Status | Implementation |
|---------|--------|---------------|
| Formal role definitions | PRESENT | 6 roles: OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, SYSTEM |
| Formal action definitions | PRESENT | 46 discrete actions covering all resources |
| Explicit capability matrix | PRESENT | `CAPABILITY_MAP` maps each role to its allowed action set |
| Deny-by-default | PRESENT | `authorizeOrThrow()` rejects unless role has explicit capability |
| Role hierarchy separation | PRESENT | OWNER > ADMIN > MEMBER; AGENT/REGULATOR are lateral roles with distinct scopes |
| Privilege escalation prevention | PRESENT | `INVITABLE_ROLES` and `ASSIGNABLE_ROLES` prevent upward role assignment. OWNER cannot be assigned — only set at signup |
| Per-route enforcement | PRESENT | Every route handler calls `requireRole(request, Action.X)` before executing |
| Agent scoping | PRESENT | AGENT role has explicit exclusions (no PERIOD_DELETE, no ORG_SETTINGS_MANAGE, etc.) |
| Agent access levels | PRESENT | `READ_ONLY` and `LIMITED` levels enforced at Prisma middleware layer, blocking writes and sensitive model access |
| Regulator read-only | PRESENT | REGULATOR_READONLY limited to evidence/audit/read actions only |
| Session timeout | PRESENT | 30-minute inactivity timeout enforced in production |
| Privilege-sensitive logging | PRESENT | 20 actions flagged as privilege-sensitive with enhanced logging |

**What's missing or weak:**

1. **ADMIN can invite other ADMINs** (`INVITABLE_ROLES[ADMIN]` includes `ADMIN`). This allows horizontal privilege proliferation. A compromised ADMIN account can create unlimited peer accounts. Recommend: restrict ADMIN to inviting MEMBER and below only.

2. **No MFA enforcement gate on privilege-sensitive actions.** MFA models exist in the schema but there is no middleware that requires completed MFA before allowing `period:lock`, `bas:lodge`, or `org:users:manage`. The MFA infrastructure is present but not wired to the authorization chain.

3. **Mock auth header fallback in non-production.** The `TRUST_AUTH_HEADERS=true` path trusts `X-User-Role` directly from headers. While disabled in production, there is no safeguard preventing this from being accidentally enabled. Recommend: add startup warning or fail-safe.

**Verdict: QUALIFIES.** The permission model is formal, deny-by-default, per-route enforced, and structurally prevents most escalation paths. The gaps noted are hardening items, not architectural deficiencies.

---

### 2.2 Redundant Audit Trails — PRESENT

**Evidence examined:**
- `apps/api-gateway/src/services/auditLogService.ts` — hash-chained audit log
- `infra/prisma/migrations/20260306000000_add_audit_log_immutability_triggers/migration.sql`
- `infra/prisma/migrations/20260206100000_add_ledger_immutability_triggers/migration.sql`
- `apps/api-gateway/src/plugins/prisma.ts` — ORM-level immutability enforcement
- `packages/shared/src/utils/hash.ts` — SHA-256 hashing utilities
- `packages/shared/src/evidence/verifier.ts` — evidence pack verification
- `apps/api-gateway/src/services/evidenceService.ts` — evidence generation

**Layer 1: Application-Level Audit Log (Hash-Chained)**

| Control | Status |
|---------|--------|
| SHA-256 hash chain | PRESENT — each event includes `previousHash`, creating cryptographic chain |
| Canonical JSON serialization | PRESENT — deterministic field ordering for reproducible hashes |
| Concurrency control | PRESENT — PostgreSQL advisory locks serialize writes per organisation |
| Chain verification API | PRESENT — `verifyChain()` walks all events and validates links |
| Privilege-sensitive action tagging | PRESENT — 20 actions flagged for enhanced audit detail |

**Layer 2: Database-Level Immutability (Triggers)**

| Control | Status |
|---------|--------|
| `audit_logs_no_update` trigger | PRESENT — PostgreSQL BEFORE UPDATE trigger raises exception |
| `audit_logs_no_delete` trigger | PRESENT — PostgreSQL BEFORE DELETE trigger raises exception |
| `ledger_entries_no_update` trigger | PRESENT — append-only ledger |
| `ledger_entries_no_delete` trigger | PRESENT — append-only ledger |

**Layer 3: ORM-Level Immutability (Prisma Middleware)**

| Control | Status |
|---------|--------|
| Prisma middleware blocks update/delete on `LedgerEntry`, `AuditLog` | PRESENT — `prisma.ts:19-43` |

**Layer 4: Evidence Pack Cryptographic Integrity**

| Control | Status |
|---------|--------|
| Per-file SHA-256 checksums in manifest | PRESENT |
| Ledger snapshot rootHash | PRESENT — SHA-256 of canonical(entries + balances) |
| Audit chain embedded in pack | PRESENT — full hash chain included |
| ED25519 digital signature on manifest | PRESENT — requires `EVIDENCE_SIGNING_KEY` |
| 7-point verification suite | PRESENT — schema, checksums, rootHash, chain, signature |

**What's missing or weak:**

1. **DemoSeedService can delete audit logs.** `demoSeedService.ts:190` calls `prisma.auditLog.deleteMany()` for demo org cleanup. This will fail at the database trigger level in production, but the code path exists. The Prisma middleware should catch this first, and it does — but the `demoSeedService` may bypass this via `$executeRaw`. Recommend: add explicit guard or remove this code path from production builds.

2. **No external log forwarding.** There is no SIEM integration, no log shipping to an external immutable store (S3, CloudWatch Logs, etc.). A database administrator with superuser access could disable triggers and modify logs. For enterprise-grade redundancy, at least one audit copy should exist outside the primary database.

3. **SecurityAuditLog is not in IMMUTABLE_MODELS.** The `prisma.ts` immutability middleware only covers `LedgerEntry` and `AuditLog`. The `SecurityAuditLog` model (used for security events) is not protected by the same ORM-level block. It does have RLS and tenant isolation, but lacks the immutability trigger.

4. **`$queryRaw`/`$executeRaw` bypass.** Multiple services use raw SQL (audit service for advisory locks, BAS accuracy, PayTo). Raw queries bypass both the immutability middleware and tenant isolation middleware. Each usage was examined and appears safe, but raw SQL is an inherent bypass vector for all Prisma-level controls.

**Verdict: QUALIFIES.** Four independent layers of audit integrity (application hash chain, DB triggers, ORM middleware, evidence pack signatures) constitute genuine redundancy. The hash chain is cryptographically sound. The gaps are operational hardening items.

---

### 2.3 Access Controls — PRESENT

**Evidence examined:**
- `apps/api-gateway/src/middleware/auth.ts` — authentication
- `apps/api-gateway/src/middleware/tenantIsolation.ts` — tenant isolation
- `apps/api-gateway/src/middleware/rateLimit.ts` — rate limiting
- `infra/prisma/migrations/20260205100000_add_row_level_security/migration.sql` — database RLS
- `infra/prisma/migrations/20260220100000_extend_rls_all_tenant_models/migration.sql` — extended RLS

**Multi-Layer Tenant Isolation:**

| Layer | Mechanism | Status |
|-------|-----------|--------|
| Application | Prisma middleware injects `organisationId` filter on all queries | PRESENT — 31 tenant-scoped models |
| Application | AsyncLocalStorage provides request-scoped context (no cross-request contamination) | PRESENT |
| Application | Cross-tenant write detection (mismatch throws) | PRESENT |
| Application | Default-deny: tenant-scoped model without context = rejected | PRESENT |
| Database | PostgreSQL Row-Level Security policies | PRESENT — with `FORCE ROW LEVEL SECURITY` |

**Authentication:**

| Control | Status |
|---------|--------|
| JWT Bearer tokens (production) | PRESENT — with secret rotation support (previous secret) |
| Header mock disabled in production | PRESENT — explicit production guard |
| Public route whitelist | PRESENT — explicit `PUBLIC_PATHS` and `AUTH_PUBLIC_PREFIXES` |
| Session inactivity timeout | PRESENT — 30-minute window |
| Agent context switching | PRESENT — JWT encodes `homeOrg` + `accessLevel` |

**Rate Limiting:**

| Control | Status |
|---------|--------|
| Per-category rate limits | PRESENT — auth(20/min), regulator(60/min), evidence(30/min), default(100/min) |
| Per-user keying (authenticated) | PRESENT |
| Per-IP keying (unauthenticated) | PRESENT |
| Redis support for distributed deployments | PRESENT |
| Standard rate limit headers | PRESENT — X-RateLimit-Limit/Remaining/Reset |

**What's missing or weak:**

1. **No AI-specific rate limit.** AI endpoints (which call external APIs with per-token cost) fall under the `default` 100/min limit. This is too permissive for endpoints that incur API costs. Recommend: add `ai: { requests: 15, windowMs: 60000 }` category.

2. **RLS requires application cooperation.** PostgreSQL RLS policies require `SET LOCAL app.current_org` to be called per-request. If a code path fails to set this, queries return zero rows (safe) rather than all rows (unsafe). This is fail-closed, which is correct. However, the RLS policies should be verified to match the 31-model list in the tenant isolation middleware.

3. **No CORS origin restriction visible in middleware.** CORS configuration was not found in the examined files. For production SaaS, origin restriction is expected.

**Verdict: QUALIFIES.** Multi-layer tenant isolation (application + database), deny-by-default authentication, per-route authorization, and rate limiting constitute a substantive access control architecture.

---

## 3. Critical Controls Checklist

| Control | Required | Present | Notes |
|---------|----------|---------|-------|
| Formal permission matrix | Yes | Yes | 6 roles x 46 actions, deny-by-default |
| Per-route authorization | Yes | Yes | `requireRole()` on every protected endpoint |
| Tenant isolation (app) | Yes | Yes | 31 models, AsyncLocalStorage, mismatch detection |
| Tenant isolation (DB) | Yes | Yes | PostgreSQL RLS with FORCE |
| Audit log immutability (app) | Yes | Yes | Prisma middleware blocks update/delete |
| Audit log immutability (DB) | Yes | Yes | PostgreSQL BEFORE triggers |
| Cryptographic hash chain | Yes | Yes | SHA-256, canonical JSON, advisory locks |
| Evidence pack signatures | Yes | Yes | ED25519 + per-file SHA-256 checksums |
| Evidence verification API | Yes | Yes | 7-point verification suite |
| Privilege escalation prevention | Yes | Yes | INVITABLE_ROLES, ASSIGNABLE_ROLES, OWNER locked |
| Session management | Yes | Yes | JWT with expiry, 30-min inactivity timeout |
| Rate limiting | Yes | Yes | Category-based, per-user/per-IP, Redis-backed |
| MFA infrastructure | Yes | Partial | Models exist, not wired to authorization |
| External audit log copy | Yes | No | No SIEM or external log shipping |
| RBAC unit tests | Yes | Yes | authorize.test.ts, capabilities.test.ts |
| Tenant isolation tests | Yes | Yes | tenantIsolation.test.ts with cross-tenant scenarios |

---

## 4. Security Weaknesses and Gaps

### Severity: HIGH

1. **No external audit log replication.** A database superuser can disable triggers and modify or delete audit logs. There is no out-of-band copy. For regulatory environments, this is a significant gap. **Remediation:** Ship audit events to an external append-only store (S3 with Object Lock, CloudWatch Logs, or dedicated SIEM).

2. **MFA not enforced on privilege-sensitive actions.** MFA tables and models exist (`MfaSecret`, `MfaRecoveryCode`, `WebAuthnCredential`) but are not checked during authorization. An attacker with stolen credentials can perform `bas:lodge`, `org:users:manage`, or `period:lock` without MFA challenge. **Remediation:** Add MFA enforcement middleware for PRIVILEGE_SENSITIVE_ACTIONS.

### Severity: MEDIUM

3. **SecurityAuditLog missing from IMMUTABLE_MODELS.** The security-specific audit log is not protected by the Prisma immutability middleware. If an attacker gains application-level database access, they could modify security events. The DB trigger layer may or may not cover this table. **Remediation:** Add `SecurityAuditLog` to `IMMUTABLE_MODELS` in `prisma.ts`.

4. **ADMIN can invite ADMIN peers.** Horizontal privilege proliferation. **Remediation:** Restrict ADMIN invitation targets to MEMBER, AGENT, REGULATOR_READONLY.

5. **AI endpoints lack dedicated rate limit.** External API cost exposure. **Remediation:** Add `ai` rate limit category at 15/min.

6. **`$executeRaw`/`$queryRaw` bypass all Prisma middleware.** While current usages appear safe (health checks, advisory locks, BAS accuracy), any new raw SQL usage would bypass tenant isolation and immutability. **Remediation:** Document this as a security-critical development constraint. Consider a linting rule.

### Severity: LOW

7. **DemoSeedService contains `auditLog.deleteMany()`.** Would fail at DB trigger level, but the code path should not exist in production builds. **Remediation:** Gate behind `NODE_ENV !== 'production'` check or remove from production bundle.

8. **No field-level encryption for sensitive financial data at rest.** Ledger amounts and account details are stored in plaintext. While disk-level encryption (managed by cloud provider) is assumed, application-level encryption for PII-adjacent financial data would strengthen the privacy posture.

---

## 5. Verdict

### Does APGMS currently qualify as "a least-privilege program with redundant audit trails and access controls"?

**YES — with qualifications.**

The claim is **substantively true**, not marketing language. Specifically:

- **Least privilege:** Formal RBAC with 6 roles, 46 actions, deny-by-default enforcement on every route, structural escalation prevention, and multi-level agent scoping. This is a genuine least-privilege architecture.

- **Redundant audit trails:** Four independent integrity layers (hash chain, DB triggers, ORM middleware, ED25519-signed evidence packs). The hash chain is cryptographically sound. This exceeds the audit requirements of most compliance frameworks.

- **Access controls:** Multi-layer tenant isolation (application + database RLS), JWT authentication with rotation, session management, and category-based rate limiting. This is a genuine multi-layer access control architecture.

**The system partially qualifies** for the highest tier of enterprise/government scrutiny due to:
- No external audit log replication (single database = single point of tampering for a superuser)
- MFA infrastructure present but not wired to authorization
- No SIEM integration

**Maturity assessment: ~85% of enterprise-grade.** The architecture is correct. The gaps are operational hardening, not design flaws.

---

## 6. Strategic Value of the Claim

### For Regulators (ATO, ASIC)
**HIGH VALUE.** The hash-chained audit trail, ED25519-signed evidence packs, and deterministic recomputation are directly relevant to regulatory examination. The 7-point evidence verification suite allows independent validation without trusting the application. Regulators can verify pack integrity with a standalone tool. This is a genuine differentiator in the Australian compliance software market.

### For Accountants and Tax Agents
**HIGH VALUE.** The AGENT role with explicit scoping (read most, write some, no destructive actions) and the evidence pack system directly address professional liability concerns. The ability to generate a cryptographically signed evidence pack for each BAS period is material to professional indemnity.

### For Enterprise Buyers
**MEDIUM-HIGH VALUE.** The RBAC matrix, tenant isolation, and rate limiting are expected controls. The hash chain and signed evidence packs exceed expectations for SMB compliance software. The gaps (no SIEM, no MFA enforcement) would be flagged in a SOC 2 Type II audit but are not disqualifying for most enterprise procurement.

### For Security Reviewers
**HIGH VALUE — as an architectural description, not a certification.** The claim accurately describes the implemented architecture. A penetration tester would confirm the controls are present. The system would benefit from:
- A SOC 2 Type II audit to formalize the claim
- An independent penetration test to validate enforcement
- External audit log replication to address the superuser tampering vector

**The claim strengthens the product.** It is not marketing language — it describes real, verifiable controls. The recommendation is to use it with the qualifier "designed and implemented as" rather than "certified as" until formal third-party validation is obtained.

---

## 7. Changes Required for External Scrutiny

For bank, government, or enterprise SaaS security review:

### Must-Have (blocks external certification)

1. **External audit log shipping** — Replicate audit events to an immutable external store (AWS S3 with Object Lock, or equivalent). Estimated effort: 2-3 days.

2. **MFA enforcement on privilege-sensitive actions** — Wire existing MFA infrastructure to require step-up authentication for the 20 flagged actions. Estimated effort: 2-3 days.

3. **SOC 2 Type II readiness documentation** — Formalize control descriptions, evidence collection, and monitoring procedures. Estimated effort: 2-4 weeks (with compliance consultant).

### Should-Have (would be flagged but not blocking)

4. **Add SecurityAuditLog to IMMUTABLE_MODELS** — 1 line change.
5. **Add AI rate limit category** — 2 line change.
6. **Restrict ADMIN peer invitation** — 1 line change.
7. **Add raw SQL usage linting rule** — Prevent future bypass of Prisma middleware.
8. **CORS origin restriction** — Standard production hardening.
9. **Gate DemoSeedService behind production check** — Prevent accidental invocation.

### Nice-to-Have (differentiators)

10. **Field-level encryption for financial data** — Application-level encryption for amounts and account identifiers.
11. **Automated audit chain verification** — Scheduled job that runs `verifyChain()` and alerts on failure.
12. **Break-glass access logging** — Monitor and alert on database superuser access.

---

## Summary

The APGMS architecture implements genuine least-privilege, redundant audit trails, and multi-layer access controls. The claim is architecturally defensible. The system is approximately 85% ready for enterprise-grade external scrutiny. The remaining 15% consists of operational hardening (external log replication, MFA enforcement, and formal compliance documentation) rather than architectural redesign.
