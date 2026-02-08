# Changelog

All notable changes to the ClearCompliance APGMS prototype are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Client-side demo data engine: DemoApiClient (1,088 lines) with 25 data categories
- Comprehensive demo seed data (2,332 lines): 6 periods, 8 accounts, 34 ledger entries,
  8 connectors, 3 integrations, alerts, obligations, BAS, AI, ClearLearn data
- Dedicated Profile page (/profile) with role-based gradient avatar (120px)
- Recharts visualizations on 7 pages: Dashboard, Alerts, Allocations, BAS, Ledger,
  Obligations, Reconciliation (donut charts, bar charts, area charts)
- Dashboard "What Needs Doing" panel with priority-sorted action items
- Role-based navbar avatar gradients (OWNER=purple, ADMIN=blue, MEMBER=green, REGULATOR=amber)

### Fixed
- 4 pre-existing test failures: ContextBar (custom combobox assertions),
  GlobalSearch (updated placeholder text)
- Circular dependency between client.ts and demoClient.ts (lazy loading via context)
- All 83 webapp tests passing (81 pass, 2 skipped, 0 failures)

## [1.3.0] - 2026-02-08

### Added
- JWT authentication: signup, login, refresh, logout with bcrypt password hashing
- Refresh tokens with 7-day expiry (SHA-256 hash stored in DB)
- Login and Signup pages with Protected Route wrapper
- Startup Wizard (4-step onboarding flow)
- Organisation settings (learnModuleEnabled, wizardCompletedAt)
- ClearLearn education module: 5 built-in courses, progress tracking, certificates
- AI compliance features: anomaly detection (Z-score), BAS forecasting, NL search, chatbot
- Expanded connectors: QuickBooks, Reckon, KeyPay, Employment Hero, Big 4 banks
- Connector connect modal with auth-method-specific inputs (OAuth2/API Key)
- Collapsible sidebar with grouped navigation (Core, Finance, Compliance, Intelligence, Admin)
- Breadcrumbs on detail pages (auto-generated from route path)
- Styled period selector with inline status badges
- WCAG accessibility: aria-labels, roles, keyboard navigation across 20 pages
- Sentry error monitoring integration
- Comprehensive assessment document (docs/COMPREHENSIVE_ASSESSMENT_2026.md)

### Changed
- Auth middleware: JWT Bearer first, then X-headers fallback for dev/tests
- Navigation: sidebar replaces top navbar icon links
- Test count: 1,003 total (538 api-gw, 265 shared, 79 plugins, 83 webapp, 38 connectors)

### Fixed
- Cross-tenant data leak paths closed via AsyncLocalStorage
- All 212 E2E tests passing (sidebar-scoped selectors, accessibility role updates)

## [1.1.0] - 2026-02-07

### Added
- BAS preparation, lodgement, and auto-payment
- ATO-certified PAYGW coefficient calculator (NAT 1004 Schedule 1)
- FBT calculator (47% rate, Type 1/Type 2 gross-up)
- AWS deployment architecture (ECS Fargate, Terraform IaC)
- CI workflow with lint, unit, E2E, integration, commitlint
- Sentry DSN configuration

### Fixed
- Cross-tenant data leak paths closed via AsyncLocalStorage (Phase 1 hardening)
- Deterministic allocation idempotency keys replacing Date.now() (Phase 2 hardening)
- Rate limiter timer leak with managed lifecycle (Phase 2 hardening)
- Evidence audit events scoped to period date range (Phase 2 hardening)
- Empty audit chain returns WARN instead of false PASS (Phase 3 hardening)
- Signature verification returns structured errors (Phase 3 hardening)

### Added
- Deep health check endpoint (`GET /health/ready`) with DB connectivity probe
- `SUPER_CONTRIBUTED` ledger entry type for superannuation allocations
- `WARN` status in evidence verification checks

### Removed
- Dual tenant isolation (RLS `set_config` call removed; Prisma middleware is sole mechanism)
- Individual phase completion docs (consolidated here)

## [0.1.0] - 2026-02-06

### Phase AB: Production Deployment
- Kubernetes manifests with Kustomize overlays for staging and production
- Terraform IaC for AWS VPC, RDS PostgreSQL, ElastiCache Redis
- Deployment scripts with health checks, smoke tests, and rollback capability

### Phase AA: Performance Testing & Optimization
- k6 load testing suite (baseline, load, stress, spike tests)
- Performance indexes on key queries (periods, ledger, audit logs)
- Redis caching with cache-aside pattern and tag-based invalidation

### Phase Z: Security Audit & Hardening
- OWASP security headers middleware (CSP, X-Frame-Options, HSTS)
- PostgreSQL Row-Level Security with tenant context enforcement
- Dedicated security audit log with severity levels and risk scoring

### Phase X: Operations & Documentation
- Backup/restore runbook with automated and manual procedures
- Deployment guide for Docker, Kubernetes, and cloud platforms
- Complete API reference and user guide documentation

### Phase W: Integration & Polish
- 14 golden path E2E tests simulating complete user workflows
- Demo mode with banner and watermark (VITE_DEMO_MODE)
- API error handling hook with standardized error messages

### Phase V: Webapp Features
- Ledger table sorting by Date, Type, Account, Amount
- 52 E2E tests covering dashboard, periods, ledger, evidence, reconciliation

### Phase T: Reconciliation Engine
- Compares expected allocations vs actual account balances
- Configurable variance thresholds (default 1%) for lock eligibility
- Reconciliation checks integrated into period locking with force override

### Phase S: Allocation Engine
- Calculates expected tax obligations from source transactions
- One-way tax account rules (deposits always allowed, withdrawals only via BAS_PAYMENT)
- Allocation recommendations and execution with audit trail

### Phase R: Tax Calculation Engine
- PAYGW calculator with bracket-based withholding for Scale 2
- GST calculator with inclusive/exclusive modes and exemption handling
- Superannuation calculator with contribution cap ($62,090/quarter)

### Phase Q: Plugin System & Tax Type Foundation
- Plugin interface for versioned regulatory knowledge with manifest checksums
- AU 2024-25 plugin with PAYGW tables, GST and Super configurations
- Plugin loader with date-based lookups and integrity verification

### Phase P: Demo Documentation & Edge Cases
- Demo guide with short (5-8 min) and long (15-20 min) paths
- Stress and edge case documentation with 9 negative test scenarios

### Phase O: Mock Connectors & Scheduler
- Mock connector service normalizing payroll, sales, and bank events
- In-memory scheduler for background tasks (cleanup, health check)
- Demo scenario fixtures for payroll and sales events

### Phase N: Money Normalization & Rate Limit
- Rate limiting middleware (auth 20/min, regulator 60/min, evidence 30/min)
- Evidence pack storage to filesystem with ZIP compression and metadata

### Phase M: Docs & Observability
- Rewritten cryptography canonicalization documentation
- Observability guide with logging, request tracing, health checks
- Migration history and threat model updates with RBAC mitigations

### Phase L: RBAC & Tenancy Hardening
- Central capability map with 5 roles and 27 actions
- Authorization functions (authorize, authorizeOrThrow)
- 404 for cross-tenant access and backward-compatible auth fallback

### Phase K: Config Schema Validation
- Zod schemas for all environment variables with fail-fast semantics
- Server exits with formatted errors on invalid configuration

### Phase J: Test Floor
- E2E smoke tests for critical endpoints (periods, accounts, evidence)
- Playwright API testing with 21 total E2E tests

### Phase I: Demo Seed
- Demo fixture infrastructure with fixed dates (Q4 2025, Q1 2026)
- Idempotent seeding with demo_ prefix enforcement
- Demo users (owner, admin, member) with accounts and locked period

### Phase H: Regulator Tokens
- Bearer token authentication for regulators with 7-30 day expiry
- Token hashing at rest (SHA-256) and usage tracking
- Read-only regulator routes returning only locked period evidence

### Phase G: Evidence Pack & Verify CLI
- ZIP-packaged evidence packs with manifest, ledger snapshot, and audit chain
- rootHash verification from canonical JSON of entries and balances
- CLI tool for offline verification with human-readable summary output

### Phase F: Audit Log Verification & RequestId
- RequestId middleware for request correlation across system
- Chain verification algorithm detecting hash tampering and chain breaks
- Audit log query endpoints with filtering by entity type and ID

### Phase E: Encrypted Connector Credentials & Audit Events
- AES-256-GCM encryption for credential storage with random IV
- Hash-chained audit log service for tamper-evident events
- ConnectorCredential model with keyVersion for key rotation support

### Phase D: Shared Zod Contracts & Validation
- Centralized request/response validation schemas in shared package
- Enum consolidation (PeriodType, PeriodStatus, AccountType, LedgerEntryType)
- Response validation at all endpoints with proper ZodError handling

### Phase C: Global Idempotency & Dedup
- Request fingerprinting with SHA-256 and response redaction
- IdempotencyRecord model with 24-hour TTL for duplicate detection
- Middleware-enforced Idempotency-Key header on all mutating requests

### Phase B: Ledger Invariants & Entry Types
- Compliance-grade ledger system with 8 entry types and integer cents enforcement
- Deterministic recompute function and golden fixture validation
- Designated tax account rules and REVERSAL entry handling

### Phase A: Periods & Snapshots
- Foundational period management system with locking, snapshots, and deterministic SHA-256 hashing
- Canonical JSON serialization and period reopening with version tracking
- Health check endpoint, CORS support, and global error handler
