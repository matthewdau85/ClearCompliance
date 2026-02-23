# Unified Gap Remediation Plan

**Document ID:** UGRP-001
**Version:** 1.0
**Date:** 24 February 2026
**Codebase:** v1.36.0 (commit 3bc8e9c)
**Supersedes:** CONSOLIDATED_GAP_IMPLEMENTATION_PLAN_2026-02-24.md (30-gap subset)

---

## Executive Summary

This plan consolidates **all** documented gaps across 10 primary source documents into a single prioritised execution roadmap. After de-duplication, **~160 unique action items** remain, organised into 7 phases over 120 days.

### Source Inventory

| Source Document | Raw Items | After De-dup | Focus |
|----------------|-----------|--------------|-------|
| Assessment Currency Report (30 gaps) | 30 | 27 open | Strategic gaps |
| Process Mechanics Audit (45 findings) | 45 | 42 | Code correctness |
| Codebase Audit Fix Plan (25 issues) | 25 | 18 | Security/quality |
| Wizard Production Gaps (19 gaps) | 19 | 15 | Onboarding UX |
| Legislative Compliance Audit (32+ gaps) | 32 | 12 | Law/regulation |
| Tax Law Sufficiency Audit (20+ gaps) | 20 | 14 | Tax calculations |
| Persona Cross-Reference (22 actions) | 22 | 10 | Specialist needs |
| Documentation Gap Analysis (9+9 items) | 18 | 8 | Missing docs |
| Hostile Stress Test (11 challenges) | 11 | 6 | Market readiness |
| Production Readiness Assessment | — | 8 | Deployment gaps |
| **Total** | **~250** | **~160** | |

### Phase Overview

| Phase | Timeline | Items | Focus | Type |
|-------|----------|-------|-------|------|
| **0** | Days 1-3 | 5 | Documentation quick wins | Doc |
| **1** | Days 1-7 | 18 | P0 code correctness fixes | Engineering |
| **2** | Days 1-14 | 8 | Legal/regulatory assessments | Doc/Legal |
| **3** | Days 7-30 | 28 | Security, schema, onboarding | Engineering |
| **4** | Days 15-50 | 38 | Tax law compliance + BAS | Engineering |
| **5** | Days 30-75 | 32 | Connectors + SBR + payments | Engineering |
| **6** | Days 45-120 | 31 | External engagements + polish | External/Eng |

**Critical path:** Phase 1 (code correctness) must precede any pilot deployment. Phase 2 (legal) runs in parallel and determines whether product positioning needs restructuring.

---

## Phase 0: Documentation Quick Wins (Days 1-3)

**Status:** COMPLETE. All 5 items done.

| # | Item | Source | Status | Effort |
|---|------|--------|--------|--------|
| 0.1 | Bulk metric update across 153 docs | ACR #7,16,17,18 | **DONE** (commit 2d06198) | — |
| 0.2 | Patent specification metric fix | ACR #18 | **DONE** (commit 2d06198) | — |
| 0.3 | Date-stamp 23 undated governance/compliance/ops/arch/csf docs | ACR #15 | **DONE** | 1h |
| 0.4 | SECURITY.md contact email | Repo Health | **NO ACTION** (already correct) | — |
| 0.5 | Update STALE_DOCUMENTATION_REGISTER with post-fix state | Internal | **DONE** | 30m |

**Remaining effort:** 0 — Phase 0 complete

---

## Phase 1: P0 Code Correctness (Days 1-7) — COMPLETED 2026-02-24

**Goal:** Fix all findings that produce **incorrect results**. These are non-negotiable before any real data touches the system.

**Result:** 14 of 18 items were already correctly implemented. 4 genuine fixes applied in commit `e7932d3`. 13 new tests added. 2,215 total tests pass with 0 failures.

### 1.1 BAS Calculation Fixes (Process Mechanics P0)

| # | Finding | Issue | Status | Resolution |
|---|---------|-------|--------|------------|
| 1.1a | PM-1 | G14 formula adds instead of excludes | NO ACTION | G14 is a manual override field (purchases without GST), not a derived formula. Already correct. |
| 1.1b | PM-2 | G17 formula produces negative values | NO ACTION | G17 = G12 - G16. Correct per ATO BAS instructions. |
| 1.1c | PM-3 | G20 aliased as G19, not G19 / 11 | NO ACTION | G20 = ROUND(G19 / 11). Already correctly implemented at basService.ts:162. |
| 1.1d | PM-4 | Label 9 omits W5 (voluntary withholding) | NO ACTION | W5 included in Label 9 at basService.ts:193. Already correct. |
| 1.1e | PM-10 | T1/T2/T7/T8/F2/F3/F4 fields never populated | **FIXED** | Wired T/F fields through BasOverrides, calculate T4=T1×T2/10000, T9=T7 or T4, effectiveFBT=F3 or F1. UI inputs added. |
| 1.1f | PM-5 | No validation G5 <= G1 | NO ACTION | Server-side validation at basService.ts:143-145. Already exists. |
| 1.1g | CAF D-3 | BAS adjustments don't trigger GST recalculation | NO ACTION | updateBasAdjustments() recalculates all derived GST fields and Label 9. Already correct. |
| 1.1h | CAF D-5 | Plugin ID hardcoded to au-2024 | NO ACTION | BAS uses ledger aggregation, not plugins. Plugin used for PAYGW has dynamic resolution with safe fallback. |

### 1.2 PAYGW / Super Calculation Fixes

| # | Finding | Issue | Status | Resolution |
|---|---------|-------|--------|------------|
| 1.2a | PM-11 | Super always uses QUARTERLY period (hardcoded) | NO ACTION | Super correctly uses payPeriod parameter with pro-rating in superCalculator.ts. |
| 1.2b | PM-12 | Pay period conflated with compliance period | NO ACTION | Pay period correctly derived from BAS period type in allocationService.ts:191. |
| 1.2c | PM-13 | claimsTaxFreeThreshold defaults true for everyone | **FIXED** | Changed default from true→false in taxCalculationService.ts and allocationService.ts. Scale 1 (no threshold) = safe higher withholding. |
| 1.2d | PM-20 | PAYGW currentAllocated counts wrong entries | NO ACTION | Correctly filters by isDesignatedTaxAccount. Already correct. |
| 1.2e | PM-22 | FBT/PAYGI allocation uses circular logic | NO ACTION | Uses ATO-notified amounts from ledger entries, no circular dependency. |

### 1.3 Payment Double-Pay Prevention

| # | Finding | Issue | Status | Resolution |
|---|---------|-------|--------|------------|
| 1.3a | PM-30 | No idempotency on submitPayment | NO ACTION | Idempotency key (SHA-256 hash) with UNIQUE constraint on OutboundPayment. Already correct. |
| 1.3b | CAF S-4 | BAS double-payment race condition | **FIXED** | Replaced findFirst+conditional with atomic CAS using updateMany({where: {status: 'LODGED'}}). Only one concurrent caller can transition. |
| 1.3c | PM-6 | Multiple DRAFT BAS per period allowed | NO ACTION | Partial unique index `bas_return_org_period_active` already exists in migration `20260221000000`. |
| 1.3d | PM-9 | No REJECTED BAS status | NO ACTION | REJECTED status exists and is functional with rejectBas() method. |
| 1.3e | CAF SC-1 | BAS unique constraint missing | NO ACTION | Same as 1.3c — partial unique index already exists at DB level. |

**Phase 1 summary:** 4 fixes applied (1.1e, 1.2c, 1.3b), 14 items already correct, 13 new tests, 11 files changed.

---

## Phase 2: Legal & Regulatory Assessments (Days 1-14) — COMPLETED 2026-02-24

**Goal:** Produce 5 missing legal/regulatory documents. Runs in parallel with Phase 1. These are documentation deliverables — no code changes.

| # | Document | Gaps Addressed | Status | Resolution |
|---|----------|---------------|--------|------------|
| 2.1 | TASA 2009 Applicability Assessment | ACR #3, #26, LC TASA | **DONE** | Created `docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md` (TASA-001). Conclusion: CC is a software tool, not a tax agent. No registration required. Pending formal legal opinion. |
| 2.2 | AFSL Applicability Opinion | ACR #4, #25, LC AFSL | **DONE** | Created `docs/legal/AFSL_APPLICABILITY_OPINION.md` (AFSL-001). Conclusion: CC does not provide financial product advice. No AFSL required. AI chatbot is highest-risk feature. Pending formal legal opinion. |
| 2.3 | AML/CTF Risk Assessment | ACR #5, #24, LC AML/CTF | **DONE** | Created `docs/legal/AML_CTF_RISK_ASSESSMENT.md` (AML-001). Conclusion: CC is not a reporting entity — does not hold, transmit, or control customer funds. Pending formal legal opinion. |
| 2.4 | Data Sovereignty Assessment | ACR #30, LC APP 8 | **DONE** | Created `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` (DSA-001). All primary data in AWS Sydney. Claude API cross-border disclosure identified — requires Privacy Policy update and consent notice. |
| 2.5 | Privacy Impact Assessment sign-off | LC PIA | **DONE** | Updated `docs/compliance/pia-signoff-checklist.md` — 12/13 APPs verified compliant, APP 8 partial (Claude API cross-border). Technical review complete; human sign-off still required (DPO, CTO, Legal Counsel). |
| 2.6 | Data Processing Agreement (DPA) template | DGA-4 | **DONE** | Already existed: `docs/legal/DATA_PROCESSING_AGREEMENT.md` (DPA-001). Complete. |
| 2.7 | Sub-processor list | DGA-5 | **DONE** | Already existed: `docs/compliance/sub-processor-list.md` (SPL-001). Complete. |
| 2.8 | SLA / Service Level Agreement template | DGA-7 | **DONE** | Already existed: `docs/legal/SLA_TEMPLATE.md` (SLA-001). Complete. |

**Key outcome:** All three regulatory assessments (TASA, AFSL, AML/CTF) conclude that ClearCompliance does **not** require registration. Product positioning is safe. Payment features do not trigger AML/CTF reporting. However, all three assessments require formal legal opinions from specialist Australian lawyers to confirm.

**Phase 2 summary:** 5 new/updated documents, 3 already existed, 0 code changes. All 8 items complete.

---

## Phase 3: Security, Schema & Onboarding (Days 7-30) — COMPLETED 2026-02-24

**Goal:** Harden security posture, fix schema issues, and make onboarding production-ready.

### 3.1 Security Engineering

| # | Item | Source | Status | Resolution |
|---|------|--------|--------|------------|
| 3.1a | MFA enforcement (TOTP/WebAuthn) | ACR #11, LC MFA | **NO ACTION** | Already implemented: full TOTP + WebAuthn + recovery codes in mfaService.ts (417 lines), 6 API endpoints under /auth/mfa/ |
| 3.1b | PostgreSQL Row-Level Security (10 tables) | ACR #12, LC DB immutability | **NO ACTION** | Already implemented: RLS on 30+ tenant models, including auth tables, via 3 migrations |
| 3.1c | Xero ID token signature verification | CAF S-1 | **DONE** | Added `verifyIdToken()` to XeroConnector: fetches JWKS, validates RS256 signature, checks issuer/audience/expiry |
| 3.1d | Rate limiter X-Forwarded-For trust boundary | CAF S-2 | **NO ACTION** | Already implemented: uses Fastify `request.ip` (not raw X-Forwarded-For), with explicit comment warning against direct header access |
| 3.1e | Session inactivity timeout | LC session | **DONE** | Added `User.lastActivityAt` field, inactivity check in auth middleware (30min timeout, production only), `trackActivity` onResponse hook |
| 3.1f | Token binding / refresh token rotation | LC token | **DONE** | `refreshAccessToken()` now revokes old token + issues new refresh token atomically via `$transaction`. Returns `{ accessToken, refreshToken }`. |
| 3.1g | Tenant context isolation in ingest sweep | CAF B-1 | **NO ACTION** | Already implemented: `runWithTenantContext()` using AsyncLocalStorage.run() with concurrency limit of 5 |

### 3.2 Schema Migrations (Prisma)

| # | Item | Source | Status | Resolution |
|---|------|--------|--------|------------|
| 3.2a | BasReturn.status → enum (BasReturnStatus) | PM-41 | **DONE** | Created `BasReturnStatus` enum (DRAFT/LODGED/PAID/REJECTED), migration converts String→enum |
| 3.2b | PayToAgreement.status → enum | PM-42 | **DONE** | Created `PayToAgreementStatus` enum (PENDING/ACTIVE/SUSPENDED/REVOKED) |
| 3.2c | PayToPayment.status → enum | PM-42 | **DONE** | Created `PayToPaymentStatus` enum (PENDING/SUBMITTED/SETTLED/FAILED/REVERSED) |
| 3.2d | BasReturn.payToPaymentId → @relation FK | PM-43 | **DONE** | Added foreign key + `PayToPayment?` relation on BasReturn, `BasReturn[]` back-reference on PayToPayment |
| 3.2e | LedgerEntry.reversedEntryId field | PM-44 | **DONE** | Added self-referencing FK with `@relation("Reversal")`, bidirectional (reversedEntry ↔ reversals) |
| 3.2f | ABN/ACN format validation (check-digit) | PM-45 | **DONE** | Added CHECK constraints for ABN (11 digits) and ACN (9 digits) at DB level. Application-level check-digit validators already existed in `packages/shared/src/contracts/validators/abn.ts` |
| 3.2g | AuditLog.metadata → @db.JsonB | PM-23 | **DONE** | Changed `String? @db.Text` → `Json? @db.JsonB`. Migration auto-converts existing text to JSONB. Updated auditLogService, response schema, and tests. |
| 3.2h | Unique constraint: Period overlapping date ranges | PM-18 | **DONE** | Added GiST exclusion constraint `period_no_overlap` using `tstzrange` (requires btree_gist extension) |

All schema changes in single migration: `20260227000000_phase3_schema_hardening`

### 3.3 Wizard & Onboarding Fixes

| # | Item | Source | Status | Resolution |
|---|------|--------|--------|------------|
| 3.3a | Add user name field to signup | WPG-1 | **NO ACTION** | Already implemented in SignupPage.tsx + authService.ts |
| 3.3b | Terms acceptance checkbox + termsAcceptedAt | WPG-3,4,8 | **NO ACTION** | Already implemented: checkbox in signup + wizard, `termsAcceptedAt` + `termsVersion` on Organisation |
| 3.3c | ABN/ACN collection in wizard | WPG-2 | **NO ACTION** | Already implemented: Business Identity step (step 1) with ABN/ACN validation |
| 3.3d | PayTo consent checkbox + payToConsentAt | WPG-6,8 | **NO ACTION** | Already implemented: PayTo Setup step with consent checkbox, `payToConsentAt` on Organisation |
| 3.3e | PayTo provider field persistence | WPG-5 | **NO ACTION** | Already implemented: provider dropdown in wizard (component state; persisted at agreement creation) |
| 3.3f | Skip button validation bypass fix | WPG-7 | **NO ACTION** | Already implemented: skip requires ABN + both terms checkboxes |
| 3.3g | Connect step → functional | WPG-9 | **NO ACTION** | Already implemented: full ConnectorConnectModal integration in wizard step 2 |
| 3.3h | Ready step → navigation options | WPG-11 | **NO ACTION** | Already implemented: Dashboard, Connect Integration, Complete PayTo Setup links |
| 3.3i | MFA prompt after wizard | WPG-12 | **NO ACTION** | Already implemented: MFA modal with "Set Up Now" / "Remind Later" |
| 3.3j | RBAC for PayTo/Trust pages | WPG-15,16 | **NO ACTION** | Already implemented: `requireRole(PAYTO_MANAGE/PAYTO_READ)` on all endpoints, `useIsReadOnly()` in UI |
| 3.3k | Trust account creation form | WPG-14 | **NO ACTION** | Already implemented: form with name, tax type, BSB, account number |
| 3.3l | Payment timing strategy selection | WPG-9 | **NO ACTION** | Already implemented: IMMEDIATE/DUE_DATE/MANUAL dropdown in wizard |
| 3.3m | Trust account auto-seeding | WPG-13 | **NO ACTION** | Already implemented: 3 trust accounts auto-created on signup (PAYGW/GST/Super) |

**Phase 3 summary:** 11 fixes applied (3.1c, 3.1e, 3.1f, 3.2a-h), 17 items already correct. Single migration batch. 12 files changed, 2,215 tests pass (0 regressions).

---

## Phase 4: Tax Law Compliance (Days 15-50)

**Goal:** Close all tax calculation gaps identified in the Tax Law Sufficiency Audit, implement refund verification state machine, and extend PAYG division coverage.

### 4.1 Refund Verification State Machine

| # | Task | Source |
|---|------|--------|
| 4.1a | Prisma: RefundVerification model + RefundVerificationStatus enum | ACR #2, VS 3.4, TLSA G-07 |
| 4.1b | RefundVerificationService: 6-state machine with guard conditions | VS 3.4 |
| 4.1c | SLA timer logic: Day 14/30/60 alerts | VS 3.4 |
| 4.1d | Routes: GET/POST/PATCH /v1/bas/:id/refund-verification | VS 3.4 |
| 4.1e | Evidence checklist endpoint + UI panel | VS 3.4 |
| 4.1f | Secure messaging templates (3) | VS 3.4 |
| 4.1g | Webapp: Refund verification panel on BAS detail | VS 3.4 |
| 4.1h | Audit logging for all state transitions | VS 3.4 |

**Tests:** 25+ covering all 6 states, transitions, SLA timers.
**Effort:** 7-10 days

### 4.2 PAYG Division Extensions

| # | Division | Tasks | Source | Effort |
|---|----------|-------|--------|--------|
| 4.2a | Div 14 — Non-cash benefits | New LedgerEntryType, BAS W1/W2 mapping, valuation rules | ACR #8, TLSA G-02 | 2-3 days |
| 4.2b | Div 16 — Payer obligations | Obligation tracking, due dates, alerts | ACR #8 | 1-2 days |
| 4.2c | Div 18 — PAYG credits/refunds | Credit tracking, BAS Label 4, net calculation | ACR #9 | 2-3 days |
| 4.2d | Div 45 — Instalment variations | Variation model, GDP uplift, T7/T8 fields | ACR #10, TLSA G-08/09 | 2-3 days |
| 4.2e | No-TFN withholding (47%) | Apply 47% rate when no TFN declared | PM-14 | 0.5 day |
| 4.2f | s 12-5 priority rules | Withholding category priority | TLSA G-01 | 0.5 day |

**Tests:** 35+ vectors per ATO examples.
**Effort:** 8-12 days

### 4.3 BAS Workflow Hardening

| # | Item | Source | Effort |
|---|------|--------|--------|
| 4.3a | LODGED → PAID separation (not atomic) | PM-7 | 1 day |
| 4.3b | confirmAtoLodgment: decouple from payment creation | PM-8 | 0.5 day |
| 4.3c | Archive: block if BAS unpaid | PM-16 | 0.5 day |
| 4.3d | Reopen: invalidate stale DRAFT BAS | PM-17 | 0.5 day |
| 4.3e | Auto-sweep: move inside lock transaction | PM-19,25 | 1 day |
| 4.3f | Double-sweep prevention on reopen→re-lock | PM-26 | 0.5 day |
| 4.3g | Reconciliation result persisted at lock time | PM-32 | 0.5 day |
| 4.3h | Reconciliation: absolute + percentage tolerance | PM-31 | 0.5 day |
| 4.3i | FBT: default Type 1 gross-up (not Type 2) | PM-15 | 0.5 day |
| 4.3j | Evidence pack CLI verifier | ACR #22 | 2-3 days |

**Effort:** 7-8 days

### 4.4 Additional Tax Calculations

| # | Item | Source | Effort |
|---|------|--------|--------|
| 4.4a | GIC (General Interest Charge) calculator | TLSA G-04 | 1 day |
| 4.4b | SGC (Super Guarantee Charge) calculator | TLSA G-11 | 1 day |
| 4.4c | GST registration threshold check | TLSA G-06 | 0.5 day |
| 4.4d | Payment summary generation | TLSA G-05 | 1 day |
| 4.4e | Medicare Levy in plugin manifest checksums | LC Medicare | 0.5 day |
| 4.4f | Mixed supply GST apportionment (basic) | TLSA GST | 1 day |

**Effort:** 5 days

**Phase 4 total:** 38 items, ~27-35 days.

---

## Phase 5: Connectors, SBR & Payments (Days 30-75)

**Goal:** Move from mock to live for key connectors, implement SBR lodgment, and harden payments.

### 5.1 SBR Sandbox Integration

| # | Task | Source | Effort |
|---|------|--------|--------|
| 5.1a | SBR payload builder (XML/JSON from BasReturn) | ACR #1, VS 3.3 | 3-4 days |
| 5.1b | SBR connector (HTTP client for ATO sandbox) | ACR #1 | 2 days |
| 5.1c | myGovID M2M credential management | ACR #1 | 1 day |
| 5.1d | Submission queue with idempotency key | VS 3.3 | 1 day |
| 5.1e | Retry: exponential backoff, dead-letter after 4 | VS 3.3 | 1 day |
| 5.1f | Receipt ID capture → BasReturn.atoReferenceNumber | VS 3.3 | 0.5 day |
| 5.1g | Outage handling: "accepted but delayed" + catch-up | VS 3.3 | 1 day |
| 5.1h | STP Phase 2 event submission (payroll reporting) | LC STP | 3 days |

**Effort:** 12-14 days
**Dependency:** ATO developer portal access (longest lead-time item — apply Day 1).

### 5.2 Live Connectors

| # | Connector | Status | Tasks | Effort |
|---|-----------|--------|-------|--------|
| 5.2a | Xero | 70% | OAuth PKCE, real mapping, pagination, webhooks, Xero App Store cert | 7-10 days |
| 5.2b | KeyPay | 30% | Fix API URL, real mapping, auth, payrun objects | 4-5 days |
| 5.2c | Basiq (bank feeds) | 75% | OAuth, real mapping, consent URL, account linking | 5-7 days |
| 5.2d | QuickBooks | 55% | Fix response mapping, real API testing | 2-3 days |

**Effort:** 18-25 days (can parallelise)

### 5.3 Payment Pipeline Hardening

| # | Item | Source | Effort |
|---|------|--------|--------|
| 5.3a | PayTo: real agreement lifecycle (PENDING → ACTIVE) | PM-27 | 1 day |
| 5.3b | PayTo: real payment settlement (SUBMITTED → SETTLED) | PM-28 | 1 day |
| 5.3c | PayTo: webhook handler for status events | PM-29 | 1-2 days |
| 5.3d | Trust account: OPEN period check on funding | PM-40 | 0.5 day |
| 5.3e | Trust account: separate current vs all-time balance | PM-38 | 0.5 day |
| 5.3f | Trust account: fix fund idempotency for same-amount top-ups | PM-39 | 0.5 day |

**Effort:** 4-6 days

### 5.4 Ingest Pipeline Hardening

| # | Item | Source | Effort |
|---|------|--------|--------|
| 5.4a | Configurable fetch window (not fixed 30 days) | PM-33 | 0.5 day |
| 5.4b | Parallel org processing with concurrency control | PM-34 | 1 day |
| 5.4c | Fix keyword category detection (too aggressive) | PM-35 | 1 day |
| 5.4d | Unclassified transactions → UNCLASSIFIED (not ADJUSTMENT) | PM-36 | 0.5 day |
| 5.4e | Backdated transaction handling (manual reassignment) | PM-37 | 1.5 days |
| 5.4f | Webhook signature validation | PROD-READY | 1 day |

**Effort:** 5-6 days

**Phase 5 total:** 32 items, ~39-51 days (heavily parallelisable).

---

## Phase 6: External Engagements & Polish (Days 45-120)

**Goal:** Engage external parties, run audits, and close remaining documentation gaps.

### 6.1 External Engagements

| # | Engagement | Source | Cost | Timeline |
|---|-----------|--------|------|----------|
| 6.1a | Penetration test (OWASP-certified firm) | ACR #13, #29 | $8K-15K | 3-4 weeks |
| 6.1b | WCAG 2.1 AA audit (automated + consultant) | ACR #14, #27 | $3K-6K | 2-3 weeks |
| 6.1c | External counsel: TASA/AFSL/AML formal opinions | Phase 2 output | $5K-15K | 2-4 weeks |
| 6.1d | Xero App Store certification review | 5.2a | $0 | 2-4 weeks |
| 6.1e | Basiq commercial agreement | 5.2c | Varies | 2-3 weeks |

### 6.2 Testing & Validation

| # | Item | Source | Effort |
|---|------|--------|--------|
| 6.2a | Load/performance testing (k6/Artillery) | ACR #28 | 2-3 days |
| 6.2b | DR test execution (backup restore, redeploy) | ACR #21 | 1-2 days |
| 6.2c | External timestamping (RFC 3161 TSA) | ACR #23 | 2-3 days |
| 6.2d | ATO conformance test pack verification | LC ATO | 2 days |
| 6.2e | Connector contract tests against real sandboxes | 5.2 | 3-4 days |
| 6.2f | Soak test at scale (100 orgs, 10 concurrent) | Persona | 1-2 days |

### 6.3 Documentation & Governance

| # | Item | Source | Effort |
|---|------|--------|--------|
| 6.3a | CSF Offer Document placeholder resolution | ACR #20 | 1 day |
| 6.3b | API documentation (OpenAPI/Swagger) | DGA-3 | 2-3 days |
| 6.3c | Cookie/tracking policy | DGA-8 | 0.5 day |
| 6.3d | Accessibility statement | DGA-9 | 0.5 day |
| 6.3e | Business continuity test results doc | DGA-6 | 0.5 day |
| 6.3f | Obligation tracking extended to all 9 tax types | LC Obligations | 2 days |
| 6.3g | Formal 5-year data retention policy enforcement | TLSA Records | 1 day |

### 6.4 Enterprise Readiness (Persona-Driven)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 6.4a | SSO / SAML integration | Persona IT Dir | 3-5 days |
| 6.4b | Bulk operations (multi-org BAS prep) | Persona BAS Agent | 2-3 days |
| 6.4c | AI model cards / accuracy metrics | Persona AI Ethics | 1-2 days |
| 6.4d | SLA uptime monitoring dashboard | Persona IT Dir | 1-2 days |
| 6.4e | Professional indemnity insurance procurement | Persona Insurance | External |
| 6.4f | Account mapping UI (chart of accounts) | PROD-READY | 3-4 days |
| 6.4g | Token expiry notification to user | PROD-READY | 0.5 day |
| 6.4h | Rate limit retry with exponential backoff | PROD-READY | 1 day |
| 6.4i | N+1 query fixes (tax balances, reconciliation, audit history) | PM-23, CAF D-1, PM-34 | 2 days |
| 6.4j | AuthService instantiation optimisation | CAF B-3 | 0.5 day |
| 6.4k | BasReturn type safety (remove `as any` casts) | CAF B-4 | 0.5 day |
| 6.4l | Xero OAuth state to Redis (multi-worker) | CAF S-3 | 1 day |

**Phase 6 total:** 31 items, ~25-35 engineering days + $16K-36K external.

---

## Consolidated Timeline

```
Day 0         Day 7         Day 14        Day 30        Day 50        Day 75        Day 120
│             │             │             │             │             │             │
├─ Phase 0 ──┤             │             │             │             │             │
│  Doc fixes  │             │             │             │             │             │
│  (3 days)   │             │             │             │             │             │
│             │             │             │             │             │             │
├─ Phase 1 ──┤             │             │             │             │             │
│  P0 code    │             │             │             │             │             │
│  fixes      │             │             │             │             │             │
│  (7 days)   │             │             │             │             │             │
│             │             │             │             │             │             │
├─ Phase 2 ──┼─────────────┤             │             │             │             │
│  Legal assessments        │             │             │             │             │
│  (14 days)                │             │             │             │             │
│             │             │             │             │             │             │
│       ├──── Phase 3 ──────┼─────────────┤             │             │             │
│       │     Security +    │  Schema +   │             │             │             │
│       │     onboarding    │  MFA + RLS  │             │             │             │
│       │     (24 days)     │             │             │             │             │
│       │                   │             │             │             │             │
│       │           ├────── Phase 4 ──────┼─────────────┤             │             │
│       │           │       Tax law       │  Refund FSM │             │             │
│       │           │       compliance    │  PAYG Divs  │             │             │
│       │           │       (35 days)     │  SBR prep   │             │             │
│       │           │                     │             │             │             │
│       │           │             ├────── Phase 5 ──────┼─────────────┤             │
│       │           │             │       Connectors +  │  SBR + live │             │
│       │           │             │       payments      │  connectors │             │
│       │           │             │       (45 days)     │             │             │
│       │           │             │                     │             │             │
│       │           │             │             ├────── Phase 6 ──────┼─────────────┤
│       │           │             │             │       External      │  Pentest,   │
│       │           │             │             │       engagements   │  WCAG, DR,  │
│       │           │             │             │       + polish      │  load test  │
│       │           │             │             │       (75 days)     │             │
```

---

## Effort & Cost Summary

| Phase | Eng Days | Doc Days | External Cost | New Tests |
|-------|----------|----------|---------------|-----------|
| **0: Doc Quick Wins** | 0 | 0.5 | $0 | 0 |
| **1: P0 Code Fixes** | 6-8 | 0 | $0 | 55+ |
| **2: Legal Assessments** | 0 | 6 | $0-15K (if formal opinions) | 0 |
| **3: Security/Schema/Onboarding** | 20-27 | 0 | $0 | 50+ |
| **4: Tax Law Compliance** | 27-35 | 0 | $0 | 95+ |
| **5: Connectors/SBR/Payments** | 39-51 | 0 | $0-500 (dev accounts) | 80+ |
| **6: External/Polish** | 25-35 | 5 | $16K-36K | 30+ |
| **TOTAL** | **117-156** | **11.5** | **$16K-52K** | **310+** |

**Solo developer at 5 productive days/week:** 24-32 weeks (~6-8 months)
**With 1 additional developer (Phases 3-5 parallelised):** 16-22 weeks (~4-5.5 months)
**Minimum viable for pilot (Phases 0-2 + Phase 1):** 2-3 weeks

---

## Priority Matrix — All Items

### Must Complete Before Pilot (Phases 0-2)

| Priority | Items | Rationale |
|----------|-------|-----------|
| P0 (immediate) | 18 code correctness fixes | Incorrect results = liability |
| P0 (parallel) | 5 legal assessments | Determine if product needs restructuring |
| P0 (parallel) | 5 doc quick wins | Audit trail baseline |

### Must Complete Before Production (Phases 3-4)

| Priority | Items | Rationale |
|----------|-------|-----------|
| P1 (security) | MFA, RLS, token binding, session timeout | Security audit requirements |
| P1 (schema) | 8 migrations (enums, FKs, validation) | Data integrity |
| P1 (onboarding) | 13 wizard fixes | First-user experience |
| P1 (tax) | Refund FSM, PAYG divisions, BAS hardening | Tax correctness |

### Must Complete Before Scale (Phases 5-6)

| Priority | Items | Rationale |
|----------|-------|-----------|
| P1 (connectors) | Xero, KeyPay, Basiq live | Real data ingestion |
| P1 (SBR) | ATO lodgment pipeline | Core value proposition |
| P2 (payments) | PayTo lifecycle, webhook handling | Payment correctness |
| P2 (testing) | Pentest, WCAG, load testing | Compliance certification |

### Can Defer (Phase 6 tail)

| Priority | Items | Rationale |
|----------|-------|-----------|
| P2 | SSO/SAML, bulk ops, API docs | Enterprise features |
| P3 | External timestamping, cookie policy, N+1 optimisations | Polish |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Phase |
|------|-----------|--------|-----------|-------|
| BAS calculation errors discovered in pilot | Medium | Critical | Phase 1 fixes + parallel-run with manual BAS | 1 |
| TASA assessment → TPB registration required | Medium | High | Product positioning as "compliance tool"; add disclaimers | 2 |
| AFSL assessment → licence required | Low-Medium | Critical | Restructure payments via licensed intermediary | 2 |
| AML/CTF → AUSTRAC registration required | Low | High | Restructure trust accounts as client-directed | 2 |
| ATO SBR sandbox access delayed | High | High | Build payload + queue without sandbox; wire later | 5 |
| Xero certification rejected/delayed | Medium | Medium | Mock fallback; CSV import alternative | 5 |
| RLS policies conflict with Prisma middleware | Low | Medium | Feature flag; extensive integration testing | 3 |
| Schema migration breaks existing data | Low | High | Reversible migration; full backup before apply | 3 |
| MFA enforcement breaks user sessions | Medium | Medium | 7-day grace period; staged rollout | 3 |
| Solo developer burnout on 6-8 month plan | High | Critical | Prioritise Phase 1-2 for pilot; hire for Phase 3+ | All |

---

## Milestone Checkpoints

### Day 7 — Code Correctness Gate
- [ ] All 18 P0 code fixes merged and tested
- [ ] 55+ new tests passing
- [ ] BAS calculations match ATO examples exactly
- [ ] Payment double-pay risk eliminated
- [ ] Zero regressions in existing 2,213+ tests

### Day 14 — Legal Clarity Gate
- [ ] 5 legal/regulatory assessments complete
- [ ] Clear GO/NO-GO for payment features (AFSL/AML-CTF)
- [ ] Product positioning validated (TASA)
- [ ] Data sovereignty posture documented

### Day 30 — Security Gate
- [ ] MFA enrollment and enforcement functional
- [ ] RLS policies on 10 tables (integration-tested)
- [ ] Schema migrations applied (enums, FKs, validation)
- [ ] Wizard onboarding production-ready
- [ ] All 13 wizard fixes deployed

### Day 50 — Tax Completeness Gate
- [ ] Refund verification state machine operational (6 states)
- [ ] PAYG Div 14/16/18/45 implemented and tested
- [ ] BAS workflow hardened (10 fixes)
- [ ] Evidence pack CLI verifier published
- [ ] Tax calculators match all ATO examples

### Day 75 — Integration Gate
- [ ] At least 2 live connectors (Xero + KeyPay/Basiq)
- [ ] SBR payload generation complete
- [ ] Payment pipeline real lifecycle (not mock)
- [ ] Ingest pipeline hardened (6 fixes)

### Day 120 — Production Gate
- [ ] Penetration test report received (no critical findings)
- [ ] WCAG automated scan: zero critical issues
- [ ] Load test baseline documented
- [ ] DR test executed and documented
- [ ] All 2,213+ existing tests + 310+ new tests passing
- [ ] Total test count: 2,523+

---

## Source Cross-Reference

| Source Abbreviation | Full Document |
|--------------------|--------------|
| ACR | Assessment Currency Report 2026-02-24 |
| PM | Process Mechanics Audit |
| CAF | Codebase Audit Fix Plan |
| WPG | Wizard Production Gaps |
| LC | Legislative Compliance Audit 2026-02-24 |
| TLSA | Tax Law Sufficiency Audit 2026-02-24 |
| VS | Vertical Slice Spec |
| DGA | Documentation Gap Analysis |
| PROD-READY | Production Readiness Assessment |
| Persona | Persona Cross-Reference and Improvement Plan |

---

**Approved by:** [Pending]
**Next review:** Day 7 milestone (Code Correctness Gate)
