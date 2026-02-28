# Patent Fortress Implementation Plan — Code & Engineering Tasks

**Date:** 2026-02-28
**Source:** [Patent Fortress Analysis](./PATENT_FORTRESS_ANALYSIS.md)
**Classification:** INTERNAL — Engineering Team

---

## 1. Executive Summary

The Patent Fortress Analysis (Section 5, 6, 8, and 10) identifies several engineering and code-level tasks that can be executed independently of external legal engagements (attorney, IP Australia, trademark office). This plan extracts the actionable engineering work into four phases:

- **Phase 1 (Immediate):** Add copyright headers to all 527+ source files; verify and harden desktop code obfuscation; remove Prisma migration files from desktop distribution; add build-time schema protection.
- **Phase 2 (Defensive Publications):** Prepare 6 technical blog posts / articles that establish prior art, preventing competitors from patenting features ClearCompliance has built but chooses not to patent.
- **Phase 3 (Patent Filing Support):** Build an evidence pack standalone verifier tool as a distributable artifact; prepare documentation of the verification pipeline for inclusion in the patent specification.
- **Phase 4 (Trademark & Legal Prep):** Trademark filing checklist; NDA template review against the 20-item trade secret catalogue.

**Total estimated engineering effort:** 3–5 days across all phases.
**Total estimated cost:** $0 (all open-source tooling and internal effort).

---

## 2. Phase 1: Immediate Code Changes (Can Be Done Now)

### 2.1 Add Copyright Headers to All Source Files

**What:** Add a standardised copyright header to every source file in the repository. This establishes clear ownership and supports copyright enforcement under the *Copyright Act 1968* (Cth).

**Header format for TypeScript/TSX files:**
```typescript
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.
```

**Header format for JavaScript files:**
```javascript
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.
```

**Header format for Prisma schema:**
```prisma
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.
```

**Files affected (by area):**

| Area | File Count (approx.) | Glob Pattern |
|---|---|---|
| API Gateway (`apps/api-gateway/src/`) | 213 `.ts` files | `apps/api-gateway/src/**/*.ts` |
| Webapp (`apps/webapp/src/`) | 182 `.ts` / `.tsx` files | `apps/webapp/src/**/*.{ts,tsx}` |
| Packages (`packages/*/src/`) | 128 `.ts` files (excl. `dist/`, `node_modules/`) | `packages/*/src/**/*.ts` |
| Desktop app (`desktop-app/`) | 10 `.js` files (own code, not `node_modules/`) | `desktop-app/main.js`, `desktop-app/preload.js`, `desktop-app/lib/*.js`, `desktop-app/scripts/*.js` |
| Mobile app (`mobile-app/`) | 2 files (own code) | `mobile-app/capacitor.config.ts`, `mobile-app/scripts/build.js` |
| Root config files | 4 files | `commitlint.config.js`, `eslint.config.mjs`, `playwright.config.ts`, `vitest.workspace.ts` |
| Prisma schema | 1 file | `infra/prisma/schema.prisma` |
| **Total** | **~540 files** | |

**Implementation approach:** Write a one-time script (`scripts/add-copyright-headers.sh`) that:
1. Iterates over all `.ts`, `.tsx`, `.js`, `.mjs` files (excluding `node_modules/`, `dist/`, `build/`, `www/`).
2. Checks whether the file already contains `Copyright.*ClearCompliance` (skip if present).
3. Prepends the two-line copyright header, preserving shebangs (`#!/usr/bin/env`) at line 1 if present.
4. Handles the Prisma schema file separately (same `//` comment syntax).

**Ongoing enforcement:** Add an ESLint rule or a pre-commit hook that checks for the copyright header in new files.

**Estimated effort:** 2–3 hours (script + verification + ESLint rule).
**Priority:** P1 (Low risk, high signal for IP protection).
**Source reference:** Section 6.3 (Protection Gap: "No copyright headers in source files"), Section 10 Item 19.

---

### 2.2 Verify and Harden Desktop Code Obfuscation

**What:** The obfuscation script already exists at `desktop-app/scripts/obfuscate.js`. This task verifies it is correctly integrated into the build pipeline and considers hardening.

**Current state:** The script uses `javascript-obfuscator` with safe settings:
- `identifierNamesGenerator: 'hexadecimal'`
- `stringArray: true` with base64 encoding at 0.75 threshold
- `numbersToExpressions: true`
- No `controlFlowFlattening` or `deadCodeInjection` (avoided for stability)

**Items to verify/improve:**

| # | Item | Action | Files Affected |
|---|---|---|---|
| 1 | Confirm `obfuscate.js` runs in the packaging pipeline | Verify it is called in the build/package scripts (or `electron-builder` `afterPack` hook) | `desktop-app/scripts/build.js`, `desktop-app/package.json` |
| 2 | Extend obfuscation to `webapp-dist/` | The webapp JS bundles in `desktop-app/webapp-dist/` are currently not obfuscated. Vite minification provides some protection but not obfuscation. Consider adding `terser` mangle or `javascript-obfuscator` for the webapp bundle. | `desktop-app/scripts/obfuscate.js` |
| 3 | Add ASAR encryption or integrity check | Electron ASAR files are trivially extractable. Consider `asar` integrity hashes in `electron-builder` config (`asarIntegrity`). Note: This does not prevent extraction but adds a tamper-detection layer. | `desktop-app/package.json` (electron-builder config) |
| 4 | Strip source maps from production builds | Verify that no `.map` files are included in the distributed ASAR. | `desktop-app/scripts/build.js`, Vite config |

**Estimated effort:** 2–4 hours (verification + webapp obfuscation + source map check).
**Priority:** P1 (Section 6.3 identifies "No code obfuscation for desktop app" as HIGH risk; script exists but integration must be confirmed).
**Source reference:** Section 6.3 (Protection Gap: "No code obfuscation for desktop app"), Section 10 Item 18.

---

### 2.3 Remove Prisma Migrations from Desktop Distribution

**What:** The Prisma schema and migration files are embedded in the desktop app distribution, revealing the complete data model (34 tenant-scoped models, indexes, relationships). This is classified as TS-10 (HIGH business value) in the trade secret inventory.

**Action:** Modify the desktop build script to:
1. Exclude `infra/prisma/migrations/` from the distributed package.
2. The embedded PostgreSQL uses `prisma migrate deploy` at startup, which only needs the migration files temporarily. Pre-run migrations during the build step and distribute only the Prisma Client (generated `@prisma/client` code), not the raw schema/migrations.
3. Alternatively, bundle migrations as a binary blob that is extracted at runtime and deleted after migration.

**Files affected:**
- `desktop-app/scripts/build.js`
- `desktop-app/main.js` (migration invocation at startup)
- `desktop-app/package.json` (electron-builder `files` patterns)

**Estimated effort:** 3–4 hours.
**Priority:** P2 (MEDIUM risk per Section 6.3).
**Source reference:** Section 6.3 (Protection Gap: "Prisma schema visible in distribution").

---

### 2.4 Add Trade Secret Markers to Critical Source Files

**What:** Add inline comments marking trade secret boundaries in the 20 catalogued trade secrets (Section 6.1). This supports legal claims if the code is ever leaked or stolen.

**Marker format:**
```typescript
// --- BEGIN TRADE SECRET TS-XX: [description] ---
// CONFIDENTIAL - ClearCompliance Pty Ltd
// ...code...
// --- END TRADE SECRET TS-XX ---
```

**High-priority files to mark:**

| Trade Secret ID | File | Description |
|---|---|---|
| TS-01 | `apps/api-gateway/src/plugins/prisma.ts` | Middleware stack ordering |
| TS-02 | `apps/api-gateway/src/services/reconciliationService.ts` | Dual-tolerance thresholds |
| TS-07 | `packages/shared/src/evidence/verifier.ts` | 7-point verification pipeline |
| TS-08 | `packages/shared/src/utils/canonicalJson.ts` | Canonical JSON serialisation |
| TS-09 | `apps/api-gateway/src/services/auditLogService.ts` | Advisory lock key derivation |
| TS-10 | `infra/prisma/schema.prisma` | Complete data model |
| TS-12 | `packages/connectors/src/` (multiple files) | Connector normalisation layers |
| TS-16 | Tax calculation + ingestion services | Real-time tax set-aside logic |

**Estimated effort:** 1–2 hours.
**Priority:** P2 (Supports legal enforcement but low direct technical impact).
**Source reference:** Section 6.1 (Trade Secret Catalogue), Section 6.3 ("No trade secret policy document").

---

## 3. Phase 2: Defensive Publications (Content Preparation)

Each item below is a technical blog post or article that, once published, establishes prior art preventing competitors from patenting the described technique. Per Section 5.5, these should be published **before** the evidence pack provisional patent is filed.

### 3.1 Blog Post: "3-Layer Middleware Stack for Multi-Tenant Financial Data Integrity"

**Topic:** How ClearCompliance layers Prisma middleware for immutability enforcement, soft delete conversion, and tenant isolation, and why ordering matters.

**Outline:**
1. Problem statement: multi-tenant SaaS needs data integrity + tenant isolation + soft delete
2. Solution: ordered Prisma middleware stack (immutability first, then soft delete, then tenant isolation)
3. Why ordering matters: immutability must run before soft delete converts the operation
4. Implementation pattern: `$use()` hook registration order, `AsyncLocalStorage` for tenant context
5. Performance considerations: middleware chain cost per query
6. Code samples (generalised, not ClearCompliance-specific)

**Files for reference (DO NOT publish directly):**
- `apps/api-gateway/src/plugins/prisma.ts` (TS-01)
- `apps/api-gateway/src/middleware/tenantIsolation.ts`

**Estimated effort:** 4–6 hours of writing.
**Priority:** P1 (publish before patent filing).
**Source reference:** Section 5.2, Row 1.

---

### 3.2 Blog Post: "Z-Score Anomaly Detection for Australian Tax Compliance Data"

**Topic:** Applying z-score outlier detection to PAYGW effective rates and GST amounts across compliance periods.

**Outline:**
1. Problem: SMEs need early warning of unusual tax withholding or GST patterns
2. Approach: z-score analysis on per-period metrics (PAYGW rate = totalWithheld / totalGross)
3. Threshold selection: WARNING at z > 2.0, CRITICAL at z > 3.0 (standard statistical thresholds)
4. Minimum data point requirement: 3 periods (and why — z-score needs N >= 3 for meaningful standard deviation)
5. Maximum z-score achievable: sqrt(N-1) with a single outlier (mathematical proof)
6. GST anomaly detection: absolute GST amount deviation
7. Comparison with ML approaches (supervised vs unsupervised) and why z-score is appropriate for SME data volumes
8. Linear regression forecasting complement

**Files for reference:**
- `apps/api-gateway/src/services/aiService.ts` (TS-05)

**Estimated effort:** 3–4 hours of writing.
**Priority:** P1 (prevents Intuit-style patent on this specific domain application).
**Source reference:** Section 5.2, Row 2.

---

### 3.3 Blog Post: "Immutability Enforcement for Financial Ledgers via ORM Middleware"

**Topic:** Using Prisma middleware to enforce append-only semantics on ledger entries and audit logs.

**Outline:**
1. Accounting principle: general ledger immutability (corrections via reversing entries, never mutations)
2. Database-level options: triggers, RLS policies, check constraints
3. ORM-level approach: intercepting operations in middleware, rejecting UPDATE/DELETE/UPSERT on protected models
4. Advantages: enforcement regardless of query origin, clear error messages, no DB-vendor lock-in
5. Testing: verifying that middleware correctly rejects forbidden operations
6. Code pattern (generalised)

**Files for reference:**
- `apps/api-gateway/src/plugins/prisma.ts` (immutability middleware section)

**Estimated effort:** 2–3 hours of writing.
**Priority:** P2 (low novelty, but prevents nuisance patents).
**Source reference:** Section 5.2, Row 3.

---

### 3.4 Blog Post: "Checksummed Plugin Architecture for Multi-Year Tax Calculation Rules"

**Topic:** How to build a plugin system where each jurisdiction/year's tax rules are independently versioned, checksummed, and validated at load time.

**Outline:**
1. Problem: tax rules change annually; need to support historical calculations for audit periods
2. Plugin registry: indexed by jurisdiction + effective date range
3. Per-component checksums: SHA-256 of canonical JSON for rate tables, thresholds, brackets
4. Load-time verification: reject plugins with mismatched checksums
5. Plugin manifest structure: version, jurisdiction, effectiveDateRange, checksums
6. Selection algorithm: find plugin whose date range encompasses the transaction date
7. Testing strategy: snapshot tests for rate tables against ATO published values

**Files for reference:**
- `packages/plugins/src/loader.ts` (TS-13)
- `packages/plugins/src/types.ts`

**Estimated effort:** 3–4 hours of writing.
**Priority:** P2 (low novelty, community value).
**Source reference:** Section 5.2, Row 4.

---

### 3.5 Blog Post / Open Reference: "Deterministic Australian Tax Calculation with Integer Cents Arithmetic"

**Topic:** Faithful implementation of ATO NAT 1004 PAYGW coefficient tables using integer cents to eliminate floating-point rounding errors.

**Outline:**
1. Problem: floating-point arithmetic produces rounding errors in tax calculations
2. ATO formula: `y = ax - b` where coefficients are published in NAT 1004
3. Integer cents approach: all amounts in cents (multiply by 100 at ingestion, divide at display)
4. Exact ATO multipliers: `monthly = weeklyDollars * 13 / 3` (not 4.333...)
5. Coverage: PAYGW, GST (1/11th), Super (11.5%), FBT, PAYGI, FTC, WET, LCT, Medicare Levy
6. Test strategy: golden-file tests against ATO published examples
7. Open reference tables: coefficient data for FY2021–FY2025

**Files for reference:**
- `packages/shared/src/tax/` (multiple calculators)
- `packages/plugins/src/au-2025/index.ts` (rate tables)

**Potential open-source release:** Consider releasing the rate table data (not the plugin loader) as an open npm package `@clearcompliance/ato-rates` or a public JSON dataset.

**Estimated effort:** 4–6 hours (writing + potential open-source package).
**Priority:** P2 (community value; rate data is public anyway).
**Source reference:** Section 5.2, Row 5.

---

### 3.6 Blog Post: "Dual-Tolerance Reconciliation as a Gate for Period Locking"

**Topic:** Using both absolute ($5) and relative (1%) tolerance thresholds as a precondition for locking a compliance period.

**Outline:**
1. Problem: when is a period "reconciled enough" to lock? Single threshold is either too tight or too loose.
2. Dual-tolerance approach: both absolute AND relative thresholds must be satisfied per tax account
3. Absolute tolerance: covers small fixed-amount discrepancies (e.g., rounding)
4. Relative tolerance: covers proportional discrepancies that scale with account size
5. Implementation: compute variance per account, test both conditions, aggregate `{canLock, lockBlockReason}`
6. Optimistic concurrency: `WHERE version = X AND status = 'OPEN'` prevents concurrent lock attempts
7. Atomic snapshot generation: `PeriodSnapshot` with root hash in the same transaction as the lock
8. Why this matters: prevents locking periods with unresolved discrepancies that would compromise evidence pack integrity

**Files for reference:**
- `apps/api-gateway/src/services/reconciliationService.ts` (TS-02)
- `apps/api-gateway/src/services/periodService.ts` (TS-17)

**Estimated effort:** 3–4 hours of writing.
**Priority:** P1 (moderate novelty; most important to establish as prior art before patent filing).
**Source reference:** Section 5.2, Row 6.

---

### 3.7 IP Australia Formal Defensive Publication

**What:** In addition to blog posts, submit a consolidated technical disclosure to IP Australia covering all 6 features above. This becomes part of the searchable prior art base (AusPat) and has stronger evidentiary weight than blog posts alone.

**Action:**
1. Compile the 6 blog post topics into a single formal technical disclosure document (5–10 pages).
2. Submit to IP Australia's Patent Office as a defensive publication. No fee required.
3. Retain proof of submission and the date stamp.

**Estimated effort:** 4–6 hours (consolidation and formatting).
**Priority:** P1 (submit before filing the evidence pack provisional patent).
**Source reference:** Section 5.3 ("IP Australia Defensive Publication"), Section 5.5 step 1.

---

## 4. Phase 3: Patent Filing Support (Engineering Artifacts)

### 4.1 Evidence Pack Standalone Verifier Tool

**What:** Build a standalone, distributable tool that verifies evidence packs without requiring access to the ClearCompliance platform. This is referenced directly in Patent Claim 10 (Section 3):

> *"The multi-point verification pipeline… is executable by a standalone verification tool that accepts the evidence archive and a public verification key as inputs and produces a verification report without requiring network access or authentication credentials for the originating system."*

**Current state:** The verifier exists at `packages/shared/src/evidence/verifier.ts` with a CLI at `packages/shared/src/evidence/cli.ts`. However, it is embedded within the `@clearcompliance/shared` package and requires the full monorepo build to execute.

**Action items:**

| # | Task | Description | Files Affected |
|---|---|---|---|
| 1 | Create standalone package | Extract `verifier.ts`, `cli.ts`, `types.ts`, `canonicalJson.ts`, `hash.ts`, `signing.ts` into a self-contained directory `tools/evidence-verifier/` | New directory: `tools/evidence-verifier/` |
| 2 | Add `package.json` | Minimal dependencies: only `@noble/ed25519` (or built-in Node crypto) and `adm-zip`. No Prisma, no Fastify. | `tools/evidence-verifier/package.json` |
| 3 | Build as single executable | Use `pkg` or `esbuild --bundle` to produce a single binary (or single JS file) that can run on Node.js without installation. | `tools/evidence-verifier/build.js` |
| 4 | Add comprehensive help/usage | `--help` flag, usage examples, exit codes (0=valid, 1=invalid, 2=error). | `tools/evidence-verifier/src/cli.ts` |
| 5 | Add JSON + human-readable output | Machine-readable JSON for automated pipelines; coloured human-readable output for manual review. | `tools/evidence-verifier/src/cli.ts` |
| 6 | Test with real evidence packs | Generate evidence packs from the platform, verify with the standalone tool. Ensure round-trip works. | `tools/evidence-verifier/src/__tests__/` |
| 7 | Create distribution README | Instructions for regulatory auditors: how to obtain, run, and interpret the verification report. | `tools/evidence-verifier/README.md` |

**Why this matters for patent filing:** The standalone verifier is Claim 10's concrete embodiment. Having a distributable artifact strengthens the patent application because it demonstrates the "portable, independently verifiable" aspect is actually implemented, not just theoretically described.

**Post-patent potential:** After the provisional patent is filed, this tool can be open-sourced (per Section 6.4 recommendation). Open-sourcing the verifier builds community trust and encourages regulatory adoption without revealing core business logic (the *generator* is the protected trade secret; the *verifier* is the patented method).

**Estimated effort:** 1–2 days.
**Priority:** P0 (directly supports the core patent claim; should be completed before provisional filing).
**Source reference:** Section 3 Claim 10, Section 6.4.

---

### 4.2 Verification Pipeline Documentation for Patent Specification

**What:** Prepare detailed technical documentation of the 7-point verification pipeline, formatted for inclusion in the patent specification. The patent attorney needs this as input.

**The 7 verification points (from the code and patent claims):**

| Point | Verification Step | Implementation File |
|---|---|---|
| 1 | File presence: all required component files exist in the archive | `packages/shared/src/evidence/verifier.ts` |
| 2 | Manifest schema: manifest JSON validates against the defined schema | `packages/shared/src/evidence/verifier.ts` |
| 3 | File checksums: independently computed SHA-256 of each file matches manifest | `packages/shared/src/evidence/verifier.ts` |
| 4 | Period lock status: the period referenced in the archive is LOCKED | `packages/shared/src/evidence/verifier.ts` |
| 5 | Ledger root hash: recomputed from canonical JSON of entries + balances matches manifest | `packages/shared/src/evidence/verifier.ts` |
| 6 | Audit chain: each hash recomputed from payload + preceding hash matches stored hash | `packages/shared/src/evidence/verifier.ts` |
| 7 | Ed25519 signature: signature over manifest verified with public key | `packages/shared/src/evidence/verifier.ts` |

**Deliverables:**
1. Flowchart diagram (draw.io or Mermaid) of the verification pipeline
2. Pseudocode for each verification step (language-neutral, suitable for patent specification)
3. Input/output specification: what the verifier takes in, what it produces
4. Error taxonomy: all possible failure modes and their meanings
5. Test vector document: a known-good evidence pack with expected verification results

**Estimated effort:** 4–6 hours.
**Priority:** P0 (attorney needs this for the provisional patent filing).
**Source reference:** Section 3 (all 20 claims), Section 8.4 (Month 0–3 milestone: attorney engagement).

---

### 4.3 Hash Chain Serialisation Documentation

**What:** Document the advisory lock-based hash chain serialisation mechanism for the audit subsystem. This supports Patent Claim 3 (audit trail method) and Claim 6 (PostgreSQL advisory lock implementation).

**Deliverables:**
1. Sequence diagram showing concurrent write serialisation via `pg_advisory_xact_lock`
2. Proof of correctness: why advisory lock prevents hash chain forks
3. Lock key derivation: `hashtext(organisationId)` as the lock key
4. Performance characteristics: lock contention under concurrent writes (reference soak test data from v1.8.1)

**Files for reference:**
- `apps/api-gateway/src/services/auditLogService.ts` (TS-09)

**Estimated effort:** 2–3 hours.
**Priority:** P1 (supports patent Claims 3 and 6).
**Source reference:** Section 3 Claims 3, 6.

---

### 4.4 Evidence Pack Generation Architecture Documentation

**What:** Document the complete evidence pack generation flow from "user clicks Generate" to "ZIP file is produced", covering all intermediate steps referenced in Patent Claim 1.

**Deliverables:**
1. Architecture diagram showing all components involved in generation
2. Data flow: period metadata retrieval → ledger snapshot → audit chain extraction → file assembly → checksum computation → manifest construction → Ed25519 signing → archive packaging
3. Canonical JSON specification: exact rules for deterministic serialisation (lexicographic keys, no whitespace, nesting behaviour)
4. Reconciliation gate: how the system verifies period is eligible for evidence generation
5. Idempotency: what happens if generation is triggered twice for the same period

**Files for reference:**
- `apps/api-gateway/src/services/` (evidence-related services)
- `packages/shared/src/evidence/`
- `packages/shared/src/utils/canonicalJson.ts`
- `packages/shared/src/utils/hash.ts`
- `packages/shared/src/utils/signing.ts`

**Estimated effort:** 4–6 hours.
**Priority:** P0 (core patent specification content).
**Source reference:** Section 3 Claim 1 (all steps a through i).

---

## 5. Phase 4: Trademark & Legal Prep

### 5.1 Trademark Filing Checklist for "ClearCompliance"

**What:** File an Australian trademark for "ClearCompliance" with IP Australia. Per Section 10 Item 17, estimated cost is AU$330 (1 class) or AU$550 (2 classes).

**Engineering tasks (pre-filing):**

| # | Task | Description | Priority |
|---|---|---|---|
| 1 | Confirm brand name usage | Verify "ClearCompliance" appears consistently across the codebase, UI, and documentation (no variations like "Clear Compliance" or "clearcompliance") | P2 |
| 2 | Collect brand assets | Assemble logo files (SVG, PNG), colour codes, typography for the trademark application. Check `apps/webapp/public/` and `desktop-app/` for icon files. | P2 |
| 3 | Identify Nice classes | Class 9 (computer software) and Class 42 (SaaS, software as a service) are the most relevant | P2 |
| 4 | Prior art search | Search IP Australia's ATMOSS database and `trademarks.ipaustralia.gov.au` for existing "ClearCompliance" or confusingly similar marks | P2 |
| 5 | Prepare specimens of use | Screenshots of the webapp showing the "ClearCompliance" brand in use. Desktop splash screen. Marketing materials. | P3 |

**Non-engineering actions (legal):**
- File via IP Australia's TM Headstart service (preliminary search + filing) or directly
- Consider engaging a trademark attorney ($500–$1,000) for the application if the prior art search reveals potential conflicts

**Estimated effort:** 2–3 hours (engineering tasks only).
**Priority:** P2 (Section 10 Item 17, MEDIUM priority).
**Source reference:** Section 10 Item 17.

---

### 5.2 NDA Template Review Against Trade Secret Catalogue

**What:** The NDA template at `docs/legal/NDA_TEMPLATE.md` must specifically cover the 20 trade secrets catalogued in Section 6.1 of the Patent Fortress Analysis.

**Engineering tasks:**

| # | Task | Description | Priority |
|---|---|---|---|
| 1 | Cross-reference NDA with TS-01 through TS-20 | Read the NDA template and verify it covers: source code, algorithms, data models, business logic, architectural decisions, prompt engineering, integration specifications, test suites | P2 |
| 2 | Add a Schedule of Confidential Information | The NDA should reference an appendix listing specific categories of trade secrets (not the actual secrets themselves). Create a template schedule that can be customised per NDA. | P2 |
| 3 | Verify non-compete / non-solicitation clauses | For future employees/contractors in the tax compliance software space, the NDA should include appropriate non-compete terms (subject to Australian employment law limitations). | P3 |
| 4 | Add trade secret marking requirements | The NDA should require that confidential information be marked as such. This aligns with the TS-XX markers proposed in Phase 1 Section 2.4. | P2 |

**Non-engineering actions (legal):**
- Have an attorney review the NDA template ($500–$1,000) before it is first used
- Per Section 6.3, this should be completed before onboarding the first employee or contractor

**Estimated effort:** 2–3 hours (engineering/document review tasks only).
**Priority:** P2 (MEDIUM risk, needed before first hire).
**Source reference:** Section 6.3 ("No employee/contractor NDA template"), Section 10 Item 20.

---

## 6. Priority Summary

| ID | Task | Phase | Priority | Effort | Depends On |
|---|---|---|---|---|---|
| 4.1 | Standalone evidence verifier tool | 3 | **P0** | 1–2 days | None |
| 4.2 | Verification pipeline documentation | 3 | **P0** | 4–6 hours | None |
| 4.4 | Evidence pack generation documentation | 3 | **P0** | 4–6 hours | None |
| 2.1 | Copyright headers on all source files | 1 | **P1** | 2–3 hours | None |
| 2.2 | Desktop obfuscation verification | 1 | **P1** | 2–4 hours | None |
| 3.1 | Blog: 3-layer middleware stack | 2 | **P1** | 4–6 hours | None |
| 3.2 | Blog: Z-score anomaly detection | 2 | **P1** | 3–4 hours | None |
| 3.6 | Blog: Dual-tolerance reconciliation | 2 | **P1** | 3–4 hours | None |
| 3.7 | IP Australia formal defensive publication | 2 | **P1** | 4–6 hours | 3.1–3.6 |
| 4.3 | Hash chain serialisation documentation | 3 | **P1** | 2–3 hours | None |
| 2.3 | Remove Prisma migrations from desktop dist | 1 | **P2** | 3–4 hours | None |
| 2.4 | Trade secret markers in source files | 1 | **P2** | 1–2 hours | None |
| 3.3 | Blog: Immutability via ORM middleware | 2 | **P2** | 2–3 hours | None |
| 3.4 | Blog: Checksummed plugin architecture | 2 | **P2** | 3–4 hours | None |
| 3.5 | Blog: Deterministic tax calculation | 2 | **P2** | 4–6 hours | None |
| 5.1 | Trademark filing checklist | 4 | **P2** | 2–3 hours | None |
| 5.2 | NDA template review | 4 | **P2** | 2–3 hours | None |

**Critical path for patent filing (Month 0 = March 2026):**
1. Complete P0 items (verifier tool + documentation) — Week 1–2
2. Complete P1 defensive publications — Week 2–4
3. Submit IP Australia defensive publication — Week 4
4. Engage patent attorney with completed engineering artifacts — Week 4
5. File AU Provisional #1 (Evidence Pack System) — Week 5–8

---

## 7. Files Reference Index

All file paths mentioned in this plan, for quick reference:

| Category | File Path |
|---|---|
| Middleware stack (TS-01) | `apps/api-gateway/src/plugins/prisma.ts` |
| Reconciliation (TS-02) | `apps/api-gateway/src/services/reconciliationService.ts` |
| Payment routing (TS-03) | `apps/api-gateway/src/services/atoPaymentRoutingService.ts` |
| Outbound payments (TS-04, TS-06) | `apps/api-gateway/src/services/outboundPaymentService.ts` |
| AI / anomaly (TS-05, TS-19) | `apps/api-gateway/src/services/aiService.ts` |
| Evidence verifier (TS-07) | `packages/shared/src/evidence/verifier.ts` |
| Evidence CLI | `packages/shared/src/evidence/cli.ts` |
| Evidence types | `packages/shared/src/evidence/types.ts` |
| Canonical JSON (TS-08) | `packages/shared/src/utils/canonicalJson.ts` |
| Hash utils | `packages/shared/src/utils/hash.ts` |
| Signing utils | `packages/shared/src/utils/signing.ts` |
| Audit log (TS-09) | `apps/api-gateway/src/services/auditLogService.ts` |
| Prisma schema (TS-10) | `infra/prisma/schema.prisma` |
| BAS service (TS-11) | `apps/api-gateway/src/services/basService.ts` |
| Connectors (TS-12) | `packages/connectors/src/` |
| Plugin loader (TS-13) | `packages/plugins/src/loader.ts` |
| Plugin types | `packages/plugins/src/types.ts` |
| Period service (TS-17) | `apps/api-gateway/src/services/periodService.ts` |
| Desktop main | `desktop-app/main.js` |
| Desktop obfuscation | `desktop-app/scripts/obfuscate.js` |
| Desktop build | `desktop-app/scripts/build.js` |
| NDA template | `docs/legal/NDA_TEMPLATE.md` |
| Patent Fortress (source) | `docs/legal/PATENT_FORTRESS_ANALYSIS.md` |
