# Consolidated Gap Implementation Plan

**Document ID:** CGIP-001
**Version:** 1.0
**Date:** 24 February 2026
**Source:** Assessment Currency Report 2026-02-24 (30 gaps identified)
**Codebase:** v1.37.0 (commit 2d06198)
**Last updated:** 24 February 2026 (post Phase 0 completion)

---

## Executive Summary

30 gaps identified across 4 severity tiers: 6 critical (commercial readiness), 8 major (audit readiness), 9 minor (documentation/polish), 7 meta-gaps (missing assessments). This plan organises remediation into 5 phases over 90 days, prioritising items that block revenue, regulatory approval, or investor due diligence.

**Current status (24 Feb 2026):** Phase 0 COMPLETE. Gaps #7, #15, #16, #17, #18 all **CLOSED** — 96 documents bulk-updated (commit 2d06198), 23 undated documents date-stamped, STALE_DOCUMENTATION_REGISTER updated. **25 of 30 gaps remain open.**

**Effort breakdown:**
- Engineering work: ~40-50 days
- Documentation work: ~7-12 days (reduced: bulk metric update complete)
- External engagements: ~3-5 vendor/legal engagements (parallel, not sequential)
- Total elapsed time: ~90 days (with parallelisation)

---

## Phase 0: Quick Wins (Days 1-3) — COMPLETE

**Goal:** Fix all documentation inconsistencies that can be addressed mechanically. Zero engineering risk.

### 0.1 Bulk Metric Update (Gaps #7, #16, #17, #18) — COMPLETE

**Status:** Completed 24 February 2026 (commit 2d06198). 96 files updated across all docs/ subdirectories.

Metrics updated to v1.37.0 ground truth:

| Find | Replace With | Files Changed |
|------|-------------|---------------|
| `158` / `169` / `~190` endpoints | `~167 HTTP endpoints` | ~25 |
| `30` / `32` route files | `55 route files` | ~8 |
| `290+ source files` | `416 source files` | ~8 |
| `2,211` / `2,211+` tests | `2,213+ tests` | ~45 |
| `49` / `41` / `30` tenant-scoped | `32 tenant-scoped models` | ~12 |
| `40+` / `49` Prisma models | `41 Prisma models` | ~4 |
| `20+ enums` | `17 enums` | ~2 |
| `8 tax types` / `8 federal tax types` | `9 tax types` | ~8 |
| `29` / `31` / `38` / `39` pages | `50 webapp pages` | ~10 |
| Version `1.33.0` | `1.37.0` | ~20 |
| `124` / `126` / `127` test files | `99 test files` | ~12 |
| `40+ RBAC` actions | `48 RBAC actions` | ~4 |

**Verification:** Final grep sweep confirmed zero stale metric values remain outside reference/tracking documents (STALE_DOCUMENTATION_REGISTER, ASSESSMENT_CURRENCY_REPORT, this plan).

### 0.2 Date-Stamp Undated Documents (Gap #15) — COMPLETE

**Status:** Completed 24 February 2026. 23 undated documents across governance/, compliance/, operations/, architecture/, and csf/ directories received a standard verification header. CSF templates received a template-specific variant. Two `[NEED: Date]` placeholders resolved.

**Format applied:**
```markdown
> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** Content verified
```

### 0.3 Patent Specification Metric Fix (Gap #18) — COMPLETE

**Status:** Completed 24 February 2026. `docs/legal/PATENT_SPECIFICATION.md` Para [0128]: "30 tables" → "32 tables".

---

## Phase 1: Legal & Regulatory Assessments (Days 1-14)

**Goal:** Produce the 4 missing legal/regulatory assessment documents. These are documentation deliverables — they assess whether external legal action is needed, but do not require code changes.

### 1.1 TASA 2009 Applicability Assessment (Gaps #3, #26)

**Document:** `docs/compliance/TASA_2009_APPLICABILITY_ASSESSMENT.md`

**Content:**
- Analysis of Tax Agent Services Act 2009 (TASA) definitions
- Assessment: Does ClearCompliance provide "tax agent services" per s 90-5?
- Key question: Is automated BAS preparation a "tax agent service"?
- TPB (Tax Practitioners Board) registration requirements if yes
- Exemptions analysis: software provider exemption, supervised service exemption
- Comparison to Xero/MYOB positioning (they avoid "tax agent" classification)
- Recommendation: Disclaimer language + operational boundaries

**Acceptance criteria:**
- [ ] Clear YES/NO conclusion on TASA applicability
- [ ] If YES: TPB registration pathway documented
- [ ] If NO: Supporting legal reasoning with exemption citations
- [ ] Disclaimer language drafted for UI and Terms of Use

**Effort:** 1 day (document drafting, no code)
**Dependency:** None. Should inform Phase 2 UI disclaimer work.

### 1.2 AFSL Applicability Opinion (Gaps #4, #25)

**Document:** `docs/compliance/AFSL_APPLICABILITY_ASSESSMENT.md`

**Content:**
- Corporations Act 2001, Part 7.6 analysis
- Does the payment pipeline (PayTo/BPAY/NPP/EFT) constitute a "non-cash payment facility" per s 763D?
- Does the trust account sub-ledger constitute "dealing in a financial product"?
- ASIC Regulatory Guide 36 (licensing) review
- Comparison to fintech precedents (Stripe Australia, Airwallex, Zeller)
- Assessment of exemptions: product issuer exemption, incidental financial services
- Recommendation: Licence required / Not required / External counsel needed

**Acceptance criteria:**
- [ ] Clear assessment of s 763D applicability to PayTo/BPAY/NPP features
- [ ] Trust account holding analysis (financial product or not?)
- [ ] Exemption analysis with citations
- [ ] If AFSL required: pathway and cost estimate
- [ ] If not required: risk mitigation language for Terms of Use

**Effort:** 1 day (document drafting)
**Dependency:** None
**Note:** This assessment may conclude "external legal counsel required for formal opinion" — that's an acceptable outcome. The goal is to document the question and preliminary analysis.

### 1.3 AML/CTF Risk Assessment (Gaps #5, #24)

**Document:** `docs/compliance/AMLCTF_RISK_ASSESSMENT.md`

**Content:**
- Anti-Money Laundering and Counter-Terrorism Financing Act 2006 analysis
- Does ClearCompliance provide a "designated service" per s 6?
- Relevant categories: remittance services (s 6, Table 1, Item 31-32), financial services
- Trust account + payment routing analysis: Is CC a "reporting entity"?
- AUSTRAC registration requirements if applicable
- Customer identification (KYC) requirements
- Suspicious matter reporting obligations
- Comparison: How do Xero/MYOB handle payment features without AUSTRAC registration?
- Recommendation: Register / Not required / Restructure payment features

**Acceptance criteria:**
- [ ] Designated service applicability assessment
- [ ] If applicable: AUSTRAC registration pathway
- [ ] If not applicable: reasoning documented with exemption citations
- [ ] KYC/CDD requirements mapped to current user onboarding
- [ ] Suspicious matter reporting assessment

**Effort:** 1 day (document drafting)
**Dependency:** None

### 1.4 Data Sovereignty Assessment (Gap #30)

**Document:** `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md`

**Content:**
- Map all data flows that cross Australian borders:
  - Anthropic API (USA) — AI features (chat, search, categorise)
  - GitHub (USA) — source code, CI/CD
  - npm registry (global CDN) — package dependencies
  - AWS ap-southeast-2 — production hosting (AU-resident)
- APP 8 (cross-border disclosure) compliance status
- Existing controls: AI consent gate (POST /v1/ai/consent), data minimisation
- Assessment: Is current APP 8 implementation sufficient?
- Cloud hosting data residency guarantee (AWS Sydney)
- Government data sovereignty requirements (if targeting government clients)
- Recommendation: Additional controls needed or current state sufficient

**Acceptance criteria:**
- [ ] Complete data flow map (all cross-border transfers)
- [ ] APP 8 compliance status per flow
- [ ] AWS data residency confirmation
- [ ] Government client suitability assessment
- [ ] Gap identification and remediation plan

**Effort:** 0.5 days (document drafting)
**Dependency:** None

---

## Phase 2: Security & Compliance Engineering (Days 7-30)

**Goal:** Implement the engineering changes that strengthen security posture and satisfy audit requirements.

### 2.1 MFA Enforcement (Gap #11)

**Scope:** WebAuthn model already exists in Prisma schema. Implementation needed:

**Tasks:**
1. MFA enrollment flow (POST /v1/auth/mfa/register, POST /v1/auth/mfa/verify)
2. MFA challenge on login (after password verification, before JWT issuance)
3. Recovery codes generation and storage (MfaRecoveryCode model exists)
4. Org-level MFA enforcement setting (require MFA for all users)
5. Webapp: MFA setup page, challenge modal, recovery code display
6. Grace period: 7 days after enforcement enabled before lockout
7. Tests: Unit + E2E for enrollment, challenge, recovery, enforcement

**Acceptance criteria:**
- [ ] TOTP and/or WebAuthn registration endpoints functional
- [ ] Login flow requires MFA when enrolled
- [ ] Recovery codes work as fallback
- [ ] Org admin can enforce MFA for all users
- [ ] 20+ unit tests covering MFA flows

**Effort:** 5-7 days
**Risk:** Medium (affects auth flow — critical path)
**Dependency:** None

### 2.2 PostgreSQL Row-Level Security (Gap #12)

**Scope:** Defence-in-depth layer below Prisma tenant isolation middleware.

**Tasks:**
1. RLS policies for top 10 highest-risk tables: LedgerEntry, AuditLog, Account, Period, BasReturn, Obligation, PayToAgreement, PayToPayment, OutboundPayment, EvidencePack
2. `SET app.current_org_id` via Prisma `$queryRaw` at connection acquisition
3. RLS policy: `USING (organisation_id = current_setting('app.current_org_id')::uuid)`
4. Migration script: `prisma migrate` with RLS CREATE POLICY statements
5. Integration tests: Verify RLS blocks cross-tenant access even if middleware is bypassed
6. Performance test: Verify RLS doesn't add measurable latency (index on organisation_id already exists)

**Acceptance criteria:**
- [ ] RLS policies on 10 tables
- [ ] `app.current_org_id` set per request
- [ ] Integration tests prove cross-tenant queries return empty
- [ ] No measurable latency impact
- [ ] Migration reversible

**Effort:** 3-4 days
**Risk:** Medium (Prisma + raw SQL interaction needs careful testing)
**Dependency:** None

### 2.3 Evidence Pack CLI Verifier (Gap #22)

**Scope:** Standalone Node.js CLI tool that verifies evidence pack integrity without platform access.

**Tasks:**
1. `packages/shared/src/evidence/cli-verifier.ts` — CLI entry point
2. Accepts: evidence pack (JSON or ZIP) + Ed25519 public key
3. Runs 7-point verification (already implemented in `verifier.ts`)
4. Outputs: PASS/FAIL with detailed results
5. Package as standalone binary via `pkg` or `esbuild` bundle
6. Documentation: README with usage examples

**Acceptance criteria:**
- [ ] `npx cc-verify --pack evidence.json --key public.pem` works
- [ ] 7-point verification matches server-side verifier exactly
- [ ] Works offline (no API calls)
- [ ] Tests: 10+ covering valid packs, tampered packs, missing files

**Effort:** 2-3 days
**Risk:** Low
**Dependency:** None

---

## Phase 3: Tax Law Compliance Engineering (Days 15-45)

**Goal:** Address the TAA 1953 division gaps and BAS workflow enhancements identified in the Tax Law Sufficiency Audit.

### 3.1 Refund Verification State Machine (Gap #2)

**Scope:** Implement the full refund-retention lifecycle per BASAAG 30 Aug 2012 and s 8AAZLGA TAA 1953.

**Prisma model:**
```
model RefundVerification {
  id                String   @id @default(uuid())
  organisationId    String
  basReturnId       String   @unique
  status            RefundVerificationStatus
  expectedAmount    Int      // cents
  retainedAmount    Int?     // cents
  atoNoticeDate     DateTime?
  infoRequestDate   DateTime?
  releaseDate       DateTime?
  offsetAmount      Int?     // cents
  slaDay14Alert     Boolean  @default(false)
  slaDay30Alert     Boolean  @default(false)
  slaDay60Alert     Boolean  @default(false)
  evidenceChecklist Json?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  organisation      Organisation @relation(...)
  basReturn         BasReturn    @relation(...)
}

enum RefundVerificationStatus {
  REFUND_EXPECTED
  REFUND_NOTIFIED
  INFO_REQUESTED
  UNDER_REVIEW
  RELEASED
  OFFSET
}
```

**Tasks:**
1. Prisma schema: RefundVerification model + RefundVerificationStatus enum
2. RefundVerificationService: state machine transitions with guard conditions
3. SLA timer logic: Day 14 auto-flag, Day 30 evidence prompt, Day 60 objection window
4. Routes: GET/POST/PATCH under /v1/bas/:id/refund-verification
5. Evidence checklist endpoint (returns checklist items for UI)
6. Secure messaging templates (3 templates per Vertical Slice Spec)
7. Webapp: Refund verification panel on BAS detail page
8. Audit logging for all state transitions
9. Tests: 25+ covering all 6 states, transitions, SLA timers, guard conditions

**Acceptance criteria:**
- [ ] 6-state machine with valid transition guards
- [ ] SLA day-14/30/60 alerts functional
- [ ] Evidence checklist rendered in UI
- [ ] All transitions logged in AuditLog
- [ ] BasReturn has refundVerification relation
- [ ] 25+ tests passing

**Effort:** 7-10 days
**Risk:** Medium (new Prisma model, migration, state machine complexity)
**Dependency:** None

### 3.2 PAYG Divisions Coverage (Gaps #8, #9, #10)

**Scope:** Extend tax calculation engine to handle three currently-absent TAA 1953 divisions.

#### 3.2.1 Div 14 — Non-Cash Benefits (Gap #8)

**Tasks:**
1. Add non-cash benefit calculation to PAYGW plugin (taxable value of benefits subject to withholding)
2. New LedgerEntryType: `PAYGW_NONCASH_BENEFIT`
3. BAS field mapping: Include in W1 (gross wages) and W2 (PAYGW withheld)
4. Tests: 10+ vectors from ATO non-cash benefit examples

**Effort:** 2-3 days

#### 3.2.2 Div 16 — Payer Obligations (Gap #8)

**Tasks:**
1. Payer obligation tracking in obligation system (reporting requirements, record-keeping)
2. Due date calculations for payer reporting obligations
3. Alert when payer obligations approaching deadline
4. Tests: 5+ covering due dates and obligation states

**Effort:** 1-2 days

#### 3.2.3 Div 18 — PAYG Credits/Refunds (Gap #9)

**Tasks:**
1. Credit tracking in ledger (PAYGW credits, refund entitlements)
2. BAS Label 4 (PAYG credit) population
3. Net payable/refundable calculation incorporating credits
4. Tests: 10+ vectors

**Effort:** 2-3 days

#### 3.2.4 Div 45 — PAYG Instalment Variations (Gap #10)

**Tasks:**
1. Variation request model (instalment amount or rate variation)
2. GDP uplift factor application logic
3. ATO-approved variation percentage handling
4. BAS T7/T8 field population for variations
5. Tests: 10+ vectors from ATO instalment variation examples

**Effort:** 2-3 days

**Total 3.2 effort:** 7-11 days
**Risk:** Medium (tax law complexity; must match ATO examples exactly)
**Dependency:** None

### 3.3 SBR Sandbox Integration (Gap #1)

**Scope:** Standard Business Reporting M2M lodgment via ATO SBR sandbox.

**Tasks:**
1. SBR payload builder: Transform BasReturn into SBR-compliant XML/JSON
2. SBR connector: HTTP client for ATO SBR sandbox endpoint
3. myGovID M2M credential management (store encrypted, rotate)
4. Submission queue with idempotency key: `sha256(org_id + bas_id)`
5. Retry: exponential backoff (5s, 30s, 2min, 10min), dead-letter after 4 attempts
6. Receipt ID capture → `BasReturn.atoReferenceNumber`
7. Outage handling: "Accepted but delayed" status, catch-up job
8. Routes: POST /v1/bas/:id/lodge-sbr, GET /v1/sbr/status/:submissionId
9. Tests: 20+ covering payload generation, queue, retry, dead-letter, outage handling

**Acceptance criteria:**
- [ ] SBR payload passes ATO sandbox validation
- [ ] Idempotent submission (no duplicate lodgments)
- [ ] Retry with exponential backoff
- [ ] Dead-letter with user notification after 4 failures
- [ ] ATO receipt ID stored on BasReturn
- [ ] Outage detection and catch-up job

**Effort:** 10-15 days
**Risk:** High (ATO sandbox access required; SBR spec complexity; myGovID M2M credential procurement)
**Dependency:** Requires ATO developer portal access and SBR sandbox credentials. This is the longest lead-time item.
**Note:** Cannot fully complete without ATO sandbox access. Build payload generation and queue logic first; wire to sandbox when credentials obtained.

---

## Phase 4: Connector Production-Readiness (Days 30-60)

**Goal:** Convert at least 2 connectors from mock to live (Gap #6).

### 4.1 Xero Live Connector

**Tasks:**
1. Register ClearCompliance as Xero app (developer.xero.com)
2. Implement OAuth 2.0 PKCE flow with token refresh
3. Map Xero invoice/bill/payment objects to CC ledger entries
4. Pagination handling (100/page, 50-page cap already designed)
5. Webhook subscription for real-time updates
6. Rate limiting (Xero: 60 calls/minute)
7. Contract tests: Verify mapping against Xero sandbox data
8. Certification: Apply for Xero App Store listing

**Effort:** 7-10 days
**Dependency:** Xero developer account
**Risk:** Medium (Xero certification review can take 2-4 weeks)

### 4.2 KeyPay Live Connector

**Tasks:**
1. Implement API key authentication
2. Map KeyPay payrun objects to CC ledger entries (payroll gross, PAYGW, super)
3. Pagination and rate limiting
4. Real data validation against known payroll scenarios
5. Tests: 15+ covering data mapping, edge cases, error handling

**Effort:** 4-5 days
**Dependency:** KeyPay developer account
**Risk:** Low (simpler API than Xero)

### 4.3 Bank Feed Connector (Basiq)

**Tasks:**
1. Implement Basiq OAuth 2.0 flow
2. Map Basiq transaction objects to CC bank feed entries
3. Account linking flow in webapp
4. Real-time webhook ingestion
5. Tests: 15+ covering mapping, deduplication, error handling

**Effort:** 5-7 days
**Dependency:** Basiq developer account
**Risk:** Medium (Basiq requires commercial agreement for production access)

---

## Phase 5: External Engagements & Final Polish (Days 45-90)

**Goal:** Engage external parties for items that cannot be done internally.

### 5.1 External Penetration Test (Gap #13)

**Action:** Engage an OWASP-certified penetration testing firm.

**Scope:**
- API endpoint security (all 167 endpoints)
- Authentication/authorization bypass attempts
- SQL injection, XSS, CSRF testing
- Tenant isolation red-teaming
- Evidence pack integrity attack vectors

**Estimated cost:** $8,000-15,000 (Australian pentest firm)
**Timeline:** 2-3 weeks engagement + 1 week report
**Dependency:** Phase 2 security work should be complete first

### 5.2 WCAG 2.1 AA Accessibility Audit (Gaps #14, #27)

**Action:** Engage accessibility specialist or run automated audit (axe-core + manual review).

**Scope:**
- All 50 webapp pages
- Keyboard navigation
- Screen reader compatibility
- Colour contrast ratios
- Form labelling
- Focus management

**Option A (internal):** Install axe-core, run automated scan, fix top issues. Effort: 3-5 days.
**Option B (external):** Engage accessibility consultant. Cost: $3,000-6,000. Timeline: 2 weeks.

**Recommendation:** Start with Option A (automated), fix critical issues, then engage Option B for certification.

### 5.3 Load/Performance Testing (Gap #28)

**Action:** Run structured load tests against staging environment.

**Tasks:**
1. k6 or Artillery test scripts for critical paths:
   - BAS preparation (target: <5s)
   - Evidence pack generation (target: <10s)
   - Ledger entry creation (target: <100ms p95)
   - Concurrent multi-tenant operations (10 orgs, 10 users each)
2. Run tests, capture results
3. Document in `docs/assessments/LOAD_TEST_RESULTS_2026-XX.md`

**Effort:** 2-3 days
**Dependency:** Staging environment with representative data volume

### 5.4 CSF Offer Document Placeholder Resolution (Gap #20)

**Action:** Replace all `[TBD]` and `[placeholder]` entries in `docs/csf/CSF_OFFER_DOCUMENT.md`.

**Tasks:**
1. Inventory all placeholders (company details, financials, cap table)
2. Fill with actual data or mark as "requires legal counsel input"
3. Engage securities lawyer for Corporations Act Part 6D.3A compliance review

**Effort:** 1 day (document work) + external legal review
**Dependency:** Business decisions (valuation, share structure, etc.)

### 5.5 External Timestamping for Evidence Packs (Gap #23)

**Action:** Evaluate and integrate RFC 3161 timestamping or blockchain anchoring.

**Options:**
- **RFC 3161 TSA (Time Stamping Authority):** DigiCert, GlobalSign. ~$0.10/timestamp. Standard, legally recognised.
- **Blockchain anchoring:** OpenTimestamps (Bitcoin), Ethereum. Free/low cost. Less legally established in AU.
- **ASIN/ISO standard:** ISO 18014-2 (TSA), ISO 18014-3 (linked tokens).

**Recommendation:** RFC 3161 TSA via DigiCert. Add timestamp to evidence pack manifest alongside Ed25519 signature.

**Effort:** 2-3 days engineering
**Dependency:** TSA provider agreement

### 5.6 Disaster Recovery Test Execution (Gap #21)

**Action:** Execute the DR plan documented in `docs/governance/disaster-recovery-bcp.md`.

**Tasks:**
1. Simulate database failure → restore from backup
2. Simulate application failure → redeploy from CI
3. Measure RTO (Recovery Time Objective) and RPO (Recovery Point Objective)
4. Document results in `docs/operations/DR_TEST_RESULTS_2026-XX.md`

**Effort:** 1-2 days
**Dependency:** AWS infrastructure deployed

---

## Phase Summary & Timeline

```
Day 0                    Day 14                  Day 30                  Day 45                  Day 60                  Day 90
│                        │                       │                       │                       │                       │
├── Phase 0 ─────────────┤                       │                       │                       │                       │
│   Quick wins (3 days)  │                       │                       │                       │                       │
│                        │                       │                       │                       │                       │
├── Phase 1 ─────────────┤                       │                       │                       │                       │
│   Legal assessments    │                       │                       │                       │                       │
│   (4 documents)        │                       │                       │                       │                       │
│                        │                       │                       │                       │                       │
├── Phase 2 ─────────────┼───────────────────────┤                       │                       │                       │
│   Security engineering │  MFA, RLS, CLI verify │                       │                       │                       │
│                        │                       │                       │                       │                       │
│          ├── Phase 3 ──┼───────────────────────┼───────────────────────┤                       │                       │
│          │  Tax law    │  Refund FSM, PAYG Div │  SBR sandbox          │                       │                       │
│          │  compliance │  coverage             │                       │                       │                       │
│          │             │                       │                       │                       │                       │
│          │             │           ├── Phase 4 ┼───────────────────────┤                       │                       │
│          │             │           │  Live     │  Xero, KeyPay, Basiq  │                       │                       │
│          │             │           │  connectors                       │                       │                       │
│          │             │           │           │                       │                       │                       │
│          │             │           │           │     ├── Phase 5 ──────┼───────────────────────┤
│          │             │           │           │     │  External       │  Pentest, WCAG,       │
│          │             │           │           │     │  engagements    │  load test, DR test   │
```

---

## Effort & Cost Summary

| Phase | Engineering Days | External Cost | Documents Produced |
|-------|-----------------|---------------|-------------------|
| **0: Quick Wins** | 1 | $0 | 0 (updates only) | **0.1 + 0.3 DONE; 0.2 pending** |
| **1: Legal Assessments** | 3 | $0 (internal drafts; external counsel $5K-10K if formal opinions needed) | 4 |
| **2: Security Engineering** | 10-14 | $0 | 0 |
| **3: Tax Law Compliance** | 24-36 | ATO sandbox access ($0 for sandbox) | 0 |
| **4: Live Connectors** | 16-22 | Xero/KeyPay/Basiq developer accounts ($0-500) | 0 |
| **5: External Engagements** | 5-8 | $11K-21K (pentest + WCAG + TSA) | 3 |
| **TOTAL** | **59-84 days** | **$16K-32K** | **7 new documents** |

---

## Priority Matrix

| Gap # | Gap | Phase | Priority | Blocks Revenue? | Blocks Audit? |
|-------|-----|-------|----------|----------------|--------------|
| ~~7~~ | ~~Stale metrics~~ | 0 | P0 | No | Yes | **CLOSED** (96 files, commit 2d06198) |
| 15 | Undated docs | 0 | P0 | No | Yes | Pending |
| ~~16-18~~ | ~~Inconsistent counts~~ | 0 | P0 | No | Yes | **CLOSED** (included in #7 fix) |
| 3 | TASA assessment | 1 | P1 | Possibly | Yes |
| 4 | AFSL opinion | 1 | P1 | Possibly | Yes |
| 5 | AML/CTF assessment | 1 | P1 | Possibly | Yes |
| 30 | Data sovereignty | 1 | P1 | No | Yes |
| 11 | MFA enforcement | 2 | P1 | No | Yes |
| 12 | PostgreSQL RLS | 2 | P1 | No | Yes |
| 22 | CLI verifier | 2 | P2 | No | No |
| 2 | Refund verification | 3 | P1 | Yes | Yes |
| 8-10 | PAYG divisions | 3 | P2 | No | Yes |
| 1 | SBR integration | 3 | P1 | Yes | Yes |
| 6 | Live connectors | 4 | P1 | Yes | No |
| 13 | Penetration test | 5 | P1 | No | Yes |
| 14/27 | WCAG audit | 5 | P2 | No | No |
| 28 | Load testing | 5 | P2 | No | No |
| 29 | Third-party security | 5 | P1 | No | Yes |
| 20 | CSF placeholders | 5 | P3 | No | No |
| 21 | DR test results | 5 | P2 | No | No |
| 23 | External timestamping | 5 | P3 | No | No |
| 19/24-26 | Missing legal docs | 1 | P1 | Possibly | Yes |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|-----------|
| ATO SBR sandbox access delayed | High | High | Build payload generation and queue logic without sandbox; wire later. Parallel-path with manual lodgment support. |
| Xero certification rejected or delayed | Medium | Medium | Ship with mock fallback. Users can connect Xero manually via CSV import. |
| TASA assessment concludes TPB registration required | Medium | High | Restructure product positioning as "compliance tool" not "tax agent service." Add disclaimer: "This software does not provide tax advice." |
| AFSL assessment concludes licence required | Low-Medium | Critical | Restructure payment features to use existing payment provider (licensed) as intermediary, not direct routing. |
| AML/CTF assessment triggers AUSTRAC registration | Low | High | Restructure trust account as client-directed (not CC-held). Remove "trust account" terminology if CC is intermediary. |
| MFA enforcement breaks existing user sessions | Medium | Medium | Implement grace period. Staged rollout with feature flag. |
| RLS policies conflict with Prisma middleware | Low | Medium | Extensive integration testing. Ability to disable RLS via feature flag if issues found. |

---

## Success Criteria (Day 90)

- [ ] All 153 documents have date stamps and correct version references
- [ ] 4 legal/regulatory assessments produced (TASA, AFSL, AML/CTF, Data Sovereignty)
- [ ] MFA functional and enforceable
- [ ] RLS policies on top 10 tables
- [ ] Evidence pack CLI verifier published
- [ ] Refund verification state machine operational
- [ ] PAYG Div 14/16/18/45 coverage implemented
- [ ] SBR payload generation complete (sandbox wiring dependent on ATO access)
- [ ] At least 2 live connectors (Xero + KeyPay)
- [ ] Penetration test engaged (report may arrive after Day 90)
- [ ] WCAG automated scan completed, critical issues fixed
- [ ] Load test baseline documented
- [ ] All 2,213+ tests still passing (zero regressions)

---

**Approved by:** [Pending]
**Next review:** Day 30 milestone checkpoint
