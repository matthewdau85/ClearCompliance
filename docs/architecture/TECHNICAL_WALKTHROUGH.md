# APGMS Technical Walkthrough

**Version:** v1.33.0 | **Date:** 2026-02-20
**A comprehensive guide to how every part of the codebase works**
**Status:** Functional prototype — architecture and business logic implemented, running in demo mode

---

## Table of Contents

1. [Repository Structure](#1-repository-structure)
2. [Request Lifecycle](#2-request-lifecycle)
3. [Middleware Stack](#3-middleware-stack)
4. [Authentication & Authorisation](#4-authentication--authorisation)
5. [Tenant Isolation](#5-tenant-isolation)
6. [Data Layer (Prisma)](#6-data-layer-prisma)
7. [Service Layer](#7-service-layer)
8. [Route Layer](#8-route-layer)
9. [Domain Event System](#9-domain-event-system)
10. [Outbound Payment Pipeline](#10-outbound-payment-pipeline)
11. [BAS Compliance Engine](#11-bas-compliance-engine)
12. [Tax Calculation & Plugins](#12-tax-calculation--plugins)
13. [Connector Architecture](#13-connector-architecture)
14. [Trust Sub-Ledger](#14-trust-sub-ledger)
15. [AI Features](#15-ai-features)
16. [Scheduler Service](#16-scheduler-service)
17. [Shared Contracts](#17-shared-contracts)
18. [Webapp Architecture](#18-webapp-architecture)
19. [Desktop App (Electron)](#19-desktop-app-electron)
20. [Mobile App (Capacitor)](#20-mobile-app-capacitor)
21. [Testing Strategy](#21-testing-strategy)
22. [CI/CD Pipeline](#22-cicd-pipeline)
23. [Database Schema](#23-database-schema)
24. [Security Architecture](#24-security-architecture)
25. [Error Handling](#25-error-handling)

---

## 1. Repository Structure

```
ClearCompliance/
├── apps/
│   ├── api-gateway/          # Fastify REST API (Node.js)
│   │   ├── src/
│   │   │   ├── server.ts     # App entry point + route registration
│   │   │   ├── plugins/      # Fastify plugins (prisma.ts)
│   │   │   ├── middleware/    # Auth, RBAC, tenant isolation, soft delete
│   │   │   ├── routes/       # 28 route modules (158 endpoints)
│   │   │   ├── services/     # 34 business logic services
│   │   │   ├── events/       # Domain event system + subscribers
│   │   │   └── utils/        # Logger, helpers
│   │   └── vitest.config.ts
│   └── webapp/               # React SPA (Vite)
│       ├── src/
│       │   ├── App.tsx       # Root component + routing
│       │   ├── api/          # ApiClient + DemoApiClient + demo data
│       │   ├── pages/        # 33 page components
│       │   ├── components/   # Shared UI components
│       │   └── contexts/     # AuthProvider, theme
│       └── vite.config.ts
├── packages/
│   ├── shared/               # Contracts, validators, constants, enums
│   │   └── src/contracts/    # Zod schemas for API validation
│   ├── connectors/           # External integration adapters
│   │   └── src/
│   │       ├── accounting/   # Xero, QuickBooks, MYOB, Reckon
│   │       ├── banking/      # CBA, NAB, Westpac, ANZ
│   │       ├── payroll/      # KeyPay, Employment Hero
│   │       └── payments/     # PaymentGateway interface + MockGateway
│   └── plugins/              # Tax year calculation plugins
│       └── src/
│           ├── loader.ts     # Plugin resolver by financial year
│           ├── types.ts      # TaxSpec interface
│           └── au-20XX/      # 5 year-specific plugins (2021-2025)
├── infra/
│   └── prisma/
│       └── schema.prisma     # 37 models, relations, indexes
├── desktop-app/              # Electron wrapper with embedded PostgreSQL
├── mobile-app/               # Capacitor wrapper for iOS/Android
├── docs/                     # 120+ documentation files
└── scripts/                  # Build, deploy, auto-fix agent
```

**Key principle:** Each `packages/*` module has zero knowledge of the others. `apps/api-gateway` composes them. `apps/webapp` talks to the API exclusively.

---

## 2. Request Lifecycle

Every HTTP request follows this exact path:

```
Client → Fastify Server → onRequest hooks → preHandler hooks → Route Handler → Reply
                              │                    │                │
                              ▼                    ▼                ▼
                         CORS check          Auth Middleware    Service Layer
                                              │                    │
                                              ▼                    ▼
                                         RBAC Check          Prisma Client
                                              │                    │
                                              ▼                    ▼
                                    Tenant Context Set    Middleware Stack
                                                               │
                                                    ┌──────────┼──────────┐
                                                    ▼          ▼          ▼
                                              Immutability  Soft Delete  Tenant Filter
                                                    │          │          │
                                                    └──────────┼──────────┘
                                                               ▼
                                                          PostgreSQL
```

### Detailed flow:

1. **Fastify receives request** at the registered route
2. **Auth middleware** (`preHandler` hook) runs:
   - Checks if path is public (health, auth endpoints, OPTIONS)
   - Tries JWT Bearer token first
   - Falls back to X-Organisation-Id / X-User-Id headers (dev/test mode)
   - Sets `request.auth = { organisationId, userId, role }`
   - Calls `setTenantContext(organisationId)` into AsyncLocalStorage
3. **Route handler** executes:
   - Calls `requireAuth(request)` or `requireRole(request, Action.XXX)` for RBAC
   - Validates request body/query with Zod schemas
   - Instantiates service(s) with `fastify.prisma`
   - Calls service method(s)
4. **Service layer** performs business logic, calling `this.prisma.model.operation()`
5. **Prisma middleware stack** intercepts every database operation (see Section 3)
6. **PostgreSQL** executes the query
7. **Response** serialised as JSON and returned

---

## 3. Middleware Stack

Three Prisma middleware layers execute in order on every database operation. Defined in `apps/api-gateway/src/plugins/prisma.ts`:

### Layer 1: Immutability Guard

```typescript
// Blocks update/delete on LedgerEntry and AuditLog
if (['LedgerEntry', 'AuditLog'].includes(params.model)) {
  if (['update', 'updateMany', 'delete', 'deleteMany', 'upsert'].includes(params.action)) {
    throw new Error(`Cannot modify immutable model ${params.model}`);
  }
}
```

**Why:** Financial ledger entries and audit logs must never be modified. Corrections are made by posting new entries (standard accounting practice). This is enforced at the ORM layer, not the application layer — it cannot be bypassed by any service.

### Layer 2: Soft Delete

```typescript
// For: Account, Obligation, Alert, Incident
// Converts: delete → update({ deletedAt: new Date() })
// Adds: where.deletedAt = null on all find operations
```

**Why:** These entities have historical significance. Deleting an Account would orphan LedgerEntry records. Instead, soft-deleted records are filtered out of normal queries but remain for audit purposes.

### Layer 3: Tenant Isolation

```typescript
// For: 30 tenant-scoped models
// On find: injects where.organisationId = getTenantContext()
// On create: injects data.organisationId = getTenantContext()
// On update/delete: injects where.organisationId = getTenantContext()
```

**Why:** This is the core multi-tenancy enforcement. Every query on a tenant-scoped model automatically includes the organisation filter. A service cannot accidentally (or maliciously) read another tenant's data.

**Execution order matters:** Immutability check runs first (reject early), then soft delete converts the operation, then tenant isolation adds the org filter.

---

## 4. Authentication & Authorisation

### 4.1 JWT Token Flow

```
Signup → bcrypt hash password → store User + RefreshToken (SHA-256 hash)
                                      ↓
Login → verify bcrypt → issue access token (15min) + refresh token (7 days)
                                      ↓
Request → Bearer token → verify JWT → extract { userId, organisationId, role }
                                      ↓
Token expired → POST /v1/auth/refresh → rotate refresh token → new access + refresh
                                      ↓
Logout → DELETE refresh token from DB
```

**Access token:** JWT signed with HS256, contains `{ sub: userId, org: organisationId, role }`, expires in 15 minutes.

**Refresh token:** Random 64-byte hex string. Only the SHA-256 hash is stored in the database. The plaintext is returned to the client once and never stored server-side. On refresh, the old token is deleted and a new one is created (rotation).

### 4.2 RBAC System

6 roles with 48 actions:

| Role | Description | Example Actions |
|------|-------------|-----------------|
| OWNER | Full control | ORG_SETTINGS_MANAGE, all other actions |
| ADMIN | Operational control | BAS_LODGE, PAYTO_MANAGE, CONNECTOR_CREATE |
| MEMBER | Read + limited write | LEDGER_CREATE, PERIOD_CREATE, EVIDENCE_GENERATE |
| REGULATOR | Read-only compliance view | BAS_READ, AUDIT_READ, EVIDENCE_READ |
| AUDITOR | Audit-specific access | AUDIT_READ, AUDIT_VERIFY, EVIDENCE_READ |
| AGENT | Multi-org agent access | Inherited from home org role, scoped to client |

**Enforcement:** `requireRole(request, Action.XXX)` throws 403 if the user's role doesn't include the required action.

### 4.3 MFA

Three second-factor types:

- **TOTP** (Time-based One-Time Password): Standard RFC 6238. Stored as encrypted secret in `MfaSecret` model.
- **WebAuthn/Passkeys**: FIDO2 credentials stored in `WebAuthnCredential` model. Public key only (private key never leaves the device).
- **Recovery codes**: 10 single-use codes generated at MFA enrollment. SHA-256 hashed in `MfaRecoveryCode` model.

---

## 5. Tenant Isolation

### 5.1 AsyncLocalStorage Pattern

```typescript
// middleware/tenantIsolation.ts
const tenantStore = new AsyncLocalStorage<string>();

export function setTenantContext(organisationId: string) {
  tenantStore.enterWith(organisationId);
}

export function getTenantContext(): string | undefined {
  return tenantStore.getStore();
}

export function runWithTenantContext<T>(orgId: string, fn: () => T): T {
  return tenantStore.run(orgId, fn);
}
```

**How it works:** When the auth middleware sets the tenant context, it persists through the entire async call chain — including awaited promises, event handlers, and nested service calls. No explicit parameter passing needed.

### 5.2 Scoped Models (30 total)

```
Period, PeriodSnapshot*, User, Account, LedgerEntry, IdempotencyRecord,
ConnectorCredential, ConnectorIntegration, ConnectorSyncLog,
ConnectorAccountMapping, AuditLog, SecurityAuditLog, EvidencePack,
Obligation, Alert, Incident, BasReturn, AtoMonitorHash,
PayToAgreement, PayToPayment, OutboundPayment, PaymentEvent, TrustHold,
LearnProgress, LearnCertificate, AiAnomalyAlert, AiChatMessage,
IngestSweepLog, MfaSecret, MfaRecoveryCode, WebAuthnCredential
```

*PeriodSnapshot is intentionally excluded — it's a system-level model.*

### 5.3 Agent Client Access

Accounting agents can manage multiple client organisations. The `AgentClientAccess` model links an agent's home org to client orgs with specific role grants. When an agent switches context:

1. Auth middleware detects the `X-Acting-Organisation-Id` header
2. Verifies `AgentClientAccess` record exists for the agent's user
3. Switches tenant context to the client organisation
4. Agent operates with the granted role (not their home org role)

---

## 6. Data Layer (Prisma)

### 6.1 Schema Overview (37 models)

```
Organisation ─┬── User
              ├── Period ─── PeriodSnapshot
              ├── Account ─── LedgerEntry
              ├── Obligation
              ├── Alert
              ├── Incident
              ├── EvidencePack
              ├── BasReturn
              ├── ConnectorCredential ─── ConnectorIntegration ─── ConnectorSyncLog
              │                                                └── ConnectorAccountMapping
              ├── PayToAgreement ─── PayToPayment
              ├── OutboundPayment ─── PaymentEvent
              │                  └── TrustHold
              ├── LearnProgress
              ├── LearnCertificate
              ├── AiAnomalyAlert
              ├── AiChatMessage
              ├── AuditLog
              ├── SecurityAuditLog
              ├── MfaSecret
              ├── MfaRecoveryCode
              ├── WebAuthnCredential
              └── IngestSweepLog
```

### 6.2 Key Design Patterns

**Immutable models:** `LedgerEntry`, `AuditLog` — no update or delete ever.

**Soft-deletable models:** `Account`, `Obligation`, `Alert`, `Incident` — `deletedAt` field, filtered automatically.

**Unique constraints:**
- `LedgerEntry.idempotencyKey` — prevents duplicate entries
- `OutboundPayment.idempotencyKey` — prevents duplicate payments
- `OutboundPayment.correlationId` — human-readable tracking ID
- `User.email` (per organisation)

**JSON fields:** `OutboundPayment.externalMetadata`, `PaymentEvent.metadata`, `BasReturn` tax amount fields — stored as Prisma `Json` type (PostgreSQL JSONB).

---

## 7. Service Layer

34 services encapsulate all business logic. Every service follows this pattern:

```typescript
export class FooService {
  constructor(private prisma: PrismaClient) {}

  async doSomething(organisationId: string, ...args): Promise<Result> {
    // Business logic here
    // Prisma queries automatically scoped by tenant middleware
    return result;
  }
}
```

### Key Services

| Service | Responsibility |
|---------|---------------|
| `BasService` | BAS preparation, lodgement, payment entries, ATO confirmation |
| `OutboundPaymentService` | Payment orchestration: hold → route → submit → settle |
| `TrustSubLedgerService` | Trust balance, hold/release, fund verification |
| `ATOPaymentRoutingService` | ATO payment rail resolution (PayTo/BPAY/NPP/EFT) |
| `PaymentReconciliationService` | Settlement polling, stale payment detection |
| `LedgerService` | Create/query ledger entries, balance calculations |
| `TaxCalculationService` | PAYGW coefficients, GST, FBT, super calculations |
| `AllocationService` | Tax obligation allocation across accounts |
| `ReconciliationService` | Source-to-ledger reconciliation |
| `AuthService` | Signup, login, token management, MFA |
| `MfaService` | TOTP setup/verify, WebAuthn, recovery codes |
| `AiService` | Anomaly detection, BAS forecasting, NL search, chatbot |
| `EvidenceService` | Evidence pack generation with cryptographic hashes |
| `SchedulerService` | In-memory cron-like task scheduler |
| `AuditLogService` | Structured audit event emission |
| `PayToService` | PayTo agreement lifecycle + payment submission |
| `ConnectorIntegrationService` | Connector CRUD, sync orchestration |

---

## 8. Route Layer

28 route modules register 158 HTTP endpoints under `/v1/`:

```typescript
// server.ts
const v1 = await fastify.register(async (v1) => {
  await v1.register(accountRoutes);
  await v1.register(periodRoutes);
  await v1.register(ledgerRoutes);
  await v1.register(basRoutes);
  await v1.register(outboundPaymentRoutes);
  // ... 25 more route modules
}, { prefix: '/v1' });
```

Each route module follows:

```typescript
export async function fooRoutes(fastify: FastifyInstance) {
  fastify.get('/foo', { schema: { ... } }, async (request) => {
    const auth = requireRole(request, Action.FOO_READ);
    const service = new FooService(fastify.prisma);
    return service.list(auth.organisationId);
  });

  fastify.post('/foo', { schema: { ... } }, async (request) => {
    const auth = requireRole(request, Action.FOO_CREATE);
    const body = FooSchema.parse(request.body);
    const service = new FooService(fastify.prisma);
    return service.create(auth.organisationId, body);
  });
}
```

### Route Breakdown by Domain

| Domain | Module | Endpoints | RBAC |
|--------|--------|-----------|------|
| Accounts | `accounts.ts` | 5 (CRUD + list) | ACCOUNT_READ/CREATE/UPDATE/DELETE |
| Periods | `periods.ts` | 7 (CRUD + lock/reopen/archive) | PERIOD_READ/CREATE/LOCK/REOPEN/ARCHIVE/DELETE |
| Ledger | `ledgers.ts` | 4 (create, list, balance, recompute) | LEDGER_READ/CREATE/RECOMPUTE |
| BAS | `bas.ts` | 8 (prepare, list, get, lodge, confirm, adjust, auto-amounts, delete) | BAS_READ/PREPARE/LODGE |
| Outbound Payments | `outboundPayments.ts` | 6 (list, summary, get, cancel, retry, reconcile) | PAYTO_READ/MANAGE |
| PayTo | `payto.ts` | 5 (agreements, pay, payments) | PAYTO_READ/MANAGE |
| Trust Accounts | `trustAccounts.ts` | 3 (balance, summary, fund) | PAYTO_READ/MANAGE |
| Connectors | `connectors.ts` | 8 (list, connect, disconnect, sync, accounts, mappings) | CONNECTOR_READ/CREATE/DELETE |
| Auth | `auth.ts` | 4 (signup, login, refresh, logout) | Public |
| MFA | `mfa.ts` | 8 (TOTP setup/verify, WebAuthn register/verify, recovery, status) | Authenticated |
| Evidence | `evidence.ts` | 4 (generate, list, get, verify) | EVIDENCE_READ/GENERATE/VERIFY |
| AI | `ai.ts` | 6 (anomalies, forecast, search, categorize, chat, chatHistory) | Authenticated |
| Learn | `learn.ts` | 5 (courses, progress, certificates, seed) | Authenticated |
| Audit | `audit.ts` | 3 (list, export, verify) | AUDIT_READ/VERIFY |
| Settings | `orgSettings.ts` | 2 (get, patch) | ORG_SETTINGS_MANAGE (patch) |

---

## 9. Domain Event System

### 9.1 Architecture

The domain event bus is an in-process typed `EventEmitter` singleton:

```typescript
// events/typedEventEmitter.ts
export interface DomainEventMap {
  BAS_LODGED: { basReturnId, organisationId, totalPayableCents, ... };
  OUTBOUND_PAYMENT_INITIATED: { outboundPaymentId, organisationId, ... };
  OUTBOUND_PAYMENT_SETTLED: { outboundPaymentId, amountCents, settledAt, ... };
  OUTBOUND_PAYMENT_FAILED: { outboundPaymentId, failureReason, retryable, ... };
}

export const domainEvents = new TypedEventEmitterImpl();
```

### 9.2 How Events Flow

```
BasService.lodgeAndPay()
    │
    ├── $transaction: create BasReturn, ledger entries, audit log
    │
    └── After commit: domainEvents.emit('BAS_LODGED', payload)
                          │
                          ▼
              subscribers.ts: BAS_LODGED handler
                          │
                          ├── Skip if !autoPayOnLodge || totalPayableCents <= 0
                          │
                          └── runWithTenantContext(orgId, () => {
                                outboundPaymentService.initiatePayment(event)
                              })
```

**Critical design decision:** Events fire AFTER `$transaction` commits, not inside it. This ensures the `BasReturn` record is persisted before the payment subscriber queries it.

### 9.3 Error Isolation

Event handlers are wrapped in try/catch. A failing handler logs the error but never crashes the emitter or affects other subscribers:

```typescript
on(event, handler) {
  const wrapper = async (payload) => {
    try { await handler(payload); }
    catch (err) { logger.error({ event, err }, 'Domain event handler failed'); }
  };
  this.emitter.on(event, wrapper);
}
```

---

## 10. Outbound Payment Pipeline

The most complex subsystem. Full lifecycle:

```
BAS_LODGED event
    │
    ▼
1. IDEMPOTENCY CHECK
   └── SHA-256('outbound_payment_{orgId}_{basReturnId}')
       If existing active payment → return it (skip)
    │
    ▼
2. CREATE OutboundPayment (status: PENDING_BALANCE_CHECK)
   └── Generate correlationId: OBP-{timestamp}-{random}
    │
    ▼
3. TRUST BALANCE CHECK
   └── TrustSubLedgerService.checkSufficientFunds(orgId, amountCents)
       Available = SUM(ledger entries on designated accounts) - SUM(active holds)
       If insufficient → FAIL with retryable=true
    │
    ▼
4. PLACE HOLD (status: HELD)
   └── TrustSubLedgerService.placeHold(orgId, paymentId, basReturnId, amount, 72h)
       Creates TrustHold record with expiry
    │
    ▼
5. RESOLVE ATO ROUTE
   └── ATOPaymentRoutingService.resolveRoute(orgId, basReturn)
       Priority: PayTo (active agreement) → BPAY (org has CRN) → NPP → EFT fallback
       Returns: { paymentMethod, bpay?, npp?, eft? }
    │
    ▼
6. VELOCITY CHECK
   └── PaymentGateway.checkVelocity({ orgId, amountCents, period })
       If denied → FAIL with retryable=false
    │
    ▼
7. SUBMIT TO GATEWAY (status: SUBMITTING → SUBMITTED or SETTLED)
   └── PaymentGateway.initiatePayment({ amountCents, debtorBSB, ... })
       Mock gateway auto-settles; real gateway returns SUBMITTED
    │
    ▼
8. IF SETTLED:
   └── Release hold, update BasReturn to PAID, emit OUTBOUND_PAYMENT_SETTLED

9. IF SUBMITTED:
   └── Wait for reconciliation service to poll and confirm settlement

10. IF FAILED:
    └── Release hold, emit OUTBOUND_PAYMENT_FAILED
        If retryable && retryCount < 3 → schedule retry (5min/20min/80min)
```

### Payment State Machine

```
PENDING_BALANCE_CHECK → HELD → SUBMITTING → SUBMITTED → SETTLED
                │        │          │            │
                ▼        ▼          ▼            ▼
              FAILED   FAILED     FAILED       FAILED
                │        │          │
                ▼        ▼          ▼
            (retry)  CANCELLED  (retry)
```

### PaymentGateway Interface

```typescript
interface PaymentGateway {
  provider: string;
  initiatePayment(req: InitiatePaymentRequest): Promise<InitiatePaymentResponse>;
  queryPayment(req: QueryPaymentRequest): Promise<QueryPaymentResponse>;
  checkVelocity(req: VelocityCheckRequest): Promise<VelocityCheckResult>;
}
```

The `MockPaymentGateway` auto-settles everything. Real providers implement the same interface.

---

## 11. BAS Compliance Engine

### 11.1 BAS Preparation Flow

```
1. GET /v1/bas/auto-amounts?periodId=xxx
   └── Aggregates ledger entries by tax type for the period
       Returns: { paygwCents, gstCents, paygiCents, fbtCents, ... }

2. POST /v1/bas/prepare
   └── Creates BasReturn (status: DRAFT) with calculated amounts
       Validates period is LOCKED (entries are frozen)

3. PATCH /v1/bas/:id/adjustments
   └── Manual overrides for 14 BAS fields (G2-G4, G7, G9-G10, etc.)
       Accountants adjust calculated values for client-specific circumstances

4. POST /v1/bas/:id/lodge
   └── Transitions DRAFT → LODGED
       Creates BAS_PAYMENT ledger entries (withdrawals from tax accounts)
       Emits BAS_LODGED domain event → triggers payment pipeline
```

### 11.2 BAS Fields

The BasReturn model stores the complete BAS form:

| Section | Fields | Source |
|---------|--------|--------|
| PAYGW | W1-W4, paygwCents | Auto-calculated from ledger |
| GST | G1-G20, gstPayableCents | Auto-calculated + manual adjustments |
| PAYGI | 5A, 5B | Manual adjustment |
| FBT | 6A, 6B | Manual adjustment |
| Fuel Tax | 7C | Manual adjustment |
| Total | Label 8, Label 9 (total payable) | Computed |

---

## 12. Tax Calculation & Plugins

### 12.1 Plugin Architecture

Each financial year has a self-contained plugin:

```typescript
// packages/plugins/src/au-2025/index.ts
export const taxSpec: TaxSpec = {
  id: 'au-2025',
  name: 'Australia FY2025',
  financialYear: { start: '2024-07-01', end: '2025-06-30' },
  taxTypes: [
    { id: 'PAYGW', name: 'PAYG Withholding', ...paygwConfig },
    { id: 'GST', name: 'Goods and Services Tax', ...gstConfig },
    { id: 'SUPER', name: 'Superannuation Guarantee', ...superConfig },
    // ... 6 more tax types
  ],
};
```

### 12.2 Plugin Loader

```typescript
// packages/plugins/src/loader.ts
export function loadTaxSpec(specId: string): TaxSpec {
  const specs: Record<string, TaxSpec> = {
    'au-2021': au2021,
    'au-2022': au2022,
    'au-2023': au2023,
    'au-2024': au2024,
    'au-2025': au2025,
  };
  const spec = specs[specId];
  if (!spec) throw new Error(`Unknown tax spec: ${specId}`);
  return spec;
}
```

### 12.3 PAYGW Calculation

Uses ATO-published NAT 1004 Schedule 1 coefficients:

```
Weekly withholding = (a × weekly earnings) - b
```

Where `a` (coefficient) and `b` (amount) vary by income bracket and residency status. The plugin stores the complete coefficient table for each tax year.

### 12.4 Tax Types (9 per year)

| Tax Type | Calculation Method |
|----------|-------------------|
| PAYGW | NAT 1004 coefficient table |
| GST | 1/11 of GST-inclusive amounts |
| SUPER | Percentage of ordinary time earnings (currently 11.5%) |
| FBT | Type 1: grossUp × 47%, Type 2: grossUp × 47% (different gross-up factors) |
| PAYGI | Instalment rate × business income |
| FTC | Fuel tax credits schedule |
| WET | 29% of wholesale wine value |
| LCT | 33% of value above threshold |
| PAYROLL_TAX | State-based rates and thresholds |

---

## 13. Connector Architecture

### 13.1 Type System

```typescript
// packages/connectors/src/types.ts
type ConnectorType = 'BANK_FEED' | 'ACCOUNTING_SOFTWARE' | 'PAYROLL_SYSTEM'
                   | 'ATO_PORTAL' | 'PAYMENT_GATEWAY';

type AuthMethod = 'OAUTH2' | 'API_KEY' | 'MACHINE_CREDENTIAL';

interface Connector {
  type: ConnectorType;
  authMethod: AuthMethod;
  initialize(config: ConnectorConfig): Promise<void>;
  fetchTransactions?(params: FetchParams): Promise<Transaction[]>;
  pushEntry?(entry: JournalEntry): Promise<void>;
  fetchAccounts?(): Promise<ExternalAccount[]>;
}
```

### 13.2 Available Connectors

| Name | Type | Auth | Status |
|------|------|------|--------|
| Xero | ACCOUNTING_SOFTWARE | OAUTH2 | Real integration (OAuth2 + multi-tenant) |
| QuickBooks | ACCOUNTING_SOFTWARE | OAUTH2 | Mock |
| MYOB | ACCOUNTING_SOFTWARE | OAUTH2 | Mock |
| Reckon | ACCOUNTING_SOFTWARE | API_KEY | Mock |
| CBA | BANK_FEED | API_KEY | Mock |
| NAB | BANK_FEED | API_KEY | Mock |
| Westpac | BANK_FEED | API_KEY | Mock |
| ANZ | BANK_FEED | API_KEY | Mock |
| KeyPay | PAYROLL_SYSTEM | API_KEY | Mock |
| Employment Hero | PAYROLL_SYSTEM | API_KEY | Mock |
| ATO Portal | ATO_PORTAL | MACHINE_CREDENTIAL | Mock |
| MockPayToConnector | PAYMENT_GATEWAY | MACHINE_CREDENTIAL | Mock |

### 13.3 Xero Integration (Real)

The only fully-implemented connector:

- **OAuth2 flow:** Authorization code grant → access token (30min) + refresh token
- **Multi-tenant:** User selects which Xero organisation to connect after OAuth
- **Token refresh:** Automatic refresh on 401 response
- **Capabilities:** Fetch transactions (paginated, 100/page, 50-page cap), push journal entries (balanced contra), fetch chart of accounts, fetch contacts
- **Account mapping:** Maps Xero account codes to APGMS accounts for automatic categorisation

---

## 14. Trust Sub-Ledger

### 14.1 Concept

Client funds are held in a trust account (the organisation's BSB/account number fields). The trust sub-ledger tracks the balance across designated tax accounts:

```
Available Balance = SUM(ledger entries on designated tax accounts) - SUM(active holds)
```

### 14.2 Hold/Release Lifecycle

```
Payment initiated
    │
    ▼
placeHold(orgId, paymentId, basReturnId, amountCents, expiresInHours=72)
    │ Creates TrustHold { status: ACTIVE, expiresAt: now + 72h }
    │ Reduces available balance immediately
    ▼
Payment settles
    │
    ▼
releaseHold(holdId, reason='PAYMENT_SETTLED')
    │ Updates TrustHold { status: RELEASED, releasedAt: now, releaseReason }
    ▼
-- OR --
Hold expires (scheduler runs hourly)
    │
    ▼
releaseExpiredHolds()
    │ Updates all TrustHold where expiresAt < now AND status = ACTIVE
    │ → status: EXPIRED
```

### 14.3 Double-Payment Prevention

Before initiating a payment, `hasActivePayment(orgId, basReturnId)` checks for existing OutboundPayment records that are not in a terminal state (SETTLED, FAILED, CANCELLED, REVERSED). This prevents duplicate payments for the same BAS return.

---

## 15. AI Features

All AI features use Claude API with graceful degradation when `ANTHROPIC_API_KEY` is not configured:

### 15.1 Anomaly Detection

```
Input: All locked periods for the org
Process: Calculate z-scores for PAYGW rates and GST amounts
         Flag values where |z| > 2 (requires >= 6 periods for statistical significance)
Output: AiAnomalyAlert records with severity, description, affected period
```

### 15.2 BAS Forecasting

```
Input: Historical locked period BAS amounts
Process: Linear regression on time series
Output: Predicted BAS amounts for next period with confidence intervals
```

### 15.3 Natural Language Search

```
Input: User query ("show me PAYGW withholding over $10k")
Process: Claude API extracts intent → converts to structured query → Prisma query
Fallback: Keyword search on AuditLog + LedgerEntry descriptions
```

### 15.4 Compliance Chatbot

```
Input: User question ("What's the super guarantee rate for 2025?")
Process: Gathers org context (accounts, periods, obligations, recent BAS)
         Sends to Claude with system prompt containing org data
         Maintains conversation history in AiChatMessage records
Fallback: Returns "AI features require ANTHROPIC_API_KEY configuration"
```

---

## 16. Scheduler Service

In-memory cron-like scheduler with no external dependencies:

```typescript
// Simplified task registration pattern
class SchedulerService {
  private tasks = new Map<string, ScheduledTask>();

  registerTask(task: { id, name, cronPattern, handler }): void;
  start(): void;  // Sets up setInterval for each task
  stop(): void;   // Clears all intervals
}
```

### Registered Tasks

| Task | Frequency | Handler |
|------|-----------|---------|
| `ato-monitor` | Hourly | Poll ATO for BAS status changes |
| `sweep-check` | Hourly | Check auto-sweep eligibility |
| `anomaly-scan` | Daily | Run z-score anomaly detection |
| `retry-failed-payments` | Every 5 min | Pick up FAILED payments where nextRetryAt <= now |
| `release-expired-holds` | Hourly | Release TrustHold records past expiry |
| `payment-reconciliation` | Daily | Poll gateway for SUBMITTED payment status |

All handlers use dynamic imports to avoid circular dependency issues:

```typescript
scheduler.registerTask({
  id: 'retry-failed-payments',
  cronPattern: 'every5min',
  handler: async () => {
    const { OutboundPaymentService } = await import('./outboundPaymentService.js');
    const service = new OutboundPaymentService(prisma);
    return service.retryFailedPayments();
  },
});
```

---

## 17. Shared Contracts

`packages/shared` exports Zod validation schemas used by both API and webapp:

```typescript
// packages/shared/src/contracts/index.ts
export * from './validators/account.js';
export * from './validators/period.js';
export * from './validators/ledger.js';
export * from './validators/connector.js';
export * from './validators/evidence.js';
export * from './validators/bas.js';
export * from './validators/payto.js';
export * from './validators/obligation.js';
export * from './requests/outboundPayment.js';
export * from './constants/index.js';
```

Example contract:

```typescript
// validators/account.ts
export const CreateAccountSchema = z.object({
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  type: z.nativeEnum(AccountType),
  isDesignatedTaxAccount: z.boolean().optional(),
});
```

**Pattern:** Routes call `Schema.parse(request.body)` — if validation fails, Zod throws a `ZodError` which the error handler converts to a 400 response with field-level errors.

---

## 18. Webapp Architecture

### 18.1 Stack

- **React 18** with TypeScript
- **React Router v6** for navigation
- **Vite** for build/dev server
- **Tailwind CSS** for styling
- **No state management library** — uses React Context (AuthProvider) + local state

### 18.2 Dual API Client

```typescript
// api/client.ts — Real API client
export class ApiClient {
  private baseUrl: string;
  private token: string | null;

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}/v1${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new ApiError(res.status, await res.json());
    return res.json();
  }
}

// api/demoClient.ts — Demo mode client (no backend needed)
export class DemoApiClient implements ApiClient {
  // Returns hardcoded demo data for every endpoint
  // Supports full CRUD with in-memory state
}
```

**Selection:** `AuthProvider` checks `VITE_DEMO_MODE` env var. If `true`, uses `DemoApiClient`; otherwise, uses real `ApiClient`.

### 18.3 Page Structure

```
App.tsx
├── AuthProvider (context)
│   ├── BrowserRouter / HashRouter (mobile)
│   │   ├── Navbar
│   │   ├── Routes
│   │   │   ├── / → Dashboard
│   │   │   ├── /periods → PeriodsPage
│   │   │   ├── /periods/:id → PeriodDetailPage
│   │   │   ├── /accounts → AccountsPage
│   │   │   ├── /ledger → LedgerPage
│   │   │   ├── /bas → BasPage
│   │   │   ├── /integrations → IntegrationsPage
│   │   │   ├── /payto → PayToPage
│   │   │   ├── /trust → TrustAccountsPage
│   │   │   ├── /evidence → EvidencePage
│   │   │   ├── /ai → AiPage
│   │   │   ├── /learn → LearnPage
│   │   │   ├── /settings → SettingsPage
│   │   │   └── ... 20 more routes
│   │   └── MobileTabBar (mobile only)
│   └── StartupWizard (if !wizardCompletedAt)
```

---

## 19. Desktop App (Electron)

### 19.1 Architecture

The desktop app is a self-contained Electron wrapper that bundles:

1. **Embedded PostgreSQL** (via `@embedded-postgres` package) — runs a real PostgreSQL 16 instance
2. **API Gateway** (compiled Fastify server) — runs as a child process
3. **Webapp** (pre-built static files) — served by Electron's `loadFile()`

### 19.2 Startup Sequence

```
Electron main.js
    │
    ├── 1. Find available port for PostgreSQL (preferred: 5499, fallback +1..+9)
    │
    ├── 2. Start embedded PostgreSQL on selected port
    │      └── initdb if first run, pg_ctl start
    │
    ├── 3. Run Prisma migrations against embedded PG
    │
    ├── 4. Find available port for API (preferred: 3210, fallback)
    │
    ├── 5. Start Fastify API as child process
    │      └── env: DATABASE_URL=postgresql://localhost:{pgPort}/apgms
    │
    ├── 6. Wait for API to be ready (poll /health endpoint)
    │
    └── 7. Load webapp in BrowserWindow
           └── VITE_API_URL=http://localhost:{apiPort}
```

### 19.3 Packaging

- **electron-builder** with NSIS installer (Windows), DMG (macOS), AppImage (Linux)
- **ASAR** packaging with `app.asar.unpacked` for native binaries (postgres, node)
- **Code obfuscation** via `scripts/obfuscate.js` before packaging
- **Platform validation** ensures correct binary set (no `.so` files in Windows build)
- **After-pack verification** confirms all required artifacts exist in packaged output

---

## 20. Mobile App (Capacitor)

### 20.1 Architecture

Capacitor wraps the React webapp for native deployment:

- **HashRouter** for mobile (file:// protocol doesn't support pushState)
- **BrowserRouter** for web/desktop
- **Bottom tab bar** (MobileTabBar) replaces sidebar navigation
- **DesktopOnlyBanner** on complex pages (Ledger, BAS, Reconciliation)
- **Compact navbar** (h-14 mobile vs h-28 desktop)
- **Safe area CSS vars** (--sat, --sab, --sal, --sar) for notch/gesture bar

### 20.2 Build Process

```bash
# 1. Build shared package
pnpm --filter @clearcompliance/shared build

# 2. Build webapp with mobile env
cd apps/webapp && VITE_API_URL=$API_URL npm run build

# 3. Copy to Capacitor www directory
cp -r apps/webapp/dist/* mobile-app/www/

# 4. Sync with native platforms
cd mobile-app && npx cap sync
```

---

## 21. Testing Strategy

### 21.1 Overview

**2,119+ automated tests** across 124 test files:

| Package | Tests | Files |
|---------|-------|-------|
| api-gateway | 921 | 68 |
| shared | 517 | 25 |
| plugins | 444 | 6 |
| webapp | 125 | 19 |
| connectors | 112 | 6 |

### 21.2 Test Patterns

**Service tests** (unit): Mock Prisma client, test business logic in isolation.

```typescript
// Create mock Prisma with vi.fn() for each model method
function createMockPrisma(): PrismaClient {
  return {
    outboundPayment: { create: vi.fn(), update: vi.fn(), ... },
    $transaction: vi.fn().mockImplementation(async (fn) => fn(prisma)),
  } as unknown as PrismaClient;
}
```

**Route tests** (integration): Use Fastify's `inject()` to test full HTTP request/response without network:

```typescript
const app = Fastify();
app.decorate('prisma', mockPrisma);
app.addHook('preHandler', async (req) => { req.auth = { organisationId, userId, role }; });
app.register(fooRoutes);
const res = await app.inject({ method: 'GET', url: '/foo' });
expect(res.statusCode).toBe(200);
```

**Webapp tests** (component): React Testing Library with jsdom:

```typescript
render(<AuthProvider user={mockUser}><FooPage /></AuthProvider>);
expect(screen.getByText('Expected text')).toBeInTheDocument();
```

### 21.3 Test Infrastructure

- **Vitest** for all test execution (shared config at root)
- **vi.mock()** for module mocking (Prisma, logger, tenant isolation)
- **No real database in tests** — all Prisma calls are mocked
- **Parallel execution** across workspaces
- **Coverage** not yet configured

---

## 22. CI/CD Pipeline

### 22.1 GitHub Actions

```yaml
# .github/workflows/ci.yml
stages:
  - lint (ESLint + Prettier check)
  - unit tests (vitest run, parallel across workspaces)
  - E2E tests (Playwright for webapp + API)
  - integration tests
  - commitlint (conventional commits enforcement)
```

### 22.2 Commit Conventions

Enforced by commitlint with husky pre-commit hook:

```
type(scope): subject

[optional body, <=100 chars per line]

Co-Authored-By: ...
```

Types: `feat`, `fix`, `docs`, `chore`, `test`, `refactor`, `perf`, `ci`
Scopes: `api`, `webapp`, `shared`, `plugins`, `db`, `docs`, `ci`, `deps`, `config`, `release`
Subject: ALL lowercase, no period

### 22.3 Pre-commit Hooks (lint-staged)

```json
"*.{ts,tsx}": ["eslint --fix", "prettier --write"],
"*.{json,yml,yaml,css,scss,html}": ["prettier --write"]
```

---

## 23. Database Schema

### 23.1 Key Models (selected)

**Organisation** — Root tenant entity. All other models relate to an organisation.

```prisma
model Organisation {
  id                          String   @id @default(cuid())
  name                        String
  abn                         String?
  payToEnabled                Boolean  @default(false)
  trustAccountBSB             String?
  trustAccountNumber          String?
  trustAccountName            String?
  paymentTimingStrategy       String   @default("IMMEDIATE")
  atoBpayBillerCode           String?
  atoBpayCRN                  String?
  atoNppPayeeId               String?
  learnModuleEnabled          Boolean  @default(true)
  wizardCompletedAt           DateTime?
  // ... more fields
}
```

**OutboundPayment** — The payment orchestration record:

```prisma
model OutboundPayment {
  id                String   @id @default(cuid())
  organisationId    String
  basReturnId       String
  periodId          String?
  amountCents       Int
  paymentMethod     String?   // BPAY, NPP_DIRECT_CREDIT, EFT, PAYTO
  timingStrategy    String    @default("IMMEDIATE")
  status            String    @default("PENDING_BALANCE_CHECK")
  idempotencyKey    String    @unique
  correlationId     String    @unique
  externalRef       String?
  externalMetadata  Json?
  retryCount        Int       @default(0)
  maxRetries        Int       @default(3)
  lastError         String?
  nextRetryAt       DateTime?
  submittedAt       DateTime?
  settledAt         DateTime?
  failedAt          DateTime?
  cancelledAt       DateTime?
  // ATO routing fields
  bpayBillerCode    String?
  bpayCRN           String?
  nppPayeeId        String?
  eftBSB            String?
  eftAccountNumber  String?
  eftReference      String?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
}
```

---

## 24. Security Architecture

### 24.1 Defence in Depth

```
Layer 1: Network        → HTTPS, CORS whitelist
Layer 2: Authentication → JWT with rotation, MFA (TOTP/WebAuthn/Recovery)
Layer 3: Authorisation  → 48 RBAC actions across 6 roles
Layer 4: Tenant Isolation → Prisma middleware on 30 models + AsyncLocalStorage
Layer 5: Data Integrity → Immutable ledger + audit log at ORM level
Layer 6: Audit Trail    → AuditLog (business) + SecurityAuditLog (auth events)
```

### 24.2 Sensitive Data Handling

- **Passwords:** bcrypt-hashed (cost factor 12)
- **Refresh tokens:** SHA-256 hashed in DB, plaintext returned once
- **MFA secrets:** Encrypted at rest in `MfaSecret` model
- **Recovery codes:** SHA-256 hashed in `MfaRecoveryCode` model
- **WebAuthn credentials:** Public key only (private key stays on device)
- **API keys:** Stored encrypted in `ConnectorCredential` model
- **OAuth tokens:** Stored encrypted, auto-refreshed on expiry

---

## 25. Error Handling

### 25.1 Error Response Format

```json
{
  "error": "Resource not found",
  "statusCode": 404
}
```

### 25.2 Error Mapping

| Source | HTTP Status | Response |
|--------|-------------|----------|
| Zod validation failure | 400 | Field-level error details |
| `requireRole()` denied | 403 | "Insufficient permissions" |
| Record not found | 404 | "Resource not found" |
| Prisma P2002 (unique constraint) | 409 | "Resource already exists" |
| Prisma P2025 (not found) | 404 | "Resource not found" |
| Business logic error | 422 | Specific error message |
| Unhandled exception | 500 | "Internal server error" (no internals leaked) |

### 25.3 Error Handler (Fastify)

```typescript
app.setErrorHandler((error, request, reply) => {
  if (error instanceof ZodError) {
    return reply.status(400).send({ error: 'Validation failed', details: error.issues });
  }
  if (error.code === 'P2002') {
    return reply.status(409).send({ error: 'Resource already exists' });
  }
  // Never expose prismaCode, stack traces, or internal details
  logger.error({ err: error, requestId }, 'Unhandled error');
  return reply.status(500).send({ error: 'Internal server error' });
});
```

---

*Technical walkthrough generated: 2026-02-17 | Platform version: v1.33.0*
*Source: 270+ files, 37 models, 158 endpoints, 2,119+ tests*
