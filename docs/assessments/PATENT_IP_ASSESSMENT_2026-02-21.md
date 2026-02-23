# Patent & IP Assessment — ClearCompliance

> **Date:** 2026-02-21
> **Scope:** Full codebase technical audit (416 source files, 167 HTTP endpoints, 2,213+ tests)
> **Purpose:** Identify patentable innovations and recommend IP protection strategy

---

## Executive Summary

After a thorough technical audit of the ClearCompliance codebase, 8 candidate implementations were assessed for patent novelty. **One feature has meaningful patent potential; two others have narrow defensibility; the remaining five rely on well-known techniques with extensive prior art.**

The strongest IP asset is not any single feature — it's the **integrated system architecture** that combines these components into a unified compliance platform. This favours trade secret and copyright protection over patents.

---

## Feature-by-Feature Assessment

### 1. Hash-Chain + Ed25519 Evidence Pack System — MEDIUM NOVELTY (Best Candidate)

**Implementing Files:**
- `packages/shared/src/evidence/verifier.ts`
- `packages/shared/src/evidence/types.ts`
- `apps/api-gateway/src/services/evidenceService.ts`
- `apps/api-gateway/src/services/auditLogService.ts`
- `packages/shared/src/utils/canonicalJson.ts`

**What it does:** When a period locks, the system generates a cryptographically sealed, portable evidence archive containing:
- SHA-256 hash-chained audit trail (serialized per-org via Postgres advisory locks)
- Merkle-style ledger root hash over all entries and balances
- Per-file manifest with independent SHA-256 checksums
- Ed25519 digital signature over the manifest
- 7-point standalone verification (`verifier.ts`)

**Technical Architecture:**

1. **Audit Hash Chain** (`auditLogService.ts`): Every audit event computes `currentHash = sha256(canonicalJson(eventFields + previousHash))`. Uses PostgreSQL advisory locks (`pg_advisory_xact_lock(hashtext(organisationId))`) to serialize concurrent writes per tenant, preventing hash collisions.

2. **Ledger Root Hash** (`evidenceService.ts`): `rootHash = sha256(canonicalJson({periodId, entries, balances}))`. Canonical JSON serialization with lexicographically sorted keys ensures determinism regardless of runtime or key insertion order.

3. **Manifest with Per-File SHA-256 Checksums**: Each of the five pack files (period.json, ledger_snapshot.json, audit_chain.json, run_metadata.json, README.txt) has its SHA-256 checksum stored in manifest.json.

4. **Ed25519 Signature**: The manifest (minus the signature field) is hashed and signed with an Ed25519 private key. Verification runs 7 checks: required files present, manifest schema, per-file checksums, period locked status, ledger root hash recomputation, audit chain continuity, and Ed25519 signature.

**Why it matters for IP:** The individual cryptographic techniques are well-known. However, the **specific composition** — a portable, self-verifying compliance archive designed for ATO statutory retention under the Tax Administration Act 1953 — is unlikely to have an exact prior art match. The "evidence pack as a unit of regulatory proof" concept, with its 7-point verification pipeline and canonical JSON determinism guarantees, is the most defensible inventive step.

**Recommendation:** This is the only feature worth pursuing for a provisional patent filing. A patent search in IPC class G06Q 40/00 (financial computing) should be conducted. File as a **method patent**: "Method for generating cryptographically verifiable statutory tax compliance records comprising hash-chained audit events, ledger root hashes, and digitally signed manifests packaged as a portable verification unit."

**Estimated strength:** Defensible in the Australian tax compliance domain. Broader claims would face prior art from blockchain audit systems (Hyperledger), certificate transparency logs, and financial audit trail patents.

---

### 2. Event-Driven ATO Payment Automation with Trust Holds — LOW-MEDIUM NOVELTY

**Implementing Files:**
- `apps/api-gateway/src/services/outboundPaymentService.ts`
- `apps/api-gateway/src/services/trustSubLedgerService.ts`
- `apps/api-gateway/src/services/atoPaymentRoutingService.ts`

**What it does:** BAS lodgment triggers a 9-step payment pipeline:

1. Double-payment prevention via `(organisationId, basReturnId)` check
2. Idempotency key: `sha256("outbound_payment_${organisationId}_${basReturnId}")`
3. Payment timing strategy: `IMMEDIATE` or `DUE_DATE` (2 business days before ATO due date)
4. Trust sub-ledger balance check: `{sufficient, availableCents, shortfallCents}`
5. Trust hold placement (72-hour expiry)
6. ATO payment route resolution: PayTo -> BPAY -> NPP -> EFT
7. Velocity check via `PaymentGateway.checkVelocity()`
8. Gateway submission with `idempotencyKey` and `correlationId`
9. Settlement confirmation: release holds, update BAS to PAID, emit event

Retry: exponential backoff `[5min, 20min, 80min]`, max 3 retries. All state transitions recorded as `PaymentEvent` records.

**Why it matters:** The domain-specific composition (BAS lodgment as trigger, trust sub-ledger holds, ATO-specific multi-method routing) is novel in the Australian tax payment space. However, fintech payment orchestration patents are extremely dense — Visa, Mastercard, Stripe, and others hold thousands of patents on payment state machines, idempotency, and retry logic.

**Recommendation:** **Do not file a standalone patent.** The freedom-to-operate risk is high given fintech patent density. Protect as part of the broader system architecture or as a trade secret. Narrowest defensible claim: "System for automated tax authority payment triggered by compliance lodgment events with trust account hold semantics."

---

### 3. Reconciliation-Gated Period Locking — LOW-MEDIUM NOVELTY

**Implementing Files:**
- `apps/api-gateway/src/services/reconciliationService.ts`
- `apps/api-gateway/src/services/periodService.ts`

**What it does:** Two-phase process with a formal reconciliation gate:

**Phase 1 — Reconciliation:** Computes `varianceCents = actualBalance - expectedAllocation` per tax type. Two-threshold tolerance: absolute ($5 rounding noise) AND relative (1% variance). Returns `{ canLock, lockBlockReason }`.

**Phase 2 — Atomic Lock:** Opens Prisma `$transaction`, creates immutable `PeriodSnapshot` with root hash, executes `updateMany` with `WHERE version = period.version AND status = 'OPEN'` for true optimistic concurrency. `count === 0` means concurrent modification (409 VersionConflictError).

FSM via `VALID_TRANSITIONS: Map<PeriodStatus, Set<PeriodStatus>>` — `ARCHIVED` is terminal.

**Why it matters:** More sophisticated than typical ERP period-close workflows. The integrated reconciliation-as-prerequisite with dual-tolerance thresholds + atomic snapshot in the same transaction is defensible as an applied method.

**Recommendation:** Narrow patent scope at best. Could be included as a dependent claim in the evidence pack patent.

---

### 4. Plugin Architecture with SHA-256 Checksums — LOW NOVELTY

**Implementing Files:**
- `packages/plugins/src/loader.ts`
- `packages/plugins/src/types.ts`
- `packages/plugins/src/au-2024/index.ts` (representative)

Each plugin (`au-2021` through `au-2025`) contains a `PluginManifest` with semver, jurisdiction, effective date range, and per-component checksums. `PluginLoader.register()` computes `sha256(canonicalJson(payload))` for each data component independently at registration time. `getEffective(jurisdiction, date)` resolves the correct plugin automatically.

**Prior art:** npm integrity fields, Java JAR signing. Domain application of well-understood patterns.

---

### 5. Deterministic Tax Calculation Engine — VERY LOW NOVELTY

**Implementing Files:**
- `packages/shared/src/tax/paygwCalculator.ts`
- `apps/api-gateway/src/services/taxCalculationService.ts`

Faithful implementation of ATO NAT 1004 coefficient formula (`y = ax - b`) with integer cents arithmetic, exact ATO multipliers (`monthly = weeklyDollars * 13 / 3`), and coefficient index audit trails. 10 tax type dispatchers via plugin system.

**Prior art:** MYOB, Xero, and all payroll vendors have implemented this formula for decades.

---

### 6. 3-Layer Tenant Isolation — LOW NOVELTY

**Implementing Files:**
- `apps/api-gateway/src/middleware/tenantIsolation.ts`
- `apps/api-gateway/src/plugins/prisma.ts`
- `apps/api-gateway/src/middleware/auth.ts`

JWT auth -> AsyncLocalStorage context -> Prisma query middleware (32 tenant-scoped models, default-deny, cross-tenant write rejection). Middleware ordering: Immutability -> Soft Delete -> Tenant Isolation.

**Prior art:** Row-level security, Hibernate filters, Sequelize scopes, Prisma blog posts on ALS + middleware.

---

### 7. AI Anomaly Detection on Compliance Data — LOW NOVELTY

**Implementing Files:**
- `apps/api-gateway/src/services/aiService.ts`

Z-score analysis on effective PAYGW rate (`totalPaygwWithheld / totalPayrollGross`) and GST amounts across historical periods. Linear regression BAS forecasting. Anomalies persisted to `AiAnomalyAlert` with evidence JSON.

**Prior art:** Textbook statistical technique. Academic literature on financial fraud detection (Benford's Law, ratio analysis). QuickBooks anomaly detection, ONESOURCE analytics.

---

### 8. Immutability Enforcement via Prisma Middleware — VERY LOW NOVELTY

**Implementing Files:**
- `apps/api-gateway/src/plugins/prisma.ts`
- `apps/api-gateway/src/middleware/softDelete.ts`

`IMMUTABLE_MODELS = ['LedgerEntry', 'AuditLog']` — blocks update/updateMany/delete/deleteMany/upsert at ORM layer before DB round-trip. Soft delete converts hard deletes on Account/Obligation/Alert/Incident.

**Prior art:** Append-only ledger enforcement is a foundational accounting principle. Prisma middleware immutability patterns are published in official documentation.

---

## Summary Table

| # | Feature | Novelty | Patentability |
|---|---------|---------|---------------|
| 1 | Hash-chain + Ed25519 evidence pack | **Medium** | Method patent possible for regulatory evidence pack composition |
| 2 | 3-layer tenant isolation | Low | Unlikely patentable — established patterns |
| 3 | Reconciliation-gated period locking | Low-Medium | Narrow scope as dependent claim |
| 4 | Plugin architecture with checksums | Low | Ample prior art |
| 5 | Deterministic tax calculation engine | Very Low | Published ATO formula — no inventive step |
| 6 | Event-driven payment with trust holds | Low-Medium | Dense fintech prior art; freedom-to-operate risk |
| 7 | AI anomaly detection | Low | Textbook technique applied to domain |
| 8 | Immutability middleware | Very Low | Published Prisma pattern |

---

## IP Strategy Recommendations

### 1. File a Provisional Patent on the Evidence Pack System

**Timeline:** Within 12 months of first public disclosure. Since ClearCompliance is a prototype with no public deployment yet, the clock hasn't started.

**Scope:** Method and system for generating cryptographically verifiable tax compliance evidence packs.

**Estimated cost:** AU$3,000-5,000 for a provisional filing. Full utility patent prosecution: AU$15,000-25,000.

**Claims structure:**
- Independent claim: Complete evidence pack generation method (hash chain + root hash + manifest + Ed25519 + portable archive)
- Dependent claims: Per-org advisory lock serialization, reconciliation gate as precondition, canonical JSON determinism, 7-point verification pipeline

### 2. Rely on Trade Secret Protection for the Rest

The integrated architecture is better protected as a trade secret than as a patent (which requires public disclosure). Key trade secrets:

- Middleware stack ordering (immutability -> soft delete -> tenant isolation)
- Reconciliation tolerance algorithm and threshold tuning
- ATO payment routing priority logic
- Anomaly detection thresholds and evidence persistence format

### 3. Copyright Protection is Automatic

416 source files, 2,213+ tests, and documentation are automatically protected under the Copyright Act 1968 (Cth). No filing required.

### 4. Consider a Design Patent for the UI

If the BAS Workflow page, Evidence Pack viewer, or Dashboard have distinctive visual arrangements, an Australian Registered Design (AU$450 filing fee) could protect the visual appearance for 10 years.

---

## Freedom to Operate — Risk Assessment

Before filing any patent, conduct a freedom-to-operate search for:
- **Fintech payment orchestration patents** (Stripe, Visa, PayPal) — relevant to Feature 6
- **Blockchain audit trail patents** (IBM, Hyperledger contributors) — relevant to Feature 1
- **ERP period-close patents** (SAP, Oracle) — relevant to Feature 3

**Risk level:** Low for the evidence pack system (niche domain), Medium for payment automation (dense landscape).

### Disclosure Risk

Avoid publishing detailed technical documentation about the evidence pack generation method until the provisional patent is filed. Marketing materials can describe what it does (signed evidence packs) without revealing how.

---

## Bottom Line

| Protection Type | What to Protect | Action | Priority |
|----------------|----------------|--------|----------|
| **Provisional Patent** | Evidence pack generation method | File with patent attorney | High |
| **Trade Secret** | Architecture composition, middleware stack, tolerance algorithms | Keep confidential, use NDAs | High |
| **Copyright** | All source code, tests, documentation | Automatic (no action needed) | Done |
| **Registered Design** | UI layouts (BAS Workflow, Dashboard) | Optional filing | Low |

The evidence pack system is the best shot at a defensible patent. Everything else is better protected through trade secrets, speed to market, and the cumulative complexity of the integrated system.
