# System Overview

## ClearCompliance Platform Architecture

**Document ID:** ARCH-SO-001
**Version:** 1.42.0
**Date:** 2026-02-27

---

## 1. System Context

ClearCompliance is an Australian tax compliance management platform. It automates the calculation, tracking, reconciliation, and reporting of PAYGW, GST, Superannuation Guarantee, FBT, Medicare Levy, and PAYG Instalments obligations. The platform serves accounting firms, bookkeepers, BAS agents, and businesses.

## 2. Architecture Style

Monorepo with a service-oriented backend and single-page application frontend.

```
┌─────────────────────────────────────────────────┐
│                    Client Layer                   │
│  React SPA (Vite) ←→ Tanstack Query ←→ REST API │
└──────────────────────┬──────────────────────────┘
                       │ HTTPS / JSON
┌──────────────────────┴──────────────────────────┐
│                   API Gateway                     │
│  Fastify 5 + Middleware Chain + Route Handlers   │
│  ┌───────────┬──────────┬──────────────────┐    │
│  │ Auth      │ Tenant   │ Rate Limit       │    │
│  │ Middleware │ Context  │ Idempotency      │    │
│  └───────────┴──────────┴──────────────────┘    │
│  ┌───────────────────────────────────────────┐  │
│  │         Service Layer (61 services)        │  │
│  └───────────────────────┬───────────────────┘  │
│  ┌───────────────────────┴───────────────────┐  │
│  │       Prisma ORM + Middleware Stack        │  │
│  │  Immutability → Soft Delete → Tenant Iso   │  │
│  └───────────────────────┬───────────────────┘  │
└──────────────────────────┼──────────────────────┘
                           │ SQL
┌──────────────────────────┴──────────────────────┐
│              PostgreSQL 15 + Redis 7             │
└─────────────────────────────────────────────────┘
```

## 3. Workspace Structure

| Workspace | Path | Purpose | Runtime |
|-----------|------|---------|---------|
| `api-gateway` | `apps/api-gateway` | Fastify REST API (244 HTTP endpoints, 38 route files, 61 services) | Node.js |
| `webapp` | `apps/webapp` | React SPA (50 pages, 40+ components) | Browser |
| `shared` | `packages/shared` | RBAC, tax calculators, contracts, utilities, configuration | Shared |
| `connectors` | `packages/connectors` | Integration adapters — 17 connectors across 6 categories (Accounting, Bank Feeds, Payroll, POS, ATO, Payment Gateway) | Node.js |
| `plugins` | `packages/plugins` | Tax schedule coefficient tables (AU 2021-2025) | Shared |

## 4. API Gateway Architecture

### 4.1 Middleware Pipeline

Request processing follows a deterministic pipeline:

```
Request → requestId → rateLimit → auth → tenantContext → idempotency → [Route Handler] → securityHeaders → requestLogger → Response
```

| Order | Middleware | Hook | Purpose |
|-------|-----------|------|---------|
| 1 | requestId | preHandler | Assign/echo X-Request-ID |
| 2 | rateLimit | preHandler | IP-based rate limiting (20-100 req/min) |
| 3 | auth | preHandler | JWT verification, role extraction |
| 4 | tenantContext | preHandler | Set AsyncLocalStorage tenant context |
| 5 | idempotency | preHandler | Validate Idempotency-Key header |
| 6 | securityHeaders | onSend | OWASP headers (HSTS, CSP, X-Frame-Options) |
| 7 | requestLogger | onResponse | Access logging |

### 4.2 Prisma Middleware Stack

Database operations are intercepted in fixed order:

| Order | Middleware | Models | Effect |
|-------|-----------|--------|--------|
| 1 | Immutability | LedgerEntry, AuditLog, SecurityAuditLog | Block update/delete/upsert |
| 2 | Soft Delete | Account, Obligation, Alert, Incident | Convert delete to `deletedAt` update |
| 3 | Tenant Isolation | 45 models | Auto-inject organisationId, reject cross-tenant access |

### 4.3 Service Layer

61 services encapsulate business logic. Key patterns:

- **Constructor injection**: Services accept `PrismaClient` instance
- **Transaction support**: Atomic operations via `prisma.$transaction()`
- **Audit integration**: Services call `AuditLogService.emitAuditEvent()`
- **Error classes**: Domain-specific errors with HTTP status codes

### 4.4 Route Organisation

38 route files registered under `/v1/` prefix:

| Category | Routes | Endpoints |
|----------|--------|-----------|
| Core | periods, accounts, ledger, tax | 20 |
| Compliance | bas, evidence, obligations, reconciliation, allocations | 24 |
| Integration | connectors, integrations, mappings, transactions, sync | 22 |
| Security | auth, tokens, audit, incidents, alerts | 18 |
| Agent | organisations, agentClients | 7 |
| Features | learn, ai, payto, trustAccounts | 16 |
| Admin | team, billing, exports | 8 |
| Operations | health, demo | 4 |

## 5. Frontend Architecture

### 5.1 Technology Stack

- **React 19** with React Router v6
- **Vite** for build and dev server
- **Tanstack Query** for server state management
- **Tailwind CSS** for styling
- **Zod** for client-side validation
- **Lucide React** for iconography
- **Recharts** for data visualisation

### 5.2 State Management

- **Server state**: Tanstack Query (automatic caching, deduplication, background refetch)
- **Auth state**: AuthContext (JWT tokens, user/org details, role-based UI)
- **Route guards**: ProtectedRoute component wrapping authenticated pages

### 5.3 API Client Pattern

```
React Component → useSomeHook() → Tanstack Query → apiClient.method() → fetch() → API Gateway
```

Dual-mode client: JWT-based for production, demo client for `VITE_DEMO_MODE=true`.

## 6. Data Layer

### 6.1 Database

PostgreSQL 15 with Prisma ORM. Schema contains approximately 45 models covering:

- **Core**: Organisation, User, Period, Account, LedgerEntry
- **Compliance**: BasReturn, Obligation, EvidencePack
- **Security**: AuditLog, SecurityAuditLog, RegulatorToken, RefreshToken
- **Integration**: ConnectorCredential, ConnectorIntegration, ConnectorSyncLog
- **Agent**: AgentClientAccess
- **PayTo**: PayToAgreement, PayToPayment
- **Education**: LearnCourse, LearnLesson, LearnProgress, LearnCertificate
- **AI**: AiAnomalyAlert, AiChatMessage

### 6.2 Redis

Optional Redis 7 for:
- Rate limiting counters
- Cache service
- Session data (future)

Graceful degradation to in-memory stores when Redis unavailable.

## 7. External Integrations

17 connectors across 6 categories (including MockData), with SVG logos rendered on connector cards in the Integrations page UI:

| Category | Connectors | Auth Method |
|----------|-----------|-------------|
| Accounting Software | Xero, MYOB, QuickBooks, Reckon | OAuth 2.0 / API Key |
| Bank Feeds | ANZ, CBA, Westpac, NAB, Basiq | API Key |
| Payroll Systems | KeyPay, Employment Hero | API Key |
| POS | Square, Lightspeed | OAuth 2.0 / API Key |
| ATO Services | ATO STP, ATO BAS | Machine Credential / X.509 |
| Payment Gateways | PayTo | API Key |

Additional external services:

| System | Protocol | Purpose |
|--------|----------|---------|
| Anthropic Claude | REST API | AI features (optional) |
| Sentry | SDK | Error monitoring (optional) |

## 8. Deployment Architecture

### 8.1 Local Development

Docker Compose with 4 services: Redis, PostgreSQL, API, Webapp.

### 8.2 Production (AWS)

```
CloudFront CDN → ALB → ECS Fargate (API + Webapp tasks)
                         ↓
                 RDS PostgreSQL (Multi-AZ)
                 ElastiCache Redis
                 S3 (evidence packs, Terraform state)
                 Secrets Manager (JWT_SECRET, DB credentials)
```

Infrastructure defined as Terraform modules (VPC, ECS, RDS, ALB, CDN).

## 9. Configuration

Environment-validated via Zod schema at startup. Invalid configuration causes fail-fast.

| Variable | Required (Prod) | Purpose |
|----------|-----------------|---------|
| NODE_ENV | Yes | Environment selection |
| DATABASE_URL | Yes | PostgreSQL connection |
| JWT_SECRET | Yes | JWT signing (min 32 chars) |
| EVIDENCE_SIGNING_KEY | Yes | Ed25519 evidence signing |
| CONNECTOR_SECRET_KEY | No | AES-256-GCM connector encryption |
| REDIS_HOST | No | Redis connection |
| CORS_ORIGIN | No | CORS policy |
| ANTHROPIC_API_KEY | No | AI features |
| SENTRY_DSN | No | Error monitoring |
