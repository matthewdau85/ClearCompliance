# ClearCompliance Production Structural Changes Assessment

> Version 1.36.0 | 2026-02-17

---

## Executive Summary

**No major structural changes required.** The existing architecture is production-ready in shape. The gaps are feature additions, not architectural rewrites. This document outlines what needs to be added, what needs minor changes, and what should remain unchanged.

---

## 1. What's Already Production-Grade (No Changes Needed)

### Tenant Isolation

- 32 models with auto-injected `organisationId` via Prisma middleware
- AsyncLocalStorage for request-scoped tenant context
- Cross-tenant data leak fixes already applied
- **Action:** Penetration test to verify, but no code changes needed

### Authentication

- JWT access tokens (15min) + refresh tokens (7 days, SHA-256 hash in DB)
- bcrypt password hashing
- MFA support (TOTP + WebAuthn)
- Account lockout (5-attempt limit, 15min cooldown, 429 response) -- IMPLEMENTED
- Session revocation on password change (all refresh tokens deleted) -- IMPLEMENTED
- **Action:** Add CAPTCHA for login endpoint

### Database Migrations

- 24 Prisma migrations, auto-run on deploy
- Immutability middleware on LedgerEntry + AuditLog
- Soft delete on Account/Obligation/Alert/Incident
- **Action:** Set up automated RDS backups (no code change)

### Connector Abstraction

- Well-designed connector interface with 15 implementations
- OAuth2 and API Key auth methods supported
- Credential encryption (AES-256-GCM)
- **Action:** Implement real OAuth flows per provider (no architecture change)

### Evidence Pack Signing

- Ed25519 signing with verification
- Chain hashing for tamper detection
- **Action:** Deploy signing key via AWS Secrets Manager

### RBAC System

- 6 roles, 94 actions
- Comprehensive permission checks on all routes
- **Action:** No changes needed

### BAS/Tax Engine

- Complete implementation against ATO-published NAT 1004
- 5 tax year plugins (au-2021 through au-2025)
- 9 tax types per plugin
- **Action:** No changes needed

---

## 2. Structural Additions Required

### 2.1 Subscription & Billing Models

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

- `POST /v1/billing/checkout` — Create Stripe checkout session
- `POST /v1/billing/portal` — Create Stripe billing portal session
- `GET /v1/billing/subscription` — Get current subscription
- `POST /v1/billing/webhooks` — Stripe webhook handler

**Effort:** 2 weeks

### 2.2 Email Notification System -- MOCK IMPLEMENTED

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

### 2.3 Team Management -- IMPLEMENTED

**4 API endpoints implemented:**

- `GET /v1/team/members` — List organisation members
- `POST /v1/team/invite` — Send invite email
- `PATCH /v1/team/members/:id` — Update member name and/or role
- `DELETE /v1/team/members/:id` — Remove member

**Webapp page created:** `apps/webapp/src/pages/team/TeamPage.tsx` with clickable member cards, edit modal (name, role), invite modal, and member removal.

**Status:** Complete. No remaining work.

### 2.4 Export Service -- PARTIALLY IMPLEMENTED

**Implemented exports:**

| Endpoint | Format | Content | Status |
|----------|--------|---------|--------|
| Ledger CSV export | CSV | Ledger entries with all fields | DONE |
| Audit Log CSV export | CSV | Filtered audit log entries | DONE |
| BAS HTML print export | HTML | ATO-style print-ready BAS view | DONE |
| `GET /v1/reconciliation/:periodId/export` | CSV | Reconciliation report | Not yet |

**Remaining:** Reconciliation CSV export, async generation for large exports (BullMQ + S3).

**Remaining effort:** 2 days

### 2.5 Background Job Queue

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

---

## 3. Minor Changes Required

### 3.1 File Storage Abstraction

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

- `LocalStorageService` — filesystem (dev/desktop)
- `S3StorageService` — AWS S3 (production)

**Effort:** 1 day

### 3.2 .env.example Updates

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

### 3.3 Security Hardening -- PARTIALLY IMPLEMENTED

| Change | File | Effort | Status |
|--------|------|--------|--------|
| ~~Account lockout after 5 failed attempts~~ | `authService.ts` | ~~2 hr~~ | DONE (5-attempt limit, 15min cooldown, 429 response) |
| CAPTCHA on signup/login | `auth.ts` routes + webapp | 4 hr | Open |
| ~~Session invalidation on password change~~ | `authService.ts` | ~~2 hr~~ | DONE (all refresh tokens deleted) |
| IP-based rate limiting | `rateLimiter.ts` | 2 hr | Open |
| 2FA enforcement for OWNER role | `authMiddleware.ts` | 2 hr | Partial (`mfaRequired` field added; login check pending) |

**Remaining effort:** 3 days

---

## 4. What Should NOT Change

| Component | Reason |
|-----------|--------|
| Prisma ORM | Well-integrated, migration system working |
| Fastify framework | High performance, plugin architecture in use |
| React + Vite | Modern toolchain, fast builds |
| Recharts | All charts already implemented |
| Tailwind CSS | Consistent styling throughout |
| Zod validation | All 23 validators working |
| JWT auth flow | Well-tested, refresh token rotation working |
| Tenant isolation middleware | 32 models covered, battle-tested |
| RBAC permission system | 94 actions, comprehensive coverage |
| Evidence pack signing | Ed25519, chain hashing, tamper detection |
| Tax calculation plugins | 5 years, 9 types, methodology based on ATO-published rates |

---

## 5. Priority Order for Implementation (Updated)

```
DONE:       Email service (mock), Team management, Exports (CSV + HTML), Account lockout, Session revocation
Week 1-2:   .env.example fix + Real email provider (SES/SendGrid) + Background queue
Week 3-6:   Stripe billing integration (models, webhooks, portal)
Week 7:     Remaining security hardening (CAPTCHA, IP rate limit, 2FA enforcement)
Week 8+:    Monitoring, advanced connectors, mobile polish
```

---

## 6. Summary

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

**Bottom line:** The codebase needs feature additions, not architectural rewrites. The foundation supports everything needed for production. Many previously-missing features have been implemented as mocks (email, billing) or fully (team management, exports, account lockout, session revocation). Estimated 2-3 months with 1-2 developers to reach production-ready SaaS.
