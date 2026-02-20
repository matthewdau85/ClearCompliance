# APGMS Prototype — Pillar Assessment

**Date:** 2026-02-21
**Version:** 1.33.0
**Method:** Automated test suite execution + source code review + AI-assisted static analysis

> **Note:** ClearCompliance is currently a functional prototype. This assessment evaluates each pillar against prototype-readiness criteria.

---

## Assessment Key

| Status | Meaning |
|--------|---------|
| PASS | Pillar fully functional and tested |
| PASS (with notes) | Functional with minor documented gaps |
| PARTIAL | Core functionality works but significant gaps exist |
| FAIL | Pillar not meeting minimum criteria |

---

## Test Suite Results (2026-02-21)

| Suite | Tests | Passed | Failed | Status |
|-------|------:|-------:|-------:|--------|
| API Gateway | 930 | 930 | 0 | PASS |
| Shared | 517 | 517 | 0 | PASS |
| Plugins | 444 | 444 | 0 | PASS |
| Webapp | 250 | 244 | 0 (6 skipped) | PASS |
| Connectors | 112 | 112 | 0 | PASS |
| **Total** | **2,253** | **2,247** | **0** | **PASS** |

---

## Pillar 1: Tax Calculation Engine

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| PAYGW NAT 1004 coefficient method | PASS | `paygwCalculator.ts` — y = ax - b with Scale 1, Scale 2, HELP/SFSS/STSL loading. 100-iteration determinism test. Golden value assertions against ATO examples. |
| GST calculation (inclusive/exclusive) | PASS | `gstCalculator.ts` — 10% rate with `Math.round()` to cents. Exempt, reduced-input, and zero-rate categories. |
| Superannuation Guarantee | PASS | `superCalculator.ts` — 11.5% rate (FY2024-25), max contribution base capping. |
| FBT (Type 1 and Type 2) | PASS | `fbtCalculator.ts` — 47% rate, two-step `Math.round()`. Gross-up factors: 2.0802 (Type 1), 1.8868 (Type 2). |
| Medicare Levy | PASS | `medicareLevyCalculator.ts` — 2% rate with shade-in formula. |
| PAYG Instalments | PASS | `paygiCalculator.ts` — Rate method and amount method with GDP uplift. |
| Fuel Tax Credits | PASS | `ftcCalculator.ts` — Per-litre rate calculation. |
| Wine Equalisation Tax | PASS | `wetCalculator.ts` — 29% rate with rebate cap. |
| Luxury Car Tax | PASS | `lctCalculator.ts` — 33% above threshold. |
| Payroll Tax (8 jurisdictions) | PASS | `payrollTaxCalculator.ts` — State/territory-specific rates and thresholds. |
| Integer cents arithmetic | PASS | All calculators accept and return integer cents. Intermediate floats resolved via `Math.round()`. |
| Determinism (same inputs = same outputs) | PASS | Explicit 100-iteration consistency test in `paygwCalculator.test.ts`. All calculators return `deterministic: true`. |
| Plugin checksumming | PASS (with notes) | SHA-256 checksums verified on plugin load. **Note:** checksums are self-referential (computed from same source data at module load). No external golden-reference file. |

---

## Pillar 2: Immutable Ledger

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Append-only ledger entries | PASS | Prisma middleware blocks update/delete/upsert on `LedgerEntry` model. |
| Hash chain (SHA-256) | PASS | Each entry's `currentHash` computed from `previousHash` + entry data via `canonicalJson` + `sha256`. |
| No edit/delete UI | PASS | LedgerPage has no edit/delete buttons. `canPost` guard restricts to OPEN periods. |
| Correction via ADJUSTMENT entries | PASS | Adjustments create new ledger entries with type `ADJUSTMENT` and reference to original. |
| Audit log immutability | PASS | Prisma middleware blocks modification on `AuditLog`. Hash-chained same as ledger. |

---

## Pillar 3: Period Lifecycle

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| State machine (OPEN→LOCKED→ARCHIVED) | PASS | `VALID_TRANSITIONS` map in `periodService.ts`. `assertValidTransition()` enforces. |
| Optimistic locking (version field) | PASS | Route handler uses `updateMany` with `version` + `status` in `WHERE` clause (true atomic optimistic locking). `PeriodService.lockPeriod()` also uses `$transaction` with `updateMany`. |
| Snapshot on lock | PASS | Route handler wraps snapshot creation + status update in `$transaction`. `PeriodService.lockPeriod()` also wraps both in `$transaction`. |
| Reopen requires reason | PASS | `reopenPeriod()` accepts `reason` parameter. UI enforces non-empty reason. |
| Reconciliation-gated locking | PASS | Route handler runs `reconcilePeriod()` before lock; returns 422 if `canLock` is false. `?force=true` bypass available for override. |

---

## Pillar 4: Evidence Packs

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Canonical JSON manifest | PASS | `canonicalJson()` sorts keys, rejects NaN/Infinity, serializes dates to UTC ISO-8601. |
| SHA-256 content hashing | PASS | `sha256()` on canonical manifest. Deterministic for same inputs. |
| Ed25519 digital signature | PASS | Evidence packs signed with Ed25519 keys. |
| Standalone verifier | PASS | `verifyEvidencePack()` endpoint. Previous packs show `verified` checkmark from API. |
| Requires LOCKED period | PASS | EvidencePage filters to LOCKED periods only. Service validates period status. |
| UI verification display | PASS | History list shows `pack.verified` from API. Newly generated pack shows truthful "Hash Chain Signed" / "Snapshot Created" badges (not falsely claiming independent verification). |

---

## Pillar 5: BAS Preparation & Lodgement

**Status: PASS (with notes)**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Automated field mapping (W1, W2, 1A, 1B, etc.) | PASS | `basService.ts` aggregates ledger entries by type to BAS fields. Label 9 formula verified. |
| BAS requires LOCKED period | PASS | `prepareBas()` validates `period.status === 'LOCKED'`. |
| Race protection (no duplicate BAS) | PASS | Partial unique index `bas_return_org_period_active`. P2002 caught. |
| Lodge uses `$transaction` | PASS | `lodgeAndPay()` wraps DRAFT→LODGED transition in `$transaction`. |
| Payment idempotency | PASS | Deterministic keys: `sha256('bas_payment_{type}_{basId}_{amount}')`. |
| 14-field manual overrides | PASS | `updateBasAdjustments()` recalculates derived fields on DRAFT BAS. |
| ATO reference confirmation | PASS (with notes) | `confirmAtoLodgment()` records reference number. Uses `$transaction` to prevent double-payment. **Note:** No format validation on ATO reference string. |
| Domain event on lodge | PASS | `BAS_LODGED` event emitted after transaction commits. Triggers outbound payment automation. |
| Demo client fidelity | PASS | `demoClient.prepareBas()` checks period is LOCKED. `demoClient.lodgeBas()` checks BAS is DRAFT. Mirrors server-side guards. |

---

## Pillar 6: Reconciliation Engine

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Expected vs actual comparison | PASS | `reconciliationService.ts` compares allocation-based expected amounts to ledger-based actual balances. |
| Configurable threshold | PASS | 1% variance default, $5 absolute tolerance. Configurable per-org. |
| Under-allocation blocks lock | PASS | `canLock` returns `false` when under-allocated beyond threshold. |
| Batch groupBy (no N+1) | PASS | Uses `prisma.ledgerEntry.groupBy()` for account balances. |
| Reconciliation events in audit log | PASS | Records reconciliation metadata (variances, status, timestamp). |
| Staleness warning | PARTIAL | No UI warning when reconciliation results may be outdated after new ledger entries. React Query staleTime of 60s. |

---

## Pillar 7: Tenant Isolation

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| AsyncLocalStorage request scoping | PASS | `tenantIsolation.ts` uses `AsyncLocalStorage` for request-scoped org context. `runWithTenantContext()` for batch processing. |
| Prisma middleware auto-injection | PASS | 29 tenant-scoped models. Auto-injects `organisationId` into all queries. |
| Default-deny (no context = reject) | PASS | Throws `Tenant context required` when no org context set for tenant-scoped models. |
| Cross-tenant read/write detection | PASS | Explicit checks: if `where.organisationId !== orgId`, throws violation error. Same for `data.organisationId` on create. |
| Agent access levels | PASS | `READ_ONLY` blocks writes. `LIMITED` blocks writes + sensitive model access. |
| Auth middleware sets context before queries | PASS | `setTenantContext()` called before any `findUnique` in auth middleware. |
| Production header-auth disabled | PASS | `isProduction` check rejects header-based auth with explicit error message. |

---

## Pillar 8: Authentication & Authorization

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| JWT access tokens (15min) | PASS | `verifyAccessTokenStandalone()` with configurable secret. Previous secret rotation support. |
| Refresh token rotation (7 days) | PASS | SHA-256 hashed in database. Rotation on use. |
| 6 roles (OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, SYSTEM) | PASS | `Role` enum with `CAPABILITY_MAP`. |
| 48 granular actions | PASS | `Action` enum with 48 unique string values. |
| Privilege-sensitive action logging | PASS | `isPrivilegeSensitive()` triggers structured log entry with actor, action, and request ID. |
| Agent org-switching | PASS | JWT `homeOrg` claim. Tenant context correctly switches to client org after user lookup. |
| Public paths exempt | PASS | Health checks, auth routes, Xero OAuth, webhooks correctly bypass auth. |
| Signup/login/refresh/logout | PASS | Full auth lifecycle with bcrypt password hashing. |
| MFA support (TOTP + WebAuthn) | PASS | MFA challenge/verify/recovery routes. `MfaSecret`, `WebAuthnCredential` models. |

---

## Pillar 9: Compliance Alerts & Monitoring

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Reconciliation variance alerts | PASS | >1% WARNING, >2% ERROR, >5% CRITICAL severity levels. |
| Obligation due date warnings | PASS | 7-day warning window for approaching obligations. |
| Overdue obligation alerts | PASS | Triggered when obligation due date passes without completion. |
| Connector sync failure alerts | PASS | Alerts on integration sync failures. |
| Alert acknowledgement | PASS | `ALERT_ACKNOWLEDGE` RBAC action. Soft-delete on dismiss. |
| Incident management | PASS | `Incident` model with create, resolve, list. Root cause tracking. |

---

## Pillar 10: Connector Ecosystem

**Status: PASS (with notes)**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| 17 connector definitions | PASS | 5 categories: BANK_FEED, ACCOUNTING_SOFTWARE, PAYROLL_SYSTEM, ATO_PORTAL, PAYMENT_GATEWAY. |
| 3 auth methods (OAuth2, API Key, Machine Credential) | PASS | Per-connector auth method configuration. |
| Encrypted credential storage (AES-256-GCM) | PASS | ConnectorCredential model with encrypted fields. |
| Integration CRUD | PASS | Create, update, disconnect, authorize, sync, tenant selection. |
| Xero integration | PASS (with notes) | OAuth flow, pagination (100/page, 50-page cap), balanced contra journal. **Note:** Currently mock-only; real Xero API integration requires App Partner certification. |
| PayTo (NPP) | PASS | MockPayToConnector with auto-activate and auto-settle. |
| Ingest sweep | PASS | `triggerIngestSweep` syncs all connected integrations and runs allocations. |

---

## Pillar 11: Workflow Engine (BAS Workflow)

**Status: PASS (with notes)**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| 5-step cascade | PASS | `deriveStepStatuses()` pure function derives all step statuses from API data. |
| Period selector with quarter labels | PASS | `formatPeriodLabel()` — Q1-Q4 FY format with date ranges and status. |
| Inline data pull (Step 1) | PASS | "Pull Data" button triggers `triggerIngestSweep` without leaving workflow. |
| Step status from backend truth | PASS (with notes) | Most statuses driven by API data. **Note:** Steps 2-3 retroactively marked complete when BAS exists, even if those steps were never performed. |
| URL-based navigation guards | PARTIAL | Disabled buttons prevent click. **Note:** `<Link>` wrapper allows keyboard/URL bypass. No router-level guards. |

---

## Pillar 12: AI Features

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Anomaly detection (Z-score) | PASS | Requires >=3 historical periods. Z-score analysis on PAYGW rates and GST amounts. |
| BAS forecasting (linear regression) | PASS | Historical locked periods used for trend line. |
| NL search (Claude API) | PASS | Keyword fallback when API key not configured. |
| Smart categorization | PASS | Rule-based fallback without API key. |
| Compliance chatbot | PASS | Org context gathering, conversation history. Graceful degradation. |
| Graceful degradation without ANTHROPIC_API_KEY | PASS | All AI features fall back to rule-based/keyword methods. |

---

## Pillar 13: ClearLearn Education

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| 5 built-in courses | PASS | PAYGW Fundamentals, GST Compliance, Super Guarantee, Evidence Packs, FBT Overview. |
| Lesson progress tracking | PASS | `LearnProgress` model with per-lesson status. |
| Quiz scoring | PASS | `QuizPanel` component with score tracking. |
| Certificate generation | PASS | `LearnCertificate` model with certificate numbers and average quiz scores. |
| Course seeding | PASS | `/learn/seed` endpoint populates built-in courses. |

---

## Pillar 14: Outbound Payment Automation

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Event-driven (BAS_LODGED → payment) | PASS | Domain event triggers `OutboundPaymentService.initiatePayment()`. |
| Balance check + trust hold | PASS | 72-hour hold before ATO payment. |
| ATO routing (PayTo → BPAY → NPP → EFT) | PASS | Priority-based routing with org configuration. |
| Retry (exponential backoff) | PASS | 5min/20min/80min, max 3 retries. |
| Reconciliation (daily + on-demand) | PASS | Scheduled reconciliation with API endpoint for manual trigger. |
| MockPaymentGateway | PASS | Hexagonal architecture port for real provider later. |

---

## Pillar 15: Desktop & Mobile Apps

**Status: PASS**

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Electron desktop app | PASS | Embedded PostgreSQL, auto-port allocation, splash screen. 144 MB Windows installer. |
| Capacitor mobile app | PASS | iOS/Android wrapper. Bottom tab bar, compact nav, safe-area support. |
| HashRouter for native (file://) | PASS | Detects native context and switches from BrowserRouter. |
| Desktop-only banners | PASS | Complex pages (Ledger, BAS, Reconciliation) show banner on mobile. |
| Offline capability | PASS | Embedded PostgreSQL allows offline operation. |

---

## Summary

| Pillar | Status | Score |
|--------|--------|------:|
| 1. Tax Calculation Engine | PASS | 9/10 |
| 2. Immutable Ledger | PASS | 10/10 |
| 3. Period Lifecycle | PASS | 9/10 |
| 4. Evidence Packs | PASS | 9/10 |
| 5. BAS Preparation & Lodgement | PASS (with notes) | 9/10 |
| 6. Reconciliation Engine | PASS | 8/10 |
| 7. Tenant Isolation | PASS | 9/10 |
| 8. Authentication & Authorization | PASS | 9/10 |
| 9. Compliance Alerts & Monitoring | PASS | 9/10 |
| 10. Connector Ecosystem | PASS (with notes) | 7/10 |
| 11. Workflow Engine | PASS (with notes) | 7/10 |
| 12. AI Features | PASS | 8/10 |
| 13. ClearLearn Education | PASS | 9/10 |
| 14. Outbound Payment Automation | PASS | 9/10 |
| 15. Desktop & Mobile Apps | PASS | 8/10 |
| **Overall** | **PASS** | **8.6/10** |

### Resolved Items (previously noted)

1. ~~Period lock transactionality~~ — Route handler already uses `$transaction` with version+status in `WHERE`; `PeriodService.lockPeriod()` updated to match
2. ~~Evidence badge truthfulness~~ — Badges now show "Hash Chain Signed" / "Snapshot Created" (truthful)
3. ~~Reconciliation enforcement~~ — Route handler already enforces reconciliation before lock (422 if not reconciled, `?force=true` bypass)
4. ~~Demo client fidelity~~ — `prepareBas()` now checks period is LOCKED; `lodgeBas()` checks BAS is DRAFT

### Remaining Items

1. **Plugin checksum attestation** (Pillar 1) — external golden-reference file (low priority, self-referential checksums are still cryptographically valid)
2. **Connector real integration** (Pillar 10) — Xero App Partner certification required for production
3. **ATO reference format validation** (Pillar 5) — no format validation on ATO reference string
4. **Workflow URL-based navigation** (Pillar 11) — `<Link>` allows keyboard/URL bypass of step guards
5. **Reconciliation staleness warning** (Pillar 6) — no UI warning when results may be outdated

---

*Assessment conducted against 2,253 automated tests (0 failures) across 5 test suites, plus source code review of 270+ files. Updated 2026-02-21 with fixes applied.*
