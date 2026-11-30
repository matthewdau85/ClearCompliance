> [!WARNING]
> **HISTORICAL SECURITY ARCHITECTURE — CONTROL CLAIMS REQUIRE REVALIDATION.**
>
> This document contains “PASS” and “implemented” assertions for RLS, tenant isolation and MFA. The 30 November 2026 technical audit identified fail-open RLS policies and unresolved authentication/tenant-isolation weaknesses. Do not rely on this document as evidence that those controls currently operate. Reconcile every claim against the current code, real PostgreSQL tests and deployed configuration.
>
> Current technical audit: docs/assessments/SECURITY_AUDIT_2026-11-30.md. Current ATO evidence register: docs/dsp/02-OSF-EVIDENCE-REGISTER.md.
>
> ---
>
# Security Architecture

**Document ID:** SA-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Security Architect / CISO
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This document provides a standalone security architecture view of the ClearCompliance APGMS platform. It defines trust boundaries, data flow diagrams, security zones, and the defence-in-depth control layers that protect the confidentiality, integrity, and availability of client tax and payroll data.

This document supports:
- ATO DSP OSF Domain D3 (Information Security) and D5 (Communications Security)
- ISO 27001 Annex A.5.1, A.8.1 (Information Security Architecture)
- SOC 2 CC6 (Logical and Physical Access Controls)

## 2. System Context

```
                    ┌─────────────────────────────────────────────────┐
                    │                  INTERNET                        │
                    └─────────┬───────────────────┬───────────────────┘
                              │                   │
                         TLS 1.3             TLS 1.3
                              │                   │
                    ┌─────────▼─────────┐ ┌───────▼───────────┐
                    │   End Users       │ │   Regulators      │
                    │   (Browser)       │ │   (Bearer Token)  │
                    └─────────┬─────────┘ └───────┬───────────┘
                              │                   │
                    ══════════╪═══════════════════╪══════════════
                    TRUST BOUNDARY: External → Application
                    ══════════╪═══════════════════╪══════════════
                              │                   │
                    ┌─────────▼───────────────────▼───────────┐
                    │              LOAD BALANCER / REVERSE     │
                    │              PROXY (TLS Termination)     │
                    └─────────────────────┬───────────────────┘
                                          │
                    ┌─────────────────────▼───────────────────┐
                    │           APPLICATION TIER               │
                    │  ┌──────────────┐  ┌─────────────────┐  │
                    │  │   Webapp     │  │   API Gateway    │  │
                    │  │   (React)    │  │   (Fastify)      │  │
                    │  │   Static     │──▶   Port 3000      │  │
                    │  │   Assets     │  │                   │  │
                    │  └──────────────┘  └─────────┬─────────┘  │
                    │                              │             │
                    │  ┌───────────────────────────▼──────────┐ │
                    │  │        MIDDLEWARE STACK               │ │
                    │  │  1. Rate Limiting                     │ │
                    │  │  2. Security Headers                  │ │
                    │  │  3. CORS Enforcement                  │ │
                    │  │  4. Auth Context Extraction           │ │
                    │  │  5. Request Logging                   │ │
                    │  │  6. Input Validation (Zod)            │ │
                    │  │  7. RBAC Authorization                │ │
                    │  └───────────────────────────┬──────────┘ │
                    │                              │             │
                    │  ┌──────────┬────────────┬───▼──────────┐ │
                    │  │ Tax      │ Ledger     │ Evidence     │ │
                    │  │ Calc     │ Service    │ Service      │ │
                    │  │ Engine   │            │ (ED25519)    │ │
                    │  └──────────┴────────────┴──────────────┘ │
                    └──────────────────────┬──────────────────┘
                                           │
                    ═══════════════════════╪══════════════════════
                    TRUST BOUNDARY: Application → Data
                    ═══════════════════════╪══════════════════════
                                           │
                    ┌──────────────────────▼──────────────────┐
                    │             DATA TIER                    │
                    │  ┌──────────────────────────────────┐   │
                    │  │   PRISMA MIDDLEWARE STACK         │   │
                    │  │   1. Immutability Guard           │   │
                    │  │      (LedgerEntry + AuditLog)     │   │
                    │  │   2. Soft Delete Interceptor      │   │
                    │  │      (Account, Obligation,        │   │
                    │  │       Alert, Incident)            │   │
                    │  │   3. Tenant Isolation Filter      │   │
                    │  │      (34 models auto-scoped)      │   │
                    │  └──────────────────────────────────┘   │
                    │                                          │
                    │  ┌──────────────────────────────────┐   │
                    │  │      PostgreSQL 15+               │   │
                    │  │   • 18 models, 5 enums            │   │
                    │  │   • AES-256 encryption at rest    │   │
                    │  │   • Automated daily backups       │   │
                    │  └──────────────────────────────────┘   │
                    └─────────────────────────────────────────┘
```

## 3. Trust Boundaries

| Boundary | Location | Controls |
|----------|----------|----------|
| **External → Application** | Internet to API Gateway | TLS 1.3 termination; rate limiting; security headers; CORS; input validation |
| **Application → Data** | API Gateway to PostgreSQL | Prisma middleware stack (immutability, soft delete, tenant isolation); parameterised queries; no raw SQL |
| **User → Organisation** | Authentication context | Server-side org scoping; RBAC capability checks; cross-tenant 404 response |
| **Application → External** | Connector outbound calls | AES-256-GCM encrypted credentials; TLS for outbound; credential operations audited |
| **Regulator → System** | Bearer token presentation | Time-limited tokens (7d/30d max); read-only role; all access audit-logged; revocable |

## 4. Security Zones

### Zone 1: Public (Untrusted)
- Internet-facing endpoints
- Static webapp assets (CDN-cacheable)
- Health check endpoint (`/health`)
- OpenAPI documentation (`/docs`)

### Zone 2: Authenticated Application
- All `/v1/*` API routes
- Requires valid authentication context
- Rate-limited per endpoint category
- Input validated via Zod schemas

### Zone 3: Privileged Operations
- Period locking (`PERIOD_LOCK` capability)
- Evidence generation (`EVIDENCE_GENERATE` capability)
- Regulator token management (`REGULATOR_TOKEN_CREATE` capability)
- Connector credential management (`CONNECTOR_SECRET_MANAGE` capability)

### Zone 4: Data (Restricted)
- PostgreSQL database (not internet-accessible)
- Encrypted connector credentials
- Hash-chained audit logs
- Evidence pack storage

### Zone 5: Infrastructure (Internal)
- CI/CD pipeline (GitHub Actions)
- Container registry
- Backup storage
- Monitoring systems

## 5. Data Flow Diagrams

### 5.1 Payroll Data Ingestion

```
Xero/MYOB/STP ──[TLS]──▶ Connector Service ──▶ Data Normalisation
                                │                       │
                         Credentials              Validated Data
                         decrypted                      │
                         (AES-256-GCM)                  ▼
                                              Ledger Entry Creation
                                                    │
                                              Hash Chain Extended
                                              (SHA-256 + prev hash)
                                                    │
                                              Audit Log Written
                                              (immutable, hash-chained)
```

### 5.2 Evidence Pack Generation

```
Lock Period Request
        │
        ▼
Reconciliation Check ──[FAIL]──▶ Reject (or force with audit)
        │
      [PASS]
        │
        ▼
Snapshot Period State ──▶ Freeze all entries
        │
        ▼
Collect Entries + Snapshot ──▶ Canonical JSON serialisation
        │
        ▼
Compute rootHash (SHA-256) ──▶ Build manifest
        │
        ▼
Sign with ED25519 ──▶ Evidence Pack (entries + snapshot + manifest + signatures)
        │
        ▼
Audit Log: EVIDENCE_GENERATED (immutable record)
```

### 5.3 Regulator Access

```
Admin creates token ──▶ Token stored as SHA-256 hash
        │
        ▼
Regulator presents token ──▶ Hash comparison ──[FAIL]──▶ 401
        │
      [PASS]
        │
        ▼
Check expiry ──[EXPIRED]──▶ 401
        │
      [VALID]
        │
        ▼
REGULATOR_READONLY role applied ──▶ Access to:
        │                            • Period list
        │                            • Evidence packs
        │                            • Audit logs (read)
        │
        ▼
Access logged (tokenId, timestamp, endpoint, useCount incremented)
```

## 6. Defence-in-Depth Layers

| Layer | Controls | Failure Mode |
|-------|----------|-------------|
| **L1: Network** | TLS 1.3; HSTS; security headers; CSP; CORS | If bypassed: plaintext interception possible |
| **L2: Rate Limiting** | Per-endpoint limits (20-100/min); IP-based | If bypassed: DoS possible; no data exposure |
| **L3: Input Validation** | Zod schemas on all endpoints; 1MB body limit; XSS sanitisation | If bypassed: injection possible at L5 |
| **L4: Authentication** | Auth context extraction; token verification | If bypassed: anonymous access to authenticated routes |
| **L5: Authorization** | RBAC capability checks (`authorizeOrThrow`); tenant context | If bypassed: privilege escalation, cross-tenant access |
| **L6: Prisma Middleware** | Tenant isolation (45 models); immutability (LedgerEntry, AuditLog); soft delete | If bypassed: data tampering, cross-tenant leakage |
| **L7: Encryption** | AES-256-GCM (credentials); SHA-256 (hash chains); ED25519 (signatures) | If bypassed: credential exposure, integrity loss |
| **L8: Audit** | Hash-chained audit logs; evidence pack checksums; request logging | If bypassed: forensic evidence unavailable |

## 7. Cryptographic Architecture

| Algorithm | Use Case | Key Management |
|-----------|----------|---------------|
| **AES-256-GCM** | Connector credential encryption at rest | `ENCRYPTION_KEY` env var (256-bit hex); key versioning for rotation |
| **ED25519** | Evidence pack digital signatures | `EVIDENCE_SIGNING_KEY` env var (base64 PEM); version-tracked |
| **SHA-256** | Hash chaining (audit logs, ledger entries); evidence pack rootHash; idempotency fingerprints | No key (hash function) |
| **Canonical JSON** | Deterministic serialisation before hashing | N/A — algorithmic (sorted keys, no whitespace) |
| **HMAC-SHA256** | Regulator token generation | Token stored as hash; original not retained |

**Key Rotation:** Documented in `docs/runbooks/key-rotation.md` with procedures for ED25519, AES-256-GCM, and HMAC keys.

## 8. Authentication Architecture

### Current (MVP)
- Header-based: `X-Organisation-Id` and `X-User-Id` headers
- Suitable for development and testing only
- **MUST be replaced before production deployment** (see RMF-001, R-010)

### Production (Planned)
- JWT tokens with RS256 signing
- Token-based session management with configurable expiry
- MFA for privileged operations (implemented -- TOTP + WebAuthn, v1.8.0+)
- Regulator tokens remain as bearer tokens (separate from user auth)

## 9. Multi-Tenant Isolation Architecture

```
Request ──▶ Auth Middleware ──▶ Extract organisationId from auth context
                                        │
                                        ▼
                              Prisma Middleware Stack
                                        │
                              ┌─────────▼─────────┐
                              │ Tenant Isolation   │
                              │ Middleware          │
                              │                    │
                              │ CREATE: inject     │
                              │   organisationId   │
                              │                    │
                              │ READ: add          │
                              │   where.orgId      │
                              │   filter           │
                              │                    │
                              │ UPDATE: add        │
                              │   where.orgId      │
                              │   filter           │
                              │                    │
                              │ DELETE: add        │
                              │   where.orgId      │
                              │   filter           │
                              └────────────────────┘

Models with tenant isolation (16):
  Account, Period, LedgerEntry, PeriodSnapshot,
  AuditLog, IdempotencyRecord, ConnectorCredential,
  Obligation, Alert, Incident, TaxProfile,
  RegulatorToken, EvidencePack, Allocation,
  Reconciliation, User
```

**Key principle:** `organisationId` is NEVER accepted from client input. It is always derived from the authenticated session context and injected by middleware.

## 10. CI/CD Security Architecture

```
Developer ──▶ git push ──▶ GitHub Actions Pipeline
                                    │
                          ┌─────────▼─────────┐
                          │  Pre-commit Hooks  │
                          │  • lint-staged     │
                          │  • commitlint      │
                          └─────────┬─────────┘
                                    │
                   ┌────────────────┼────────────────┐
                   │                │                 │
            ┌──────▼──────┐ ┌──────▼──────┐ ┌───────▼──────┐
            │  Test Suite │ │  Security   │ │   Build      │
            │  (2,853+ tests)│ │  Scanners   │ │   (Docker)   │
            │             │ │  • CodeQL   │ │              │
            │  • Unit     │ │  • Snyk     │ │  • Trivy     │
            │  • Integ    │ │  • Gitleaks │ │  • Grype     │
            │  • E2E      │ │  • TruffleH │ │              │
            │             │ │  • Licence  │ │              │
            └──────┬──────┘ └──────┬──────┘ └───────┬──────┘
                   │                │                 │
                   └────────────────┼─────────────────┘
                                    │
                          ┌─────────▼─────────┐
                          │  All Checks Pass  │
                          │  → Merge Allowed  │
                          └───────────────────┘
```

## 11. Related Documents

| Document | Reference |
|----------|-----------|
| System Architecture | `docs/architecture/ARCHITECTURE.md` |
| Information Security Policy | ISP-001 |
| Threat Model (Baseline) | `docs/security/threat-model.md` |
| Threat Model (APGMS) | `docs/security/threat-model.md` |
| Crypto Canonicalisation | `docs/security/CRYPTO_CANONICALIZATION.md` |
| Key Rotation Runbook | `docs/runbooks/key-rotation.md` |
| Deployment Guide | `docs/operations/deployment.md` |

## 12. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Security Architect | 2026-02-06 |
| Reviewed | — | CISO | Pending |
| Approved | — | Executive | Pending |

---

*Security Architecture v1.0 — ClearCompliance Pty Ltd*
*Document ID: SA-001*
