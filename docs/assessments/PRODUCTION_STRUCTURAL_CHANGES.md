# ClearCompliance Production Structural Changes Assessment

> Version 1.33.0 | 2026-02-17

---

## Executive Summary

**No major structural changes required.** The existing architecture is production-ready in shape. The gaps are feature additions, not architectural rewrites. This document outlines what needs to be added, what needs minor changes, and what should remain unchanged.

---

## 1. What's Already Production-Grade (No Changes Needed)

### Tenant Isolation

- 30 models with auto-injected `organisationId` via Prisma middleware
- AsyncLocalStorage for request-scoped tenant context
- Cross-tenant data leak fixes already applied
- **Action:** Penetration test to verify, but no code changes needed

### Authentication

- JWT access tokens (15min) + refresh tokens (7 days, SHA-256 hash in DB)
- bcrypt password hashing
- MFA support (TOTP + WebAuthn)
- **Action:** Add account lockout and CAPTCHA for login endpoint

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

### 2.2 Email Notification System

**New service:**

```
apps/api-gateway/src/services/emailService.ts
```

**Architecture:**

```
API Route triggers event
        |
  BullMQ Job Queue (Redis)
        |
  Email Worker Process
        |
  AWS SES / SendGrid
        |
  Delivery tracking
```

**Email templates needed:**

| Template | Trigger |
|----------|---------|
| Welcome | User signup |
| Invite | Team invite sent |
| Password reset | Forgot password |
| BAS lodged | BAS lodgement confirmation |
| Compliance alert | New alert created |
| Evidence ready | Evidence pack generated |
| Weekly summary | Scheduled (Monday AM) |

**Effort:** 1 week

### 2.3 Team Management

**New routes:**

- `POST /v1/team/invite` — Send invite email with signup token
- `GET /v1/team/members` — List organisation members
- `PATCH /v1/team/members/:id` — Update member role
- `DELETE /v1/team/members/:id` — Remove member
- `POST /v1/team/invite/:token/accept` — Accept invite

**New webapp page:**

```
apps/webapp/src/pages/team/TeamPage.tsx
```

**Effort:** 1 week

### 2.4 Export Service

**New service:**

```
apps/api-gateway/src/services/exportService.ts
```

**Endpoints:**

| Endpoint | Format | Content |
|----------|--------|---------|
| `GET /v1/periods/:id/ledger/export` | CSV | Ledger entries with all fields |
| `GET /v1/bas/:id/export` | PDF | BAS statement (via jsPDF or Puppeteer) |
| `GET /v1/audit-log/export` | CSV | Filtered audit log entries |
| `GET /v1/reconciliation/:periodId/export` | CSV | Reconciliation report |

**For large exports:** Generate async via BullMQ, store in S3, return download URL.

**Effort:** 1 week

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

### 3.3 Security Hardening

| Change | File | Effort |
|--------|------|--------|
| Account lockout after 5 failed attempts | `authService.ts` | 2 hr |
| CAPTCHA on signup/login | `auth.ts` routes + webapp | 4 hr |
| Session invalidation on password change | `authService.ts` | 2 hr |
| IP-based rate limiting | `rateLimiter.ts` | 2 hr |
| 2FA enforcement for OWNER role | `authMiddleware.ts` | 2 hr |

**Total effort:** 1 week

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
| Tenant isolation middleware | 30 models covered, battle-tested |
| RBAC permission system | 94 actions, comprehensive coverage |
| Evidence pack signing | Ed25519, chain hashing, tamper detection |
| Tax calculation plugins | 5 years, 9 types, ATO-certified methodology |

---

## 5. Priority Order for Implementation

```
Week 1-2:   .env.example fix + Email service + Background queue
Week 3-4:   Team management (invite, members page, roles)
Week 5-8:   Stripe billing integration (models, webhooks, portal)
Week 9-10:  Export system (CSV, PDF, S3 storage)
Week 11-12: Security hardening (lockout, CAPTCHA, session mgmt)
Week 13+:   Monitoring, advanced connectors, mobile polish
```

---

## 6. Summary

| Category | Status | Action |
|----------|--------|--------|
| Architecture | Production-ready | No changes |
| Tenant isolation | Complete | Pen test |
| Auth | Production-grade | Add lockout + CAPTCHA |
| Database | Ready | Set up RDS backups |
| Tax engine | Complete | No changes |
| RBAC | Complete | No changes |
| Connectors | Well-designed | Implement real OAuth flows |
| Billing | Not started | Add Stripe integration |
| Email | Not started | Add SES + BullMQ |
| Team mgmt | Not started | Add invite flow + UI |
| Exports | Partial | Add CSV/PDF endpoints |
| Storage | In-memory only | Add S3 abstraction |

**Bottom line:** The codebase needs feature additions, not architectural rewrites. The foundation supports everything needed for production. Estimated 3-4 months with 1-2 developers to reach production-ready SaaS.
