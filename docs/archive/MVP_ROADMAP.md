# MVP Roadmap (APGMS)

This roadmap shows the high-level phases for the APGMS MVP. For detailed implementation phases (A-P), see `_prompts/apgms_v1/01_claude-super-prompt-apgms_v1.txt`.

## Phase 0: Repo baseline ✅ COMPLETE
- ✅ Docs pack present (DECISIONS.md, CRYPTO_CANONICALIZATION.md, THREAT_MODEL.md, APGMS docs)
- ✅ No CI until deterministic commands exist
- ✅ Plan file for bootstrap choices (`.repo-bootstrap/plan.json`)
- ✅ Git repo initialized on `main` branch

## Phase 1: Core skeleton ✅ COMPLETE
- ✅ Shared utils (canonical JSON, SHA-256 hashing) - **Phase A complete**
- ✅ API skeleton (Fastify + Prisma plugin) - **Phase A complete**
- ✅ Shared Zod contracts - **Phase D complete**
- ⏳ Webapp skeleton - **Not started**
- ✅ Tenant primitives (organisationId scoping) - **Phase A complete**
- ✅ Auth primitives (RBAC with capability map) - **Phase L complete**

## Phase 2: Ledger + periods ✅ COMPLETE
- ✅ Period creation + locking - **Phase A complete**
- ✅ Period snapshots with deterministic rootHash - **Phase A complete**
- ✅ Period reopening with version increment - **Phase A complete**
- ✅ Canonical JSON implementation - **Phase A complete**
- ✅ Ledger posting (idempotent) - **Phase B + C complete**
- ✅ Recompute invariants + golden fixtures - **Phase B complete**

**Detailed phases:**
- Phase A (Periods + Snapshots) ✅ COMPLETE
- Phase B (Ledger invariants + entry types + recompute) ✅ COMPLETE
- Phase C (Global idempotency + dedup) ✅ COMPLETE
- Phase D (Shared Zod contracts + request/response validation) ✅ COMPLETE

## Phase 3: Evidence packs ✅ COMPLETE
- ✅ Canonical JSON + hashing (foundational utils) - **Phase A complete**
- ✅ Manifest + pack generator - **Phase G complete**
- ✅ Evidence storage - **Phase N complete**
- ✅ Verifier CLI tool - **Phase G complete**

**Detailed phases:**
- Phase G (Evidence verify CLI) ✅ COMPLETE
- Phase N (Evidence storage + deletion) ✅ COMPLETE

## Phase 4: Regulator portal ✅ COMPLETE
- ✅ Evidence-only token model - **Phase H complete**
- ✅ Read-only endpoints - **Phase H complete**
- ✅ Hash-chained audit logs - **Phase E complete**
- ✅ Audit log query/verify endpoints - **Phase F complete**
- ✅ RBAC + authorization - **Phase L complete**

**Detailed phases:**
- Phase F (Audit log verification + requestId middleware) ✅ COMPLETE
- Phase H (Regulator tokens + evidence middleware) ✅ COMPLETE
- Phase L (RBAC + tenancy hardening) ✅ COMPLETE

## Phase 5: Connectors (mock) ✅ COMPLETE
- ✅ Encrypted connector credentials - **Phase E complete**
- ✅ Hash-chained audit events - **Phase E complete**
- ✅ Normalized event ingestion - **Phase O complete**
- ✅ Production-parity mock connectors - **Phase O complete**
- ✅ Replay/idempotency demos - **Phase O complete**
- ✅ Scheduler - **Phase O complete**

**Detailed phases:**
- Phase E (Encrypted connector credentials + audit events) ✅ COMPLETE
- Phase O (Mock connectors + demo parity + scheduler) ✅ COMPLETE

## Phase 6: Hardening ✅ COMPLETE
- ✅ Test floor (Vitest + Playwright) - **Phase J complete**
- ✅ Config schema validation - **Phase K complete**
- ✅ Migrations documentation - **Phase M complete**
- ✅ Observability basics - **Phase M complete**
- ✅ Demo stress testing - **Phase P complete**
- ⏳ CI + branch rules - **Post-MVP**
- ⏳ Key management improvements (KMS) - **Post-MVP**
- ⏳ Performance profiling - **Post-MVP**

**Detailed phases:**
- Phase I (Demo seed - core identities) ✅ COMPLETE
- Phase J (Test floor - Vitest + Playwright smoke) ✅ COMPLETE
- Phase K (Config schema validation fail-fast) ✅ COMPLETE
- Phase M (Docs + observability + versioning + migrations) ✅ COMPLETE
- Phase P (Demo docs + stress + edge-case harness + video mode) ✅ COMPLETE

---

## Phase 2: Gap Closing (Post-MVP)

Phase 2 addresses critical gaps identified in the comprehensive audit.
See `docs/PHASE_2_ROADMAP.md` for detailed specifications.

### Phase Q: Plugin System + Tax Types ✅ COMPLETE
- ✅ Plugin interface definition
- ✅ Plugin loader with checksum verification
- ✅ AU 2024-25 tax year plugin
- ✅ Tax type definitions
- ✅ 52 new tests
- ✅ Plugin specification documented

**Detailed phases:**
- Phase Q (Plugin System + Tax Type Foundation) ✅ COMPLETE

### Phase R: Tax Calculation Engine ✅ COMPLETE
- ✅ PAYGW calculator with bracket-based withholding
- ✅ GST calculator (inclusive/exclusive modes)
- ✅ Super calculator with contribution cap
- ✅ Tax calculation API routes
- ✅ 73 new tests

**Detailed phases:**
- Phase R (Tax Calculation Engine) ✅ COMPLETE

### Phase S: Allocation Engine ✅ COMPLETE
- ✅ Calculate expected tax holding allocations
- ✅ Enforce one-way tax account rules
- ✅ Generate allocation recommendations
- ✅ Allocation execution with audit trail
- ✅ 28 new tests

**Detailed phases:**
- Phase S (Allocation Engine) ✅ COMPLETE

### Phase T: Reconciliation Engine ✅ COMPLETE
- ✅ Compare expected allocations vs actual balances
- ✅ Generate variance reports with status classification
- ✅ Block period locking if variances exceed threshold
- ✅ Configurable variance thresholds
- ✅ 20 new tests

**Detailed phases:**
- Phase T (Reconciliation Engine) ✅ COMPLETE

### Phase U: Webapp Foundation ✅ COMPLETE
- ✅ Webapp project setup (Vite + React + TailwindCSS)
- ✅ API client with typed endpoints
- ✅ React Query hooks for data fetching
- ✅ Layout and navigation components
- ✅ Dashboard page with period summary
- ✅ Periods list page
- ✅ 18 new tests

**Detailed phases:**
- Phase U (Webapp Foundation) ✅ COMPLETE

### Phase V: Webapp Features ✅ COMPLETE
- ✅ Period detail with lock/reopen
- ✅ Ledger entries table with sorting
- ✅ Evidence download
- ✅ Allocation and reconciliation views
- ✅ 52 E2E tests

**Detailed phases:**
- Phase V (Webapp Features) ✅ COMPLETE

### Phase W: Integration + Polish ✅ COMPLETE
- ✅ Golden path E2E integration tests (14 tests)
- ✅ Demo mode with banner and watermark
- ✅ API error handling hook
- ✅ Build verification

**Detailed phases:**
- Phase W (Integration + Polish) ✅ COMPLETE

### Phase X: Operations + Documentation ✅ COMPLETE
- ✅ Backup/restore runbook (BACKUP_RESTORE_RUNBOOK.md)
- ✅ Deployment guide (DEPLOYMENT_GUIDE.md)
- ✅ User guide (USER_GUIDE.md)
- ✅ Complete API documentation (API_REFERENCE.md)

**Detailed phases:**
- Phase X (Operations + Documentation) ✅ COMPLETE

---

## Current Status (2026-02-03)

### MVP COMPLETE + Phase 2 COMPLETE (Q-X)

All 16 MVP implementation phases (A-P) are complete.
**Phase 2 gap-closing is COMPLETE** with all phases Q through X finished.

**Completed:**
- Phase 0 (Repo baseline)
- Phase A (Periods + Snapshots + Canonical JSON/Hashing)
- Phase B (Ledger Invariants + Entry Types + Recompute + Golden Fixtures)
- Phase C (Global Idempotency + Dedup)
- Phase D (Shared Zod Contracts + Request/Response Validation)
- Phase E (Encrypted Connector Credentials + Audit Events)
- Phase F (Audit Log Verification + RequestId Middleware)
- Phase G (Evidence Pack Generation + Verify CLI)
- Phase H (Regulator Tokens + Evidence-Only Access)
- Phase I (Demo Seed - Core Identities)
- Phase J (Test Floor - Vitest + Playwright Smoke)
- Phase K (Config Schema Validation Fail-Fast)
- Phase L (RBAC + Tenancy Hardening)
- Phase M (Docs + Observability + Versioning + Migrations)
- Phase N (Rate Limiting + Evidence Storage)
- Phase O (Mock Connectors + Demo Parity + Scheduler)
- Phase P (Demo Docs + Stress/Edge-Case Harness + Video Mode)
- Phase Q (Plugin System + Tax Type Foundation)
- Phase R (Tax Calculation Engine)
- Phase S (Allocation Engine)
- Phase T (Reconciliation Engine)
- Phase U (Webapp Foundation)
- Phase V (Webapp Features)
- Phase W (Integration + Polish)
- Phase X (Operations + Documentation)

**Test Count:** 509 tests (443 unit + 66 E2E)

**Post-Phase 2 items (remaining):**
- CI/CD pipeline
- Production deployment
- KMS integration
- Real connector implementations
- Security audit
- Performance testing

**See also:**
- `_prompts/apgms_v1/01_claude-super-prompt-apgms_v1.txt` - Full 16-phase execution plan (A-P)
- `docs/PHASE_A_COMPLETE.md` through `docs/PHASE_T_COMPLETE.md` - Phase implementation summaries
- `docs/governance/DECISIONS.md` - MVP locked decisions
- `docs/PHASE_2_ROADMAP.md` - Phase 2 gap-closing roadmap
- `docs/PLUGIN_SPECIFICATION.md` - Plugin system specification