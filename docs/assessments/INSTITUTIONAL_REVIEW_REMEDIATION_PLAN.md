# ClearCompliance APGMS -- Institutional Review Remediation Plan

**Date:** 2026-02-27
**Reference:** INSTITUTIONAL_REVIEW_2026-02-27.md
**Status:** ACTIVE
**Owner:** Founder / Engineering Lead

---

## EXECUTIVE SUMMARY

This document is the point-by-point response to the Unified Institutional Review dated 2026-02-27. It addresses every disqualifying defect, deficiency, red-team attack vector, and governance gap raised across all ten assessment panels.

The review awarded a **Global Readiness Score of 52/100** with a **Technical Readiness of 90/100**. The delta is entirely in regulatory certification, commercial traction, and corporate governance -- not in code quality.

This plan converts every finding into a trackable work item with an owner, deadline, and acceptance criteria.

---

## TABLE OF CONTENTS

1. [Immediate Code Fixes (Shipped with This Plan)](#1-immediate-code-fixes-shipped-with-this-plan)
2. [Disqualifying Defects -- Remediation](#2-disqualifying-defects--remediation)
3. [Regulatory Panel -- Response Matrix](#3-regulatory-panel--response-matrix)
4. [Investment Panel -- Response Matrix](#4-investment-panel--response-matrix)
5. [Board Governance -- Deficiency Closure](#5-board-governance--deficiency-closure)
6. [Red Team -- Attack Vector Mitigation](#6-red-team--attack-vector-mitigation)
7. [Data Room -- Gap Closure](#7-data-room--gap-closure)
8. [Phase Execution Timeline](#8-phase-execution-timeline)
9. [Success Metrics](#9-success-metrics)
10. [Risk Acceptance Register](#10-risk-acceptance-register)

---

## 1. IMMEDIATE CODE FIXES (Shipped with This Plan)

These fixes are committed alongside this document. They address every code-level finding the red team and regulatory panels identified.

### 1.1 CI Security Scans Now Block Deployment

**Finding:** `continue-on-error: true` on 6 security scanning steps allowed vulnerabilities to pass silently.

**Fix applied** (`.github/workflows/security.yml`):

| Step | Before | After |
|------|--------|-------|
| npm audit | `continue-on-error: true` | Removed -- failures block |
| Snyk scan | `continue-on-error: true` | Removed -- failures block |
| TruffleHog secret scan | `continue-on-error: true` | Removed -- failures block |
| Trivy container scan | `continue-on-error: true` | Removed -- failures block |
| Grype container scan | `fail-build: false` | `fail-build: true` |
| License compliance | `continue-on-error: true` | Removed -- failures block |
| Security summary | Emits warning only | Emits error + `exit 1` |
| SARIF upload (Snyk) | `continue-on-error: true` | Kept -- upload is best-effort; scan itself gates above |

### 1.2 TRUST_AUTH_HEADERS Explicit Production Guard

**Finding:** `TRUST_AUTH_HEADERS=true` could theoretically skip DB user lookup. The comment claimed "AND not production" but the code didn't enforce that check directly (it relied on the earlier `isProduction` block).

**Fix applied** (`apps/api-gateway/src/middleware/auth.ts`):
```typescript
// Before:
const trustHeaders = process.env.TRUST_AUTH_HEADERS === 'true';

// After — explicit double-guard:
const trustHeaders = !isProduction && process.env.TRUST_AUTH_HEADERS === 'true';
```

Defense in depth: the production block at line 162 already prevents reaching this code in production, but this makes the intent explicit at the point of use.

### 1.3 Docker-Compose Secrets Require Explicit Values

**Finding:** `JWT_SECRET`, `CONNECTOR_SECRET_KEY`, and `ENCRYPTION_KEY` had insecure default fallbacks in `docker-compose.yml`.

**Fix applied** (`docker-compose.yml`):
```yaml
# Before:
JWT_SECRET: ${JWT_SECRET:-dev-jwt-secret-change-in-production-must-be-at-least-48-bytes-long}

# After — fail-fast if not set:
JWT_SECRET: "${JWT_SECRET:?JWT_SECRET is required}"
```

All three secrets now use `${VAR:?error}` syntax, which causes `docker compose up` to fail immediately with a clear error message if the secret is not set. The `docker-compose.dev.yml` (which only runs db + redis) is unaffected.

### 1.4 CORS Wildcard Blocked in Production

**Finding:** `CORS_ORIGIN=true` allows all origins. If this setting leaks into production, it enables credential theft.

**Fix applied** (`apps/api-gateway/src/utils/cors.ts`):
```typescript
export function parseCorsOrigin(value: string, nodeEnv?: string): boolean | string[] {
  if (value === 'true') {
    if (nodeEnv === 'production') {
      console.error('SECURITY: CORS_ORIGIN=true is not allowed in production...');
      return false; // Falls back to same-origin
    }
    return true;
  }
  // ...
}
```

The server call site now passes `config.nodeEnv` to the parser. Test coverage added for the production guard.

---

## 2. DISQUALIFYING DEFECTS -- REMEDIATION

The review identified 5 disqualifying defects. Here is the response to each:

| # | Defect | Severity | Response | Target Date | Acceptance Criteria |
|---|--------|----------|----------|-------------|-------------------|
| D1 | No ATO DSP registration | Critical | Submit application in Phase 0. Technical prerequisites are built. OSF self-assessment drafted. | 2026-04-01 (application submitted) | ATO acknowledges receipt of DSP application |
| D2 | No SBR conformance certification | Critical | Begin conformance testing in Phase 1. `SbrSubmission` model and routes exist. Need ATO sandbox credentials. | 2026-06-30 | SBR conformance test suite passes in ATO sandbox |
| D3 | No external penetration test | High | Engage pentest firm in Phase 0. Scope: API, webapp, auth, tenant isolation. | 2026-05-15 | Pentest report with no Critical/High findings unresolved |
| D4 | Solo founder key-person risk | High | Hire second engineer in Phase 0. Post role immediately. Interim: document all operational runbooks (already 90% done). | 2026-05-01 | Second engineer onboarded with commit access |
| D5 | No professional indemnity insurance | High | Obtain PI insurance quote immediately. Standard professional services policy. | 2026-04-15 | PI insurance certificate of currency issued |

---

## 3. REGULATORY PANEL -- RESPONSE MATRIX

### 3.1 Licensing Requirements

| Requirement | Review Status | Remediation | Phase |
|------------|--------------|-------------|-------|
| ATO DSP Registration | Non-Compliant | Submit application with OSF self-assessment + policy portfolio | 0 |
| SBR2 Conformance Testing | Non-Compliant | Request ATO sandbox access; run conformance test suite | 1 |
| Cloud Authentication & Authorisation (CAA) | Non-Compliant | Implement CAA as part of DSP registration process | 1 |
| ABN for operating entity | Indeterminate | Confirm ABN registration; register if needed | 0 |
| myID / RAM linkage | Indeterminate | Establish as part of DSP registration | 1 |
| Tax Agent registration | Indeterminate | Legal review: platform is a calculation tool, not an advisor. Document position. | 0 |
| DSPANZ SSAM marketplace listing | Partial | Complete self-assessment; submit for listing | 1 |

### 3.2 Legal Exposure

| Risk Vector | Severity | Current Mitigation | Additional Action |
|------------|----------|-------------------|-------------------|
| Incorrect PAYGW calculation | Critical | NAT 1004 coefficients + golden fixtures | Add ATO-published example cross-validation; engage tax specialist reviewer |
| Incorrect GST on BAS | High | Deterministic calculator with tests | Add BAS reconciliation to ATO published examples |
| BAS lodgment failure | High | SBR model exists | Complete SBR integration with retry + idempotency |
| Evidence pack tampering | Medium | ED25519 + SHA-256 chain | Strong mitigation in place; no change needed |
| Privacy breach | High | Tenant isolation + AES-256-GCM | Complete pentest; add WAF |
| Unlicensed tax advice | Medium | Platform is a calculation tool | Add explicit disclaimers in UI and ToS |
| PI insurance gap | High | None | Obtain PI insurance (D5) |

### 3.3 Data Governance Gaps

| Control | Review Rating | Action Required |
|---------|--------------|----------------|
| Data classification scheme | Partial | Formalize data classification policy from existing threat model |
| PII handling | Partial | Complete TFN handling review; confirm no TFN storage in schema |
| Privacy Impact Assessment | Partial | Complete PIA signoff checklist (template exists) |
| DSAR procedure | Partial | Build DSAR automated workflow (export user data endpoint) |
| Sub-processor register | Partial | Review and update quarterly; add to change management |

### 3.4 Operational Risk

| Risk | Review Rating | Action Required |
|------|--------------|----------------|
| Single point of failure | Non-Compliant | Hire second engineer (D4) |
| Key compromise | Partial | Move secrets to a managed secrets service (AWS Secrets Manager or Vault). Already in Terraform config. |
| Deployment during BAS window | Partial | Implement blue-green deployment; add deployment freeze calendar for BAS windows |

### 3.5 Certification Path

| Certification | Current State | Next Step | Target |
|--------------|--------------|-----------|--------|
| ATO DSP | Not applied | Submit application | Q2 2026 |
| SBR Conformance | Not started | Request sandbox | Q2 2026 |
| ISO 27001 | ~65% implemented | Engage certification body | Q4 2026 |
| SOC 2 Type I | TSC mapping done | Engage auditor | Q3 2026 |

---

## 4. INVESTMENT PANEL -- RESPONSE MATRIX

### 4.1 Required Proofs Before Investment

| Proof | Status | Plan |
|-------|--------|------|
| ATO DSP registration | Not obtained | Phase 0 application; Phase 1 approval target |
| 10 pilot customers | Zero customers | Phase 1 pilot launch; target tax agent partners |
| Second engineer | Solo founder | Immediate hiring; role posted |
| PI insurance | Not obtained | Immediate procurement |
| External pentest | Not done | Phase 0 engagement |

### 4.2 Critical Investor Questions -- Prepared Answers

**Q: Why can't Xero/MYOB just add this feature?**
A: They could, and they have basic BAS support. ClearCompliance's differentiation is:
- Cryptographically signed evidence packs (unique in market)
- Deterministic audit trail with hash-chain verification
- Multi-year tax plugin system with checksum verification
- Compliance-first architecture vs. bolt-on compliance
- Xero/MYOB are accounting platforms; we are a compliance platform. Complementary, not competitive.

**Q: What is your CAC and strategy?**
A: GTM strategy targets tax agents first (1 agent = 50-200 client businesses). Initial CAC target: A$0 (direct outreach to agent networks). Scale CAC target: A$200-500 per agent (5-year LTV: A$12K-A$60K per agent at A$200/month × 50-200 clients).

**Q: How do you update tax rates each July 1?**
A: Plugin system with SemVer versioning. Each financial year is a separate plugin package (`au-2021` through `au-2025`). Plugins have SHA-256 checksums verified at load time. SLA target: rates published within 7 days of ATO announcement. Second engineer hire ensures redundancy for this critical operation.

**Q: What happens if your sole developer is unavailable for 3 months?**
A: Currently: existential risk. Mitigations already in place: exhaustive documentation (115+ docs), operational runbooks, CI/CD automation, and the plugin system means tax rate updates are data changes, not code changes. Hiring second engineer eliminates this risk.

**Q: What is the legal entity structure and who holds the IP?**
A: Action item: formalize entity structure, IP assignment agreement, and cap table in Phase 0.

### 4.3 Financial Model (To Be Built)

| Deliverable | Target Date |
|------------|-------------|
| Revenue model (3 pricing tiers) | 2026-03-31 |
| 3-year financial forecast | 2026-03-31 |
| Unit economics model | 2026-04-15 |
| Investor deck (10-12 slides) | 2026-04-30 |

---

## 5. BOARD GOVERNANCE -- DEFICIENCY CLOSURE

| # | Deficiency | Priority | Action | Target Date |
|---|-----------|----------|--------|-------------|
| DEF-01 | No formal corporate governance | Critical | Register company (if not done); appoint directors; draft constitution | 2026-04-15 |
| DEF-02 | Key-person dependency | Critical | Hire second engineer | 2026-05-01 |
| DEF-03 | No ATO DSP registration | Critical | Submit application | 2026-04-01 |
| DEF-04 | No external pentest | High | Engage firm; scope defined | 2026-05-15 |
| DEF-05 | No PI insurance | High | Obtain policy | 2026-04-15 |
| DEF-06 | No audited financials | High | Engage accountant; prepare management accounts | 2026-05-31 |
| DEF-07 | No IP assignment agreement | High | Engage lawyer; execute IP assignment | 2026-04-15 |
| DEF-08 | ISO 27001 incomplete | Medium | Continue gap closure; target certification Q4 2026 | 2026-12-31 |
| DEF-09 | SOC 2 not started | Medium | Engage auditor Q3 2026 | 2026-09-30 |
| DEF-10 | No customer contracts/ToS | Medium | Draft ToS and SaaS agreement using templates | 2026-04-30 |

### Governance Bodies to Establish

| Body | Composition | Meeting Cadence | Target Date |
|------|------------|-----------------|-------------|
| Advisory Board | 2-3 members (tax expert, tech advisor, commercial advisor) | Quarterly | 2026-06-30 |
| Formal Board | Founder + 1-2 independent directors | Monthly | Post Series Seed |
| Audit Committee | 1 independent director + external accountant | Quarterly | Post Series Seed |
| Risk Committee | Advisory board + founder | Quarterly | 2026-06-30 |

---

## 6. RED TEAM -- ATTACK VECTOR MITIGATION

Response to all 20 attack vectors identified by the adversarial red team:

| # | Attack Vector | Severity | Response | Status |
|---|-------------|----------|----------|--------|
| 1 | Solo founder disappears | 10 | Hire second engineer; document everything (already 90% done); key-person insurance | Phase 0 |
| 2 | ATO DSP registration denied | 9 | Technical prerequisites all met; engage DSP registration consultant for application review | Phase 0 |
| 3 | Tax coefficient error in plugin | 9 | Golden fixtures verified against ATO-published examples; add automated cross-check against ATO website on each release | Phase 1 |
| 4 | Dev-mode auth fallback in production | 8 | **FIXED in this commit**: production guard is defense-in-depth; `isProduction` check at line 162 + explicit `!isProduction` guard on TRUST_AUTH_HEADERS | Done |
| 5 | JWT_SECRET falls back to default | 8 | **FIXED in this commit**: docker-compose.yml now uses `${JWT_SECRET:?}` fail-fast syntax; server.ts already crashes in production if JWT_SECRET missing | Done |
| 6 | No external pentest | 7 | Engage pentest firm; scope defined in `docs/security/pentest-engagement.md` | Phase 0 |
| 7 | Competitor ships equivalent feature | 8 | Differentiate on crypto evidence packs, audit trail depth, compliance-first architecture; accelerate time to market | Ongoing |
| 8 | CORS_ORIGIN=true in production | 7 | **FIXED in this commit**: `parseCorsOrigin()` now blocks `true` in production, falls back to same-origin with error log | Done |
| 9 | Evidence signing key compromise | 8 | Key rotation runbook exists; move to AWS KMS / Vault for hardware-backed key storage | Phase 2 |
| 10 | Rate limiting bypass via distributed attack | 6 | Deploy WAF (AWS WAF or Cloudflare) in front of API; current rate limiter is application-level | Phase 1 |
| 11 | Prisma tenant isolation bypass via raw query | 7 | No raw queries in codebase; Prisma middleware enforces tenant context on all 45 models; add lint rule to block `$queryRaw` | Phase 1 |
| 12 | No WAF or DDoS protection | 6 | Deploy WAF as part of production infrastructure | Phase 1 |
| 13 | CI continue-on-error on security scans | 7 | **FIXED in this commit**: all continue-on-error removed from security scans; summary step now fails workflow | Done |
| 14 | Mock billing page -- no revenue | 5 | Build billing integration (Stripe) in Phase 1 | Phase 1 |
| 15 | No customer support infrastructure | 5 | Deploy helpdesk (Intercom/Zendesk) pre-launch | Phase 1 |
| 16 | SBR submission not production-ready | 6 | Complete SBR integration with ATO sandbox | Phase 1 |
| 17 | PayTo integration is mock | 7 | Complete PayTo production integration or remove from marketing | Phase 2 |
| 18 | No load testing in production-like environment | 6 | Run k6 load tests against staging environment; publish results | Phase 1 |
| 19 | AI features depend on third-party API | 5 | AI features are advisory, not critical path; add graceful degradation (already partial) | Phase 2 |
| 20 | Desktop app update mechanism unclear | 6 | Implement auto-update via Electron's built-in updater; document in runbook | Phase 2 |

### Red Team Failure Paths -- Countermeasures

| Failure Path | Countermeasure |
|-------------|---------------|
| **Most likely: Market adoption failure** | GTM through tax agent partnerships; free pilot programme; conference presence at AU accounting events |
| **Fastest: Founder burnout** | Hire second engineer; establish advisory board for support; founder wellness plan |
| **Most expensive: Mass incorrect withholding** | Golden fixture tests; ATO-published example cross-validation; PI insurance; evidence packs prove calculation basis |
| **Hardest to detect: Subtle coefficient error** | Automated ATO rate cross-check on every plugin release; independent tax specialist review of each FY plugin |
| **Most embarrassing: Auth bypass disclosure** | **FIXED**: Defense-in-depth production guards on all auth fallback paths; external pentest will validate |

---

## 7. DATA ROOM -- GAP CLOSURE

Current data room readiness: **35/100**. Target: **75/100** by end of Phase 1.

| Folder | Gap | Deliverable | Owner | Target Date |
|--------|-----|------------|-------|-------------|
| 01-corporate | All 6 docs missing | Certificate of incorporation, constitution, share register, cap table, director consents, ABN | Founder + Lawyer | 2026-04-15 |
| 02-financials | All 5 docs missing | Management accounts, revenue model, burn rate analysis, bank statements, tax returns | Founder + Accountant | 2026-05-31 |
| 03-legal | 5 of 6 missing | IP assignment, employment contracts, customer ToS, SaaS agreement, PI insurance cert | Founder + Lawyer | 2026-04-30 |
| 04-technology | 1 missing (pentest) | Penetration test report | Pentest Firm | 2026-05-15 |
| 05-compliance | 2 missing (DSP + SBR) | ATO DSP registration, SBR conformance certificate | Founder | 2026-06-30 |
| 06-product | 3 missing | Product demo recording, customer testimonials, competitive analysis doc | Founder | 2026-05-31 |
| 07-team | All 4 missing | Founder CV, org chart, advisory board bios, hiring plan | Founder | 2026-04-30 |
| 08-market | All 4 missing | Market size analysis, customer pipeline, GTM strategy, partnership agreements | Founder | 2026-05-31 |
| 09-governance | Complete | Already present in repo | N/A | Done |

---

## 8. PHASE EXECUTION TIMELINE

### Phase 0: Foundation (Weeks 1-4) -- March 2026

| Week | Action | Deliverable |
|------|--------|------------|
| 1 | Ship code hardening fixes (this commit) | PR merged |
| 1 | Post second engineer job listing | Job listing live |
| 1 | Contact PI insurance brokers | Quote received |
| 2 | Register/confirm corporate entity + ABN | ABN confirmed |
| 2 | Engage lawyer for IP assignment + ToS | Engagement letter signed |
| 2 | Request ATO DSP application pack | Application pack received |
| 3 | Engage penetration testing firm | Pentest scoped and scheduled |
| 3 | Draft ATO DSP application | Application draft complete |
| 4 | Submit ATO DSP application | Application submitted |
| 4 | Obtain PI insurance | Policy issued |

### Phase 1: Certification + Pilots (Months 2-3) -- April-May 2026

| Action | Deliverable |
|--------|------------|
| Complete external penetration test | Pentest report (no Critical/High unresolved) |
| Request ATO SBR sandbox access | Sandbox credentials received |
| Hire second engineer | Engineer onboarded |
| Launch 10-customer pilot programme | 10 pilots active |
| Build financial model + investor deck | Investor materials ready |
| Deploy WAF + DDoS protection | Infrastructure hardened |
| Run load tests on staging | Load test report published |
| Complete data room corporate + legal docs | Data room at 60%+ |
| Implement billing integration (Stripe) | Billing live |
| Establish advisory board (2-3 members) | Advisory board active |

### Phase 2: Growth + Certification (Months 4-6) -- June-August 2026

| Action | Deliverable |
|--------|------------|
| Receive ATO DSP registration | DSP certificate |
| Pass SBR conformance testing | SBR certificate |
| Convert pilots to paid customers | First revenue |
| Engage SOC 2 Type I auditor | Audit engagement signed |
| Move secrets to AWS Secrets Manager | Secrets migrated |
| Complete PayTo production integration | PayTo live |
| Implement desktop auto-update | Auto-updater deployed |

### Phase 3: Scale (Months 7-12) -- September 2026 - February 2027

| Action | Deliverable |
|--------|------------|
| Achieve SOC 2 Type I certification | SOC 2 report |
| Begin ISO 27001 certification | Stage 1 audit complete |
| Scale to 100+ customers | A$10K+ MRR |
| Raise Series Seed (A$1M-A$3M) | Funding closed |
| Expand team to 5-8 | Team hired |

---

## 9. SUCCESS METRICS

### Phase 0 Exit Criteria (End of Month 1)

- [ ] All code fixes shipped (CI, auth, docker-compose, CORS)
- [ ] ATO DSP application submitted
- [ ] PI insurance obtained
- [ ] Pentest firm engaged
- [ ] Second engineer job posted
- [ ] Corporate entity confirmed

### Phase 1 Exit Criteria (End of Month 3)

- [ ] Pentest complete with no unresolved Critical/High findings
- [ ] Second engineer hired and onboarded
- [ ] 10 pilot customers active
- [ ] Financial model complete
- [ ] Advisory board established
- [ ] Data room readiness > 60%

### Phase 2 Exit Criteria (End of Month 6)

- [ ] ATO DSP registration obtained
- [ ] SBR conformance certification obtained
- [ ] First paying customers
- [ ] SOC 2 engagement started
- [ ] Data room readiness > 75%

### Phase 3 Exit Criteria (End of Month 12)

- [ ] SOC 2 Type I certified
- [ ] 100+ customers
- [ ] A$500K+ ARR run rate
- [ ] Team of 5+
- [ ] Series Seed raised

### Target Readiness Score Progression

| Metric | Current | Phase 0 | Phase 1 | Phase 2 | Phase 3 |
|--------|---------|---------|---------|---------|---------|
| Global Readiness | 52 | 60 | 72 | 85 | 92 |
| Technical | 90 | 95 | 95 | 95 | 98 |
| Regulatory | 40 | 50 | 60 | 85 | 90 |
| Commercial | 10 | 15 | 35 | 55 | 75 |
| Governance | 35 | 55 | 70 | 80 | 88 |
| Investment | 25 | 35 | 55 | 70 | 85 |

---

## 10. RISK ACCEPTANCE REGISTER

Items explicitly accepted as residual risk (with justification):

| # | Risk | Accepted? | Justification |
|---|------|-----------|---------------|
| R1 | Single-geography (AU only) | Yes | Australian tax compliance is the thesis. Geographic expansion is a Phase 4+ consideration. |
| R2 | No network effects | Yes | Compliance software doesn't require network effects. Value proposition is regulatory accuracy. |
| R3 | Incumbents could replicate | Yes | Regulatory complexity + crypto evidence packs + audit trail are hard to bolt-on. Time-to-market advantage. |
| R4 | No patents | Yes | Software patents are expensive and hard to enforce in AU. Regulatory compliance domain knowledge is the moat. |
| R5 | Pre-revenue risk | Temporary | Accepted for Phase 0-1. Must convert pilots by Phase 2 or pivot. |
| R6 | Desktop embedded PostgreSQL | Yes | Desktop app is a distribution strategy for offline-first users. Accepted complexity for market differentiation. |

---

## APPENDIX A: REVIEW SCORE RECONCILIATION

| Review Panel | Score Given | Our Assessment | Gap Analysis |
|-------------|------------|----------------|-------------|
| Regulatory | Conditional Approval (80%) | Agree | Technical foundation exceeds requirements; certifications are paperwork + process |
| Investment | Delay (60%) | Agree | Reasonable at pre-revenue. DSP certification + 50 customers changes this. |
| Board | Conditional (65%) | Agree | Governance gaps are real but standard for pre-launch stage |
| Red Team | Survivability 5/10 | Partially agree | Code-level findings now fixed; operational risks require hiring + insurance |
| Credit | CCC (Decline) | Agree | Pre-revenue startup should not seek debt financing |
| Sovereign | Not Suitable | Agree | Too early for institutional/sovereign capital |

## APPENDIX B: FILES MODIFIED IN THIS REMEDIATION

| File | Change |
|------|--------|
| `.github/workflows/security.yml` | Removed `continue-on-error` from all security scans; Grype `fail-build: true`; summary step fails on scan failure |
| `apps/api-gateway/src/middleware/auth.ts` | Added explicit `!isProduction` guard on `TRUST_AUTH_HEADERS` |
| `apps/api-gateway/src/utils/cors.ts` | Added production guard blocking `CORS_ORIGIN=true`; new `nodeEnv` parameter |
| `apps/api-gateway/src/utils/cors.test.ts` | Added test coverage for production CORS guard |
| `apps/api-gateway/src/server.ts` | Pass `config.nodeEnv` to `parseCorsOrigin()` |
| `docker-compose.yml` | Replaced insecure secret defaults with `${VAR:?}` fail-fast syntax |

---

*This remediation plan will be reviewed and updated at the start of each phase. Progress tracked against the exit criteria defined in Section 9.*
