# ClearCompliance APGMS -- Production Readiness Assessment

**Version:** v1.42.0
**Date:** 2026-02-28
**Classification:** Internal -- Consolidated Engineering Review
**Review Type:** Go-Live Production Readiness Assessment
**Target Launch:** General Availability (paying customers)

---

## Table of Contents

- [1. Executive Summary and Readiness Verdict](#1-executive-summary-and-readiness-verdict)
- [2. Platform Overview (Current State Metrics)](#2-platform-overview-current-state-metrics)
- [3. Architecture Assessment](#3-architecture-assessment)
- [4. Production Checklist](#4-production-checklist)
  - [4.1 Infrastructure Status](#41-infrastructure-status)
  - [4.2 Connector Assessment](#42-connector-assessment)
  - [4.3 Critical Gaps for Production](#43-critical-gaps-for-production)
  - [4.4 Production Deployment Roadmap](#44-production-deployment-roadmap)
  - [4.5 Security and Compliance Assessment](#45-security-and-compliance-assessment)
- [5. Structural Requirements](#5-structural-requirements)
  - [5.1 What's Already Production-Grade](#51-whats-already-production-grade)
  - [5.2 Structural Additions Required](#52-structural-additions-required)
  - [5.3 Minor Changes Required](#53-minor-changes-required)
  - [5.4 What Should NOT Change](#54-what-should-not-change)
- [6. Wizard and Onboarding Gaps](#6-wizard-and-onboarding-gaps)
- [7. Investor-Facing Assessment](#7-investor-facing-assessment)
- [8. Full Production Readiness Review](#8-full-production-readiness-review)
  - [8.1 Security Review](#81-security-review)
  - [8.2 Testing and Quality](#82-testing-and-quality)
  - [8.3 Reliability and Availability](#83-reliability-and-availability)
  - [8.4 Scalability Assessment](#84-scalability-assessment)
  - [8.5 Compliance and Regulatory](#85-compliance-and-regulatory)
  - [8.6 Operational Readiness](#86-operational-readiness)
  - [8.7 Deployment Pipeline](#87-deployment-pipeline)
  - [8.8 Documentation Completeness](#88-documentation-completeness)
- [9. Risk Register](#9-risk-register)
- [10. Remediation Items](#10-remediation-items)
- [11. Building the Windows Desktop App](#11-building-the-windows-desktop-app)
- [Appendices](#appendices)

---

## 1. Executive Summary and Readiness Verdict

### Go / No-Go Decision: NO-GO (Conditional -- 3 P0 categories must be resolved)

The platform demonstrates exceptional engineering quality for a single-developer product. The architecture, security controls, test suite (2,834 tests, 163 test files, 100% pass rate), and feature breadth (158 HTTP endpoints, 34 tenant-scoped models, 6 roles, 49 actions) are impressive.

However, three categories of critical gaps prevent a Go decision:

1. **Regulatory:** ATO DSP registration is a legal prerequisite for BAS lodgement. Without it, the core product feature cannot be offered.
2. **Operational:** No backup/recovery process, no incident response plan, and no on-call capability means customer data and service availability cannot be guaranteed.
3. **People:** Single developer with no code review process creates unacceptable risk for a financial application handling customer tax obligations.

### The Hard Truth

You've built an **impressive technical prototype** -- 2,834 tests, 158 HTTP endpoints, 50+ fully-functional pages, cryptographic evidence packs, multi-tenant isolation. The engineering is genuinely strong. But if you shipped this tomorrow and tried to charge money for it, you'd have zero paying customers within 90 days.

The single biggest issue: **Every connector is a mock.** Every bank feed, every accounting integration, every payroll system, every payment gateway -- all fake. A customer signs up, completes the beautiful 5-step wizard, connects their "accounting software"... and nothing happens. No data flows in. The ledger is empty. The BAS has nothing to calculate.

The *entire value proposition* -- "automated PAYGW and GST compliance" -- requires data from payroll and accounting systems. Without a single working connector, the product is a calculator with no inputs.

### No Major Structural Changes Required

The existing architecture is production-ready in shape. The gaps are feature additions, not architectural rewrites. The foundation supports everything needed for production.

### Path to Go Decision

Resolve all P0 items (estimated 8-12 weeks) and re-submit for review.

### What Would Actually Make This Succeed

**The gap between where you are and a first paying customer is not large.** It's roughly:
- 2-4 weeks for Xero connector (covers 60%+ of Australian small business accounting)
- 1 week for BAS credit fields + validation
- 1 week for DSP application + documentation cleanup
- 2 weeks for a pilot with one real bookkeeper

That's 6-8 weeks of focused work, not 6-8 months. The foundation is there.

---

## 2. Platform Overview (Current State Metrics)

| Metric | Value |
|--------|-------|
| Version | v1.42.0 |
| Total tests | 2,834 |
| Test files | 163 |
| Pass rate | 100% |
| HTTP endpoints | 158 (156 business under /v1/, 2 health checks) |
| Tenant-scoped models | 34 |
| RBAC roles | 6 |
| RBAC actions | 49 |
| Prisma schema | 1,627 lines |
| Source files | 254+ |
| Tax year plugins | 5 (au-2021 through au-2025) |
| Tax types per plugin | 9 |
| Prisma migrations | 34+ |
| Zod validators | 23 |
| Service files | 114 |
| Webapp pages | 50+ |

### System Architecture

| Component | Technology | Assessment |
|-----------|-----------|------------|
| API Gateway | Fastify (Node.js) | Fast, low-overhead, schema-first |
| Web Application | React + Vite | Standard SPA with React Router |
| Database | PostgreSQL 15 | Production-grade RDBMS for financial data |
| ORM | Prisma | Clean middleware pipeline, good DX |
| Cache | Redis 7 | Rate limiting and caching (ioredis client) |
| Desktop | Electron | Offline capable with embedded PostgreSQL |
| Mobile | Capacitor | Wraps React SPA for iOS/Android |
| Monorepo | pnpm workspace | shared, plugins, connectors packages |
| Error Monitoring | Sentry | Sensitive header scrubbing configured |
| Logging | Pino | Structured JSON, named child loggers |

---

## 3. Architecture Assessment

### Architecture Strengths

| # | Strength | Evidence |
|---|----------|----------|
| 1 | **Clean separation of concerns** | 114 service files, middleware pipeline (immutability -> soft delete -> tenant isolation), route/service separation |
| 2 | **Middleware-first security** | Auth, tenant isolation, rate limiting, security headers, request logging all as Fastify hooks |
| 3 | **Immutable financial records** | LedgerEntry and AuditLog blocked from update/delete at Prisma middleware layer |
| 4 | **Plugin architecture for tax rules** | 5 tax year plugins (au-2021 through au-2025) with versioned rate tables; new years additive |
| 5 | **Graceful degradation** | AI features fall back to rule-based methods when ANTHROPIC_API_KEY not configured |
| 6 | **Multi-platform delivery** | Single codebase serves web, desktop (Electron), and mobile (Capacitor) |
| 7 | **Connector abstraction** | Typed connector framework with registry pattern; mock connectors for development |

### Architecture Concerns

| # | Concern | Severity | Detail |
|---|---------|----------|--------|
| 1 | **In-memory scheduler** | HIGH | `SchedulerService` uses `setInterval`. Lost on restart; does not support multi-instance. Production comment says "should use a proper job queue." |
| 2 | **In-memory request log buffer** | MEDIUM | `requestLogger.ts` maintains an in-memory array (MAX_LOG_SIZE = 10,000). Log data lost on restart. |
| 3 | **In-memory rate limit store (fallback)** | MEDIUM | Redis-backed rate limiting exists but falls back to in-memory. In multi-instance deployment, allows per-pod limits (not global). |
| 4 | **Single database, no read replicas** | MEDIUM | All reads and writes go to a single PostgreSQL instance. |
| 5 | **No message queue** | MEDIUM | Event-driven flows (BAS_LODGED -> OutboundPayment) use direct function calls, not a message queue. No guaranteed delivery or dead letter handling. |
| 6 | **Embedded PostgreSQL in Electron** | LOW | Desktop app uses embedded PostgreSQL. Data sync between local and cloud not implemented. |

### Architecture Verdict

**Rating: CONDITIONAL PASS**

The architecture is well-designed for a pre-scale product. The middleware pipeline, tenant isolation, and service layer are production-quality. However, the in-memory scheduler and lack of a proper job queue are significant risks for reliability.

---

## 4. Production Checklist

### 4.1 Infrastructure Status

The core platform infrastructure is production-ready:

| Layer | Status |
|-------|--------|
| Credential encryption (AES-256-GCM) | Production-ready |
| OAuth token management + auto-refresh | Production-ready |
| Tenant isolation + RBAC | Production-ready |
| Transaction import + deduplication | Production-ready |
| IngestSweep orchestration pipeline | Production-ready |
| Scheduler + frequency gating | Production-ready |
| JWT auth (access + refresh tokens) | Production-ready |
| Audit logging | Production-ready |
| Evidence pack generation + HMAC signing | Production-ready |

### 4.2 Connector Assessment

| Connector | Real API Calls? | Auth Method | Production Ready | Notes |
|-----------|----------------|-------------|-----------------|-------|
| **Xero** | Yes | OAuth 2.0 + PKCE | 70% | Pagination, multi-tenant, journal push. Needs real API testing. |
| **Basiq (bank aggregator)** | Yes | API Key -> server token | 75% | Most complete implementation. Consent URL flow. |
| **ANZ / CBA / Westpac / NAB** | Yes (via Basiq) | Via Basiq | 70% | Correct institution ID mapping. Depends on Basiq. |
| **MYOB** | Yes | OAuth 2.0 | 60% | Company file selection works. Pagination TODO. |
| **QuickBooks Online** | Yes | OAuth 2.0 | 55% | QBO query language. Response mapping has issues. |
| **Reckon One** | Yes | API Key | 55% | Basic transaction fetch. Response mapping incomplete. |
| **Square** | Yes | OAuth 2.0 | 50% | Payment fetch works. Incomplete implementation. |
| **Lightspeed** | Yes | OAuth 2.0 | 50% | Sales data fetch. Incomplete implementation. |
| **Employment Hero** | Yes | OAuth 2.0 | 35% | Pay run fetch. Mapping incomplete, org ID not captured. |
| **KeyPay** | Partially | API Key (Basic Auth) | 30% | API URL outdated (`yourpayroll.com.au`). Response mapping fabricated. |
| **PayTo** | **Mock only** | N/A | 0% | Returns fake IDs, instant settlement. Needs real aggregator. |
| **ATO STP/BAS** | **Framework only** | N/A | 5% | Type definitions only. No submission code. |

**What works today:** For **demo, MVP, or investor showcase**, the app works end-to-end with demo mode providing realistic mock data throughout all features. For **production with real client data**, Xero and Basiq (bank feeds) are closest to production-ready at 70-75%.

### 4.3 Critical Gaps for Production

#### 1. No Real API Integration Testing

Every connector implementation was written against API documentation but has never been tested against a real API. Response structures, error handling, and edge cases are untested.

**To fix:** Register developer/sandbox accounts with each provider and run integration tests.

#### 2. PayTo is Completely Mock

The PayTo connector (`MockPayToConnector`) returns hardcoded IDs and settles payments instantly. No real money movement occurs.

**To fix:** Integrate with a real payment aggregator:
- [Zepto](https://www.zepto.money/) (Australian NPP/PayTo)
- [Monoova](https://www.monoova.com/) (Australian payments)
- [Assembly Payments](https://www.assemblypayments.com/)

#### 3. ATO Submission Does Not Exist

BAS lodgment and STP submission are framework-only (type definitions, no actual submission logic).

**To fix (major undertaking):**
1. Register as a Digital Service Provider (DSP) with the ATO
2. Implement SBR (Standard Business Reporting) XML generation
3. Implement machine credential authentication with ATO
4. Build STP event submission (payroll reporting)
5. Build BAS lodgment submission
6. Test against ATO sandbox, then production

#### 4. Response Mapping Issues

QuickBooks, Reckon, KeyPay, and Employment Hero connectors map transaction fields that don't exist in the `Transaction` interface. These would fail or produce incorrect data with real API responses.

#### 5. Missing Operational Features

- No webhook signature validation (declared as capability but not implemented)
- No rate limit retry with exponential backoff (catches 429 but doesn't retry)
- No account mapping UI (data model exists, no frontend)
- Token expiry detected but user not notified
- 30-day transaction lookback is hardcoded

#### 6. BAS Calculations Incomplete for Real Lodgment

- **Credits 5A, 5B, 6A, 6B are hardcoded to $0.** Any business with PAYG instalment credits, variation credits, or deferred instalments gets wrong BAS totals. This is common for any business with quarterly PAYG instalments.
- **G2-G4, G7, G9, G13, G15, G18 require manual classification** that has no input mechanism. Mandatory ATO fields for any business with exports, GST-free sales, or input-taxed supplies.
- **The GST multiplier assumes all entries are GST-inclusive at exactly 10%** (`* 11`). No handling for mixed GST/GST-free supplies, which is the norm for most businesses.

### 4.4 Production Deployment Roadmap

#### Phase 1 -- Pre-Production (Mandatory)

1. Register OAuth apps with each provider (Xero, MYOB, QuickBooks, Employment Hero, Square, Lightspeed)
2. Register for Basiq API access (bank feeds)
3. Test each connector against real sandbox APIs
4. Fix response mapping issues in QuickBooks, Reckon, KeyPay, Employment Hero
5. Fix KeyPay API URL
6. Replace PayTo mock with real payment aggregator
7. Add webhook signature validation
8. Add rate limit retry with backoff

#### Phase 2 -- Production Hardening

1. Build account mapping UI (chart of accounts mapping between external and internal)
2. Add per-connector health monitoring and alerting
3. Add proactive token refresh monitoring
4. Add comprehensive error recovery and user notifications
5. Integration test suite with real API sandboxes in CI

#### Phase 3 -- ATO Compliance

1. ATO DSP registration and credential setup
2. SBR XML generation and validation
3. STP submission (payroll reporting)
4. BAS lodgment submission
5. ATO sandbox testing, then production certification

### 4.5 Security and Compliance Assessment

**Overall Security Score: 8.8/10**
**Overall Compliance Score: 9.2/10**
**Critical Vulnerabilities: None**

#### Security Scores by Area

| Area | Score | Status |
|------|-------|--------|
| Authentication (JWT + refresh tokens) | 9/10 | Excellent |
| Credential Encryption (AES-256-GCM) | 9.5/10 | Excellent |
| Tenant Isolation (AsyncLocalStorage + Prisma middleware) | 9/10 | Excellent |
| RBAC (49 actions, 6 roles) | 9.5/10 | Excellent |
| Input Validation (Zod schemas) | 8.5/10 | Strong |
| Security Headers (CSP, HSTS, X-Frame-Options) | 8.5/10 | Strong |
| Error Handling (no info leakage) | 9/10 | Excellent |
| Evidence & Audit (Ed25519, hash chain) | 9.5/10 | Excellent |
| Rate Limiting | 8/10 | Adequate |
| XSS Protection | 9/10 | Strong |
| CSRF Protection | 8/10 | Adequate |

#### Australian Tax Compliance Scores

| Area | Score | Status |
|------|-------|--------|
| PAYGW (NAT 1004 coefficient formula) | 9.5/10 | Compliant |
| GST (10% rate, inclusive/exclusive) | 9.5/10 | Compliant |
| Super Guarantee (11.5%/12%, OTE cap) | 9/10 | Compliant |
| FBT (47%, Type 1/2 gross-up) | 9/10 | Compliant |
| BAS Preparation (W1-W5, G1-G20, 1A-1B) | 9.5/10 | Compliant |
| Evidence Packs (ATO record-keeping) | 9/10 | Compliant |
| Audit Trail (immutable, hash-chained) | 9.5/10 | Compliant |
| Multi-Tenant Isolation | 9/10 | Compliant |
| Regulator Access (read-only tokens) | 9/10 | Compliant |

#### OWASP Top 10 Analysis

| Vulnerability | Status | Rating |
|---------------|--------|--------|
| A01: Broken Access Control | Mitigated | 9/10 |
| A02: Cryptographic Failures | Mitigated | 9/10 |
| A03: Injection | Mitigated | 9/10 |
| A04: Insecure Design | Mitigated | 9/10 |
| A05: Security Misconfiguration | Mitigated | 8.5/10 |
| A06: Vulnerable & Outdated Components | Managed | 8/10 |
| A07: Identification & Auth Failures | Mitigated | 9/10 |
| A08: Data Integrity Failures | Mitigated | 9.5/10 |
| A09: Logging & Monitoring Failures | Mitigated | 8.5/10 |
| A10: Server-Side Request Forgery (SSRF) | Mitigated | 8/10 |

#### Authentication Architecture

- **Access tokens**: JWT, 15-minute TTL
- **Refresh tokens**: SHA-256 hashed in database, 7-day TTL, revocable
- **Password hashing**: bcrypt with 12 salt rounds
- **Production mode**: Bearer token mandatory (header fallback disabled)
- **Public paths**: `/health*`, OPTIONS, `/v1/auth/signup`, `/v1/auth/login`, `/v1/auth/refresh`, `/v1/auth/logout`
- **Agent access**: Multi-tenant switching with home org validation and access level tracking

#### Credential Encryption

```
Algorithm:      AES-256-GCM (authenticated encryption)
IV Length:      16 bytes (fresh random per encryption)
Auth Tag:       16 bytes (AEAD protection)
Storage Format: Base64(IV + AuthTag + Ciphertext)
Key:            32-byte (256-bit), validated on startup
```

- Fresh IV per encryption prevents nonce reuse
- Authenticated encryption prevents padding oracle attacks
- Key rotation support via `keyVersion` field
- Secrets never returned in API responses

#### Evidence Pack Integrity

```
Signing:        Ed25519 (256-bit elliptic curve)
Key Format:     SPKI/DER encoding
Manifest:       Canonical JSON with SHA-256 file checksums
Audit Chain:    eventHash = SHA-256(event + previousHash)
Immutability:   Prisma middleware + PostgreSQL triggers block update/delete
```

#### RBAC Capability Matrix

```
OWNER:              Full control (all 49 actions)
ADMIN:              All except org transfer, period reopen/delete, regulator tokens
MEMBER:             Read most, create ledger/accounts, calculate allocations
REGULATOR_READONLY: Evidence + audit read/verify only
AGENT:              Client management + read all + selective write
SYSTEM:             All (internal operations only)
```

#### Tax Calculation Verification

**PAYGW** -- NAT 1004 Schedule 1 coefficient formula:
```
weeklyX  = floor(grossDollars) + 0.99
baseTax  = coefficient.a * x - coefficient.b
periodTax = baseTax * (period / 52)
taxRounded = Math.round(periodTax)  // 50c rounds up
```
Supports Scale 1, Scale 2, HELP/HECS, SFSS.

**GST** -- Standard 10% rate:
```
GST-exclusive: GST = amount * 0.10
GST-inclusive: GST = amount / 11
```
Supports exemption categories.

**Super Guarantee** -- 11.5% (2024-25), 12% (2025-26):
```
superAmount = OTE * rate  // capped at max contribution base
```
Per-quarter cap: $62,090.

**FBT** -- 47% on grossed-up value:
```
Type 1 gross-up: 2.0802 (employer entitled to GST credit)
Type 2 gross-up: 1.8868 (employer NOT entitled to GST credit)
fbtPayable = grossedUpValue * 0.47
```

#### Security Recommendations

**High-Priority:**

1. **Refresh Token Family Rotation** -- Implement logout-all by revoking token families. Currently, logout from one device doesn't invalidate tokens on others.
2. **Automated Key Rotation** -- CONNECTOR_SECRET_KEY rotation is manual. Implement scheduled rotation with re-encryption of existing credentials.
3. **Per-User Rate Limiting** -- Current rate limiting is IP-based only. Add per-user limits for authenticated endpoints.
4. **Metadata Field Validation** -- Add Zod schemas for JSON metadata fields to prevent arbitrary data injection.
5. **PDF Evidence Export** -- Implement PDF generation API for evidence packs to strengthen ATO record-keeping documentation.

**Medium-Priority:**

6. **CSP Refinement** -- Remove `data:` from `img-src`, add COEP/COOP headers.
7. **Tenant Context Audit Logging** -- Log agent-client access patterns for cross-org access detection.
8. **Super Rate Update Process** -- Document schedule for ATO rate changes, add automated tests.
9. **X-Forwarded-For Trust Boundary** -- Document proxy trust requirements for rate limiter.
10. **Timestamp Authority** -- Integrate TSA for evidence generation time validation.

---

## 5. Structural Requirements

### 5.1 What's Already Production-Grade

#### Tenant Isolation

- 34 models with auto-injected `organisationId` via Prisma middleware
- AsyncLocalStorage for request-scoped tenant context
- Cross-tenant data leak fixes already applied
- **Action:** Penetration test to verify, but no code changes needed

#### Authentication

- JWT access tokens (15min) + refresh tokens (7 days, SHA-256 hash in DB)
- bcrypt password hashing
- MFA support (TOTP + WebAuthn)
- Account lockout (5-attempt limit, 15min cooldown, 429 response) -- IMPLEMENTED
- Session revocation on password change (all refresh tokens deleted) -- IMPLEMENTED
- **Action:** Add CAPTCHA for login endpoint

#### Database Migrations

- 34+ Prisma migrations, auto-run on deploy
- Immutability middleware on LedgerEntry + AuditLog
- Soft delete on Account/Obligation/Alert/Incident
- **Action:** Set up automated RDS backups (no code change)

#### Connector Abstraction

- Well-designed connector interface with 15 implementations
- OAuth2 and API Key auth methods supported
- Credential encryption (AES-256-GCM)
- **Action:** Implement real OAuth flows per provider (no architecture change)

#### Evidence Pack Signing

- Ed25519 signing with verification
- Chain hashing for tamper detection
- **Action:** Deploy signing key via AWS Secrets Manager

#### RBAC System

- 6 roles, 49 actions
- Comprehensive permission checks on all routes
- **Action:** No changes needed

#### BAS/Tax Engine

- Complete implementation against ATO-published NAT 1004
- 5 tax year plugins (au-2021 through au-2025)
- 9 tax types per plugin
- **Action:** No changes needed

### 5.2 Structural Additions Required

#### 5.2.1 Subscription and Billing Models

**New Prisma models needed:**

```prisma
model Subscription {
  id               String   @id @default(cuid())
  organisationId   String
  organisation     Organisation @relation(fields: [organisationId], references: [id])
  planId           String
  plan             Plan     @relation(fields: [planId], references: [id])
  status           SubscriptionStatus  // TRIALING, ACTIVE, PAST_DUE, CANCELLED
  stripeCustomerId String?
  stripeSubId      String?
  currentPeriodEnd DateTime
  trialEndsAt      DateTime?
  cancelledAt      DateTime?
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
}

model Plan {
  id            String   @id @default(cuid())
  name          String   // Free, Pro, Enterprise
  stripePriceId String?
  maxUsers      Int
  maxOrgs       Int      // For agent/practice plans
  features      Json     // Feature flags per plan
  monthlyCents  Int
  annualCents   Int
  createdAt     DateTime @default(now())
}

model Invoice {
  id               String   @id @default(cuid())
  organisationId   String
  organisation     Organisation @relation(fields: [organisationId], references: [id])
  stripeInvoiceId  String?
  amountCents      Int
  status           InvoiceStatus  // DRAFT, OPEN, PAID, VOID
  paidAt           DateTime?
  createdAt        DateTime @default(now())
}
```

**New routes:**

- `POST /v1/billing/checkout` -- Create Stripe checkout session
- `POST /v1/billing/portal` -- Create Stripe billing portal session
- `GET /v1/billing/subscription` -- Get current subscription
- `POST /v1/billing/webhooks` -- Stripe webhook handler

**Effort:** 2 weeks

#### 5.2.2 Email Notification System -- MOCK IMPLEMENTED

**Service created:** `apps/api-gateway/src/services/emailService.ts`

**Current implementation (mock):** Console logging + audit trail. 5 templates implemented:

| Template | Trigger | Status |
|----------|---------|--------|
| Welcome | User signup | DONE (mock) |
| Invite | Team invite sent | DONE (mock) |
| Password reset | Forgot password | DONE (mock) |
| BAS lodged | BAS lodgment confirmation | DONE (mock) |
| Compliance alert | New alert created | DONE (mock) |
| Evidence ready | Evidence pack generated | Not yet |
| Weekly summary | Scheduled (Monday AM) | Not yet |

**Remaining for production:** Replace mock service with real SES/SendGrid provider. Add BullMQ queue for async delivery. Add delivery tracking.

**Remaining effort:** 3 days (provider swap + queue integration)

#### 5.2.3 Team Management -- IMPLEMENTED

**4 API endpoints implemented:**

- `GET /v1/team/members` -- List organisation members
- `POST /v1/team/invite` -- Send invite email
- `PATCH /v1/team/members/:id` -- Update member name and/or role
- `DELETE /v1/team/members/:id` -- Remove member

**Webapp page created:** `apps/webapp/src/pages/team/TeamPage.tsx` with clickable member cards, edit modal (name, role), invite modal, and member removal.

**Status:** Complete. No remaining work.

#### 5.2.4 Export Service -- PARTIALLY IMPLEMENTED

| Endpoint | Format | Content | Status |
|----------|--------|---------|--------|
| Ledger CSV export | CSV | Ledger entries with all fields | DONE |
| Audit Log CSV export | CSV | Filtered audit log entries | DONE |
| BAS HTML print export | HTML | ATO-style print-ready BAS view | DONE |
| `GET /v1/reconciliation/:periodId/export` | CSV | Reconciliation report | Not yet |

**Remaining:** Reconciliation CSV export, async generation for large exports (BullMQ + S3).

**Remaining effort:** 2 days

#### 5.2.5 Background Job Queue

**New infrastructure component:**

```
apps/api-gateway/src/services/queueService.ts
```

**Uses BullMQ with existing Redis:**

| Queue | Jobs |
|-------|------|
| `email` | Send transactional emails |
| `export` | Generate large CSV/PDF exports |
| `sync` | Connector data synchronisation |
| `scheduled` | Evidence retention, weekly summaries |
| `payment` | Outbound payment processing (already exists, needs queue) |

**Effort:** 3 days (base infrastructure, then used by email/export services)

### 5.3 Minor Changes Required

#### 5.3.1 File Storage Abstraction

Currently evidence packs are generated in-memory. For production:

```typescript
// apps/api-gateway/src/services/storageService.ts
interface StorageService {
  upload(key: string, data: Buffer, contentType: string): Promise<string>;
  download(key: string): Promise<Buffer>;
  getSignedUrl(key: string, expiresIn: number): Promise<string>;
  delete(key: string): Promise<void>;
}
```

**Implementations:**

- `LocalStorageService` -- filesystem (dev/desktop)
- `S3StorageService` -- AWS S3 (production)

**Effort:** 1 day

#### 5.3.2 .env.example Updates

Add missing production secrets:

```bash
# Authentication
JWT_SECRET=<openssl rand -base64 48>
MFA_ENCRYPTION_KEY=<openssl rand -hex 32>

# Evidence signing
EVIDENCE_SIGNING_KEY=<Ed25519 keypair>

# Connectors
CONNECTOR_SECRET_KEY=<openssl rand -hex 32>
XERO_CLIENT_ID=<OAuth app ID>
XERO_CLIENT_SECRET=<OAuth app secret>

# AI features
ANTHROPIC_API_KEY=<Claude API key>

# Billing
STRIPE_SECRET_KEY=<Stripe secret key>
STRIPE_WEBHOOK_SECRET=<Stripe webhook signing secret>

# Email
AWS_SES_REGION=ap-southeast-2
AWS_SES_FROM_EMAIL=noreply@clearcompliance.com.au

# Monitoring
SENTRY_DSN=<Sentry DSN>
```

**Effort:** 5 minutes

#### 5.3.3 Security Hardening -- PARTIALLY IMPLEMENTED

| Change | File | Effort | Status |
|--------|------|--------|--------|
| ~~Account lockout after 5 failed attempts~~ | `authService.ts` | ~~2 hr~~ | DONE (5-attempt limit, 15min cooldown, 429 response) |
| CAPTCHA on signup/login | `auth.ts` routes + webapp | 4 hr | Open |
| ~~Session invalidation on password change~~ | `authService.ts` | ~~2 hr~~ | DONE (all refresh tokens deleted) |
| IP-based rate limiting | `rateLimiter.ts` | 2 hr | Open |
| 2FA enforcement for OWNER role | `authMiddleware.ts` | 2 hr | Partial (`mfaRequired` field added; login check pending) |

**Remaining effort:** 3 days

### 5.4 What Should NOT Change

| Component | Reason |
|-----------|--------|
| Prisma ORM | Well-integrated, migration system working |
| Fastify framework | High performance, plugin architecture in use |
| React + Vite | Modern toolchain, fast builds |
| Recharts | All charts already implemented |
| Tailwind CSS | Consistent styling throughout |
| Zod validation | All 23 validators working |
| JWT auth flow | Well-tested, refresh token rotation working |
| Tenant isolation middleware | 34 models covered, battle-tested |
| RBAC permission system | 49 actions, comprehensive coverage |
| Evidence pack signing | Ed25519, chain hashing, tamper detection |
| Tax calculation plugins | 5 years, 9 types, methodology based on ATO-published rates |

### 5.5 Structural Priority Order

```
DONE:       Email service (mock), Team management, Exports (CSV + HTML), Account lockout, Session revocation
Week 1-2:   .env.example fix + Real email provider (SES/SendGrid) + Background queue
Week 3-6:   Stripe billing integration (models, webhooks, portal)
Week 7:     Remaining security hardening (CAPTCHA, IP rate limit, 2FA enforcement)
Week 8+:    Monitoring, advanced connectors, mobile polish
```

### 5.6 Structural Summary

| Category | Status | Action |
|----------|--------|--------|
| Architecture | Production-ready | No changes |
| Tenant isolation | Complete | Pen test |
| Auth | Production-grade | Add CAPTCHA (lockout + session revocation done) |
| Database | Ready | Set up RDS backups |
| Tax engine | Complete | No changes |
| RBAC | Complete | No changes |
| Connectors | Well-designed | Implement real OAuth flows |
| Billing | Mock implemented | Replace with real Stripe integration |
| Email | Mock implemented | Replace with real SES/SendGrid + BullMQ |
| Team mgmt | Complete | No changes |
| Exports | Mostly complete | Add reconciliation CSV |
| Storage | In-memory only | Add S3 abstraction |

**Bottom line:** The codebase needs feature additions, not architectural rewrites. Many previously-missing features have been implemented as mocks (email, billing) or fully (team management, exports, account lockout, session revocation). Estimated 2-3 months with 1-2 developers to reach production-ready SaaS.

---

## 6. Wizard and Onboarding Gaps

Assessment of gaps between the current prototype and production-ready onboarding.

### Gap Summary

| # | Area | Gap | Priority | Status | Effort |
|---|------|-----|----------|--------|--------|
| 1 | Signup | No user name field | P0 | Planned | S |
| 2 | Signup | No terms acceptance checkbox | P0 | Planned | S |
| 3 | Wizard | No ABN/ACN collection | P0 | Planned | M |
| 4 | Wizard | No terms & consent step | P0 | Planned | M |
| 5 | Wizard | Connect step is read-only | P1 | Planned | M |
| 6 | Wizard | PayTo: payToProvider not saved | P0 | Planned | S |
| 7 | Wizard | PayTo: no consent checkbox | P0 | Planned | S |
| 8 | Wizard | PayTo: no trustAccountName | P1 | Planned | S |
| 9 | Wizard | PayTo: no paymentTimingStrategy | P1 | Planned | S |
| 10 | Wizard | Skip bypasses all validation | P0 | Planned | S |
| 11 | Wizard | Ready step: single CTA only | P1 | Planned | S |
| 12 | Wizard | No MFA prompt after completion | P1 | Planned | M |
| 13 | Accounts | No trust account auto-seeding | P1 | Planned | M |
| 14 | Trust UI | No trust account creation form | P1 | Planned | M |
| 15 | RBAC | PayTo page: no UI enforcement | P1 | Planned | S |
| 16 | RBAC | Trust page: no UI enforcement | P1 | Planned | S |
| 17 | Schema | Missing termsAcceptedAt field | P0 | Planned | S |
| 18 | Schema | Missing termsVersion field | P0 | Planned | S |
| 19 | Schema | Missing payToConsentAt field | P0 | Planned | S |

**Legend:** S = Small (< 30 min), M = Medium (1-2 hours)

### Priority Definitions

- **P0**: Must fix before any user-facing deployment. Legal, compliance, or data integrity risk.
- **P1**: Should fix before production. Usability, completeness, or security improvement.
- **P2**: Nice to have. Can ship without, address in next iteration.

### P0 Gap Details

**1-2. Signup missing name + terms**
The signup form collects only orgName, email, and password. No user display name and no terms acceptance checkbox. Without terms acceptance, there is no legal basis for the service agreement.

**3. No ABN collection**
ABN is required for all ATO interactions. The Organisation model has an `abn` field but it is never populated during onboarding. Users must manually find and update this in settings.

**4. No terms & consent step**
The wizard has no step where users explicitly agree to Terms of Service and Privacy Policy. This is a legal requirement for production deployment.

**6. PayTo provider not saved**
The wizard collects `payToProvider` in component state but the `handleComplete()` function does not include it in the PATCH payload. The value is silently dropped.

**7. No PayTo consent**
Debiting a user's account requires explicit authorisation. The wizard enables PayTo without capturing consent. No `payToConsentAt` field exists in the schema.

**10. Skip bypasses validation**
The "Skip Setup" button calls `handleSkip()` which only sets `wizardCompletedAt`. A user can skip without entering ABN or accepting terms, leaving the org in an incomplete state.

**17-19. Missing schema fields**
`termsAcceptedAt`, `termsVersion`, and `payToConsentAt` do not exist on the Organisation model. These are required for audit trail and legal compliance.

### P1 Gap Details

**5. Connect step read-only**
Step 1 shows a list of available connectors but provides no way to actually connect them. Users must exit the wizard and navigate to Integrations to connect.

**8-9. PayTo missing fields**
`trustAccountName` is required for PayTo agreement creation but not collected. `paymentTimingStrategy` defaults to IMMEDIATE without user input.

**11. Single Ready CTA**
The final wizard step only offers "Go to Dashboard". Users who want to immediately connect an integration, set up PayTo, or enable MFA must navigate manually.

**12. No MFA prompt**
After completing the wizard, users are not prompted to set up MFA. For a financial compliance platform, MFA should be strongly encouraged.

**13. No trust account auto-seeding**
When a new org is created, no tax holding accounts exist. The allocation engine cannot function until accounts with codes 2310 (PAYGW), 2320 (GST), and 2330 (Super) are manually created.

**14. No trust account creation UI**
The Trust Accounts page shows existing accounts and a fund form, but has no way to create new trust accounts.

**15-16. RBAC not enforced in UI**
The PayTo and Trust Account pages show create/fund forms to all roles including MEMBER and REGULATOR. The API enforces RBAC but the UI does not hide admin-only actions.

### Out of Scope (Not Addressed Here)

| Area | Reference |
|------|-----------|
| Real payment provider integration | See Section 4.2 (Connector Assessment) |
| AWS infrastructure (ECS, RDS, etc.) | AWS_TRANSITION_GUIDE.md |
| Real connector OAuth flows (Xero, MYOB) | INTEGRATION_CONNECTIVITY_ASSESSMENT.md |
| SSL/TLS certificates | Infrastructure team |
| Penetration testing | See Section 8.1 (Security Review) |
| Load testing at scale | See Section 8.2 (Testing and Quality) |
| Email verification | Future iteration |
| Password reset flow | Future iteration |

---

## 7. Investor-Facing Assessment

### The Product is a Shell With No Real-World Data Flow

This is the single biggest issue. **Every connector is a mock.** Every bank feed, every accounting integration, every payroll system, every payment gateway -- all fake.

| Connector | Real Integration? | Status |
|-----------|:-:|---|
| Xero | No | OAuth skeleton, no API calls |
| MYOB | No | OAuth skeleton, no API calls |
| QuickBooks | No | OAuth skeleton, no API calls |
| Basiq (bank feeds) | No | OAuth skeleton only |
| Big 4 Banks | No | Mock data |
| KeyPay | No | Mock |
| Employment Hero | No | Mock |
| PayTo (Zepto/Monoova) | No | Always returns "SETTLED" |
| ATO Portal | No | Mock |

**Priority fix:** One real Xero integration gets you 60%+ of Australian small business accounting. That's the beachhead.

### Security Issues That Need Fixing Before Any Deployment

**P0 -- Raw SQL in auth middleware** (`auth.ts:83-85`): While the input comes from a JWT, this pattern is fragile and bypasses tenant isolation middleware. Should be a standard `findUnique()`.

**P1 -- Error responses leak database internals** (`errorHandler.ts:82-86`): Prisma error codes (P2002, P2025) are returned to the client, revealing schema constraints.

**P1 -- 404 messages reveal entity types**: "User not found" vs "Period not found" enables enumeration.

These are fixable in hours, not weeks.

### Documentation is Professionally Structured But Hollow

~75 documents across `docs/`, `governance/`, `compliance/`. The structure is excellent. The content has problems:

**~256 placeholders still present:**
- 54 critical (`[INSERT]` in Terms of Use, `[NEED]` in CSF Offer for company details)
- 125 high-priority (financial data, team backgrounds, cap table)
- 63 medium (ATO rate verifications, templates)

**Specific issues:**
- Terms of Use: no effective date, no jurisdiction, no contact email
- CSF Offer Document: 27 `[NEED]` placeholders -- no founder names, no ACN/ABN, no financials, no valuation
- Privacy Policy: ABN not inserted
- Birchal Campaign: says "805+ tests" (actual: 2,834+), says "12% SG rate" (actual: 11.5%)
- ~~Marketing copy uses "ATO-certified" and "regulator-grade"~~ -- **FIXED**: replaced with "ATO-published" and "compliance-focused" (v1.42.0)
- No financial projections exist anywhere -- no P&L, no burn rate, no runway, no break-even

### Market Viability

**"How successful would this be in attracting customers?"**

**Not very, in its current state.**

The product targets two segments:
1. **Accounting firms** managing multiple client entities
2. **Small businesses** managing their own compliance

For **accounting firms**: They already have Xero, MYOB, or QuickBooks doing BAS preparation. Your differentiator is cryptographic evidence packs and immutable ledgers -- but these solve a problem that isn't acute enough to drive switching. Without a working Xero connector, you can't even demonstrate the value.

For **small businesses**: Most don't prepare their own BAS -- they pay a bookkeeper or accountant $200-500/quarter. The ones who self-lodge are price-sensitive and comfortable with the free ATO Business Portal. Your $49/month Professional tier costs $588/year -- more than many small businesses pay their bookkeeper annually.

**"Will people be willing to have their cash flow pre-funded like this?"**

**This is actually the strongest part of your value proposition, but you haven't articulated it clearly anywhere.**

The concept -- setting aside tax obligations in real-time as income arrives, rather than scrambling at BAS time -- is genuinely valuable. The ATO's own data shows:
- ~$22B in collectible tax debt (as of 2024)
- Small business is the largest debtor segment
- Most BAS debt comes from the gap between obligation accrual and payment

**The problem is framing.** You're calling it "compliance management" when what you're really selling is **"never get an unexpected tax bill again."** That's a message that resonates with every small business owner who's been hit with a $15K BAS they didn't budget for.

But there's a trust barrier: asking businesses to put money aside into a trust account (essentially an escrow) requires significant confidence in the platform. That's a hard sell without:
- ATO DSP registration (not yet applied for)
- Trust account regulation compliance (unclear)
- Track record / social proof (none)
- Insurance / guarantee (not mentioned)

**"Do we have enough businesses that are badly organised to make this a success?"**

**Yes, overwhelmingly yes.** The market exists. ATO data consistently shows:
- ~2.4M actively trading businesses in Australia
- ~800K lodge BAS quarterly
- The ATO issues ~300K+ payment reminders per quarter
- Average small business tax debt is $10K-50K when it goes wrong
- Insolvency practitioners cite "failure to manage tax obligations" as a top-3 cause of small business failure

The question isn't whether the market exists -- it's whether **you can reach them** and whether **the product actually solves their problem in its current form.**

### What to Deprioritise

- **Desktop app** -- Embedded Postgres in Electron is clever engineering but wrong distribution model for this market. Accountants use web apps.
- **ClearLearn education module** -- Nice-to-have, not a buying decision driver.
- **AI features** -- Anomaly detection and forecasting require historical data you won't have from new customers. These become valuable at month 6+, not day 1.
- **CSF campaign** -- Don't raise money until you have one real customer and one real connector. Investors want traction, not documents.
- **Patent filing** -- Defensive IP is fine, but $5-11K on a patent before product-market fit is premature.

### Honest Scorecard

| Dimension | Score | Notes |
|-----------|:-----:|-------|
| **Engineering quality** | 8/10 | Genuinely impressive for a solo dev. Clean architecture, good test coverage, proper security patterns. |
| **Feature completeness** | 7/10 | All pages built, all flows connected. But no real data flowing through. |
| **Production readiness** | 3/10 | Mock connectors, incomplete BAS, security issues, no real payments. |
| **Documentation quality** | 5/10 | Great structure, 256 placeholders, outdated numbers, legally risky claims. |
| **Market readiness** | 2/10 | No DSP registration, no real connector, no customer validation, no testimonials. |
| **Business model viability** | 6/10 | The pre-funding concept is strong. Pricing is reasonable. Unit economics are plausible. But unvalidated. |
| **Investor readiness** | 2/10 | CSF docs have 27 critical placeholders. No financials. No team details. No traction. |

---

## 8. Full Production Readiness Review

### 8.1 Security Review

#### Authentication

| Control | Implementation | Status |
|---------|---------------|--------|
| **Primary auth** | JWT access tokens (15-minute expiry) | PASS |
| **Token refresh** | Refresh tokens (7-day expiry, SHA-256 hash stored in DB) | PASS |
| **MFA** | TOTP + WebAuthn support, per-org enforcement | PASS |
| **Password hashing** | bcrypt with 12 salt rounds | PASS |
| **Session management** | 30-minute inactivity timeout | PASS |
| **Production auth mode** | Header-based fallback disabled in production (fail-fast check in server.ts) | PASS |
| **Public endpoints** | Explicitly enumerated (health, auth signup/login/refresh/logout, MFA challenge/verify, webhooks) | PASS |
| **JWT secret validation** | Fail-fast on missing JWT_SECRET in production | PASS |

#### Authorisation (RBAC)

| Control | Implementation | Status |
|---------|---------------|--------|
| **Role definitions** | 6 roles: OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, SYSTEM | PASS |
| **Capability map** | 49 actions mapped to roles with explicit allow-lists (not deny-lists) | PASS |
| **Role hierarchy** | OWNER > ADMIN > MEMBER; AGENT has scoped write access; REGULATOR is read-only | PASS |
| **Invitation controls** | INVITABLE_ROLES and ASSIGNABLE_ROLES prevent privilege escalation | PASS |
| **OWNER-only operations** | ORG_SETTINGS_MANAGE, PERIOD_REOPEN, PERIOD_DELETE restricted to OWNER | PASS |
| **Agent scoping** | Agents excluded from PERIOD_CREATE/LOCK/DELETE, ORG_SETTINGS_MANAGE, PAYTO_MANAGE | PASS |
| **Authorisation enforcement** | `authorizeOrThrow()` called in route handlers; `AuthorizationError` handled by error handler | PASS |

#### Tenant Isolation

| Control | Implementation | Status |
|---------|---------------|--------|
| **Middleware-level isolation** | Prisma middleware auto-injects `organisationId` filter on all queries for 34 tenant-scoped models | PASS |
| **AsyncLocalStorage** | Request-scoped tenant context via Node.js AsyncLocalStorage (no shared state between requests) | PASS |
| **Write isolation** | Create operations inject `organisationId` automatically | PASS |
| **Read isolation** | findFirst/findMany/findUnique/count operations filtered | PASS |
| **Model coverage** | 34 models explicitly listed in TENANT_SCOPED_MODELS (PeriodSnapshot excluded by design) | PASS |
| **Agent context switching** | `setTenantContext()` called BEFORE any tenant-scoped Prisma queries (P0 fix verified in v1.8.1) | PASS |

**Note:** Prisma middleware is a Node.js-level control, not a database-level control. A compromised application server could bypass this isolation.

**Recommendation:** Consider enabling PostgreSQL Row-Level Security (RLS) as a defense-in-depth measure. Migration `20260205100000_add_row_level_security` exists but unclear if RLS policies are actively enforced at the database connection level.

#### Data Protection

| Control | Implementation | Status |
|---------|---------------|--------|
| **Encryption at rest** | ENCRYPTION_KEY configured for connector credentials | PASS |
| **CONNECTOR_SECRET_KEY** | Separate key for connector credential encryption | PASS |
| **EVIDENCE_SIGNING_KEY** | Mandatory in production (fail-fast check) | PASS |
| **Sensitive header scrubbing** | Sentry configured to strip Authorization and Cookie headers | PASS |
| **Error response sanitisation** | Prisma error codes not exposed in API responses (P2002 -> "Resource already exists") | PASS |
| **Encryption in transit** | HSTS header in production (31536000 seconds, includeSubDomains, preload) | PASS |

**Data Protection Concerns:**

| # | Concern | Severity |
|---|---------|----------|
| 1 | Default ENCRYPTION_KEY in docker-compose.yml is a base64-encoded test string | HIGH |
| 2 | Default JWT_SECRET in docker-compose.yml is a hardcoded development value | HIGH |
| 3 | Default CONNECTOR_SECRET_KEY in docker-compose.yml is a repeating hex pattern | HIGH |
| 4 | Default POSTGRES_PASSWORD is "clearcompliance" | HIGH |
| 5 | No documented key rotation procedure | MEDIUM |
| 6 | No encryption at rest for PostgreSQL data files (depends on hosting provider) | MEDIUM |

#### Security Headers

| Header | Value | OWASP Alignment |
|--------|-------|-----------------|
| X-Content-Type-Options | nosniff | PASS |
| X-Frame-Options | DENY | PASS |
| X-XSS-Protection | 1; mode=block | PASS (legacy) |
| Strict-Transport-Security | max-age=31536000; includeSubDomains; preload | PASS (production only) |
| Content-Security-Policy | default-src 'self'; script-src 'self'; etc. | PASS (restrictive) |
| Referrer-Policy | strict-origin-when-cross-origin | PASS |
| Permissions-Policy | Disabled: geolocation, camera, microphone, payment, USB, etc. | PASS |

#### Rate Limiting

| Endpoint Category | Limit | Assessment |
|---|---|---|
| Auth endpoints | 20/min | Appropriate for brute-force prevention |
| Regulator endpoints | 60/min | Reasonable |
| Evidence endpoints | 30/min | Reasonable |
| Default | 100/min | Standard |

#### CI/CD Security Pipeline

| Scan | Tool | Status |
|------|------|--------|
| Dependency vulnerabilities | npm audit + Snyk | PASS |
| Static analysis (SAST) | CodeQL (security-extended + security-and-quality) | PASS |
| Secret scanning | Gitleaks + TruffleHog | PASS |
| Container scanning | Trivy + Grype (CRITICAL + HIGH) | PASS |
| License compliance | license-checker (fail on GPL/AGPL/LGPL/CPAL) | PASS |
| Weekly scheduled scans | Yes (Sunday midnight) | PASS |

#### Security Verdict

**Rating: CONDITIONAL PASS**

The security posture is above average for a startup. Auth, RBAC, tenant isolation, and security headers are well-implemented. The CI/CD security pipeline is comprehensive. Key concerns are: (a) development secrets in docker-compose.yml must not reach production, (b) database-level RLS should be verified as active, and (c) no external penetration test has been conducted.

### 8.2 Testing and Quality

#### Test Suite Summary

| Scope | Tests | Files | Pass Rate |
|-------|-------|-------|-----------|
| API Gateway (services + routes + middleware) | ~1,422 | ~93 | 100% |
| Shared + Plugins + Connectors | ~1,056 | ~38 | 100% |
| Webapp (components + pages) | ~286 | ~28 | 100% |
| **Total** | **2,834** | **163** | **100%** |

#### Test Coverage Analysis

| Dimension | Assessment | Rating |
|-----------|------------|--------|
| **Test-to-source ratio** | 2,834 tests / 254+ source files = ~11 tests per file | GOOD |
| **Service coverage** | 114 service files, majority have corresponding .test.ts | GOOD |
| **Middleware coverage** | auth, errorHandler, rateLimit, requestLogger, securityHeaders, softDelete, tenantContext, tenantIsolation all have tests | GOOD |
| **Route coverage** | accounts, actions, alerts, allocations, audit, auth, basAdjustments, connectors, evidence, incidents, ingestSweep, ledgers, mfa, obligations, orgSettings, outboundPayments, periods, reconciliation, regulator, regulatorTokens, search, tax, userPreferences all have tests | GOOD |
| **Connector coverage** | Xero connector has tests; registry has tests; connector integration tested | ADEQUATE |
| **Plugin coverage** | Plugin loader has tests | ADEQUATE |
| **Webapp component coverage** | ~286 tests across ~28 files | ADEQUATE |
| **E2E / Integration tests** | Playwright config exists; soak test documented (69 requests, 0 errors, 1-69ms latency) | ADEQUATE |

#### Test Quality Concerns

| # | Concern | Severity |
|---|---------|----------|
| 1 | **No line/branch coverage reporting** -- test count is high but code coverage percentage is unknown. Untested code paths may exist. | HIGH |
| 2 | **Mocked Prisma** -- majority of service tests likely mock Prisma client, meaning actual database queries are not tested at the unit level. Integration tests with real DB are needed. | MEDIUM |
| 3 | **No contract/API schema tests** -- no evidence of consumer-driven contract testing for the 158 API endpoints. Breaking API changes could go undetected. | MEDIUM |
| 4 | **Webapp test depth** -- ~286 tests across ~28 files averages ~10 tests/file. Given the complexity of BAS workflow pages and dashboard components, this may not cover all user interaction paths. | MEDIUM |
| 5 | **No load/stress testing** -- soak test was 69 requests at 10x concurrency. Production load testing with hundreds of concurrent users has not been performed. | HIGH |
| 6 | **No chaos/failure testing** -- no evidence of testing for database failure, Redis unavailability, or Anthropic API timeout scenarios under realistic conditions. | MEDIUM |

#### Testing Verdict

**Rating: CONDITIONAL PASS**

The test suite is impressive in breadth (2,834 tests, 0 failures, 163 files). This demonstrates a culture of quality and testing discipline. However, the absence of code coverage reporting, load testing, and contract testing are gaps that should be addressed before handling financial transactions at scale.

### 8.3 Reliability and Availability

#### Health Checks

| Endpoint | Checks | Status |
|----------|--------|--------|
| `/health` | Basic application liveness | PASS |
| `/health/ready` | Database connectivity + readiness | PASS |

Standard liveness/readiness probes are present and configured in both Docker Compose and Kubernetes manifests.

#### Error Handling

| Scenario | Handler | Status |
|----------|---------|--------|
| Zod validation errors | 400 + VALIDATION_ERROR code | PASS |
| RBAC authorisation errors | 403 + AUTHORIZATION_ERROR code | PASS |
| Prisma P2002 (unique constraint) | 409 + "Resource already exists" | PASS |
| Prisma generic errors | 400 + DATABASE_ERROR (no prismaCode exposed) | PASS |
| Optimistic locking conflicts | 409 + CONFLICT code | PASS |
| Rate limit exceeded | Standard rate limit response | PASS |
| Unhandled errors | 500 + INTERNAL_ERROR (Sentry capture) | PASS |

Error handling is well-structured with consistent response format `{ error: { code, message, details? } }`. Sensitive error details (Prisma codes, stack traces) are not exposed in production responses.

#### Graceful Degradation

| Dependency | Degradation Behaviour | Status |
|------------|----------------------|--------|
| Anthropic AI API | Falls back to rule-based methods (z-score, keyword search, rules-based categorisation) | PASS |
| Redis | Falls back to in-memory rate limiting and no caching | PASS |
| Sentry | Non-blocking; errors are logged locally if Sentry is unavailable | PASS |

**Reliability Concerns:**

| # | Concern | Severity |
|---|---------|----------|
| 1 | **No circuit breaker pattern** -- if Xero API is down, connector calls will timeout sequentially rather than failing fast | MEDIUM |
| 2 | **No retry with backoff for connector sync** -- connector failures are not automatically retried (outbound payments have retry logic, but connector sync does not) | MEDIUM |
| 3 | **No database connection pool exhaustion handling** -- configurable pool size but no queue/backpressure when pool is exhausted | LOW |

#### Idempotency

The `idempotencyMiddleware` provides idempotency keys for write operations, preventing duplicate financial transactions from retried requests.

**Assessment:** PASS. Idempotency records are stored in the database with TTL-based cleanup via the scheduler.

#### Reliability Verdict

**Rating: CONDITIONAL PASS**

Core reliability patterns are in place: health checks, structured error handling, idempotency, and graceful degradation. The main gaps are circuit breakers for external dependencies and the in-memory scheduler's vulnerability to restart data loss.

### 8.4 Scalability Assessment

#### Horizontal Scaling Configuration

| Component | Min Replicas | Max Replicas | Scaling Metric | Status |
|-----------|-------------|-------------|----------------|--------|
| API Gateway | 2 | 10 | CPU 70% / Memory 80% | CONFIGURED |
| Webapp | 2 | 6 | CPU 70% | CONFIGURED |
| PostgreSQL | 1 | 1 | N/A | NOT CONFIGURED |
| Redis | 1 | 1 | N/A | NOT CONFIGURED |

#### Resource Limits

| Component | CPU Request | CPU Limit | Memory Request | Memory Limit |
|-----------|------------|-----------|----------------|--------------|
| API Gateway | 100m | 500m | 256Mi | 512Mi |

#### Scalability Concerns

| # | Concern | Severity | Detail |
|---|---------|----------|--------|
| 1 | **Single PostgreSQL instance** | HIGH | No read replicas. Financial data queries compete with writes. |
| 2 | **In-memory scheduler is not HA** | HIGH | Multiple pods = duplicate tasks. Pinned pod = single point of failure. |
| 3 | **No database connection pooler** | MEDIUM | No PgBouncer. With 10 API pods, connections could exceed PostgreSQL limits. |
| 4 | **Xero connector pagination cap** | LOW | 50-page cap (5,000 records). Orgs with >5,000 transactions per sync window get data truncation. |
| 5 | **In-memory request log buffer** | LOW | 10,000 entry buffer per pod. Under high load, entries are discarded. |

#### Performance Baseline

The soak test (v1.8.1) provides the only published performance data:

| Metric | Value |
|--------|-------|
| Total requests | 69 |
| Errors | 0 |
| Latency range | 1-69ms |
| Concurrency | 10x |
| Scaling behaviour | Near-linear write scaling |

These numbers are promising but the sample size is far too small for production readiness conclusions. A proper load test with 1,000+ concurrent users simulating realistic BAS workflow scenarios is required.

#### Scalability Verdict

**Rating: CONDITIONAL PASS (for initial launch)**

The platform is architecturally capable of scaling horizontally at the API layer. For an initial launch with <100 customers, the current configuration is adequate. Significant investment in database scaling, job queue infrastructure, and load testing is required before scaling beyond 500 customers.

### 8.5 Compliance and Regulatory

#### ATO Requirements

| Requirement | Status | Evidence |
|-------------|--------|----------|
| BAS form alignment (NAT 1004) | PASS | 14-field manual overrides matching ATO BAS form fields |
| SBR submission capability | PRESENT | SBR submission service with queued/submitted/accepted/rejected states |
| STP reporting support | PRESENT | STP service exists; relies on payroll connector data |
| Tax rate accuracy | PASS | 5 tax year plugins (au-2021 through au-2025) with 9 tax types each |
| ABN validation | PASS | ABR lookup service for ABN/entity verification |

**ATO Compliance Concerns:**

| # | Concern | Severity |
|---|---------|----------|
| 1 | **Not a registered DSP** -- ClearCompliance is not listed as an ATO-registered Digital Service Provider. SBR lodgement requires DSP registration for production use. | CRITICAL |
| 2 | **No ATO conformance testing evidence** -- no documentation of ATO's technical conformance testing for BAS lodgement | CRITICAL |
| 3 | **Tax calculation accuracy not independently verified** -- tax plugin rate tables have not been audited by a qualified tax professional | HIGH |
| 4 | **STP Phase 2 compliance not verified** -- STP reporting exists but Phase 2 mandatory fields may not be complete | MEDIUM |

#### Data Sovereignty and Privacy

| Requirement | Status | Evidence |
|-------------|--------|----------|
| Australian data residency | NOT GUARANTEED | Docker/k8s configs reference AWS but no region locking. Anthropic API sends data to US-based Claude servers. |
| Privacy Act 1988 compliance | PARTIAL | AI data consent tracking (aiDataConsentAt for APP 8 cross-border disclosure). No formal Privacy Impact Assessment. |
| APP 11 (security of personal information) | PARTIAL | Encryption, RBAC, tenant isolation present. No formal security assessment (IRAP/ASAE 3150). |
| Notifiable Data Breaches scheme | NOT IMPLEMENTED | No documented breach notification process or tooling. |
| Record retention requirements | PARTIAL | Soft delete preserves records. No configurable retention periods aligned with tax record-keeping requirements (5-7 years). |

#### Financial Compliance

| Requirement | Status | Evidence |
|-------------|--------|----------|
| Double-entry accounting integrity | PASS | Immutable LedgerEntry model with append-only enforcement |
| Audit trail | PASS | Immutable AuditLog model; security audit log; request logging |
| Trust account separation | PASS | Dedicated trust account fields (BSB, account number, account name) on Organisation |
| Anti-money laundering (AML/CTF) | NOT IMPLEMENTED | No transaction monitoring, no AUSTRAC reporting, no customer verification beyond ABN |

#### Compliance Verdict

**Rating: FAIL**

The two critical findings -- lack of ATO DSP registration and lack of ATO conformance testing -- must be resolved before the platform can legally lodge BAS returns on behalf of customers. Additionally, the absence of a Privacy Impact Assessment and Notifiable Data Breach process are regulatory requirements, not nice-to-haves.

### 8.6 Operational Readiness

#### Monitoring and Alerting

| Capability | Implementation | Status |
|------------|---------------|--------|
| Application metrics | Prometheus annotations on k8s pods (/metrics endpoint) | CONFIGURED |
| Dashboard | Grafana dashboard JSON (k8s/base/monitoring/grafana-dashboard.json) | CONFIGURED |
| Alert rules | Prometheus rules YAML (k8s/base/monitoring/prometheus-rules.yaml) | CONFIGURED |
| Service monitor | ServiceMonitor CRD for Prometheus operator | CONFIGURED |
| Error tracking | Sentry with environment tagging and 10% production trace sampling | CONFIGURED |
| Structured logging | Pino JSON logger with named child loggers per service | PASS |

Monitoring infrastructure is configured but operational maturity is unverified. No evidence of alert routing (PagerDuty/OpsGenie), on-call schedule, or alert response procedures.

#### Incident Response

| Capability | Status |
|------------|--------|
| Incident response plan | NOT FOUND |
| On-call rotation | NOT CONFIGURED (solo developer) |
| Incident communication template | NOT FOUND |
| Post-incident review process | NOT FOUND |
| Status page | NOT CONFIGURED |
| Customer notification process | NOT FOUND |

No incident response capability exists. For a financial application, this is a significant gap. A customer experiencing a failed BAS lodgement or incorrect payment has no escalation path.

#### Backup and Recovery

| Capability | Status |
|------------|--------|
| Database backup schedule | NOT CONFIGURED (depends on hosting provider) |
| Point-in-time recovery | NOT CONFIGURED |
| Backup verification/testing | NOT DOCUMENTED |
| Recovery time objective (RTO) | NOT DEFINED |
| Recovery point objective (RPO) | NOT DEFINED |
| Disaster recovery plan | NOT DOCUMENTED |
| Backup encryption | NOT DOCUMENTED |

No backup or disaster recovery capability is configured at the application level. PostgreSQL data persistence relies on Docker volumes (development) or PersistentVolumeClaims (Kubernetes), but no backup automation, verification, or recovery testing is documented.

#### Runbooks

| Runbook | Status |
|---------|--------|
| Deployment procedure | EXISTS (docs/runbooks/) |
| Database migration procedure | EXISTS (docker-compose and docs) |
| Rollback procedure | NOT FOUND |
| Secret rotation procedure | NOT FOUND |
| Scaling procedure | PARTIALLY (HPA configured, manual steps not documented) |
| Common issue resolution | NOT FOUND |
| Customer onboarding operations | NOT FOUND |

#### Operational Readiness Verdict

**Rating: FAIL**

Monitoring infrastructure is configured but operational processes are absent. No incident response plan, no backup verification, no RTO/RPO definitions, no on-call rotation, and no customer-facing status page. These are minimum requirements for a production financial application.

### 8.7 Deployment Pipeline

#### CI/CD Pipeline

| Stage | Implementation | Status |
|-------|---------------|--------|
| **Lint** | ESLint + TypeScript check + format check | PASS |
| **Unit Tests** | Vitest (pnpm test) | PASS |
| **Security Scan** | Snyk + CodeQL + Gitleaks + TruffleHog + Trivy + Grype + license-checker | PASS |
| **Build** | Docker multi-stage build (api-gateway, webapp) | PASS |
| **Deploy (staging)** | deploy.yml workflow | CONFIGURED |
| **Deploy (production)** | deploy-aws.yml workflow | CONFIGURED |
| **Release** | release.yml triggered on v* tag push | CONFIGURED |
| **Terraform** | terraform-plan.yml for infrastructure changes | CONFIGURED |

#### Deployment Environments

| Environment | Status | Configuration |
|-------------|--------|---------------|
| Development | ACTIVE | Docker Compose (docker-compose.dev.yml) |
| Staging | CONFIGURED | k8s/staging/ kustomization overlay |
| Production | CONFIGURED | k8s/production/ kustomization overlay |

#### Deployment Concerns

| # | Concern | Severity |
|---|---------|----------|
| 1 | **No blue/green or canary deployment** -- standard rolling update only. Failed deployments affect all users. | MEDIUM |
| 2 | **No automated rollback** -- rollback procedure not documented. Kubernetes will restart failed pods but will not revert to previous version. | MEDIUM |
| 3 | **No database migration rollback** -- Prisma migrate deploy is forward-only. Schema rollback requires manual intervention. | MEDIUM |
| 4 | **34+ migrations in ~5 weeks** -- high migration velocity suggests schema is still actively evolving. | LOW |
| 5 | **No staging environment validation gate** -- no evidence that staging must pass before production deploy is allowed. | MEDIUM |
| 6 | **Solo developer pushes directly to main** -- no PR review process, no branch protection rules enforced. | HIGH |

#### Deployment Verdict

**Rating: CONDITIONAL PASS**

CI/CD pipeline is well-constructed with comprehensive linting, testing, and security scanning. Kubernetes manifests are properly structured with staging and production overlays. Key gaps are the absence of rollback procedures, staging validation gates, and code review processes.

### 8.8 Documentation Completeness

#### Documentation Inventory

| Category | Documents | Assessment |
|----------|-----------|------------|
| **Architecture** | docs/architecture/ | Present; covers system design |
| **API Reference** | Swagger/OpenAPI (configured in server.ts) | PASS -- auto-generated |
| **Security** | SECURITY.md, docs/security/ | Present |
| **Operations** | docs/operations/, docs/runbooks/ | Partial |
| **User Guide** | docs/USER_GUIDE.md, docs/user-guides/ | Present |
| **Quickstart** | docs/QUICKSTART.md | Present |
| **Compliance** | docs/compliance/ | Present |
| **ADR (Architecture Decision Records)** | docs/adr/ | Present |
| **Changelog** | CHANGELOG.md | Present |
| **Contributing** | CONTRIBUTING.md | Present |
| **Legal** | docs/legal/, LICENSE, CONFIDENTIALITY.md | Present |

#### Documentation Gaps

| Gap | Severity |
|-----|----------|
| No production deployment guide (step-by-step) | HIGH |
| No secret management guide (key generation, rotation) | HIGH |
| No disaster recovery procedure | HIGH |
| No incident response playbook | HIGH |
| No customer onboarding operations guide | MEDIUM |
| No API changelog / breaking change policy | MEDIUM |
| No data retention / purge policy documentation | MEDIUM |
| No third-party dependency inventory with risk assessment | LOW |

#### Documentation Verdict

**Rating: CONDITIONAL PASS**

Developer-facing documentation is comprehensive (architecture, API, contributing, ADR). Operational and production documentation is incomplete. The platform reads as a well-documented open-source project, not a production SaaS operation.

---

## 9. Risk Register

| ID | Risk | Category | Severity | Likelihood | Impact |
|----|------|----------|----------|------------|--------|
| R01 | Solo developer -- no code review, no bus factor | People | CRITICAL | HIGH | Operations cease |
| R02 | No ATO DSP registration -- cannot legally lodge BAS | Regulatory | CRITICAL | CERTAIN | Cannot offer core product feature |
| R03 | No backup/recovery process -- data loss risk | Operations | CRITICAL | MEDIUM | Unrecoverable customer data loss |
| R04 | In-memory scheduler -- job loss on restart | Architecture | HIGH | HIGH | Missed payment automation, stale data |
| R05 | No incident response plan | Operations | HIGH | MEDIUM | Uncoordinated response to outages |
| R06 | No load testing at production scale | Quality | HIGH | MEDIUM | Unknown performance ceiling |
| R07 | Development secrets in docker-compose.yml | Security | HIGH | MEDIUM | Credential exposure if used in production |
| R08 | No penetration test | Security | HIGH | MEDIUM | Unknown vulnerability exposure |
| R09 | AI data sent to US (Anthropic) | Privacy | MEDIUM | CERTAIN | Privacy Act APP 8 obligation |
| R10 | No Stripe billing integration (mock only) | Revenue | MEDIUM | CERTAIN | Cannot collect payment |
| R11 | Schema migration velocity (34+ in ~5 weeks) | Stability | MEDIUM | MEDIUM | Breaking changes during early customer period |
| R12 | No database connection pooler (PgBouncer) | Scalability | MEDIUM | LOW | Connection exhaustion under scale |

---

## 10. Remediation Items

### P0 -- Must Fix Before Launch

| ID | Item | Owner | Effort Estimate | Dependency |
|----|------|-------|-----------------|------------|
| P0-1 | **Initiate ATO DSP registration process** | Founder | 4-12 weeks (ATO process) | ATO conformance testing |
| P0-2 | **Implement automated database backup with verified recovery** | Founder | 1 week | AWS RDS or managed PostgreSQL |
| P0-3 | **Define and document RTO (< 4 hours) and RPO (< 1 hour)** | Founder | 2 days | Backup implementation |
| P0-4 | **Write incident response plan with escalation procedures** | Founder | 3 days | On-call tooling (e.g., PagerDuty) |
| P0-5 | **Replace in-memory scheduler with persistent job queue (Bull/BullMQ)** | Founder | 1 week | Redis (already available) |
| P0-6 | **Implement Stripe billing integration (replace mock)** | Founder | 2 weeks | Stripe account setup |
| P0-7 | **Hire at least 1 additional engineer; implement PR review process** | Founder | 4-8 weeks | Hiring |
| P0-8 | **Remove development secrets from docker-compose.yml; document secret generation** | Founder | 1 day | None |
| P0-9 | **Conduct independent penetration test** | External firm | 2-4 weeks | Engagement + remediation |

### P1 -- Should Fix Within 3 Months of Launch

| ID | Item | Owner | Effort Estimate |
|----|------|-------|-----------------|
| P1-1 | **Add code coverage reporting (Istanbul/c8) with minimum thresholds** | Engineering | 2 days |
| P1-2 | **Implement load testing suite (k6 or Artillery) with 500+ user scenarios** | Engineering | 1 week |
| P1-3 | **Deploy PgBouncer connection pooler** | Engineering | 2 days |
| P1-4 | **Implement circuit breaker for Xero/MYOB/ATO connector calls** | Engineering | 3 days |
| P1-5 | **Add database read replica for reporting queries** | Engineering | 1 week |
| P1-6 | **Complete Privacy Impact Assessment** | Legal/Compliance | 2 weeks |
| P1-7 | **Implement Notifiable Data Breach process and tooling** | Legal/Engineering | 1 week |
| P1-8 | **Set up customer-facing status page (e.g., Statuspage.io)** | Operations | 1 day |
| P1-9 | **Document rollback procedures for deployments and database migrations** | Engineering | 3 days |
| P1-10 | **Enable staging environment validation gate before production deploy** | Engineering | 1 day |
| P1-11 | **Verify PostgreSQL RLS policies are actively enforced (not just migrated)** | Security | 2 days |
| P1-12 | **Commission independent audit of tax plugin rate tables by CPA/CA** | External | 2-4 weeks |
| P1-13 | **Flush request logs to persistent store (Elasticsearch, CloudWatch, etc.)** | Engineering | 3 days |

### P2 -- Nice to Have Within 6 Months

| ID | Item | Owner | Effort Estimate |
|----|------|-------|-----------------|
| P2-1 | **Implement blue/green or canary deployment strategy** | Engineering | 1 week |
| P2-2 | **Add chaos testing (database failure, Redis unavailability, API timeout)** | Engineering | 1 week |
| P2-3 | **Implement API versioning strategy and breaking change policy** | Engineering | 3 days |
| P2-4 | **Add contract testing for API endpoints (Pact or similar)** | Engineering | 1 week |
| P2-5 | **Begin SOC 2 Type I preparation** | Compliance | 3-6 months |
| P2-6 | **Implement data retention policies with configurable periods per data type** | Engineering | 1 week |
| P2-7 | **Add key rotation automation (JWT secret, encryption keys)** | Engineering | 3 days |
| P2-8 | **Implement message queue for event-driven workflows (replace direct function calls)** | Engineering | 2 weeks |
| P2-9 | **Add DAST scanning (OWASP ZAP) to CI/CD pipeline** | Security | 2 days |
| P2-10 | **Migrate request logger from in-memory buffer to structured log pipeline** | Engineering | 3 days |

---

## 11. Building the Windows Desktop App

### Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | >= 18 LTS | JavaScript runtime |
| pnpm | >= 8 | Workspace package manager |
| npm | >= 9 | Desktop app dependencies |
| Git | Latest | Source control |
| Windows or WSL | Windows 7+ / Server 2012+ | Target platform |
| Disk space | ~2 GB | For node_modules and build artifacts |

**Important:** Do NOT run as Administrator -- PostgreSQL refuses to start with elevated privileges.

### Quick Build (Recommended)

```bash
cd desktop-app
./scripts/clean-build.sh win
```

This single command handles everything:
1. Cleans previous build artifacts (`dist/`, `node_modules/`)
2. Rebuilds shared package, API gateway, and webapp
3. Copies build outputs to `api-dist/`, `webapp-dist/`, `prisma/`
4. Installs desktop dependencies
5. Removes platform-mismatched packages (Linux/macOS embedded-postgres)
6. Validates platform packages are correct
7. Runs `electron-builder` to create NSIS installer
8. Verifies final output

**Output:** `desktop-app/dist/APGMS Setup <version>.exe`

### Manual Step-by-Step Build

#### Step 1: Install Workspace Dependencies

```bash
cd /home/matth/src/ClearCompliance
pnpm install
```

#### Step 2: Build All Packages

```bash
# Shared library (must be first)
pnpm --filter shared build

# API gateway
pnpm --filter api-gateway build

# Webapp (with desktop-specific env vars)
VITE_API_URL=http://localhost:3210 \
VITE_DEMO_MODE=true \
VITE_BASE_PATH=./ \
pnpm --filter webapp build
```

Key environment variables:
- `VITE_API_URL=http://localhost:3210` -- embedded API port (not the dev server's 3000)
- `VITE_DEMO_MODE=true` -- enables demo fallback authentication
- `VITE_BASE_PATH=./` -- relative paths for static assets inside Electron

#### Step 3: Install Desktop Dependencies

```bash
cd desktop-app
npm install
```

#### Step 4: Run Build Script

```bash
npm run build
```

This runs `node scripts/build.js` which:
1. Verifies webapp targets `localhost:3210` (fails if dev URL leaked)
2. Copies webapp build into `desktop-app/webapp-dist/`
3. Copies Prisma schema and migrations
4. Copies compiled API server (`server.js`, routes, services)
5. Installs production dependencies into `api-dist/node_modules/`
6. Generates Windows Prisma query engine
7. Removes non-Windows Prisma engines (saves ~100 MB)
8. Copies workspace packages (`@clearcompliance/shared`, `plugins`, `connectors`)
9. Verifies all artifacts exist

#### Step 5: Validate Platform

```bash
npm run prepackage:win
```

Checks:
- `@embedded-postgres/windows-x64` is installed
- Prisma Client has Windows query engine
- No foreign-platform files present

#### Step 6: Package

```bash
npx electron-builder --win
```

**Output:** `desktop-app/dist/APGMS Setup <version>.exe` (~300 MB)

### Build Verification

The build script automatically verifies these artifacts:

```
 API server entry:     api-dist/server.js
 Prisma Client:        api-dist/node_modules/.prisma/client/index.js
 Windows query engine: api-dist/node_modules/.prisma/client/query_engine-windows.exe
 @prisma/client:       api-dist/node_modules/@prisma/client/index.js
 @clearcompliance/shared:     api-dist/node_modules/@clearcompliance/shared/dist/index.js
 @clearcompliance/plugins:    api-dist/node_modules/@clearcompliance/plugins/dist/index.js
 @clearcompliance/connectors: api-dist/node_modules/@clearcompliance/connectors/dist/index.js
 Fastify:              api-dist/node_modules/fastify/fastify.js
 Prisma schema:        prisma/schema.prisma
 Prisma migrations:    prisma/migrations/
 Webapp index:         webapp-dist/index.html
```

### Installer Configuration

The Windows installer uses NSIS with these settings:

- **Per-user install** -- no admin rights required
- **Custom install directory** -- user can choose location
- **Desktop + Start Menu shortcuts** -- created as "APGMS"
- **No elevation** -- runs as `asInvoker`
- Platform-specific packages only (Linux/macOS excluded)

### Runtime Architecture

When the packaged app launches:

1. **Embedded PostgreSQL** starts on port 5499 (binaries extracted from ASAR to `%APPDATA%/apgms-desktop/pg-native/`)
2. **Prisma migrations** run automatically against the embedded database
3. **Fastify API** starts on port 3210
4. **Electron window** loads the webapp from `webapp-dist/`
5. **Graceful shutdown** -- SIGTERM cascade stops API, then PostgreSQL

Data is stored in `%APPDATA%/apgms-desktop/`:
- `pgdata/` -- PostgreSQL data directory
- `pg-native/` -- PostgreSQL binaries (copied from ASAR on first run)
- `logs/` -- Application logs

### Desktop App Troubleshooting

| Problem | Solution |
|---------|----------|
| `Cannot find module '@embedded-postgres/windows-x64'` | Run `npm install` in `desktop-app/` |
| `query-engine-windows.exe` not found | Re-run `npm run build` in `desktop-app/` |
| Webapp shows `localhost:3000` | Rebuild webapp with `VITE_API_URL=http://localhost:3210` |
| Cross-compilation from WSL fails | Use `./scripts/clean-build.sh win` (auto-detects, uses `--force`) |
| `.so` or `.dylib` files in dist | Run `./scripts/clean-build.sh win` for full cleanup |
| PostgreSQL binary spawn fails (ENOENT) | Verify ASAR unpacking in electron-builder config |
| Installer hangs | Check UAC prompt; ensure running as non-admin |
| App won't start after install | Check logs in `%APPDATA%/apgms-desktop/logs/` |

---

## Appendices

### Appendix A: Middleware Stack Evaluation

The Prisma middleware stack executes in the following order:

```
Request -> Auth Middleware -> Tenant Context Middleware
                                    |
                            Prisma Query
                                    |
                        1. Immutability Check (blocks update/delete on LedgerEntry, AuditLog)
                        2. Soft Delete (converts delete to update with deletedAt)
                        3. Tenant Isolation (auto-injects organisationId filter)
                                    |
                            PostgreSQL
```

The ordering is correct. Immutability is checked first (preventing any modification). Soft delete converts hard deletes to updates (preserving data). Tenant isolation ensures all queries are scoped to the authenticated organisation. This is a defence-in-depth approach that prevents data integrity violations at the ORM level.

### Appendix B: Kubernetes Security Controls

| Control | Status |
|---------|--------|
| Non-root container | PASS (runAsNonRoot: true, runAsUser: 1001) |
| Read-only filesystem | NOT CONFIGURED |
| Security context | PASS (fsGroup, runAsGroup configured) |
| Network policies | NOT CONFIGURED |
| Pod security standards | NOT CONFIGURED |
| Service account | PASS (clearcompliance service account) |
| Secret management | ConfigMap + Secrets (base64 encoded, not encrypted) |
| RBAC | PASS (k8s/base/rbac.yaml) |

**Recommendations:**
- Enable read-only root filesystem with explicit writable mounts for /tmp
- Implement network policies to restrict pod-to-pod communication
- Apply Pod Security Standards (restricted profile)
- Consider HashiCorp Vault or AWS Secrets Manager for secret management (instead of Kubernetes Secrets)

### Appendix C: Database Schema Stability

| Metric | Value | Assessment |
|--------|-------|------------|
| Total migrations | 34+ | High volume |
| Time span | ~5 weeks (Jan 28 - Mar 5 2026) | Rapid development |
| Average | ~1 migration per day | Active schema evolution |
| Schema size | 1,627 lines | Substantial |

The migration velocity indicates the schema was under active development until recently. For production readiness, the schema should be stable (no migrations) for at least 2-4 weeks before GA launch. Each migration after launch carries risk of downtime or data corruption if not properly tested.

---

*This consolidated Production Readiness Assessment merges content from: PRODUCTION-READINESS.md, PRODUCTION_READINESS_ASSESSMENT.md, PRODUCTION_STRUCTURAL_CHANGES.md, WIZARD_PRODUCTION_GAPS.md, and PRODUCTION_READINESS_REVIEW.md. Version v1.42.0, dated 2026-02-28.*
