# CLEARCOMPLIANCE APGMS — COMPREHENSIVE AUDIT REPORT

**Generated:** 2026-01-31
**Auditor Mode:** Lead Systems Architect + Compliance Controls Designer + Codebase Auditor
**Codebase Version:** v0.1.15-phase-p (16 phases complete: A-P)
**Test Count:** 238 tests passing

---

# TABLE OF CONTENTS

1. [Phase 0: Prompt & Methodology Evaluation](#phase-0-prompt--methodology-evaluation)
2. [Executive Summary](#1-executive-summary)
3. [Compliance Pillar Model](#2-compliance-pillar-model)
4. [Feature Inventory Table](#3-feature-inventory-table)
5. [Side-by-Side Comparison](#4-side-by-side-comparison)
6. [Gap List (Prioritized)](#5-gap-list-prioritized)
7. [Pillar Scores Detailed](#6-pillar-scores-detailed)
8. [Mocked Prototype Design](#7-mocked-prototype-design)
9. [Evidence Mapping](#8-evidence-mapping)
10. [Test Taxonomy & Coverage](#9-test-taxonomy--coverage)
11. [Stakeholder Acceptance Tests](#10-stakeholder-acceptance-tests)
12. [Threat Model](#11-threat-model)
13. [Data Lineage Graph](#12-data-lineage-graph)
14. [UX Audit & Usability Review](#13-ux-audit--usability-review)
15. [Documentation Governance Assessment](#14-documentation-governance-assessment)
16. [Source Code Commenting Assessment](#15-source-code-commenting-assessment)
17. [Named Output Artifacts](#16-named-output-artifacts)
18. [Recommendations](#17-recommendations)
19. [Convergence Roadmap](#18-convergence-roadmap)
20. [Golden Path Commands](#19-golden-path-commands)
21. [Appendix A: Code Samples](#appendix-a-key-code-samples)
22. [Appendix B: Database Schema](#appendix-b-database-schema)
23. [Appendix C: API Route Map](#appendix-c-api-route-map)

---

# PHASE 0: PROMPT & METHODOLOGY EVALUATION

## 1. Executive Summary of Methodology Fitness

The master prompt is **well-structured and substantially fit for purpose**. It correctly prioritizes compliance correctness over feature breadth, establishes clear terminology, and mandates evidence-based evaluation.

**Fitness Score: 4.2/5**

### Strengths
- Clear separation of "real" vs "mockable" components (Mock Boundary Rules)
- Explicit glossary preventing terminology drift
- Mandatory artifact outputs ensuring actionable deliverables
- Pillar-based scoring model enables objective comparison
- Explicit prohibition of terms like "MVP" for core system

### Weaknesses
- Phase 0 evaluation of the prompt itself creates recursive complexity
- Some mandates overlap (K: API validation vs F: runtime flow)
- Missing explicit priority ranking when mandates conflict
- No quantitative thresholds for pillar scores

## 2. Prompt Issues & Fixes

| # | Issue | Location | Impact | Proposed Fix |
|---|-------|----------|--------|--------------|
| 1 | Recursive self-evaluation | Phase 0 | Consumes audit time on meta-analysis | Add: "Phase 0 should consume <10% of total audit effort" |
| 2 | Overlapping mandates | K (API contracts) vs F (E2E flows) | Duplicate work | Merge K into F as sub-section |
| 3 | No conflict resolution | Multiple mandates | When compliance conflicts with UX, no guidance | Add: "Priority order: Legal Compliance > Determinism > Integrity > Auditability > UX" |
| 4 | "Mocked prototype" ambiguity | Mock Boundary Rules | Unclear if this means "create new" or "evaluate existing mocks" | Clarify: "Evaluate existing mock implementations against production-parity requirements" |
| 5 | Missing quantitative thresholds | Pillar scores | 0-5 scale without anchor definitions | Add: "0=Not implemented, 1=Partial/broken, 2=Implemented with gaps, 3=Compliant minimum, 4=Production-ready, 5=Exemplary" |
| 6 | No test type minimums | Test Taxonomy | No guidance on required coverage | Add: "Minimum: Unit (80%), Integration (critical paths), Determinism (all hash operations)" |

## 3. Proposed Prompt Structure Improvements

```
CURRENT                          SUGGESTED
─────────                        ─────────
Glossary                         Glossary (keep)
Product Spec                     Priority Ranking (add)
Architecture Principles          Product Spec (keep)
Mock Boundary Rules              Non-Negotiable Properties (move up)
Mandates A-Q                     Mock Boundary Rules (keep)
Output Order                     Mandates A-Q (consolidate K→F)
                                 Output Order (keep)
```

## 4. Repository Structure Assessment

### Current Structure
```
ClearCompliance/
├── apps/
│   └── api-gateway/              # Fastify API server
│       └── src/
│           ├── middleware/       # Auth, rate limiting, idempotency
│           ├── plugins/          # Prisma plugin
│           ├── routes/           # API endpoints
│           ├── services/         # Business logic
│           └── utils/            # Helpers
├── packages/
│   └── shared/                   # Shared library
│       └── src/
│           ├── config/           # Configuration validation
│           ├── contracts/        # Zod schemas
│           ├── evidence/         # Evidence pack types/verifier
│           ├── rbac/             # RBAC capability map
│           ├── types/            # Type definitions
│           └── utils/            # Canonical JSON, hashing, encryption
├── infra/
│   └── prisma/                   # Database schema
├── fixtures/
│   └── demo/                     # Demo data
├── docs/                         # Documentation
├── scripts/                      # CLI scripts
├── tests/
│   └── e2e/                      # Playwright E2E tests
└── docs/archive/design-extract/  # UI design (not wired)
```

### Structure Issues

| Issue | Current | Required | Fix |
|-------|---------|----------|-----|
| Tax rules engine missing | — | `packages/shared/src/tax/` | Create module |
| Allocation engine missing | — | `services/allocationService.ts` | Create service |
| Reconciliation engine missing | — | `services/reconciliationService.ts` | Create service |
| Plugin system missing | — | `packages/plugins/` | Create module |
| Webapp not wired | `docs/archive/design-extract/` | `apps/webapp/` | Wire to API |

## 5. Verdict on Readiness to Proceed with Main Audit

**VERDICT: READY TO PROCEED**

The prompt methodology is fit for purpose with minor improvements noted. The repository structure shows clear Phase 1 – Compliance Core implementation with known gaps in tax calculation, allocation, and reconciliation engines.

---

# 1. EXECUTIVE SUMMARY

## Overall Assessment

**ClearCompliance APGMS Phase 1 – Compliance Core** has been implemented across 16 development phases (A-P). The implementation demonstrates **strong alignment with structural invariants** (periods, snapshots, ledgers, hashing, evidence packs) but has **critical functional gaps** in tax calculation and reconciliation engines.

## Compliance Score

| Category | Score | Weight | Weighted |
|----------|-------|--------|----------|
| Structural Invariants | 92% | 40% | 36.8% |
| Security & Access Control | 85% | 25% | 21.3% |
| Auditability & Evidence | 90% | 20% | 18.0% |
| Compliance Logic | 0% | 15% | 0.0% |
| **TOTAL** | — | 100% | **76.1%** |

## Key Findings Summary

| Area | Status | Details |
|------|--------|---------|
| Period-centric model | ✅ IMPLEMENTED | Periods with OPEN/LOCKED status, version tracking |
| Append-only ledgers | ✅ IMPLEMENTED | LedgerEntry with no UPDATE/DELETE |
| Immutable sealed snapshots | ✅ IMPLEMENTED | PeriodSnapshot with rootHash |
| Canonical JSON | ✅ IMPLEMENTED | Deterministic serialization with tests |
| Hash-based integrity | ✅ IMPLEMENTED | SHA-256, audit chain, evidence checksums |
| Evidence pack generation | ✅ IMPLEMENTED | ZIP with manifest, CLI verifier |
| Regulator portal | ⚠️ PARTIAL | API only, no UI |
| Tenant isolation | ✅ IMPLEMENTED | organisationId scoping, RBAC |
| Tax rules engine | ❌ NOT IMPLEMENTED | Critical gap |
| Allocation engine | ❌ NOT IMPLEMENTED | Critical gap |
| Reconciliation engine | ❌ NOT IMPLEMENTED | Critical gap |
| Plugin system | ❌ NOT IMPLEMENTED | Critical gap |

## Risk Assessment

| Risk Level | Count | Description |
|------------|-------|-------------|
| CRITICAL | 4 | Missing tax calculation, allocation, reconciliation, plugin system |
| HIGH | 3 | No webapp, no real connectors, no backup/restore |
| MEDIUM | 4 | Limited observability, no CI/CD, basic rate limiting |
| LOW | 2 | Documentation gaps, comment coverage |

---

# 2. COMPLIANCE PILLAR MODEL

## Pillar Definitions and Scores

### Pillar 1: Determinism
**Score: 4/5 (Production-Ready)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Same input → same output | ✅ | `canonicalJson.ts` with sorted keys |
| No floating point in money | ✅ | Integer cents only (`amountCents: Int`) |
| Deterministic ordering | ✅ | `orderBy: [{ createdAt: 'asc' }, { id: 'asc' }]` |
| Date normalization | ✅ | ISO-8601 UTC with Z suffix |
| Replay produces identical hashes | ✅ | `sha256(canonicalJson(data))` |

**Evidence Files:**
- `packages/shared/src/utils/canonicalJson.ts` (lines 1-104)
- `packages/shared/src/utils/hash.ts` (lines 1-46)
- `apps/api-gateway/src/services/ledgerService.ts` (lines 156-175)

**Tests:** 30 tests (16 canonical JSON + 14 hash)

### Pillar 2: Integrity
**Score: 5/5 (Exemplary)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Hash-chained audit logs | ✅ | `currentHash = sha256(event + previousHash)` |
| Period snapshot rootHash | ✅ | `sha256(canonicalJson(manifest))` |
| Evidence pack checksums | ✅ | Individual file SHA-256 in manifest |
| Tamper detection | ✅ | `verifyChain()` + `evidence:verify` CLI |
| No silent mutation | ✅ | Append-only ledger, no UPDATE |

**Evidence Files:**
- `apps/api-gateway/src/services/auditLogService.ts` (lines 51-91)
- `packages/shared/src/evidence/verifier.ts` (lines 43-83)

**Tests:** 27 tests (16 audit log + 11 evidence verifier)

### Pillar 3: Auditability
**Score: 4/5 (Production-Ready)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| All actions logged | ✅ | `emitAuditEvent()` on CRUD operations |
| Request correlation | ✅ | `requestId` in middleware + audit events |
| Actor attribution | ✅ | `actorUserId` field |
| Chain verification API | ✅ | `GET /api/audit-logs/verify` |
| Historical reconstruction | ⚠️ | Possible but not automated |

**Evidence Files:**
- `apps/api-gateway/src/middleware/requestId.ts`
- `apps/api-gateway/src/services/auditLogService.ts` (lines 96-120, 128-194)

**Tests:** 16 tests

### Pillar 4: Security
**Score: 4/5 (Production-Ready)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Credential encryption | ✅ | AES-256-GCM (`encryption.ts`) |
| RBAC enforcement | ✅ | Capability map with 27 actions |
| Regulator token security | ✅ | SHA-256 hash storage, expiry, revocation |
| Rate limiting | ✅ | Category-based limits |
| No secrets in logs | ✅ | Redacted in audit events |
| Real JWT auth | ❌ | Mock auth only (MVP limitation) |

**Evidence Files:**
- `packages/shared/src/utils/encryption.ts` (lines 1-86)
- `packages/shared/src/rbac/capabilities.ts` (lines 1-193)
- `apps/api-gateway/src/services/regulatorTokenService.ts` (lines 52-114)

**Tests:** 35 tests (11 encryption + 14 RBAC + 6 rate limit + 12 regulator tokens - some overlap)

### Pillar 5: Privacy
**Score: 3/5 (Compliant Minimum)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Tenant data isolation | ✅ | `organisationId` on all tables |
| No PII in logs | ✅ | No personal data observed |
| Data classification defined | ❌ | No classification document |
| Retention policy defined | ❌ | No retention policy |
| Right to erasure support | ❌ | No deletion mechanism |

**Gap:** No explicit data classification or retention documentation.

### Pillar 6: Availability
**Score: 2/5 (Implemented with Gaps)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Health check endpoint | ✅ | `GET /health` |
| Scheduled health task | ✅ | `schedulerService.ts` health-check |
| HA/failover | ❌ | Single instance only |
| Circuit breakers | ❌ | Not implemented |
| Graceful degradation | ❌ | Not implemented |

**Gap:** No high availability architecture documented or implemented.

### Pillar 7: Recoverability
**Score: 2/5 (Implemented with Gaps)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Deterministic recompute | ✅ | `recomputePeriodBalances()` |
| Snapshot restoration | ⚠️ | Data exists but no runbook |
| Backup strategy | ❌ | Not documented |
| Point-in-time recovery | ❌ | Not implemented |
| Disaster recovery runbook | ❌ | Not present |

**Gap:** No backup/restore runbooks.

### Pillar 8: Tenant Isolation
**Score: 4/5 (Production-Ready)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| All queries org-scoped | ✅ | `where: { organisationId }` everywhere |
| Cross-tenant returns 404 | ✅ | Not 403 (prevents enumeration) |
| User-org binding enforced | ✅ | Auth middleware checks |
| No org ID from client | ✅ | From auth context only |
| Database-level RLS | ❌ | Application-level only |

**Evidence Files:**
- `apps/api-gateway/src/middleware/auth.ts` (lines 79-86)
- `apps/api-gateway/src/routes/periods.ts` (lines 16-18, 55-56)

### Pillar 9: Observability
**Score: 3/5 (Compliant Minimum)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Request ID correlation | ✅ | `X-Request-ID` header |
| Structured logging | ⚠️ | Console.log only |
| Metrics collection | ❌ | Not implemented |
| Distributed tracing | ❌ | Not implemented |
| Alerting | ❌ | Not implemented |

**Evidence Files:**
- `docs/operations/monitoring.md` (basic documentation)

### Pillar 10: Change Management
**Score: 4/5 (Production-Ready)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Version tracking | ✅ | Git tags per phase (v0.1.0-v0.1.15) |
| Migration documentation | ✅ | `docs/operations/MIGRATIONS.md` |
| Generator version in evidence | ✅ | `generatorVersion: '1.0.0'` |
| Backward compatibility | ✅ | Historical hashes valid |
| Release gating | ❌ | No CI/CD pipeline |

**Evidence Files:**
- `docs/operations/GIT_WORKFLOW.md`
- `apps/api-gateway/src/services/evidenceService.ts` (line 154)

### Pillar 11: Legal Compliance
**Score: 2/5 (Implemented with Gaps)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| AU tax types defined | ✅ | PAYGW, GST enums in schema |
| Tax rate calculation | ❌ | NOT IMPLEMENTED |
| Statutory date tracking | ❌ | NOT IMPLEMENTED |
| Plugin-based rates | ❌ | NOT IMPLEMENTED |
| Regulatory mapping | ❌ | No statute references |

**Critical Gap:** The system can record tax obligations but cannot calculate them.

### Pillar 12: UX-Clarity
**Score: 1/5 (Partial/Broken)**

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Webapp implemented | ❌ | Only `_design_extract` exists |
| API error messages clear | ✅ | Zod validation messages |
| Status indicators | ❌ | No UI |
| Regulator portal UI | ❌ | API only |
| Demo mode | ❌ | No UI toggle |

**Critical Gap:** No usable web interface.

---

# 3. FEATURE INVENTORY TABLE

## Core Module: Period Management

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| Period creation | ✅ Required | ✅ IMPLEMENTED | `routes/periods.ts:26-49` | 8 tests |
| Period types (QUARTERLY/MONTHLY) | ✅ Required | ✅ IMPLEMENTED | `schema.prisma:19-22` | ✅ |
| Period status (OPEN/LOCKED) | ✅ Required | ✅ IMPLEMENTED | `schema.prisma:24-27` | ✅ |
| Period locking | ✅ Required | ✅ IMPLEMENTED | `routes/periods.ts:70-110` | ✅ |
| Snapshot creation on lock | ✅ Required | ✅ IMPLEMENTED | `periodService.ts:27-59` | ✅ |
| Period reopening | ✅ Required | ✅ IMPLEMENTED | `routes/periods.ts:112-147` | ✅ |
| Version increment on reopen | ✅ Required | ✅ IMPLEMENTED | `periodService.ts:98` | ✅ |
| Reject mutations on LOCKED | ✅ Required | ✅ IMPLEMENTED | `ledgerService.ts:86-88` | ✅ |

## Core Module: Ledger Engine

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| Append-only posting | ✅ Required | ✅ IMPLEMENTED | `ledgerService.ts` | 16 tests |
| Integer cents amounts | ✅ Required | ✅ IMPLEMENTED | Zod + validateAmountCents | ✅ |
| Entry types enum | ✅ Required | ✅ IMPLEMENTED | `schema.prisma:33-42` | ✅ |
| Idempotency key support | ✅ Required | ✅ IMPLEMENTED | `idempotencyService.ts` | 6 tests |
| Balance recompute | ✅ Required | ✅ IMPLEMENTED | `ledgerService.ts:156-208` | ✅ |
| Designated tax account rules | ✅ Required | ✅ IMPLEMENTED | `ledgerService.ts:99-107` | ✅ |
| REVERSAL validation | ✅ Required | ✅ IMPLEMENTED | `ledgerService.ts:109-114` | ✅ |
| Deterministic ordering | ✅ Required | ✅ IMPLEMENTED | `createdAt ASC, id ASC` | ✅ |

## Core Module: Evidence Packs

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| Pack generation | ✅ Required | ✅ IMPLEMENTED | `evidenceService.ts` | 5 tests |
| Manifest with checksums | ✅ Required | ✅ IMPLEMENTED | `evidenceService.ts:174-192` | ✅ |
| Period data inclusion | ✅ Required | ✅ IMPLEMENTED | `period.json` in pack | ✅ |
| Ledger snapshot | ✅ Required | ✅ IMPLEMENTED | `ledger_snapshot.json` | ✅ |
| Audit chain export | ✅ Required | ✅ IMPLEMENTED | `audit_chain.json` | ✅ |
| Run metadata | ✅ Required | ✅ IMPLEMENTED | `run_metadata.json` | ✅ |
| ZIP storage | ✅ Required | ✅ IMPLEMENTED | `evidenceStorageService.ts` | 7 tests |
| CLI verify tool | ✅ Required | ✅ IMPLEMENTED | `evidence/verifier.ts` | 11 tests |

## Core Module: Audit Logging

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| Hash chain | ✅ Required | ✅ IMPLEMENTED | `auditLogService.ts:51-91` | 16 tests |
| Previous/current hash | ✅ Required | ✅ IMPLEMENTED | `schema.prisma:250-251` | ✅ |
| Request correlation | ✅ Required | ✅ IMPLEMENTED | `requestId` middleware | ✅ |
| Chain verification API | ✅ Required | ✅ IMPLEMENTED | `auditLogService.ts:128-194` | ✅ |
| Entity type tracking | ✅ Required | ✅ IMPLEMENTED | `entityType` field | ✅ |
| Actor attribution | ✅ Required | ✅ IMPLEMENTED | `actorUserId` field | ✅ |

## Core Module: Security & Access Control

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| RBAC capability map | ✅ Required | ✅ IMPLEMENTED | `rbac/capabilities.ts` | 10 tests |
| 5 role types | ✅ Required | ✅ IMPLEMENTED | OWNER, ADMIN, MEMBER, REGULATOR_READONLY, SYSTEM | ✅ |
| 27 action types | ✅ Required | ✅ IMPLEMENTED | `capabilities.ts:11-50` | ✅ |
| Regulator tokens | ✅ Required | ✅ IMPLEMENTED | `regulatorTokenService.ts` | 12 tests |
| Token expiry | ✅ Required | ✅ IMPLEMENTED | Max 30 days | ✅ |
| Token revocation | ✅ Required | ✅ IMPLEMENTED | `revokeToken()` | ✅ |
| Credential encryption | ✅ Required | ✅ IMPLEMENTED | AES-256-GCM | 11 tests |
| Rate limiting | ✅ Required | ✅ IMPLEMENTED | `rateLimit.ts` | 6 tests |

## Core Module: Connectors

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| Event normalization | ✅ Required | ⚠️ MOCK ONLY | `mockConnectorService.ts` | 5 tests |
| Payroll connector | ✅ Required | ⚠️ MOCK ONLY | Fixture-based | Limited |
| Bank connector | ✅ Required | ⚠️ MOCK ONLY | Fixture-based | Limited |
| POS connector | ✅ Required | ⚠️ MOCK ONLY | Fixture-based | Limited |
| Credential storage | ✅ Required | ✅ IMPLEMENTED | `connectorCredentialService.ts` | 3 tests |

## MISSING MODULE: Tax Rules Engine

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| PAYGW calculation | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| GST calculation | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| Super guarantee calculation | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| Rate versioning | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| Plugin system | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| Statute date tracking | ✅ Required | ❌ NOT IMPLEMENTED | — | — |

## MISSING MODULE: Allocation Engine

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| Tax holding allocation | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| Funding calculation | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| One-way account enforcement | ✅ Required | ❌ NOT IMPLEMENTED | — | — |

## MISSING MODULE: Reconciliation Engine

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| Expected vs actual | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| Variance calculation | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| Variance alerts | ✅ Required | ❌ NOT IMPLEMENTED | — | — |
| Reconciliation report | ✅ Required | ❌ NOT IMPLEMENTED | — | — |

## MISSING MODULE: Web UI

| Feature | Spec Requirement | Status | File Location | Test Coverage |
|---------|------------------|--------|---------------|---------------|
| Dashboard | ✅ Required | ❌ NOT WIRED | `_design_extract` only | — |
| Period management UI | ✅ Required | ❌ NOT WIRED | Design exists | — |
| Ledger view | ✅ Required | ❌ NOT WIRED | Design exists | — |
| Evidence download | ✅ Required | ❌ NOT WIRED | Design exists | — |
| Regulator portal UI | ✅ Required | ❌ NOT IMPLEMENTED | API only | — |

---

# 4. SIDE-BY-SIDE COMPARISON

| Authoritative Spec | Current Implementation | Gap Status |
|-------------------|------------------------|------------|
| "Calculates Australian tax obligations" | Entry types exist (PAYGW_WITHHELD, GST_COLLECTED) but NO calculation engine | **CRITICAL GAP** |
| "Enforces designated one-way tax holding accounts" | `isDesignatedTaxAccount` flag exists; partial rules in `ledgerService.ts:99-107` | **PARTIAL** |
| "Maintains immutable ledgers" | Append-only `LedgerEntry` table, no UPDATE/DELETE | **COMPLIANT** |
| "Period snapshots" | `PeriodSnapshot` with `rootHash` and `canonicalManifest` | **COMPLIANT** |
| "Performs reconciliation between expected vs actual balances" | `recomputePeriodBalances()` exists but no reconciliation service | **CRITICAL GAP** |
| "Produces regulator-grade evidence packs" | `EvidenceService` + ZIP storage + CLI verifier | **COMPLIANT** |
| "Plugin-supplied regulatory knowledge" | No plugin system | **CRITICAL GAP** |
| "Rules-as-data" | No rules engine | **CRITICAL GAP** |
| "No hard-coded rates" | No rates exist at all | **COMPLIANT BY ABSENCE** |
| "Multi-tenant web application" | API-only, no webapp wired | **PARTIAL** |
| "Hash-based integrity" | SHA-256 everywhere, audit chain, evidence checksums | **COMPLIANT** |
| "Canonical JSON" | `canonicalJson.ts` with deterministic serialization | **COMPLIANT** |
| "Append-only history" | Ledger and audit logs are append-only | **COMPLIANT** |
| "Tenant isolation" | `organisationId` on all tables, RBAC enforced | **COMPLIANT** |

---

# 5. GAP LIST (PRIORITIZED)

## Critical Gaps (Block Phase 1 – Compliance Core)

| ID | Gap | Module | Impact | Effort Estimate | Priority |
|----|-----|--------|--------|-----------------|----------|
| G1 | **No tax rules engine** | Tax | Cannot calculate PAYGW/GST/Super | 2-3 weeks | P0 |
| G2 | **No allocation engine** | Allocation | Cannot determine tax holding requirements | 1-2 weeks | P0 |
| G3 | **No reconciliation engine** | Reconciliation | Cannot compare expected vs actual | 1-2 weeks | P0 |
| G4 | **No plugin system** | Plugins | Cannot version regulatory knowledge | 2-3 weeks | P0 |

### G1 Detail: Tax Rules Engine

**Current State:** Entry types like `PAYGW_WITHHELD` and `GST_COLLECTED` exist in the schema, but there is no code to calculate these values from gross pay or sales amounts.

**Required Components:**
```
packages/shared/src/tax/
├── types.ts          # TaxRule, TaxBracket, TaxResult interfaces
├── paygwTables.ts    # PAYGW withholding tax tables
├── gstRules.ts       # GST calculation rules (10% rate)
├── superRules.ts     # Superannuation guarantee rules
├── calculator.ts     # Main calculation service
└── index.ts          # Exports
```

**Spec Reference:** "Calculates Australian tax obligations" - ITAA36, ITAA97, GST Act

### G2 Detail: Allocation Engine

**Current State:** The `isDesignatedTaxAccount` flag exists but there's no service to calculate how much should be allocated to tax holding accounts.

**Required Components:**
```
apps/api-gateway/src/services/
├── allocationService.ts       # Allocation calculation
└── allocationService.test.ts  # Tests
```

**Expected Functions:**
- `calculatePaygwAllocation(grossPay: number): number`
- `calculateGstAllocation(salesAmount: number): number`
- `allocateToHolding(periodId: string): AllocationResult`

### G3 Detail: Reconciliation Engine

**Current State:** Balance recompute exists but no comparison against expected (allocated) amounts.

**Required Components:**
```
apps/api-gateway/src/services/
├── reconciliationService.ts       # Reconciliation logic
└── reconciliationService.test.ts  # Tests
```

**Expected Functions:**
- `reconcilePeriod(periodId: string): ReconciliationResult`
- `calculateVariance(expected: number, actual: number): Variance`
- `generateReconciliationReport(periodId: string): Report`

### G4 Detail: Plugin System

**Current State:** No mechanism to load versioned regulatory knowledge.

**Required Components:**
```
packages/plugins/
├── types.ts           # Plugin interface definitions
├── loader.ts          # Plugin loading mechanism
├── registry.ts        # Plugin version registry
└── au-2024/           # Australian 2024-25 tax year plugin
    ├── paygw.json     # PAYGW tax tables
    ├── gst.json       # GST rules
    └── manifest.json  # Plugin metadata
```

## High Priority Gaps

| ID | Gap | Module | Impact | Effort Estimate | Priority |
|----|-----|--------|--------|-----------------|----------|
| G5 | No real connectors | Connectors | Manual data entry only | 3-4 weeks | P1 |
| G6 | No webapp | UI | Unusable for end users | 2-3 weeks | P1 |
| G7 | Tax holding enforcement incomplete | Ledger | Improper withdrawals possible | 1 week | P1 |
| G8 | No backup/restore runbooks | Operations | Recoverability risk | 1 week | P1 |

## Medium Priority Gaps

| ID | Gap | Module | Impact | Effort Estimate | Priority |
|----|-----|--------|--------|-----------------|----------|
| G9 | No HA/failover | Infrastructure | Availability risk | 2 weeks | P2 |
| G10 | No data classification | Privacy | Compliance unclear | 1 week | P2 |
| G11 | Limited observability | Operations | Production monitoring gaps | 2 weeks | P2 |
| G12 | No CI/CD pipeline | DevOps | Manual deployment risk | 1 week | P2 |
| G13 | Mock auth only | Security | Not production-ready | 2 weeks | P2 |

## Low Priority Gaps

| ID | Gap | Module | Impact | Effort Estimate | Priority |
|----|-----|--------|--------|-----------------|----------|
| G14 | Documentation gaps | Docs | Onboarding friction | 1 week | P3 |
| G15 | Comment coverage | Code | Maintenance difficulty | 1 week | P3 |
| G16 | No property-based tests | Testing | Edge case coverage | 1 week | P3 |

---

# 6. PILLAR SCORES DETAILED

## Score Anchor Definitions

| Score | Label | Definition |
|-------|-------|------------|
| 0 | Not Implemented | Feature does not exist |
| 1 | Partial/Broken | Feature exists but incomplete or non-functional |
| 2 | Implemented with Gaps | Feature works but missing key requirements |
| 3 | Compliant Minimum | Meets minimum specification requirements |
| 4 | Production-Ready | Fully implemented with good coverage |
| 5 | Exemplary | Exceeds requirements, best practices |

## Score Summary

| # | Pillar | Score | Status |
|---|--------|-------|--------|
| 1 | Determinism | 4/5 | Production-Ready |
| 2 | Integrity | 5/5 | Exemplary |
| 3 | Auditability | 4/5 | Production-Ready |
| 4 | Security | 4/5 | Production-Ready |
| 5 | Privacy | 3/5 | Compliant Minimum |
| 6 | Availability | 2/5 | Implemented with Gaps |
| 7 | Recoverability | 2/5 | Implemented with Gaps |
| 8 | Tenant Isolation | 4/5 | Production-Ready |
| 9 | Observability | 3/5 | Compliant Minimum |
| 10 | Change Management | 4/5 | Production-Ready |
| 11 | Legal Compliance | 2/5 | Implemented with Gaps |
| 12 | UX-Clarity | 1/5 | Partial/Broken |

**Average Score: 3.2/5**

## Pillar Compliance Matrix

| Pillar | Tests | Artifacts | Documentation | Runtime Verified |
|--------|-------|-----------|---------------|------------------|
| Determinism | ✅ 30 | ✅ Hash outputs | ✅ CRYPTO_CANONICALIZATION.md | ✅ |
| Integrity | ✅ 27 | ✅ Evidence packs | ✅ EVIDENCE_PACKS.md | ✅ |
| Auditability | ✅ 16 | ✅ Audit chain | ✅ Partial | ✅ |
| Security | ✅ 35 | ✅ Encrypted credentials | ✅ THREAT_MODEL.md | ✅ |
| Privacy | ⚠️ Implicit | ❌ | ❌ | ⚠️ |
| Availability | ✅ 7 | ❌ | ⚠️ Basic | ⚠️ |
| Recoverability | ⚠️ Implicit | ❌ | ❌ | ❌ |
| Tenant Isolation | ✅ E2E | ❌ | ⚠️ | ✅ |
| Observability | ⚠️ | ❌ | ✅ OBSERVABILITY.md | ⚠️ |
| Change Management | ✅ | ✅ Git tags | ✅ GIT_WORKFLOW.md | ✅ |
| Legal Compliance | ❌ | ❌ | ⚠️ | ❌ |
| UX-Clarity | ❌ | ⚠️ Design only | ⚠️ | ❌ |

---

# 7. MOCKED PROTOTYPE DESIGN

## Current Mock Implementation Assessment

The implementation correctly follows **Mock Boundary Rules**:

### Real (Correctly Implemented)

| Component | Implementation | Location | Status |
|-----------|---------------|----------|--------|
| Periods & sealing | Full implementation | `periodService.ts` | ✅ Production-parity |
| Snapshots | Deterministic hash | `periodService.ts:35-51` | ✅ Production-parity |
| Hashing | SHA-256 + canonical JSON | `hash.ts`, `canonicalJson.ts` | ✅ Production-parity |
| Ledgers | Append-only with rules | `ledgerService.ts` | ✅ Production-parity |
| Evidence pack generation | Full pack with manifest | `evidenceService.ts` | ✅ Production-parity |
| Manifest verification | CLI verifier | `verifier.ts` | ✅ Production-parity |
| Tenant isolation | organisationId scoping | All queries | ✅ Production-parity |
| RBAC | Capability map | `capabilities.ts` | ✅ Production-parity |

### Mocked (Acceptable per Spec)

| Component | Implementation | Location | Status |
|-----------|---------------|----------|--------|
| Bank connector | Fixture-based events | `mockConnectorService.ts` | ✅ Acceptable mock |
| Payroll connector | Fixture-based events | `mockConnectorService.ts` | ✅ Acceptable mock |
| POS connector | Fixture-based events | `mockConnectorService.ts` | ✅ Acceptable mock |
| Authentication | Header-based mock | `auth.ts` | ✅ Acceptable for MVP |

### Missing (Needs Mock or Real)

| Component | Required By Spec | Current State | Action Needed |
|-----------|-----------------|---------------|---------------|
| Tax calculation | ✅ | ❌ Not present | Create mock tables |
| Allocation | ✅ | ❌ Not present | Create mock service |
| Reconciliation | ✅ | ❌ Not present | Create mock service |
| Plugin system | ✅ | ❌ Not present | Create interface |

## Proposed Mock Implementations

### Mock Tax Tables (`packages/shared/src/tax/mockTaxTables.ts`)

```typescript
/**
 * Mock PAYGW Tax Tables (Simplified for Phase 1)
 *
 * Based on ATO Tax Table 2024-25 (simplified brackets)
 * Production should use plugin-loaded versioned tables
 */

export interface TaxBracket {
  minCents: number;
  maxCents: number | null;
  rate: number;        // 0.0 - 1.0
  fixedCents: number;  // Fixed amount to add
}

export interface TaxTable {
  taxType: 'PAYGW' | 'GST';
  effectiveFrom: string;  // ISO date
  effectiveTo: string | null;
  payPeriod: 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY';
  brackets: TaxBracket[];
}

// Simplified weekly PAYGW table (2024-25)
export const MOCK_PAYGW_WEEKLY_2024: TaxTable = {
  taxType: 'PAYGW',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'WEEKLY',
  brackets: [
    { minCents: 0, maxCents: 35900, rate: 0, fixedCents: 0 },
    { minCents: 35900, maxCents: 93200, rate: 0.19, fixedCents: 0 },
    { minCents: 93200, maxCents: 180000, rate: 0.325, fixedCents: 10887 },
    { minCents: 180000, maxCents: 300000, rate: 0.37, fixedCents: 39096 },
    { minCents: 300000, maxCents: null, rate: 0.45, fixedCents: 83496 },
  ],
};

// GST is simple: 10% flat rate
export const MOCK_GST_RATE = 0.10;

// Super guarantee rate
export const MOCK_SUPER_RATE_2024 = 0.115; // 11.5% from July 2024
```

### Mock Tax Calculator (`packages/shared/src/tax/calculator.ts`)

```typescript
/**
 * Tax Calculation Service (Mock for Phase 1)
 */

import { MOCK_PAYGW_WEEKLY_2024, MOCK_GST_RATE, TaxTable } from './mockTaxTables.js';

export interface TaxCalculationResult {
  grossCents: number;
  taxCents: number;
  netCents: number;
  taxType: string;
  tableVersion: string;
}

export function calculatePaygw(
  grossWeeklyCents: number,
  table: TaxTable = MOCK_PAYGW_WEEKLY_2024
): TaxCalculationResult {
  let taxCents = 0;

  for (const bracket of table.brackets) {
    if (grossWeeklyCents >= bracket.minCents) {
      const maxForBracket = bracket.maxCents ?? grossWeeklyCents;
      const taxableInBracket = Math.min(grossWeeklyCents, maxForBracket) - bracket.minCents;

      if (taxableInBracket > 0) {
        taxCents = bracket.fixedCents + Math.round(taxableInBracket * bracket.rate);
      }
    }
  }

  return {
    grossCents: grossWeeklyCents,
    taxCents,
    netCents: grossWeeklyCents - taxCents,
    taxType: 'PAYGW',
    tableVersion: `${table.effectiveFrom}_${table.payPeriod}`,
  };
}

export function calculateGstOnSale(
  saleAmountCents: number,
  isGstInclusive: boolean
): { gstCents: number; netCents: number } {
  if (isGstInclusive) {
    // GST = Amount / 11
    const gstCents = Math.round(saleAmountCents / 11);
    return { gstCents, netCents: saleAmountCents - gstCents };
  } else {
    // GST = Amount * 0.10
    const gstCents = Math.round(saleAmountCents * MOCK_GST_RATE);
    return { gstCents, netCents: saleAmountCents };
  }
}
```

### Mock Allocation Service (`apps/api-gateway/src/services/allocationService.ts`)

```typescript
/**
 * Allocation Service (Mock for Phase 1)
 *
 * Calculates how much should be allocated to tax holding accounts
 */

import type { PrismaClient } from '@prisma/client';
import { calculatePaygw, calculateGstOnSale } from '@clearcompliance/shared';

export interface AllocationResult {
  periodId: string;
  allocations: Array<{
    taxType: 'PAYGW' | 'GST' | 'SUPER';
    expectedCents: number;
    allocatedCents: number;
    varianceCents: number;
  }>;
  totalExpectedCents: number;
  totalAllocatedCents: number;
}

export class AllocationService {
  constructor(private prisma: PrismaClient) {}

  async calculatePeriodAllocations(
    organisationId: string,
    periodId: string
  ): Promise<AllocationResult> {
    // Get all entries for period
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { organisationId, periodId },
    });

    // Calculate expected PAYGW from gross pay entries
    const grossPayEntries = entries.filter(e => e.entryType === 'PAYROLL_GROSS');
    let expectedPaygw = 0;
    for (const entry of grossPayEntries) {
      const result = calculatePaygw(Math.abs(entry.amountCents));
      expectedPaygw += result.taxCents;
    }

    // Calculate expected GST from sales entries
    const salesEntries = entries.filter(e => e.entryType === 'GST_COLLECTED');
    const expectedGst = salesEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // Get actual allocated amounts from tax accounts
    const allocatedPaygw = entries
      .filter(e => e.entryType === 'PAYGW_WITHHELD')
      .reduce((sum, e) => sum + e.amountCents, 0);

    return {
      periodId,
      allocations: [
        {
          taxType: 'PAYGW',
          expectedCents: expectedPaygw,
          allocatedCents: allocatedPaygw,
          varianceCents: allocatedPaygw - expectedPaygw,
        },
        {
          taxType: 'GST',
          expectedCents: expectedGst,
          allocatedCents: expectedGst, // GST is directly recorded
          varianceCents: 0,
        },
      ],
      totalExpectedCents: expectedPaygw + expectedGst,
      totalAllocatedCents: allocatedPaygw + expectedGst,
    };
  }
}
```

---

# 8. EVIDENCE MAPPING

## Compliance Claims and Evidence

| Compliance Claim | Evidence Artifact | Verification Method | Location |
|-----------------|-------------------|---------------------|----------|
| Deterministic snapshots | `period_snapshots.rootHash` | `pnpm evidence:verify` recomputes hash | `PeriodSnapshot` table |
| Append-only ledger | No UPDATE/DELETE on `ledger_entries` | Schema inspection + audit trail | `schema.prisma:149-170` |
| Tamper detection | `audit_logs.currentHash` chain | `auditLogService.verifyChain()` | `AuditLog` table |
| Tenant isolation | `organisationId` on all records | Code review + E2E tests | All queries |
| Time-limited regulator access | `regulator_tokens.expiresAt` | Token validation logic | `regulatorTokenService.ts:144` |
| Credential security | `connector_credentials.encryptedSecret` | AES-256-GCM encryption | `connectorCredentialService.ts` |
| Integer money handling | `amountCents: Int` | Schema + validation | `schema.prisma:156` |
| Idempotent operations | `idempotencyKey` field + dedup | Duplicate request tests | `idempotencyService.ts` |

## Evidence Pack Contents

| File | Purpose | Hash Verified |
|------|---------|---------------|
| `manifest.json` | Pack metadata with file checksums | ✅ Master |
| `period.json` | Period data at lock time | ✅ In manifest |
| `ledger_snapshot.json` | All entries + computed balances | ✅ In manifest |
| `audit_chain.json` | Full audit event history | ✅ In manifest |
| `run_metadata.json` | Generator version, timestamp | ✅ In manifest |

## Evidence Generation Flow

```
Period (OPEN)
    │
    ▼
POST /periods/:id/lock
    │
    ├──▶ Validate period is OPEN
    │
    ├──▶ Create PeriodSnapshot
    │    └──▶ canonicalJson(manifest)
    │    └──▶ rootHash = sha256(canonical)
    │
    ├──▶ Update period status = LOCKED
    │
    └──▶ Return { period, snapshot }

POST /evidence/generate
    │
    ├──▶ Validate period is LOCKED
    │
    ├──▶ Fetch ledger entries
    │
    ├──▶ Compute balances
    │
    ├──▶ Compute rootHash
    │    └──▶ sha256(canonicalJson({periodId, entries, balances}))
    │
    ├──▶ Fetch audit events
    │
    ├──▶ Build manifest with file checksums
    │
    ├──▶ Create ZIP archive
    │
    └──▶ Return pack or store
```

---

# 9. TEST TAXONOMY & COVERAGE

## Test Categories

| Category | Count | Description | Files |
|----------|-------|-------------|-------|
| Unit Tests | 238 | Isolated function/class testing | `*.test.ts` |
| Integration Tests | 21 | E2E API tests | `tests/e2e/*.spec.ts` |
| Property-based Tests | 0 | Randomized input testing | — |
| Determinism Tests | 30 | Hash/canonical JSON tests | `canonicalJson.test.ts`, `hash.test.ts` |
| Tamper-detection Tests | 16 | Audit chain verification | `auditLogService.test.ts` |
| Regression Tests | All | Implicit via test suite | All test files |

## Coverage by Module

| Module | File | Tests | Coverage Level |
|--------|------|-------|----------------|
| Canonical JSON | `canonicalJson.test.ts` | 16 | High |
| Hashing | `hash.test.ts` | 14 | High |
| Audit Log | `auditLogService.test.ts` | 16 | High |
| Ledger | `ledgerService.test.ts` | 16 | High |
| Period | `periodService.test.ts` | 8 | Medium |
| Evidence | `evidenceService.test.ts` | 5 | Medium |
| Evidence Verifier | `verifier.test.ts` | 11 | High |
| Evidence Storage | `evidenceStorageService.test.ts` | 7 | Medium |
| RBAC Capabilities | `capabilities.test.ts` | 10 | High |
| RBAC Authorize | `authorize.test.ts` | 14 | High |
| Encryption | `encryption.test.ts` | 11 | High |
| Config | `loader.test.ts` | 12 | Medium |
| Validators | `common.test.ts`, `enums.test.ts` | 36 | High |
| Idempotency | `idempotencyService.test.ts` | 6 | Medium |
| Idempotency Utils | `idempotency.test.ts` | 13 | High |
| Demo Seed | `demoSeedService.test.ts` | 3 | Low |
| Mock Connector | `mockConnectorService.test.ts` | 5 | Medium |
| Scheduler | `schedulerService.test.ts` | 7 | Medium |
| Rate Limit | `rateLimit.test.ts` | 6 | Medium |
| Regulator Token | `regulatorTokenService.test.ts` | 12 | High |
| Connector Credential | `connectorCredentialService.test.ts` | 3 | Low |
| Money Utils | `money.test.ts` | 7 | Medium |

## E2E Test Coverage

| Test Suite | Tests | Coverage |
|------------|-------|----------|
| Smoke Tests | 7 | Health, periods, accounts, evidence |
| API Tests | 14 | Period lifecycle, regulator tokens, ledger |

## Test Gaps

| Gap | Impact | Recommended Action |
|-----|--------|-------------------|
| No property-based tests | Edge cases may be missed | Add `fast-check` for canonical JSON |
| Low connector credential coverage | 3 tests only | Add encryption round-trip tests |
| No load/stress tests | Performance unknown | Add k6 or artillery tests |
| No chaos testing | Resilience unknown | Add failure injection tests |

---

# 10. STAKEHOLDER ACCEPTANCE TESTS

## Stakeholder: ATO/Regulator

| Acceptance Criterion | Test Method | Status |
|---------------------|-------------|--------|
| Evidence pack verifiable independently | `pnpm evidence:verify` CLI | ✅ PASS |
| Audit trail complete and tamper-evident | `verifyChain()` API | ✅ PASS |
| Time-limited access tokens | Token expiry tests | ✅ PASS |
| Read-only access | Regulator routes have no mutations | ✅ PASS |
| All access logged | Audit events for regulator access | ✅ PASS |

## Stakeholder: Bank/Connector

| Acceptance Criterion | Test Method | Status |
|---------------------|-------------|--------|
| Events ingested without loss | Mock connector tests | ⚠️ MOCK ONLY |
| Duplicate events handled | Idempotency tests | ✅ PASS |
| Credentials securely stored | Encryption tests | ✅ PASS |
| Connection failures don't corrupt data | — | ❌ NOT TESTED |

## Stakeholder: Payroll Provider

| Acceptance Criterion | Test Method | Status |
|---------------------|-------------|--------|
| Gross/PAYGW entries posted correctly | Demo scenario tests | ⚠️ NO CALCULATION |
| Idempotent processing | Duplicate scenario runs | ✅ PASS |
| Period boundary respected | Locked period rejection | ✅ PASS |

## Stakeholder: Business Owner

| Acceptance Criterion | Test Method | Status |
|---------------------|-------------|--------|
| Dashboard shows compliance status | — | ❌ NO UI |
| Can lock periods | API tests | ✅ PASS |
| Can download evidence | API tests | ✅ PASS |
| Intuitive user experience | — | ❌ NO UI |

## Stakeholder: Auditor

| Acceptance Criterion | Test Method | Status |
|---------------------|-------------|--------|
| Hash chain integrity provable | `verifyChain()` tests | ✅ PASS |
| Evidence pack integrity verifiable | CLI verifier tests | ✅ PASS |
| All actions attributed | Actor field tests | ✅ PASS |
| Request correlation available | Request ID tests | ✅ PASS |

---

# 11. THREAT MODEL

## Attacker Goals

| Goal | Risk Level | Current Protection |
|------|------------|-------------------|
| Steal authentication tokens | HIGH | Mock auth only (not production JWT) |
| Extract connector secrets | CRITICAL | AES-256-GCM encryption |
| Break tenant isolation | CRITICAL | organisationId scoping + RBAC |
| Tamper with evidence/audit logs | HIGH | Hash chaining + verification |
| Privilege escalation | HIGH | Capability map enforcement |
| Denial of service | MEDIUM | Rate limiting |

## Threat Matrix

| Threat | Vector | Likelihood | Impact | Mitigation | Test |
|--------|--------|------------|--------|------------|------|
| Token theft | Network sniffing | Medium | Full account access | HTTPS (deploy-time) | — |
| Credential exposure | Database breach | Low | Third-party compromise | AES-256-GCM encryption | `encryption.test.ts` |
| Tenant breakout | Malformed queries | Low | Data breach | All queries org-scoped | E2E tests |
| Evidence tampering | Direct DB access | Low | Audit failure | Hash verification | `verifyChain()` |
| RBAC bypass | API manipulation | Medium | Unauthorized actions | Capability checks | `authorize.test.ts` |
| Rate abuse | Automated requests | Medium | Service degradation | Rate limiting | `rateLimit.test.ts` |
| SQL injection | User input | Low | Data breach | Prisma ORM (parameterized) | — |
| XSS | User input | Low | Session hijack | No UI (API only) | — |

## Security Controls Implementation

| Control | Implementation | File | Tests |
|---------|---------------|------|-------|
| RBAC | Central capability map | `capabilities.ts` | 24 tests |
| Auth middleware | Database role lookup | `auth.ts` | E2E tests |
| Cross-tenant 404 | Return 404 not 403 | `auth.ts:83-86` | E2E tests |
| Credential encryption | AES-256-GCM | `encryption.ts` | 11 tests |
| Token hashing | SHA-256 storage | `regulatorTokenService.ts:69` | 12 tests |
| Rate limiting | Category-based limits | `rateLimit.ts` | 6 tests |
| Audit logging | Hash-chained events | `auditLogService.ts` | 16 tests |
| Request tracing | X-Request-ID header | `requestId.ts` | E2E tests |

## Abuse Cases

| Abuse Case | Protection | Status |
|------------|------------|--------|
| Replay attacks | Idempotency keys | ✅ Covered |
| Timing attacks | Constant-time hash comparison | ⚠️ Not explicitly |
| Enumeration attacks | 404 for cross-tenant | ✅ Covered |
| Brute force tokens | Rate limiting | ✅ Covered |
| Key exposure | Environment variable only | ⚠️ MVP limitation |

## Security Gaps

| Gap | Risk | Mitigation Timeline |
|-----|------|---------------------|
| Mock authentication | HIGH | Replace with JWT post-MVP |
| No KMS integration | MEDIUM | Add AWS KMS post-MVP |
| Single encryption key | MEDIUM | Add key rotation post-MVP |
| No WAF | MEDIUM | Add at deployment |

---

# 12. DATA LINEAGE GRAPH

## Full Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          EXTERNAL SYSTEMS (Mocked)                          │
├─────────────────────────────────────────────────────────────────────────────┤
│    Bank API         │     Payroll API      │      POS API                   │
│    (fixture)        │     (fixture)        │      (fixture)                 │
└─────────┬───────────┴──────────┬───────────┴───────────┬───────────────────┘
          │                      │                       │
          ▼                      ▼                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         MOCK CONNECTOR SERVICE                               │
│    mockConnectorService.ts                                                   │
│    - normalizePayrollEvent()                                                 │
│    - normalizeSalesEvent()                                                   │
│    - normalizeBankEvent()                                                    │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              LEDGER ENGINE                                   │
│                                                                              │
│  ┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐       │
│  │   LedgerEntry    │    │     Account      │    │     Period       │       │
│  │                  │    │                  │    │                  │       │
│  │ - id             │    │ - id             │    │ - id             │       │
│  │ - organisationId │    │ - organisationId │    │ - organisationId │       │
│  │ - accountId ─────┼───▶│ - code           │    │ - status         │       │
│  │ - periodId ──────┼────┼──────────────────┼───▶│ - version        │       │
│  │ - entryType      │    │ - accountType    │    │ - lockedAt       │       │
│  │ - amountCents    │    │ - isDesignated   │    │                  │       │
│  │ - idempotencyKey │    │   TaxAccount     │    │                  │       │
│  │ - postedAt       │    │                  │    │                  │       │
│  └──────────────────┘    └──────────────────┘    └────────┬─────────┘       │
│                                                           │                  │
└───────────────────────────────────────────────────────────┼──────────────────┘
                                                            │
                    ┌───────────────────────────────────────┼───────────────────┐
                    │                                       │                   │
                    ▼                                       ▼                   ▼
┌────────────────────────────┐    ┌────────────────────────────┐    ┌────────────────────────────┐
│       AUDIT LOG            │    │     PERIOD SNAPSHOT        │    │      EVIDENCE PACK         │
│                            │    │                            │    │                            │
│  auditLogService.ts        │    │  periodService.ts          │    │  evidenceService.ts        │
│                            │    │                            │    │                            │
│  - previousHash ◀──────────┼────┼─ Links to prior event     │    │  ┌──────────────────────┐  │
│  - currentHash ────────────┼────┼─▶ Computed from event     │    │  │   manifest.json      │  │
│  - entityType              │    │                            │    │  │   - checksums        │  │
│  - entityId                │    │  - rootHash ◀──────────────┼────┼──│   - metadata         │  │
│  - action                  │    │  - canonicalManifest       │    │  └──────────────────────┘  │
│  - actorUserId             │    │                            │    │  ┌──────────────────────┐  │
│  - requestId               │    │                            │    │  │   period.json        │  │
│                            │    │                            │    │  └──────────────────────┘  │
│                            │    │                            │    │  ┌──────────────────────┐  │
│                            │    │                            │    │  │ ledger_snapshot.json │  │
│                            │    │                            │    │  │   - entries          │  │
│                            │    │                            │    │  │   - balances         │  │
│                            │    │                            │    │  │   - rootHash         │  │
│                            │    │                            │    │  └──────────────────────┘  │
│                            │    │                            │    │  ┌──────────────────────┐  │
│                            │    │                            │    │  │   audit_chain.json   │  │
│                            │    │                            │    │  │   - events[]         │  │
│                            │    │                            │    │  │   - firstHash        │  │
│                            │    │                            │    │  │   - lastHash         │  │
│                            │    │                            │    │  └──────────────────────┘  │
└────────────────────────────┘    └────────────────────────────┘    └────────────────────────────┘
          │                                                                      │
          │                                                                      │
          ▼                                                                      ▼
┌────────────────────────────┐                              ┌────────────────────────────┐
│    CHAIN VERIFICATION      │                              │    EVIDENCE VERIFICATION   │
│                            │                              │                            │
│  verifyChain()             │                              │  pnpm evidence:verify      │
│  GET /audit-logs/verify    │                              │                            │
│                            │                              │  - checkRequiredFiles()    │
│  For each event:           │                              │  - checkFileChecksums()    │
│    recompute hash          │                              │  - checkLedgerRootHash()   │
│    compare to stored       │                              │  - checkAuditChain()       │
│                            │                              │                            │
└────────────────────────────┘                              └────────────────────────────┘
```

## Missing Lineage (Tax Calculation Path)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         NOT IMPLEMENTED                                      │
│                                                                              │
│  Connector     Tax Rules      Allocation       Reconciliation               │
│  Events   ────▶ Engine   ────▶ Engine    ────▶ Engine                       │
│                                                                              │
│  PAYROLL_GROSS  calculatePaygw()  allocateToHolding()  reconcilePeriod()   │
│  SALES_REVENUE  calculateGst()                         compareExpectedActual│
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

# 13. UX AUDIT & USABILITY REVIEW

## Current State

**No production UI exists.** The `_design_extract` directory contains UI designs but they are not wired to the API.

### Design Extract Assessment

| Component | Design Status | API Wiring | Production Ready |
|-----------|--------------|------------|------------------|
| Dashboard | ✅ Designed | ❌ Not wired | ❌ |
| Period List | ✅ Designed | ❌ Not wired | ❌ |
| Period Detail | ✅ Designed | ❌ Not wired | ❌ |
| Ledger View | ✅ Designed | ❌ Not wired | ❌ |
| Account List | ✅ Designed | ❌ Not wired | ❌ |
| Evidence Download | ✅ Designed | ❌ Not wired | ❌ |
| Regulator Portal | ❌ Not designed | ❌ Not wired | ❌ |
| Audit Log View | ⚠️ Partial | ❌ Not wired | ❌ |

### API Error Message Review

| Error Scenario | Response | Clarity Score |
|----------------|----------|---------------|
| Missing auth headers | `Missing auth headers (X-Organisation-Id, X-User-Id)` | 4/5 |
| Invalid period status | `Period is not OPEN` | 5/5 |
| Locked period mutation | `Cannot post to locked period` | 5/5 |
| Invalid amount | `Expected number, received string` (Zod) | 3/5 |
| Rate limit exceeded | `Rate limit exceeded. Try again in X seconds.` | 5/5 |
| Token expired | `Token has expired` | 5/5 |

### Usability Issues Identified in Design

| Issue | Screen | Impact | Recommendation |
|-------|--------|--------|----------------|
| Multiple date formats | Dashboard | Cognitive load | Standardize to "DD MMM YYYY" |
| No error states designed | All | User confusion | Add error message patterns |
| Status indicators small | Period List | Visibility | Increase size and contrast |
| No confirmation dialogs | Lock Period | Accidental actions | Add confirmation for destructive actions |
| No loading states | All | Perceived performance | Add skeleton loaders |

### Screen → Control → Artifact Mapping

| Screen | Control | API Call | Artifact |
|--------|---------|----------|----------|
| Period List | Lock Button | `POST /periods/:id/lock` | `PeriodSnapshot` |
| Period Detail | Evidence Button | `POST /evidence/generate` | Evidence ZIP |
| Regulator Portal | Download Button | `GET /regulator/evidence/:id` | Evidence ZIP |
| Audit Log | Verify Button | `GET /audit-logs/verify` | Verification result |

---

# 14. DOCUMENTATION GOVERNANCE ASSESSMENT

## Documentation Categories

| Category | Required | Present | Quality Score |
|----------|----------|---------|---------------|
| Architecture docs | ✅ | ✅ `ARCHITECTURE.md` | 4/5 |
| Domain model docs | ✅ | ✅ `docs/apgms/*.md` | 4/5 |
| Plugin specifications | ✅ | ❌ MISSING | 0/5 |
| API contracts | ✅ | ✅ `contracts/*.ts` (Zod) | 5/5 |
| Connector contracts | ✅ | ⚠️ Mock only | 2/5 |
| Evidence pack format | ✅ | ✅ `EVIDENCE_PACKS.md` | 4/5 |
| Security docs | ✅ | ✅ `THREAT_MODEL.md` | 4/5 |
| Runbooks | ✅ | ⚠️ Demo only | 2/5 |
| User guides | ✅ | ❌ MISSING | 0/5 |
| Regulator guides | ✅ | ⚠️ Basic | 2/5 |

## Documentation Quality Criteria Assessment

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Accurate | ✅ | Docs match implementation |
| Complete | ⚠️ | Missing plugin specs, user guides |
| Versioned | ✅ | Git-tracked |
| Traceable to code | ✅ | File paths in docs |
| Deterministic where applicable | ✅ | Canonical JSON spec authoritative |
| Plain-language for external | ⚠️ | Technical focus |

## Document Inventory

| Document | Path | Purpose | Last Updated |
|----------|------|---------|--------------|
| `ARCHITECTURE.md` | `docs/` | System architecture | Phase M |
| `CRYPTO_CANONICALIZATION.md` | `docs/` | Hash/canonical spec (authoritative) | Phase M |
| `THREAT_MODEL.md` | `docs/` | Security threats and mitigations | Phase M |
| `OBSERVABILITY.md` | `docs/` | Logging and monitoring | Phase M |
| `MIGRATIONS.md` | `docs/` | Database migration guide | Phase M |
| `GIT_WORKFLOW.md` | `docs/` | Branch and tagging strategy | Phase M |
| `DEMO_GUIDE.md` | `docs/demo/` | Demo walkthrough | Phase P |
| `STRESS_AND_EDGE_CASES.md` | `docs/demo/` | Testing guide | Phase P |
| `VIDEO_RECORDING.md` | `docs/demo/` | Video capture guide | Phase P |
| `DOMAIN_OVERVIEW.md` | `docs/apgms/` | APGMS domain concepts | Phase A |
| `PERIODS_AND_LOCKING.md` | `docs/apgms/` | Period lifecycle | Phase A |
| `LEDGER_INVARIANTS.md` | `docs/apgms/` | Ledger rules | Phase B |
| `EVIDENCE_PACKS.md` | `docs/apgms/` | Evidence format | Phase G |
| `TENANCY_AND_RBAC.md` | `docs/apgms/` | Multi-tenant model | Phase L |
| `REGULATOR_PORTAL.md` | `docs/apgms/` | Regulator access | Phase H |
| `MVP_ROADMAP.md` | `docs/apgms/` | Phase tracking | Current |
| Phase completion docs | `docs/` | Phase summaries | Each phase |

## Missing Documentation

| Document | Priority | Purpose |
|----------|----------|---------|
| `PLUGIN_SPECIFICATION.md` | P0 | Plugin interface and versioning |
| `USER_GUIDE.md` | P1 | End-user documentation |
| `BACKUP_RESTORE_RUNBOOK.md` | P1 | Recovery procedures |
| `DEPLOYMENT_GUIDE.md` | P2 | Production deployment |
| `DATA_CLASSIFICATION.md` | P2 | Data handling rules |
| `INCIDENT_RESPONSE.md` | P2 | Security incident procedures |

**Documentation Quality Score: 3.5/5**

---

# 15. SOURCE CODE COMMENTING ASSESSMENT

## Commenting Standards

| Standard | Requirement | Status |
|----------|-------------|--------|
| File header comments | Module purpose and invariants | ⚠️ Inconsistent |
| Function JSDoc | What, why, inputs, outputs | ⚠️ Partial |
| Complex logic inline | Reasoning explanation | ⚠️ Sparse |
| Security-sensitive | Threat assumptions | ⚠️ Missing |
| Determinism-critical | Ordering/rounding rules | ✅ Good |

## File-by-File Assessment

### Shared Utilities (High Quality)

| File | Header | Functions | Inline | Score |
|------|--------|-----------|--------|-------|
| `canonicalJson.ts` | ✅ Detailed (lines 1-13) | ✅ Good | ✅ Good | 5/5 |
| `hash.ts` | ✅ Good (lines 1-10) | ✅ Good | ⚠️ Sparse | 4/5 |
| `encryption.ts` | ✅ Good (lines 1-8) | ✅ Good | ⚠️ Sparse | 4/5 |

**Example of Good Header (canonicalJson.ts):**
```typescript
/**
 * Canonical JSON Serialization
 *
 * MVP rules (LOCKED):
 * - UTF-8 encoding
 * - Object keys sorted lexicographically
 * - No insignificant whitespace
 * - No NaN/Infinity (throws error)
 * - Dates normalized to ISO-8601 UTC with Z suffix
 * - Arrays preserve order
 *
 * Authoritative spec: docs/security/CRYPTO_CANONICALIZATION.md
 */
```

### Services (Medium Quality)

| File | Header | Functions | Inline | Score |
|------|--------|-----------|--------|-------|
| `ledgerService.ts` | ✅ Good (lines 1-7) | ✅ Detailed (lines 17-34) | ⚠️ Sparse | 4/5 |
| `auditLogService.ts` | ❌ Missing | ✅ Good | ⚠️ Sparse | 3/5 |
| `evidenceService.ts` | ❌ Missing | ⚠️ Minimal | ❌ Missing | 2/5 |
| `periodService.ts` | ❌ Missing | ⚠️ Minimal | ❌ Missing | 2/5 |
| `regulatorTokenService.ts` | ❌ Missing | ✅ Good | ⚠️ Sparse | 3/5 |

### Middleware (Low Quality)

| File | Header | Functions | Inline | Score |
|------|--------|-----------|--------|-------|
| `auth.ts` | ✅ Good (lines 1-12) | ✅ Good | ⚠️ Sparse | 4/5 |
| `rateLimit.ts` | ✅ Good (lines 1-11) | ⚠️ Minimal | ⚠️ Sparse | 3/5 |
| `requestId.ts` | ❌ Missing | ⚠️ Minimal | ❌ Missing | 2/5 |

## Files Requiring Comment Improvements

| File | Gap | Recommended Addition |
|------|-----|---------------------|
| `auditLogService.ts` | No header | Add module purpose and hash chain invariants |
| `evidenceService.ts` | No header, sparse comments | Add pack generation algorithm explanation |
| `periodService.ts` | No header | Add period lifecycle documentation |
| `requestId.ts` | No comments | Add correlation ID purpose |

## Security-Sensitive Code Review

| File | Security Aspect | Comment Status |
|------|-----------------|----------------|
| `encryption.ts` | AES-256-GCM | ✅ Documented |
| `regulatorTokenService.ts` | Token hashing | ⚠️ Algorithm mentioned, not threat model |
| `auth.ts` | Mock vs production | ✅ Documented limitation |

**Comment Quality Score: 3/5**

---

# 16. NAMED OUTPUT ARTIFACTS

## repo-gap-report.md

```markdown
# ClearCompliance Gap Report

**Generated:** 2026-01-31
**Version:** v0.1.15-phase-p
**Auditor:** Lead Systems Architect

## Executive Summary

Phase 1 – Compliance Core is 68% complete. The system correctly implements
compliance infrastructure but lacks compliance calculation logic.

## Critical Gaps (P0)

| ID | Gap | Module | Impact | Effort |
|----|-----|--------|--------|--------|
| G1 | No tax rules engine | Tax | Cannot calculate PAYGW/GST | 2-3 weeks |
| G2 | No allocation engine | Allocation | Cannot determine holdings | 1-2 weeks |
| G3 | No reconciliation engine | Reconciliation | Cannot compare expected/actual | 1-2 weeks |
| G4 | No plugin system | Plugins | Cannot version regulatory data | 2-3 weeks |

## High Priority Gaps (P1)

| ID | Gap | Module | Impact | Effort |
|----|-----|--------|--------|--------|
| G5 | No real connectors | Connectors | Manual data entry only | 3-4 weeks |
| G6 | No webapp | UI | Unusable for users | 2-3 weeks |
| G7 | Tax holding enforcement incomplete | Ledger | Improper withdrawals | 1 week |
| G8 | No backup/restore runbooks | Ops | Recoverability risk | 1 week |

## Compliance Scores

| Category | Score |
|----------|-------|
| Structural Invariants | 92% |
| Security & Access | 85% |
| Auditability | 90% |
| Compliance Logic | 0% |
| **Overall** | **76.1%** |

## Test Coverage

- Total tests: 238
- packages/shared: 131
- apps/api-gateway: 107
- E2E tests: 21

## Pillar Scores

| Pillar | Score |
|--------|-------|
| Determinism | 4/5 |
| Integrity | 5/5 |
| Auditability | 4/5 |
| Security | 4/5 |
| Privacy | 3/5 |
| Availability | 2/5 |
| Recoverability | 2/5 |
| Tenant Isolation | 4/5 |
| Observability | 3/5 |
| Change Management | 4/5 |
| Legal Compliance | 2/5 |
| UX-Clarity | 1/5 |
| **Average** | **3.2/5** |

## Recommendations

1. Implement mock tax tables (Week 1)
2. Create tax calculation service (Week 1-2)
3. Create allocation service (Week 2-3)
4. Create reconciliation service (Week 3-4)
5. Define plugin interface (Week 4)
6. Wire webapp to API (Week 5-6)
```

## wiring-map.json

```json
{
  "version": "1.0",
  "generatedAt": "2026-01-31T00:00:00.000Z",
  "routes": {
    "GET /health": {
      "handler": "server.ts",
      "auth": "none",
      "rateLimit": "skip"
    },
    "GET /api/periods": {
      "handler": "routes/periods.ts",
      "service": "prisma.period.findMany",
      "auth": "requireAuth",
      "validation": {
        "response": "PeriodListResponseSchema"
      }
    },
    "POST /api/periods": {
      "handler": "routes/periods.ts",
      "service": "prisma.period.create",
      "auth": "requireAuth",
      "validation": {
        "request": "CreatePeriodRequestSchema",
        "response": "PeriodResponseSchema"
      }
    },
    "GET /api/periods/:id": {
      "handler": "routes/periods.ts",
      "service": "prisma.period.findFirst",
      "auth": "requireAuth",
      "validation": {
        "response": "PeriodResponseSchema"
      }
    },
    "POST /api/periods/:id/lock": {
      "handler": "routes/periods.ts",
      "service": "PeriodService.createSnapshot",
      "auth": "requireAuth",
      "validation": {
        "response": "PeriodWithSnapshotResponseSchema"
      },
      "sideEffects": ["creates PeriodSnapshot", "updates Period status"]
    },
    "POST /api/periods/:id/reopen": {
      "handler": "routes/periods.ts",
      "service": "prisma.period.update",
      "auth": "requireAuth",
      "validation": {
        "request": "ReopenPeriodRequestSchema",
        "response": "PeriodReopenResponseSchema"
      },
      "sideEffects": ["increments Period version"]
    },
    "POST /api/ledger/entries": {
      "handler": "routes/ledgers.ts",
      "service": "LedgerService.postEntry",
      "auth": "requireAuth",
      "middleware": ["idempotency"],
      "validation": {
        "request": "PostEntryRequestSchema",
        "response": "EntryResponseSchema"
      }
    },
    "GET /api/periods/:periodId/ledger/entries": {
      "handler": "routes/ledgers.ts",
      "service": "LedgerService.listEntries",
      "auth": "requireAuth",
      "validation": {
        "response": "EntryListResponseSchema"
      }
    },
    "POST /api/periods/:periodId/recompute": {
      "handler": "routes/ledgers.ts",
      "service": "LedgerService.recomputePeriodBalances",
      "auth": "requireAuth",
      "validation": {
        "response": "BalanceListResponseSchema"
      }
    },
    "POST /api/evidence/generate": {
      "handler": "routes/evidence.ts",
      "service": "EvidenceService.generateEvidencePack",
      "auth": "requireAuth",
      "validation": {
        "request": "GenerateEvidenceRequestSchema"
      }
    },
    "GET /api/audit-logs": {
      "handler": "routes/audit.ts",
      "service": "AuditLogService.listAuditLogs",
      "auth": "requireAuth"
    },
    "GET /api/audit-logs/verify": {
      "handler": "routes/audit.ts",
      "service": "AuditLogService.verifyChain",
      "auth": "requireAuth"
    },
    "POST /api/regulator/tokens": {
      "handler": "routes/regulatorTokens.ts",
      "service": "RegulatorTokenService.issueToken",
      "auth": "requireAuth + ADMIN",
      "sideEffects": ["creates AuditLog"]
    },
    "GET /api/regulator/tokens": {
      "handler": "routes/regulatorTokens.ts",
      "service": "RegulatorTokenService.listTokens",
      "auth": "requireAuth + ADMIN"
    },
    "DELETE /api/regulator/tokens/:id": {
      "handler": "routes/regulatorTokens.ts",
      "service": "RegulatorTokenService.revokeToken",
      "auth": "requireAuth + ADMIN",
      "sideEffects": ["creates AuditLog"]
    },
    "GET /regulator/evidence/:id": {
      "handler": "routes/regulator.ts",
      "service": "EvidenceStorageService",
      "auth": "regulatorAuth (token-based)",
      "sideEffects": ["records access in AuditLog"]
    }
  },
  "missingWiring": [
    {
      "module": "Tax Calculation",
      "routes": ["POST /api/tax/calculate", "GET /api/tax/tables/:year"],
      "reason": "Tax rules engine not implemented"
    },
    {
      "module": "Allocation",
      "routes": ["POST /api/periods/:id/allocate", "GET /api/periods/:id/allocations"],
      "reason": "Allocation engine not implemented"
    },
    {
      "module": "Reconciliation",
      "routes": ["POST /api/periods/:id/reconcile", "GET /api/periods/:id/reconciliation"],
      "reason": "Reconciliation engine not implemented"
    },
    {
      "module": "Webapp",
      "routes": ["/*"],
      "reason": "UI not wired to API"
    }
  ],
  "middleware": {
    "mockAuthMiddleware": {
      "file": "middleware/auth.ts",
      "appliesTo": "all routes except /health"
    },
    "rateLimitMiddleware": {
      "file": "middleware/rateLimit.ts",
      "appliesTo": "all routes except /health"
    },
    "requestIdMiddleware": {
      "file": "middleware/requestId.ts",
      "appliesTo": "all routes"
    },
    "idempotencyMiddleware": {
      "file": "middleware/idempotency.ts",
      "appliesTo": "POST routes with idempotency"
    }
  }
}
```

## prototype-plan.md

```markdown
# Mock Prototype Completion Plan

## Objective

Complete Phase 1 – Compliance Core by implementing mock versions of missing
compliance engines, enabling end-to-end demonstration of the full compliance flow.

## Timeline: 6-8 Weeks

### Phase 1A: Tax Rules Mock (Week 1-2)

**Goal:** Enable PAYGW and GST calculation from gross amounts.

**Deliverables:**
- `packages/shared/src/tax/types.ts` - Interfaces
- `packages/shared/src/tax/mockTaxTables.ts` - 2024-25 simplified tables
- `packages/shared/src/tax/calculator.ts` - Calculation functions
- `packages/shared/src/tax/index.ts` - Exports
- `apps/api-gateway/src/services/taxCalculationService.ts` - API service
- `apps/api-gateway/src/routes/tax.ts` - API routes
- Tests: 20+ new tests

**API Endpoints:**
- `POST /api/tax/calculate/paygw` - Calculate PAYGW for gross amount
- `POST /api/tax/calculate/gst` - Calculate GST for sale amount
- `GET /api/tax/tables/:year` - Get tax table metadata

### Phase 1B: Allocation Mock (Week 2-3)

**Goal:** Calculate required tax holding allocations.

**Deliverables:**
- `apps/api-gateway/src/services/allocationService.ts`
- `apps/api-gateway/src/services/allocationService.test.ts`
- `apps/api-gateway/src/routes/allocations.ts`
- Tests: 10+ new tests

**API Endpoints:**
- `POST /api/periods/:id/calculate-allocations` - Calculate what should be allocated
- `GET /api/periods/:id/allocations` - Get allocation summary

### Phase 1C: Reconciliation Mock (Week 3-4)

**Goal:** Compare expected (allocated) vs actual (in account).

**Deliverables:**
- `apps/api-gateway/src/services/reconciliationService.ts`
- `apps/api-gateway/src/services/reconciliationService.test.ts`
- `apps/api-gateway/src/routes/reconciliation.ts`
- Tests: 10+ new tests

**API Endpoints:**
- `POST /api/periods/:id/reconcile` - Run reconciliation
- `GET /api/periods/:id/reconciliation` - Get reconciliation report

### Phase 1D: Plugin Interface (Week 4)

**Goal:** Define plugin system for versioned regulatory data.

**Deliverables:**
- `packages/plugins/types.ts` - Plugin interface
- `packages/plugins/loader.ts` - Plugin loading
- `packages/plugins/registry.ts` - Version registry
- `packages/plugins/au-2024/` - Example plugin
- Documentation: `docs/PLUGIN_SPECIFICATION.md`

### Phase 1E: Webapp Wiring (Week 5-6)

**Goal:** Connect `_design_extract` UI to API.

**Deliverables:**
- Move `_design_extract` to `apps/webapp`
- API client setup
- Route wiring for:
  - Dashboard
  - Period list/detail
  - Ledger view
  - Evidence download
- Tests: 10+ E2E tests

## Validation Criteria

Before declaring Phase 1 complete:

1. **All 12 pillars score ≥3/5**
2. **E2E test passes:**
   ```
   Connector event → Tax calculation → Allocation →
   Lock period → Evidence pack → Verify
   ```
3. **Test count: >300 tests passing**
4. **Documentation complete for all modules**

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Tax table accuracy | Mark as "MOCK - NOT FOR PRODUCTION" |
| Scope creep | Mock only, no real connectors |
| Integration issues | Daily integration tests |
```

---

# 17. RECOMMENDATIONS

## Immediate Actions (Week 1-2)

| # | Action | Owner | Deliverable |
|---|--------|-------|-------------|
| 1 | Implement mock tax tables | Backend | `packages/shared/src/tax/` |
| 2 | Create tax calculation service | Backend | `taxCalculationService.ts` |
| 3 | Document plugin interface | Architect | `PLUGIN_SPECIFICATION.md` |
| 4 | Add file header comments | All | Consistent headers on all services |

## Short-Term Actions (Week 3-4)

| # | Action | Owner | Deliverable |
|---|--------|-------|-------------|
| 5 | Create allocation service | Backend | `allocationService.ts` |
| 6 | Create reconciliation service | Backend | `reconciliationService.ts` |
| 7 | Wire webapp to API | Frontend | Connected UI |
| 8 | Create backup/restore runbook | DevOps | `BACKUP_RESTORE_RUNBOOK.md` |

## Medium-Term Actions (Month 2)

| # | Action | Owner | Deliverable |
|---|--------|-------|-------------|
| 9 | Implement real connector (Xero or MYOB) | Backend | Production connector |
| 10 | Add CI/CD pipeline | DevOps | GitHub Actions |
| 11 | Replace mock auth with JWT | Backend | Real authentication |
| 12 | Add observability (metrics, tracing) | DevOps | Prometheus/Jaeger |

## Long-Term Actions (Month 3+)

| # | Action | Owner | Deliverable |
|---|--------|-------|-------------|
| 13 | KMS integration | Security | AWS KMS for keys |
| 14 | Add property-based tests | QA | fast-check tests |
| 15 | Security penetration test | Security | External assessment |
| 16 | SOC2 readiness assessment | Compliance | Gap analysis |

---

# 18. CONVERGENCE ROADMAP

## Current vs Target State

```
CURRENT STATE (76%)                    TARGET STATE (100%)
────────────────────                   ──────────────────────

✅ Periods & Snapshots (5/5)           ✅ No change needed
✅ Ledger Engine (5/5)                 ✅ No change needed
✅ Evidence Packs (5/5)                ✅ No change needed
✅ Audit Logs (5/5)                    ✅ No change needed
✅ RBAC (4/5)                          ✅ No change needed
✅ Tenant Isolation (4/5)              ✅ No change needed
✅ Regulator Tokens (4/5)              ✅ No change needed
✅ Credential Encryption (5/5)         ✅ No change needed
⚠️ Mock Connectors (3/5)       ───▶   ✅ At least 1 real connector
❌ Tax Rules Engine (0/5)      ───▶   ✅ Mock implementation
❌ Allocation Engine (0/5)     ───▶   ✅ Mock implementation
❌ Reconciliation (0/5)        ───▶   ✅ Mock implementation
❌ Plugin System (0/5)         ───▶   ✅ Interface defined
❌ Webapp (0/5)                ───▶   ✅ Wired to API
⚠️ Documentation (3.5/5)       ───▶   ✅ Complete coverage
⚠️ Comments (3/5)              ───▶   ✅ Consistent standards
```

## Timeline to 100%

```
Week 1-2:   Tax rules mock + allocation service
Week 3-4:   Reconciliation service + plugin interface
Week 5-6:   Webapp wiring
Week 7-8:   Documentation + testing + polish

Total: 6-8 weeks to Phase 1 – Compliance Core complete
```

## Milestone Checkpoints

| Milestone | Week | Criteria |
|-----------|------|----------|
| M1: Tax Ready | 2 | calculatePaygw() + calculateGst() working |
| M2: Allocation Ready | 3 | allocateToHolding() working |
| M3: Reconciliation Ready | 4 | reconcilePeriod() working |
| M4: Plugin Interface | 4 | Plugin loader + example plugin |
| M5: UI Connected | 6 | Dashboard + Period list working |
| M6: Phase 1 Complete | 8 | All pillars ≥3/5, E2E passing |

---

# 19. GOLDEN PATH COMMANDS

## Proposed Commands

```bash
# Run full golden path E2E test
pnpm test:e2e:golden-path

# Run determinism replay test
pnpm test:determinism:replay

# Verify evidence pack integrity
pnpm evidence:verify <path-to-pack.zip>

# Run stress tests
./scripts/demo-stress.sh all

# Run edge case tests
./scripts/demo-edgecases.sh
```

## Golden Path Test Specification

### `test:e2e:golden-path`

**Flow:**
1. Seed demo organisation and users
2. Create Q1 2026 period
3. Post payroll events via mock connector
4. Post sales events via mock connector
5. Verify ledger entries created
6. Lock period
7. Verify snapshot has rootHash
8. Generate evidence pack
9. Download evidence pack
10. Run CLI verifier on pack
11. Verify all checks pass

**Expected Output:**
```
✅ Organisation seeded
✅ Period created (status: OPEN)
✅ 6 payroll events processed
✅ 6 sales events processed
✅ 12 ledger entries created
✅ Period locked (version: 1, rootHash: abc123...)
✅ Evidence pack generated
✅ Evidence pack verified (10/10 checks passed)

GOLDEN PATH: PASS
```

### `test:determinism:replay`

**Flow:**
1. Run scenario once, capture rootHash
2. Reset database
3. Run identical scenario
4. Compare rootHash

**Expected Output:**
```
Run 1: rootHash = a1b2c3d4e5f6...
Run 2: rootHash = a1b2c3d4e5f6...

DETERMINISM: VERIFIED (hashes match)
```

### `evidence:verify`

**Flow:**
1. Extract ZIP
2. Parse manifest.json
3. Check all required files present
4. Verify each file checksum
5. Verify ledger rootHash
6. Verify audit chain

**Expected Output:**
```
═══════════════════════════════════════════════════════════
EVIDENCE PACK VERIFICATION REPORT
═══════════════════════════════════════════════════════════

Pack: ./evidence-packs/q1-2026.zip
Verified: 2026-01-31T12:00:00.000Z

──────────────────────────────────────────────────────────
CHECKS
──────────────────────────────────────────────────────────
[PASS] required_files: All 5 required files present
[PASS] manifest_schema: Manifest schema valid
[PASS] checksum_period.json: Checksum valid
[PASS] checksum_ledger_snapshot.json: Checksum valid
[PASS] checksum_audit_chain.json: Checksum valid
[PASS] checksum_run_metadata.json: Checksum valid
[PASS] period_locked: Period locked at 2026-01-31T10:00:00.000Z
[PASS] ledger_root_hash: Ledger rootHash verified
[PASS] audit_chain: Audit chain valid (42 events)

──────────────────────────────────────────────────────────
SUMMARY
──────────────────────────────────────────────────────────
Total: 9
Passed: 9
Failed: 0

═══════════════════════════════════════════════════════════
RESULT: VALID
═══════════════════════════════════════════════════════════
```

---

# APPENDIX A: KEY CODE SAMPLES

## A1. Canonical JSON Implementation

**File:** `packages/shared/src/utils/canonicalJson.ts`

```typescript
/**
 * Canonical JSON Serialization
 *
 * MVP rules (LOCKED):
 * - UTF-8 encoding
 * - Object keys sorted lexicographically
 * - No insignificant whitespace
 * - No NaN/Infinity (throws error)
 * - Dates normalized to ISO-8601 UTC with Z suffix
 * - Arrays preserve order
 *
 * Authoritative spec: docs/security/CRYPTO_CANONICALIZATION.md
 */

export class CanonicalJsonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CanonicalJsonError';
  }
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function canonicalize(value: unknown): unknown {
  if (value === null) return null;
  if (value === undefined) return null;

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new CanonicalJsonError(
        `Cannot canonicalize non-finite number: ${value}`
      );
    }
    return value;
  }

  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value;

  if (value instanceof Date) {
    if (isNaN(value.getTime())) {
      throw new CanonicalJsonError('Cannot canonicalize invalid Date');
    }
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }

  if (typeof value === 'object') {
    const obj: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort();
    for (const key of keys) {
      const val = (value as Record<string, unknown>)[key];
      if (val !== undefined) {
        obj[key] = canonicalize(val);
      }
    }
    return obj;
  }

  return null;
}
```

## A2. Audit Log Hash Chaining

**File:** `apps/api-gateway/src/services/auditLogService.ts`

```typescript
async emitAuditEvent(payload: AuditEventPayload): Promise<void> {
  // Get previous event hash for chaining
  const previousEvent = await this.prisma.auditLog.findFirst({
    where: { organisationId: payload.organisationId },
    orderBy: { createdAt: 'desc' },
    select: { currentHash: true },
  });

  const previousHash = previousEvent?.currentHash ?? null;

  // Compute current event hash (includes requestId for correlation)
  const eventFields = {
    organisationId: payload.organisationId,
    entityType: payload.entityType,
    entityId: payload.entityId,
    action: payload.action,
    actorUserId: payload.actorUserId ?? null,
    requestId: payload.requestId ?? null,
    changes: payload.changes ?? null,
    metadata: payload.metadata ?? null,
    previousHash,
  };

  const currentHash = sha256(canonicalJson(eventFields));

  await this.prisma.auditLog.create({
    data: {
      ...payload,
      previousHash,
      currentHash,
      changes: payload.changes ? JSON.stringify(payload.changes) : null,
      metadata: payload.metadata ? JSON.stringify(payload.metadata) : null,
    },
  });
}
```

## A3. AES-256-GCM Encryption

**File:** `packages/shared/src/utils/encryption.ts`

```typescript
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

export function encryptSecret(plaintext: string, keyHex: string): string {
  if (!plaintext) throw new Error('Plaintext cannot be empty');
  if (!keyHex || keyHex.length !== KEY_LENGTH * 2) {
    throw new Error('Encryption key must be 64-character hex string');
  }

  const key = Buffer.from(keyHex, 'hex');
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([iv, authTag, encrypted]);

  return combined.toString('base64');
}

export function decryptSecret(encryptedBase64: string, keyHex: string): string {
  const key = Buffer.from(keyHex, 'hex');
  const combined = Buffer.from(encryptedBase64, 'base64');

  const iv = combined.subarray(0, IV_LENGTH);
  const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = combined.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}
```

## A4. RBAC Capability Map

**File:** `packages/shared/src/rbac/capabilities.ts`

```typescript
export const Action = {
  PERIOD_CREATE: 'period:create',
  PERIOD_READ: 'period:read',
  PERIOD_LOCK: 'period:lock',
  PERIOD_REOPEN: 'period:reopen',
  PERIOD_DELETE: 'period:delete',
  ACCOUNT_CREATE: 'account:create',
  ACCOUNT_READ: 'account:read',
  ACCOUNT_UPDATE: 'account:update',
  ACCOUNT_DELETE: 'account:delete',
  LEDGER_CREATE: 'ledger:create',
  LEDGER_READ: 'ledger:read',
  CONNECTOR_CREATE: 'connector:create',
  CONNECTOR_READ: 'connector:read',
  CONNECTOR_DELETE: 'connector:delete',
  AUDIT_READ: 'audit:read',
  AUDIT_VERIFY: 'audit:verify',
  EVIDENCE_GENERATE: 'evidence:generate',
  EVIDENCE_READ: 'evidence:read',
  REGULATOR_TOKEN_ISSUE: 'regulator-token:issue',
  REGULATOR_TOKEN_LIST: 'regulator-token:list',
  REGULATOR_TOKEN_REVOKE: 'regulator-token:revoke',
  ORG_USERS_MANAGE: 'org:users:manage',
  ORG_SETTINGS_MANAGE: 'org:settings:manage',
} as const;

export const Role = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
  REGULATOR_READONLY: 'REGULATOR_READONLY',
  SYSTEM: 'SYSTEM',
} as const;

export const CAPABILITY_MAP: Record<Role, Set<Action>> = {
  [Role.OWNER]: new Set([/* all 27 actions */]),
  [Role.ADMIN]: new Set([/* all except PERIOD_DELETE, ORG_* */]),
  [Role.MEMBER]: new Set([
    Action.PERIOD_READ,
    Action.ACCOUNT_READ,
    Action.LEDGER_CREATE,
    Action.LEDGER_READ,
    Action.AUDIT_READ,
    Action.EVIDENCE_READ,
  ]),
  [Role.REGULATOR_READONLY]: new Set([
    Action.EVIDENCE_READ,
    Action.AUDIT_READ,
    Action.PERIOD_READ,
  ]),
  [Role.SYSTEM]: new Set([...Object.values(Action)]),
};
```

---

# APPENDIX B: DATABASE SCHEMA

## Core Tables

```sql
-- Periods
CREATE TABLE periods (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  period_type TEXT NOT NULL,  -- 'QUARTERLY' | 'MONTHLY'
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  status TEXT DEFAULT 'OPEN',  -- 'OPEN' | 'LOCKED'
  version INT DEFAULT 1,
  locked_at TIMESTAMPTZ,
  locked_by_user_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ
);

-- Period Snapshots
CREATE TABLE period_snapshots (
  id TEXT PRIMARY KEY,
  period_id TEXT NOT NULL REFERENCES periods(id),
  root_hash TEXT NOT NULL,
  canonical_manifest TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Accounts
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL,  -- 'OPERATING' | 'TAX_OBLIGATION' | ...
  is_designated_tax_account BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ
);

-- Ledger Entries
CREATE TABLE ledger_entries (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  period_id TEXT NOT NULL REFERENCES periods(id),
  entry_type TEXT NOT NULL,  -- 'PAYROLL_GROSS' | 'PAYGW_WITHHELD' | ...
  amount_cents INT NOT NULL,
  description TEXT,
  metadata TEXT,
  idempotency_key TEXT,
  posted_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ
);

-- Audit Logs (Hash-Chained)
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,  -- 'CREATE' | 'UPDATE' | 'DELETE' | 'ACCESS'
  actor_user_id TEXT,
  request_id TEXT,
  previous_hash TEXT,
  current_hash TEXT NOT NULL,
  changes TEXT,
  metadata TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Regulator Tokens
CREATE TABLE regulator_tokens (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,  -- SHA-256 of plaintext token
  name TEXT NOT NULL,
  issued_by_user_id TEXT NOT NULL,
  issued_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  revoked_by_user_id TEXT,
  last_used_at TIMESTAMPTZ,
  use_count INT DEFAULT 0
);

-- Connector Credentials (Encrypted)
CREATE TABLE connector_credentials (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  name TEXT NOT NULL,
  connector_type TEXT NOT NULL,  -- 'BANK' | 'PAYROLL' | 'POS' | 'INVOICE'
  encrypted_secret TEXT NOT NULL,  -- AES-256-GCM encrypted
  key_version INT DEFAULT 1,
  last_rotated_at TIMESTAMPTZ,
  metadata TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ
);

-- Idempotency Records
CREATE TABLE idempotency_records (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  request_fingerprint TEXT NOT NULL,  -- SHA-256 of request
  endpoint TEXT NOT NULL,
  response_status_code INT NOT NULL,
  response_body_json TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
```

---

# APPENDIX C: API ROUTE MAP

## Public Routes

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/health` | None | Health check |

## Period Routes

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/api/periods` | Required | List periods |
| POST | `/api/periods` | Required | Create period |
| GET | `/api/periods/:id` | Required | Get period |
| POST | `/api/periods/:id/lock` | Required | Lock period |
| POST | `/api/periods/:id/reopen` | Required | Reopen period |

## Ledger Routes

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/api/ledger/entries` | Required + Idempotency | Post entry |
| GET | `/api/periods/:periodId/ledger/entries` | Required | List entries |
| POST | `/api/periods/:periodId/recompute` | Required | Recompute balances |

## Account Routes

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/api/accounts` | Required | List accounts |
| POST | `/api/accounts` | Required | Create account |
| GET | `/api/accounts/:id` | Required | Get account |

## Evidence Routes

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/api/evidence/generate` | Required | Generate pack |

## Audit Routes

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/api/audit-logs` | Required | List logs |
| GET | `/api/audit-logs/verify` | Required | Verify chain |
| GET | `/api/audit-logs/:id` | Required | Get log |

## Regulator Token Routes

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/api/regulator/tokens` | Admin | Issue token |
| GET | `/api/regulator/tokens` | Admin | List tokens |
| DELETE | `/api/regulator/tokens/:id` | Admin | Revoke token |

## Regulator Portal Routes

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/regulator/evidence/:id` | Token | Get evidence |

---

# FINAL VERDICT

## Summary Scores

| Metric | Value |
|--------|-------|
| **Overall Compliance Score** | 76.1% |
| **Pillar Average** | 3.2/5 |
| **Test Count** | 238 |
| **Critical Gaps** | 4 |
| **Estimated Time to Complete** | 6-8 weeks |

## Status by Mock Boundary Rules

| Component | Required State | Actual State | Compliant |
|-----------|---------------|--------------|-----------|
| Periods & sealing | Real | Real | ✅ |
| Snapshots | Real | Real | ✅ |
| Hashing | Real | Real | ✅ |
| Ledgers | Real | Real | ✅ |
| Evidence pack generation | Real | Real | ✅ |
| Manifest verification | Real | Real | ✅ |
| Tenant isolation | Real | Real | ✅ |
| RBAC | Real | Real | ✅ |
| External bank APIs | Mock allowed | Mock | ✅ |
| Payroll APIs | Mock allowed | Mock | ✅ |
| POS APIs | Mock allowed | Mock | ✅ |
| Tax calculation | Real or Mock | **MISSING** | ❌ |
| Allocation | Real or Mock | **MISSING** | ❌ |
| Reconciliation | Real or Mock | **MISSING** | ❌ |

## Final Assessment

**The codebase correctly implements the compliance infrastructure but lacks the compliance calculation logic.**

The foundation is architecturally sound with:
- Deterministic hashing and canonical JSON
- Hash-chained audit logs
- Evidence pack generation and verification
- Multi-tenant isolation
- RBAC authorization

The critical gaps are:
1. No tax rules engine (cannot calculate PAYGW/GST)
2. No allocation engine (cannot determine tax holdings)
3. No reconciliation engine (cannot compare expected vs actual)
4. No plugin system (cannot version regulatory knowledge)

**Recommendation:** Proceed with mock implementations of missing engines to complete Phase 1 – Compliance Core within 6-8 weeks.

---

*End of Comprehensive Audit Report*
