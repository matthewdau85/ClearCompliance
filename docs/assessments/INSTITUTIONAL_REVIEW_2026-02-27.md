# ClearCompliance APGMS -- Unified Institutional Review

**Date:** 2026-02-27
**System:** ClearCompliance -- Automated PAYGW & GST Management System (APGMS)
**Version:** v1.41.0
**Codebase:** TypeScript monorepo (Fastify API + React webapp + Electron desktop + Capacitor mobile)
**Test Count:** 2,764 tests across 159 files (137 `.test.ts` files)
**Assessment Panels:** Regulatory | Investment | Board Governance | Red Team | Infrastructure Qualification

---

## TABLE OF CONTENTS

1. [Assumptions Register](#1-assumptions-register)
2. [Part I -- Regulatory Assessment](#part-i--regulatory-assessment)
3. [Part II -- Investment Committee Evaluation](#part-ii--investment-committee-evaluation)
4. [Part III -- Board Governance Dossier](#part-iii--board-governance-dossier)
5. [Part IV -- Adversarial Red Team Report](#part-iv--adversarial-red-team-report)
6. [Part V -- Unified Execution Blueprint](#part-v--unified-execution-blueprint)
7. [Part VI -- Data Room Structure](#part-vi--data-room-structure)
8. [Part VII -- Series A Readiness](#part-vii--series-a-readiness)
9. [Part VIII -- Regulatory Submission Pack](#part-viii--regulatory-submission-pack)
10. [Part IX -- Prudential Supervisory Examination](#part-ix--prudential-supervisory-examination)
11. [Part X -- Sovereign & Institutional Credit Assessment](#part-x--sovereign--institutional-credit-assessment)
12. [Final Synthesis -- Global Readiness](#final-synthesis--global-readiness)

---

## 1. ASSUMPTIONS REGISTER

| # | Assumption | Confidence | Basis |
|---|-----------|------------|-------|
| A1 | System is pre-revenue, pre-launch | High | No billing integration beyond mock; DEMO_MODE flag present |
| A2 | Solo founder / small team (<5) | High | Single CODEOWNERS entry; git history pattern; solo dev workflow scripts |
| A3 | No ATO DSP registration yet obtained | High | DSP compliance docs are readiness assessments, not certificates |
| A4 | No external penetration test completed | Medium | `pentest-results-template.md` exists but is a template, not results |
| A5 | No SOC 2 or ISO 27001 certification yet | High | Gap assessments present, engagement docs are templates |
| A6 | ATO SBR sandbox not yet integrated | Medium | `SbrSubmission` model exists; routes present; no production credential evidence |
| A7 | PayTo integration is mock/sandbox only | High | PayTo models exist; connector code references mock provider |
| A8 | Target market is Australian SMBs + tax agents | High | All tax logic is AU-specific; agent/client multi-org model |
| A9 | Desktop app is distribution strategy for offline-first | High | Embedded PostgreSQL + auto-migration in Electron shell |
| A10 | No external funding raised to date | Medium | No investor docs, cap table, or funding artifacts in repo |

---

# PART I -- REGULATORY ASSESSMENT

*Panel: Financial Regulator Examiner, Prudential Supervisor, Tax Authority Systems Architect, Data Protection Authority Auditor, Digital Service Provider Certifier, Forensic Accounting Investigator*

---

## 1. Regulatory Classification

| Attribute | Classification |
|-----------|---------------|
| **System Type** | Digital Service Provider (DSP) software -- tax compliance platform |
| **Regulatory Regime** | ATO DSP Operational Security Framework; Tax Agent Services Act 2009; Privacy Act 1988; Cyber Security Act 2024 |
| **Data Classification** | Sensitive financial data (PAYGW, GST, payroll, BAS) |
| **Risk Tier** | High -- handles statutory obligation calculations and lodgment |
| **Systemic Importance** | Low (pre-launch) -- increases with adoption |

## 2. Licensing Requirements

| Requirement | Status | Rating | Confidence |
|------------|--------|--------|------------|
| ATO DSP Registration | Not obtained | Non-Compliant | High |
| SBR2 Conformance Testing | Not completed | Non-Compliant | High |
| Cloud Authentication & Authorisation (CAA) | Not implemented | Non-Compliant | High |
| ABN for operating entity | Indeterminate | Indeterminate | Low |
| myID / RAM linkage | Indeterminate | Indeterminate | Low |
| Tax Agent registration (if offering agent services) | Indeterminate | Indeterminate | Medium |
| DSPANZ SSAM marketplace listing | Self-assessment done | Partial | High |

## 3. Legal Exposure

| Risk Vector | Severity | Mitigation Present |
|------------|----------|-------------------|
| Incorrect PAYGW calculation leading to ATO penalty for user | Critical | ATO NAT 1004 coefficient formula implemented with golden fixture tests |
| Incorrect GST calculation on BAS | High | Deterministic calculator with exemption/input-taxed handling |
| BAS lodgment failure or corruption | High | SBR submission model exists but no production integration |
| Evidence pack tampering allegation | Medium | ED25519 signing + SHA-256 hash chain -- strong mitigation |
| Privacy breach (payroll data) | High | Tenant isolation middleware (45 models), AES-256-GCM encryption |
| Unlicensed tax advice | Medium | Platform presents as calculation tool, not advisor; needs legal review |
| Professional indemnity gap | High | No evidence of PI insurance; `LIABILITY_INSURANCE_ASSESSMENT` is an advisory doc |

## 4. Data Governance

| Control | Rating | Confidence | Evidence |
|---------|--------|------------|----------|
| Data classification scheme | Partial | High | Threat model classifies assets; no formal data classification policy |
| Tenant isolation | Compliant | High | Prisma middleware enforces orgId on 45 models, default-deny |
| Encryption at rest | Compliant | High | AES-256-GCM for connector credentials; DB-level encryption delegated to provider |
| Encryption in transit | Compliant | High | TLS 1.3 required; HSTS in production |
| Data retention policy | Compliant | High | 7-year retention documented; soft-delete on 4 models |
| PII handling | Partial | Medium | TFN handling policy exists; no TFN currently stored in schema |
| Privacy Impact Assessment | Partial | High | PIA document exists as template; signoff not completed |
| DSAR procedure | Partial | Medium | Procedure documented but no automated workflow |
| Data sovereignty | Compliant | High | AWS ap-southeast-2 (Sydney) mandated in Terraform config |
| Sub-processor register | Partial | Medium | Document exists but needs regular maintenance |

## 5. Operational Risk

| Risk | Severity | Likelihood | Control | Rating |
|------|----------|-----------|---------|--------|
| Single point of failure (solo dev) | Critical | High | None | Non-Compliant |
| Database corruption | High | Low | PITR backups, hash-chain verification | Partial |
| Key compromise (ED25519 / JWT) | Critical | Low | Env-var storage; key rotation runbook exists | Partial |
| Connector credential leak | High | Low | AES-256-GCM encryption with key versioning | Compliant |
| Rate table staleness (new FY) | High | Medium | Plugin system with SemVer + checksums | Compliant |
| Deployment failure during BAS window | High | Medium | CI/CD pipeline; no blue-green deployment evidence | Partial |

## 6. System Integrity

| Control | Rating | Confidence | Evidence |
|---------|--------|------------|----------|
| Deterministic calculations | Compliant | High | `canonicalJson` + `sha256` + golden fixture tests; 439 plugin tests |
| Hash-chained audit log | Compliant | High | SHA-256 chain with `previousHash`; Prisma immutability middleware |
| Append-only ledger | Compliant | High | Prisma middleware blocks UPDATE/DELETE on `LedgerEntry` |
| Period sealing with snapshots | Compliant | High | Lock creates `PeriodSnapshot` with `rootHash`; `onDelete: Restrict` |
| Evidence pack integrity | Compliant | High | ED25519 signatures; manifest with file checksums; verification endpoint |
| Idempotency | Compliant | High | SHA-256 fingerprinting; `IdempotencyRecord` model |
| Input validation | Compliant | High | Zod schemas on all 261 endpoints; body size limit 1MB |

## 7. Auditability

| Control | Rating | Confidence | Evidence |
|---------|--------|------------|----------|
| Business audit log | Compliant | High | Hash-chained; records actor, action, target, diff |
| Security audit log | Compliant | High | Separate table; tracks auth events, access denials |
| Regulator read-only portal | Compliant | High | `REGULATOR_READONLY` role; dedicated token issuance |
| Evidence pack generation | Compliant | High | JSON + ZIP formats; includes all period entries + snapshot |
| Audit log CSV export | Compliant | High | Export endpoint with filtering |
| Ledger CSV export | Compliant | High | Full ledger export capability |
| BAS print export | Compliant | High | ATO-style HTML print-ready view |

## 8. Control Effectiveness

```csv
Control Domain,Control ID,Description,Rating,Confidence,Evidence Level
Authentication,AUTH-01,JWT access tokens (15min expiry),Compliant,High,Code + Tests
Authentication,AUTH-02,Refresh tokens (7-day; SHA-256 hashed),Compliant,High,Code + Tests
Authentication,AUTH-03,bcrypt password hashing,Compliant,High,Code + Tests
Authentication,AUTH-04,MFA (TOTP RFC 6238),Compliant,High,Code + Tests
Authentication,AUTH-05,Account lockout (5 attempts/15min),Compliant,High,Code + Tests
Authorization,AUTHZ-01,RBAC with 6 roles and 47 actions,Compliant,High,Code + Tests
Authorization,AUTHZ-02,Capability-based permission mapping,Compliant,High,Code + Tests
Authorization,AUTHZ-03,Tenant isolation middleware (45 models),Compliant,High,Code + Tests
Cryptography,CRYPTO-01,AES-256-GCM credential encryption,Compliant,High,Code + Tests
Cryptography,CRYPTO-02,ED25519 evidence pack signing,Compliant,High,Code + Tests
Cryptography,CRYPTO-03,SHA-256 hash chaining,Compliant,High,Code + Tests
Cryptography,CRYPTO-04,canonicalJson determinism,Compliant,High,Code + Tests
API Security,API-01,Rate limiting (4 tiers),Compliant,High,Code
API Security,API-02,OWASP security headers,Compliant,High,Code
API Security,API-03,CORS (default closed),Compliant,High,Code + Config
API Security,API-04,Zod input validation (all endpoints),Compliant,High,Code + Tests
Tax Calculation,TAX-01,PAYGW NAT 1004 coefficient formula,Compliant,High,Code + Tests + Fixtures
Tax Calculation,TAX-02,GST inclusive/exclusive with exemptions,Compliant,High,Code + Tests
Tax Calculation,TAX-03,Super Guarantee (12% 2025-26),Compliant,High,Code + Tests
Tax Calculation,TAX-04,FBT Type 1/Type 2 gross-up,Compliant,High,Code + Tests
Tax Calculation,TAX-05,STSL marginal coefficients (2025-26),Compliant,High,Code + Tests
Tax Calculation,TAX-06,Medicare Levy with shade-in + surcharge,Compliant,High,Code + Tests
Tax Calculation,TAX-07,GIC daily rate calculation,Compliant,High,Code + Tests
Tax Calculation,TAX-08,Plugin checksum verification,Compliant,High,Code + Tests
Ledger,LED-01,Append-only with immutability middleware,Compliant,High,Code + Tests
Ledger,LED-02,Double-entry with hash chaining,Compliant,High,Code + Tests
Ledger,LED-03,One-way tax accounts (BAS_PAYMENT only withdrawal),Compliant,High,Code + Tests
Compliance Pipeline,CP-01,Period -> Calculation -> Ledger -> Evidence,Compliant,High,Code + Tests
Compliance Pipeline,CP-02,Reconciliation-gated period locking,Compliant,High,Code + Tests
Compliance Pipeline,CP-03,Force lock with audit trail,Compliant,High,Code + Tests
Monitoring,MON-01,Structured logging (Pino),Compliant,High,Code
Monitoring,MON-02,Health check endpoint,Compliant,High,Code
Monitoring,MON-03,Prometheus metrics (optional),Partial,Medium,Config only
Monitoring,MON-04,OpenTelemetry (optional),Partial,Medium,Config only
CI/CD Security,CI-01,CodeQL SAST,Compliant,High,Workflow
CI/CD Security,CI-02,Snyk dependency scanning,Compliant,High,Workflow
CI/CD Security,CI-03,Gitleaks + TruffleHog secret scanning,Compliant,High,Workflow
CI/CD Security,CI-04,Trivy + Grype container scanning,Compliant,High,Workflow
CI/CD Security,CI-05,License compliance checking,Compliant,High,Workflow
```

## 9. Failure Scenarios

| Scenario | Impact | Probability | Recovery | Control Rating |
|----------|--------|-------------|----------|----------------|
| Incorrect PAYGW withholding | Employer penalty from ATO | Low | Recompute from plugin; evidence pack audit trail | Compliant |
| BAS lodgment with wrong figures | Penalty + interest charges | Medium | Manual reconciliation; SBR re-submission | Partial |
| Database loss | Total service outage | Low | PITR within 1h RPO; documented DR plan | Partial |
| Key compromise | Evidence pack forgery risk | Very Low | Key rotation runbook; re-sign capability | Partial |
| Tenant data leak | Privacy breach; OAIC notification | Very Low | 45-model tenant isolation; security audit log | Compliant |
| Plugin not updated for new FY | Stale tax rates applied | Medium | Checksum mismatch detection; dated effectiveFrom/To | Compliant |

## 10. Systemic Risk

**Classification: LOW**

Pre-launch system with no current user base. Systemic risk is currently negligible. As adoption grows, risk increases proportionally. The architecture supports horizontal scaling and the plugin system allows rapid rate updates without code changes.

## 11. Consumer Harm Potential

| Harm Vector | Severity | Mitigation |
|------------|----------|------------|
| Incorrect tax withholding | High | Deterministic calculators with ATO-published coefficients |
| Missed BAS deadline | High | Statutory date tracking; alerts system |
| Overstatement of GST credits | Medium | Input-taxed vs GST-free distinction implemented |
| Data breach exposing payroll data | Critical | Tenant isolation; encryption; MFA |
| Loss of evidence packs | Medium | Hash-chain verification; backup/restore runbook |

## 12-15. Certification, Monitoring, Safeguards, Incident Response

| Domain | Rating | Confidence | Key Finding |
|--------|--------|------------|-------------|
| ATO DSP Certification | Non-Compliant | High | Not yet applied; all technical prerequisites built |
| SBR Certification | Non-Compliant | High | Schema/models ready; conformance testing not done |
| ISO 27001 | Partial | High | Gap assessment shows ~65% implementation |
| SOC 2 | Partial | High | TSC mapping done; engagement not started |
| Monitoring | Partial | Medium | Structured logging + optional Prometheus/OTEL; no production alerting evidence |
| Mandatory Safeguards | Compliant | High | All OWASP Top 10 mitigated; security headers; input validation |
| Incident Response | Partial | High | Plan documented (P0-P3 severity); no evidence of drill execution |

## 16-18. Governance, Documentation, Testing Sufficiency

| Domain | Rating | Confidence |
|--------|--------|------------|
| Governance | Partial | High |
| Documentation | Compliant | High |
| Testing | Compliant | High |

**Governance:** Risk management framework, incident response plan, DR/BCP, change management all documented. Gaps: solo founder creates key-person risk; no formal board; no external audit committee.

**Documentation:** 115+ documents covering architecture, compliance, governance, operations, security, runbooks, ADRs. Extensive. Exceeds most pre-launch startups by an order of magnitude.

**Testing:** 2,764 tests across 159 files. Unit, integration, E2E (Playwright), API E2E, load tests (k6). Golden fixture tests for tax calculation determinism. CI runs lint + typecheck + unit + integration + E2E + security scans.

## 19. Minimum Viable Compliance Threshold

| Threshold Item | Met? |
|----------------|------|
| Deterministic tax calculations | YES |
| Immutable audit trail | YES |
| Tenant isolation | YES |
| Evidence pack integrity | YES |
| Input validation on all endpoints | YES |
| Authentication + authorization | YES |
| ATO DSP registration | NO |
| SBR conformance certification | NO |
| External penetration test | NO |
| Independent audit | NO |

**Verdict:** Technical controls exceed threshold. Regulatory certifications and external validations are blocking.

## 20. Disqualifying Defects

| # | Defect | Severity | Blocking? |
|---|--------|----------|-----------|
| D1 | No ATO DSP registration | Critical | YES -- cannot operate legally without it |
| D2 | No SBR conformance certification | Critical | YES -- cannot lodge BAS electronically |
| D3 | No external penetration test | High | YES for certification path |
| D4 | Solo founder key-person risk | High | YES for institutional confidence |
| D5 | No professional indemnity insurance | High | YES for commercial operation |

## 21. Approval Conditions

### What Would BLOCK Approval
- Operating without ATO DSP registration
- Lodging BAS without SBR conformance certification
- No professional indemnity insurance

### What Would DELAY Approval
- Incomplete ISO 27001 certification
- No external penetration test results
- Solo founder without succession plan
- No independent code audit by qualified assessor

### What Would FAST-TRACK Approval
- The extraordinary depth of existing technical controls
- 2,764 tests with golden fixture verification
- Complete OWASP Top 10 mitigation
- ED25519-signed evidence packs with hash-chain integrity
- 115+ governance and compliance documents already written
- Existing DSPANZ SSAM self-assessment
- Multi-year tax plugin system (2021-2025) with checksum verification

## REGULATORY DECISION

| Field | Value |
|-------|-------|
| **Status** | CONDITIONAL APPROVAL -- subject to remediation |
| **Approval Likelihood** | High (80%+) upon completion of required certifications |
| **Critical Deficiencies** | D1 (DSP registration), D2 (SBR certification), D3 (pentest), D5 (PI insurance) |
| **Required Remediation** | Complete ATO DSP registration; pass SBR conformance testing; obtain penetration test report; secure PI insurance; hire second engineer |
| **Estimated Approval Timeline** | 3-6 months from remediation start |
| **Supervisory Tier** | Tier 2 -- Standard Supervision (elevated to Tier 1 during first 12 months) |

---

# PART II -- INVESTMENT COMMITTEE EVALUATION

*Panel: Tier-1 VC Partner, Sovereign Wealth Analyst, Private Equity CIO, Fintech Specialist, Credit Committee Chair, Big-4 Transaction Advisor*

---

## 1. Investment Thesis Strength

**Thesis:** Automated PAYGW and GST compliance for Australian SMBs, replacing manual spreadsheet-based processes with deterministic, auditable, regulation-aligned software.

**Strengths:** Clear regulatory tailwind (ATO digitisation mandate, STP Phase 2, DSP framework). Compliance-first architecture is genuinely differentiated -- most competitors bolt on compliance as an afterthought. The plugin system for multi-year tax rates is production-grade.

**Weaknesses:** Single-geography (Australia only). Market is competitive (Xero, MYOB, QuickBooks dominate). Value proposition requires explaining why existing tools are insufficient.

| Score | Confidence |
|-------|------------|
| 6/10 | Medium |

## 2. Market Size Model

| Segment | Size |
|---------|------|
| **TAM** | ~2.4M Australian businesses registered for GST. A$4.2B accounting software market (AU). |
| **SAM** | ~800K SMBs with payroll obligations using non-enterprise software |
| **SOM** | ~8,000-16,000 SMBs (1-2% penetration in Year 3) at A$50-200/month = A$4.8M-A$38.4M ARR |

| Score | Confidence |
|-------|------------|
| 5/10 | Low |

## 3. Competitive Landscape

| Competitor | Threat Level | Differentiator |
|-----------|-------------|----------------|
| Xero | Critical | Market leader; ClearCompliance is complementary, not replacement |
| MYOB | High | Incumbent; deep ATO integration |
| QuickBooks (Intuit) | High | Global resources; expanding AU presence |
| Reckon | Medium | Declining market share but entrenched |
| Employment Hero | Medium | Payroll-focused; growing rapidly |
| Manual / spreadsheets | High | Largest actual competitor -- inertia |

| Score | Confidence |
|-------|------------|
| 4/10 | Medium |

## 4. Defensibility

**Moats identified:**
- Regulatory complexity as barrier to entry (high domain expertise required)
- Cryptographically signed evidence packs (unique in market)
- Multi-year tax plugin system with checksum verification
- Compliance-first architecture harder to replicate than bolt-on compliance

**Moat weaknesses:** No patents. No network effects. Switching costs are moderate, not high. Incumbents could replicate core features with sufficient investment.

| Score | Confidence |
|-------|------------|
| 5/10 | Medium |

## 5-11. Risk & Economics Assessment

```csv
Domain,Score,Confidence,Key Finding
Technical Risk,3/10 (low risk),High,Exceptionally well-built; 2764 tests; deterministic architecture
Regulatory Risk,6/10 (moderate risk),High,No DSP registration yet; strong readiness
Financial Viability,4/10,Low,Pre-revenue; no financial model evident; burn rate unknown
Unit Economics,3/10,Low,No pricing validation; mock billing only
Founder Risk,7/10 (high risk),High,Apparent solo founder; extraordinary output but key-person risk
Execution Risk,5/10,Medium,Impressive build velocity but no go-to-market evidence
Capital Efficiency,8/10,High,Remarkable output per dollar invested (appears bootstrapped)
```

## 12-16. Scalability Through Exit Analysis

```csv
Domain,Score,Confidence,Key Finding
Scalability,7/10,High,Multi-tenant; Terraform IaC; K8s configs; horizontal scaling path clear
Pricing Power,4/10,Low,Compliance premium possible but unvalidated; market price pressure from incumbents
Moat Strength,5/10,Medium,Regulatory complexity + crypto evidence packs; no network effects
Exit Probability,5/10,Medium,Acquisition by Xero/MYOB/accounting firm plausible at scale; IPO unlikely in near term
Comparable Benchmarks,N/A,Low,No close public comparables; Avalara (US tax compliance) at very different scale
```

## 17. Valuation Range

| Scenario | Valuation | Basis |
|----------|-----------|-------|
| Pre-revenue / pre-certification | A$2M-A$5M | IP value + technical asset |
| Post-DSP certification + first 100 customers | A$5M-A$15M | Revenue multiple on early ARR |
| Post-Series A traction (1,000+ customers) | A$15M-A$50M | 10-15x ARR |

## 18-20. Downside, Failure Modes, Fatal Flaws

**Downside scenarios:**
1. ATO changes DSP framework, invalidating architecture assumptions
2. Major competitor ships equivalent features, eliminating differentiation
3. Solo founder burnout or departure
4. Regulatory rejection on grounds not yet anticipated

**Failure modes:** Market adoption failure (most likely). Regulatory rejection (unlikely given technical depth). Key-person loss (mitigatable by hiring).

**Fatal flaws:** None that are truly fatal. The closest: if the ATO refuses DSP registration for a reason the codebase cannot address (e.g., entity/corporate structure issues), the entire product thesis fails.

## 21-23. Required Proofs, Investor Questions, Triggers

**Required proofs before investment:**
1. ATO DSP registration obtained or credible path demonstrated
2. At least 10 pilot customers using the platform
3. Second engineer hired
4. Professional indemnity insurance obtained
5. External penetration test passed

**Critical investor questions:**
1. Why can't Xero/MYOB just add this feature?
2. What is your customer acquisition cost and strategy?
3. How do you update tax rates each July 1 -- what's the SLA?
4. What happens if your sole developer is unavailable for 3 months?
5. What is the legal entity structure and who holds the IP?

**Investment triggers:**
- ATO DSP registration obtained
- First 50 paying customers
- Tax agent partnership signed
- Second full-time engineer hired

### Reject If
- Solo founder refuses to hire or share equity for key technical hires
- ATO DSP registration is denied
- No customer traction after 12 months post-launch

### Invest If
- DSP registration obtained + 50+ customers + second engineer + A$10K+ MRR
- Clear path to A$1M ARR within 18 months

### Delay If
- Pre-certification but showing strong pilot interest
- Solo founder but actively hiring

## INVESTMENT OUTCOME

| Field | Value |
|-------|-------|
| **Decision** | DELAY -- revisit after DSP certification + first customers |
| **Confidence** | Medium (60%) |
| **Conditions** | DSP registration; 10+ pilot customers; second engineer; PI insurance |
| **Required Governance** | Advisory board with tax/compliance expertise; quarterly investor updates |
| **Required Protections** | Key-person insurance; IP assignment agreement; vesting schedule for founder |
| **Capital Structure Recommendation** | Convertible note (A$500K-A$1M) as bridge to Series Seed upon certification |

---

# PART III -- BOARD GOVERNANCE DOSSIER

*Panel: Board Chair, Audit Chair, Risk Chair, Capital Committee, Strategy Committee, External Auditor, Lead Investor Rep*

---

## Executive Summary

ClearCompliance is a technically exceptional pre-revenue compliance platform that has invested disproportionately in engineering quality relative to its stage. The codebase demonstrates institutional-grade security controls, deterministic tax calculations, and cryptographic evidence integrity that would be unusual in a Series B company, let alone a pre-launch startup. However, the company lacks the corporate governance, regulatory certifications, and commercial traction required for institutional confidence.

## Investment Readiness

| Criterion | Status |
|-----------|--------|
| Audited financials | Not available |
| Cap table | Not available |
| IP ownership documentation | Indeterminate |
| Corporate structure | Indeterminate |
| Board of directors | Not established |
| Advisory board | Not established |
| Investor deck | Not available |
| Financial model | Not available |

**Verdict:** NOT investment-ready for institutional capital. Ready for founder-friendly angel or pre-seed.

## Governance Framework Assessment

| Control | Status | Gap |
|---------|--------|-----|
| Board of Directors | Missing | Critical |
| Audit Committee | Missing | Critical |
| Risk Committee | Missing | Critical |
| Conflict of Interest Policy | Missing | High |
| Related Party Transaction Policy | Missing | High |
| Information Security Committee | Partially present (docs) | Medium |
| Data Protection Officer | Not appointed | Medium |
| Company Secretary | Not appointed | Low |

## Risk Architecture

The technical risk architecture is mature:
- STRIDE threat model with 14 identified assets
- Risk management framework aligned to ISO 31000 / ISO 27005
- Conservative risk appetite statement
- Quarterly risk review cycle documented
- 6-scenario DR/BCP plan with RTO/RPO targets

The governance risk architecture is immature:
- No board-level risk oversight
- No external audit function
- No independent risk assessment
- Key-person risk is unmitigated

## Board Committee Votes

| Committee | Vote | Justification |
|-----------|------|---------------|
| Board Chair | Conditional | Extraordinary technical foundation; governance gaps must close |
| Audit Chair | Conditional | Need external audit before any material capital decision |
| Risk Chair | Conditional | Key-person risk requires immediate mitigation plan |
| Capital Committee | Conditional | Pre-revenue; bridge funding only until certification |
| Strategy Committee | Approve | Market positioning is sound; execution capability proven |
| External Auditor | Conditional | Cannot opine without access to financials and entity structure |
| Lead Investor Rep | Conditional | Need DSP certification and 2nd engineer as conditions precedent |

## Deficiency Register

| # | Deficiency | Priority | Owner |
|---|-----------|----------|-------|
| DEF-01 | No formal corporate governance structure | Critical | Founder |
| DEF-02 | Key-person dependency (single developer) | Critical | Founder |
| DEF-03 | No ATO DSP registration | Critical | Founder |
| DEF-04 | No external penetration test | High | Engineering |
| DEF-05 | No professional indemnity insurance | High | Founder |
| DEF-06 | No audited financial statements | High | Founder |
| DEF-07 | No IP assignment agreement | High | Legal |
| DEF-08 | ISO 27001 certification incomplete | Medium | Engineering |
| DEF-09 | SOC 2 engagement not started | Medium | Engineering |
| DEF-10 | No customer contracts or terms of service | Medium | Legal |

## BOARD DECISION

| Field | Value |
|-------|-------|
| **Status** | CONDITIONAL APPROVAL |
| **Confidence** | Medium (65%) |
| **Conditions** | Resolve DEF-01 through DEF-07 within 90 days |
| **Capital Strategy** | Bridge funding (A$200K-A$500K) from founder or angels; no institutional capital until post-certification |
| **Regulatory Path** | ATO DSP registration -> SBR conformance -> SOC 2 Type I -> ISO 27001 |
| **Execution Order** | 1) Hire 2nd engineer 2) ATO DSP application 3) External pentest 4) PI insurance 5) First pilots |

---

# PART IV -- ADVERSARIAL RED TEAM REPORT

*Panel: Hostile Competitor CEO, Short Seller Analyst, Regulator Enforcement Attorney, Plaintiff Class-Action Lawyer, Cybersecurity Penetration Tester, Forensic Accountant, Activist Investor, Investigative Journalist*

---

## Attack Domain Analysis

```csv
#,Attack Vector,Severity (1-10),Probability,Time Horizon,Exploit Difficulty
1,Solo founder disappears -- entire platform dies,10,Medium,Immediate,Easy
2,ATO DSP registration denied -- cannot operate legally,9,Low,Near,Hard
3,Tax coefficient error in plugin -- mass incorrect withholding,9,Low,Immediate,Moderate
4,Dev-mode auth fallback left enabled in production,8,Medium,Immediate,Easy
5,JWT_SECRET falls back to default in production,8,Medium,Immediate,Easy
6,No external pentest -- unknown attack surface,7,High,Immediate,Moderate
7,Competitor (Xero) ships equivalent feature -- value proposition collapses,8,Medium,Near,Hard
8,CORS_ORIGIN=true in production -- credential theft,7,Medium,Immediate,Easy
9,Evidence signing key compromise -- all evidence packs unreliable,8,Low,Long,Hard
10,Rate limiting bypassed via distributed attack,6,Medium,Near,Moderate
11,Prisma tenant isolation bypass via raw query,7,Low,Near,Hard
12,No WAF or DDoS protection evidence,6,High,Immediate,Easy
13,continue-on-error in security CI -- vulnerabilities pass silently,7,High,Immediate,Easy
14,Mock billing page -- no actual revenue mechanism,5,High,Near,Easy
15,No customer support infrastructure,5,High,Near,Easy
16,SBR submission in schema but no production implementation,6,High,Near,Moderate
17,PayTo integration is mock -- advertised capability doesn't work,7,Medium,Near,Easy
18,No load testing results from production-like environment,6,Medium,Near,Moderate
19,AI features depend on third-party API (Anthropic) with no SLA,5,Medium,Long,Easy
20,Desktop app with embedded PostgreSQL -- update mechanism unclear,6,Medium,Long,Moderate
```

## Fatal Flaws

1. **Key-person risk is existential.** One developer built the entire platform. If they are unavailable for any reason, the platform ceases to evolve, patches stop, and regulatory updates (annual tax rate changes) cannot be applied. No succession plan exists.

2. **Dev-mode authentication bypass.** The SECURITY.md explicitly states "Header-based authentication (X-Organisation-Id, X-User-Id) when JWT not provided" as a dev fallback. If this code path is reachable in production (NODE_ENV not properly set), it constitutes a complete authentication bypass.

3. **CI security scans use `continue-on-error: true`.** Multiple security scanning steps in the security workflow use `continue-on-error: true`, meaning vulnerability findings do not block deployment. A critical CVE could pass undetected into production.

## Near-Fatal Flaws

1. No external validation of any kind (pentest, audit, certification)
2. No revenue -- cannot sustain operations without funding
3. PayTo and SBR capabilities are partially implemented but not production-ready

## Hidden Risks Founders Miss

- The annual tax rate update cycle (every July 1) is a recurring operational risk event. If the founder is unavailable during this window, all users get incorrect calculations for up to a year.
- Xero/MYOB connector dependencies create supply chain risk. If Xero revokes API access, major functionality breaks.
- The "100% spec alignment" badge is self-assessed, not independently verified.

## Red Team Failure Paths

### Most Likely Failure Path
Market adoption failure. Product is excellent but nobody knows it exists. No marketing, no sales, no partnerships. Dies of obscurity.

### Fastest Failure Path
Founder burnout or health event. Single point of failure. Platform becomes unmaintained within weeks.

### Most Expensive Failure Path
Incorrect PAYGW calculation affecting many employers simultaneously. Mass ATO penalties. Class-action lawsuit. No PI insurance to cover it.

### Hardest to Detect Failure Path
Subtle coefficient error in a tax plugin that produces nearly-correct-but-wrong results. Passes tests because golden fixtures are also wrong. Detected only during ATO audit months later.

### Most Embarrassing Failure Path
Security researcher discovers the dev-mode auth bypass is accessible in production deployment. Publishes blog post. Compliance platform has a trivial authentication bypass. Trust destroyed.

## Competitive Destruction Plan

If we were a competitor trying to destroy ClearCompliance:

1. Ship equivalent compliance features as a free add-on to our existing product
2. Lobby ATO to tighten DSP requirements in ways that favour incumbents
3. Acquire the founder (acqui-hire) to eliminate the threat
4. Publicise the solo-founder risk to scare away potential customers
5. Undercut on pricing -- ClearCompliance cannot compete on price without revenue
6. Poach the founder's potential hires by offering higher salaries
7. File prior art challenges on any patent applications
8. Establish exclusive partnerships with the major payroll providers
9. Release case studies showing our compliance track record vs. their pre-launch status
10. Wait -- ClearCompliance may fail on its own without commercial traction

## RED TEAM FINAL VERDICT

| Metric | Score |
|--------|-------|
| **Survivability Score** | 5/10 |
| **Investability Score** | 4/10 |
| **Regulatory Survival Probability** | 75% |
| **Competitive Defensibility Score** | 4/10 |
| **Overall Outcome** | DEPENDS ON FIXES |

The technology is genuinely impressive. The risk is entirely operational and commercial, not technical. If the founder can secure funding, hire a team, obtain certifications, and find customers -- in that order -- the platform has a legitimate path to success. If any of those steps fail, the platform fails regardless of its technical excellence.

---

# PART V -- UNIFIED EXECUTION BLUEPRINT

*Principal Architect Synthesis of Regulatory + Investment + Board Reports*

---

## Consensus Findings

All three review panels agree on the following:

1. **Technical architecture is institutional-grade.** Exceeds expectations for stage.
2. **Regulatory certifications are the critical path.** ATO DSP registration is non-negotiable.
3. **Key-person risk is the #1 threat.** Must be mitigated immediately.
4. **No external validation exists.** Pentest, audit, certification all required.
5. **Commercial traction is zero.** Technical excellence alone is insufficient.
6. **Documentation is exceptionally thorough.** 115+ documents is remarkable.
7. **Test coverage is strong.** 2,764 tests with golden fixture verification.

## Conflicts Between Reviewers

| Issue | Regulator View | Investor View | Board View |
|-------|---------------|---------------|------------|
| Launch timing | Cannot launch without DSP | Wants revenue before investing | Wants controlled pilot |
| Funding priority | Not their concern | Needs proven demand first | Bridge funding acceptable |
| Hiring urgency | Requires adequate staffing | Wants capital efficiency | Wants 2nd engineer ASAP |
| ISO 27001 | Nice to have for DSP | Increases valuation | Required for enterprise sales |

## Priority Roadmap

### Immediate (0-30 days)
1. Apply for ATO DSP registration
2. Begin hiring second engineer
3. Obtain professional indemnity insurance
4. Engage penetration testing firm
5. Harden production config (disable dev auth fallback, fix CI continue-on-error)

### Near Term (30-90 days)
1. Complete external penetration test
2. Begin SBR conformance testing
3. Establish advisory board (tax expert + tech advisor)
4. Launch 10-customer pilot programme
5. Build pricing validation with pilot customers

### Mid Term (90-180 days)
1. Obtain ATO DSP registration
2. Pass SBR conformance certification
3. Begin SOC 2 Type I engagement
4. Convert pilots to paid customers
5. Establish customer support capability

### Strategic (180-365 days)
1. Achieve SOC 2 Type I certification
2. Begin ISO 27001 certification
3. Scale to 100+ customers
4. Raise Series Seed (A$1M-A$3M)
5. Expand team to 5-8 people

## Top 10 Actions That Maximize Success Probability

| Rank | Action | Impact |
|------|--------|--------|
| 1 | Hire second engineer | Eliminates existential key-person risk |
| 2 | Apply for ATO DSP registration | Unblocks legal operation |
| 3 | Obtain PI insurance | Enables commercial operation |
| 4 | Complete external penetration test | Validates security claims |
| 5 | Disable dev-mode auth fallback in production builds | Eliminates critical security risk |
| 6 | Fix CI `continue-on-error` on security scans | Prevents undetected vulnerabilities |
| 7 | Launch 10-customer pilot | Validates market demand |
| 8 | Establish advisory board | Adds credibility and governance |
| 9 | Pass SBR conformance testing | Enables electronic BAS lodgment |
| 10 | Build investor deck with financial model | Enables fundraising |

## GLOBAL READINESS SCORE

| Metric | Rating |
|--------|--------|
| **Global Readiness Score** | 55/100 |
| **Success Probability** | 45% (without fixes) / 75% (with fixes) |
| **Primary Risks** | Key-person dependency; no regulatory certification; no revenue |
| **Fastest Path to Funding** | Angel/pre-seed (A$200K-A$500K) now; Series Seed after DSP certification + 50 customers |
| **Fastest Path to Approval** | ATO DSP application + SBR conformance testing (3-6 month timeline) |

---

# PART VI -- DATA ROOM STRUCTURE

## Folder Hierarchy

```
data-room/
├── 01-corporate/
│   ├── certificate-of-incorporation
│   ├── constitution
│   ├── share-register
│   ├── cap-table
│   ├── director-consents
│   └── ABN-registration
├── 02-financials/
│   ├── management-accounts
│   ├── revenue-model
│   ├── burn-rate-analysis
│   ├── bank-statements
│   └── tax-returns
├── 03-legal/
│   ├── IP-assignment-agreements
│   ├── employment-contracts
│   ├── customer-terms-of-service
│   ├── privacy-policy
│   ├── SaaS-agreement-template
│   └── PI-insurance-certificate
├── 04-technology/
│   ├── architecture-overview
│   ├── security-assessment
│   ├── penetration-test-report
│   ├── test-coverage-report
│   ├── SBOM
│   └── infrastructure-diagram
├── 05-compliance/
│   ├── ATO-DSP-registration
│   ├── SBR-conformance-certificate
│   ├── ISO27001-gap-assessment
│   ├── SOC2-readiness
│   ├── DSPANZ-SSAM-self-assessment
│   ├── privacy-impact-assessment
│   └── threat-model
├── 06-product/
│   ├── product-demo-recording
│   ├── feature-roadmap
│   ├── customer-testimonials
│   └── competitive-analysis
├── 07-team/
│   ├── founder-CV
│   ├── org-chart
│   ├── advisory-board
│   └── hiring-plan
├── 08-market/
│   ├── market-size-analysis
│   ├── customer-pipeline
│   ├── go-to-market-strategy
│   └── partnership-agreements
└── 09-governance/
    ├── board-minutes
    ├── risk-register
    ├── incident-response-plan
    └── data-breach-response-plan
```

## Document Readiness Assessment

```csv
Folder,Required Documents,Available in Repo,Missing,Evidence Strength,Risk Level
01-corporate,6,0,6,None,Critical
02-financials,5,0,5,None,Critical
03-legal,6,1 (privacy policy),5,Weak,Critical
04-technology,6,5 (arch + security + SBOM + tests + infra),1 (pentest),Strong,Low
05-compliance,7,5 (ISO gap + SOC2 + SSAM + PIA + threat model),2 (DSP reg + SBR cert),Strong,Medium
06-product,4,1 (roadmap equiv),3,Weak,Medium
07-team,4,0,4,None,High
08-market,4,0,4,None,High
09-governance,4,4 (all present in docs/governance),0,Strong,Low
```

## DATA ROOM READINESS SCORE

| Metric | Value |
|--------|-------|
| **Data Room Readiness** | 35/100 |
| **Investor Confidence Level** | Low |
| **Blocking Gaps** | Corporate documents, financials, legal agreements, team documentation |
| **Fastest Improvement Actions** | 1) Incorporate entity + cap table 2) Build financial model 3) Draft customer ToS 4) Create founder CV + hiring plan |

---

# PART VII -- SERIES A READINESS

| Criterion | Score | Notes |
|-----------|-------|-------|
| Traction | 1/10 | Pre-revenue, no customers |
| Defensibility | 5/10 | Strong technical moat; no network effects |
| Technical Maturity | 9/10 | Exceptional for stage |
| Capital Efficiency | 9/10 | Remarkable output per dollar |
| Scalability | 7/10 | Multi-tenant; cloud-native; IaC |
| Regulatory Risk | 5/10 | Clear path but not yet certified |
| Market Readiness | 3/10 | Product exists but no GTM |
| Founder Readiness | 4/10 | Technical genius; unknown commercial capability |

## SERIES A READINESS

| Field | Value |
|-------|-------|
| **Series A Readiness** | NOT READY |
| **Months to Readiness** | 12-18 months |
| **Blocking Factors** | Zero revenue; no customers; no DSP certification; solo founder |
| **Required Milestones** | A$500K+ ARR; 100+ customers; DSP certified; team of 5+; external pentest passed |

---

# PART VIII -- REGULATORY SUBMISSION PACK

## Required Filings

| # | Filing | Authority | Priority | Status |
|---|--------|-----------|----------|--------|
| 1 | DSP Registration Application | ATO DPO | Mandatory | Not filed |
| 2 | OSF Self-Assessment Questionnaire | ATO | Mandatory | Draft ready |
| 3 | SBR Conformance Test Submission | ATO | Mandatory (for BAS lodgment) | Not started |
| 4 | CAA Registration | ATO | Mandatory (for cloud SaaS) | Not started |
| 5 | Privacy Policy (APP compliance) | OAIC | Mandatory | Available |
| 6 | Notifiable Data Breach Registration | OAIC | Mandatory (upon breach) | Procedure documented |
| 7 | ABN Registration | ASIC/ATO | Mandatory | Indeterminate |

## Required Technical Evidence

| # | Evidence | Priority | Available |
|---|---------|----------|-----------|
| 1 | Penetration test report | Mandatory | No |
| 2 | SAST/DAST scan results | Mandatory | Yes (CodeQL) |
| 3 | Dependency vulnerability scan | Mandatory | Yes (Snyk) |
| 4 | TLS 1.3 compliance evidence | Mandatory | Yes (documented) |
| 5 | MFA implementation evidence | Mandatory | Yes (TOTP RFC 6238) |
| 6 | Audit log samples | Mandatory | Yes |
| 7 | Tenant isolation testing evidence | Mandatory | Yes (test suite) |
| 8 | Encryption at rest evidence | Mandatory | Yes (AES-256-GCM) |

## Required Policies

| # | Policy | Priority | Available |
|---|--------|----------|-----------|
| 1 | Information Security Policy | Mandatory | Yes |
| 2 | Access Control Policy | Mandatory | Yes |
| 3 | Incident Response Plan | Mandatory | Yes |
| 4 | Data Breach Notification Procedure | Mandatory | Yes |
| 5 | Change Management Policy | Mandatory | Yes |
| 6 | Data Retention Policy | Mandatory | Yes |
| 7 | Vulnerability Management Policy | Mandatory | Yes |
| 8 | Business Continuity Plan | Mandatory | Yes |
| 9 | TFN Handling Policy | Mandatory | Yes |

## REGULATORY SUBMISSION READINESS

| Field | Value |
|-------|-------|
| **Minimum Approval Package** | DSP application + OSF self-assessment + pentest report + policy portfolio |
| **Fastest Approval Path** | Submit DSP application immediately with existing documentation; commence SBR conformance testing in parallel |
| **Likelihood of Approval** | 80% -- technical foundation is strong; documentation exceeds minimum requirements; pentest is the primary gap |

---

# PART IX -- PRUDENTIAL SUPERVISORY EXAMINATION

## Systemic Risk Assessment

| Factor | Score | Notes |
|--------|-------|-------|
| **Number of users affected** | 0 (pre-launch) | Low current risk |
| **Financial volume processed** | $0 | No systemic exposure |
| **Interconnection with ATO systems** | None (pre-certification) | No contagion path |
| **Substitution difficulty** | Easy | Manual processes can substitute |
| **Concentration risk** | None | No market share |

## Failure Propagation Map

```
Platform Failure
├── Direct Impact: Users cannot calculate PAYGW/GST
│   ├── Mitigation: Manual calculation fallback
│   └── Time to Impact: Immediate (next pay run)
├── Secondary Impact: BAS lodgment delayed
│   ├── Mitigation: Manual BAS via myTax portal
│   └── Time to Impact: End of quarter
└── Tertiary Impact: Evidence packs unavailable for audit
    ├── Mitigation: Exported CSVs + manual reconciliation
    └── Time to Impact: Next ATO audit cycle
```

## Infrastructure Classification

**Current:** NOT systemically important. Pre-launch with zero users.

**At scale (10,000+ users):** MODERATE systemic importance. Would need enhanced supervision if handling BAS lodgment for significant number of employers.

## SUPERVISORY CLASSIFICATION

| Field | Value |
|-------|-------|
| **Classification** | LOW |
| **Rationale** | Pre-launch system with no users, no ATO integration, no financial flows. Systemic risk is theoretical only. |
| **Reassessment Trigger** | Upon reaching 1,000+ active organisations or $10M+ annual tax obligations processed |

---

# PART X -- SOVEREIGN & INSTITUTIONAL CREDIT ASSESSMENT

## Sovereign Investment Rating

| Factor | Score | Notes |
|--------|-------|-------|
| Durability | 6/10 | Tax compliance is permanent need; Australian-specific limits geography |
| Monopoly Potential | 3/10 | Fragmented market; no natural monopoly dynamics |
| Geopolitical Resilience | 7/10 | Australia-only reduces geopolitical risk |
| Regulatory Alignment | 8/10 | Built specifically around ATO requirements |
| Capital Efficiency | 9/10 | Exceptional build output per dollar |
| Downside Protection | 3/10 | Pre-revenue; total loss possible |
| Long-term Demand Certainty | 8/10 | Tax compliance obligation is permanent and growing in complexity |

**Sovereign Investment Rating:** NOT SUITABLE for sovereign investment at current stage. Revisit post-Series A with proven revenue and DSP certification.

## Credit Assessment

| Field | Assessment |
|-------|-----------|
| **Borrower Profile** | Pre-revenue startup; no financial history; no tangible assets |
| **Cash Flow Model** | None -- no revenue stream |
| **Collateral** | IP (software) -- difficult to value and liquidate |
| **Risk Rating** | CCC (speculative) |
| **Debt Capacity** | Nil at current stage |
| **Default Probability** | Not assessable -- no debt to default on |
| **Credit Decision** | **DECLINE** -- no basis for institutional lending at pre-revenue stage |

---

# FINAL SYNTHESIS -- GLOBAL READINESS

## Cross-Panel Consensus Matrix

| Dimension | Regulator | Investor | Board | Red Team | Average |
|-----------|-----------|----------|-------|----------|---------|
| Technical Quality | 9/10 | 8/10 | 9/10 | 8/10 | **8.5/10** |
| Regulatory Readiness | 5/10 | 5/10 | 5/10 | 4/10 | **4.75/10** |
| Commercial Readiness | 2/10 | 2/10 | 2/10 | 2/10 | **2/10** |
| Governance Maturity | 4/10 | 3/10 | 3/10 | 3/10 | **3.25/10** |
| Risk Management | 7/10 | 6/10 | 7/10 | 5/10 | **6.25/10** |
| Documentation | 9/10 | 8/10 | 9/10 | 7/10 | **8.25/10** |
| Security Posture | 8/10 | 7/10 | 8/10 | 6/10 | **7.25/10** |
| Scalability | 7/10 | 7/10 | 7/10 | 6/10 | **6.75/10** |

## What Increases Valuation Most
1. ATO DSP certification (proves regulatory viability)
2. First 100 paying customers (proves market demand)
3. Hiring a second engineer (proves scalability of team)

## What Reduces Risk Most
1. Eliminating key-person dependency
2. Completing external penetration test
3. Obtaining professional indemnity insurance
4. Disabling dev-mode auth fallback in production

## What Speeds Approval Most
1. Submitting ATO DSP application with existing documentation portfolio
2. Engaging a certified penetration testing firm immediately
3. Completing SBR conformance testing

## What Attracts Investors Most
1. Demonstrated customer traction (even 10 pilots)
2. ATO DSP certification as proof of regulatory moat
3. The extraordinary depth of technical controls as differentiation evidence

## MASTER READINESS SCORES

| Metric | Score |
|--------|-------|
| **Global Readiness Score** | 52/100 |
| **Technical Readiness** | 90/100 |
| **Regulatory Readiness** | 40/100 |
| **Commercial Readiness** | 10/100 |
| **Governance Readiness** | 35/100 |
| **Investment Readiness** | 25/100 |
| **Launch Readiness** | 45/100 |
| **Success Probability** | 45% (current) / 75% (post-remediation) |

## FINAL MASTER EXECUTION STRATEGY

**Phase 0 (Now):** Secure bridge funding. Hire second engineer. Apply for ATO DSP registration. Engage pentest firm. Obtain PI insurance. Fix production security hardening items (dev auth bypass, CI continue-on-error).

**Phase 1 (Months 1-3):** Complete pentest. Begin SBR conformance testing. Launch 10-customer pilot. Establish advisory board. Build financial model and investor deck.

**Phase 2 (Months 3-6):** Obtain DSP registration. Pass SBR conformance. Convert pilots to paid. Begin SOC 2 Type I. Raise Series Seed.

**Phase 3 (Months 6-12):** Scale to 100+ customers. Complete SOC 2 Type I. Begin ISO 27001. Expand team to 5-8. Build customer success function.

**Phase 4 (Months 12-18):** Achieve A$500K+ ARR. Complete ISO 27001. Build partnership programme with accounting firms. Prepare Series A materials.

---

*Assessment compiled from comprehensive source code review, documentation analysis, architecture evaluation, and multi-panel institutional assessment framework. All findings are based on the codebase at v1.41.0 as of 2026-02-27.*
