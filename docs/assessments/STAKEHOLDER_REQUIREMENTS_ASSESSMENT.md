# Stakeholder Requirements Assessment

**Date:** 2026-02-17
**Version:** v1.43.0
**Assessor:** Automated analysis against documented requirements

---

## Executive Summary

181 stakeholder requirements identified across 10 stakeholder groups. 84 (46%) are fully met, 37 (20%) are partially met, and 60 (33%) are not met. Engineering foundations are strong with 2,853+ automated tests across 165 test files and full MFA implementation (TOTP + WebAuthn). Gaps cluster in regulatory, legal, commercial, and external validation domains.

---

## Scorecard

| Stakeholder | Total | Met / Partial / Not Met | Score |
|-------------|-------|------------------------|-------|
| Users / Customers | 28 | 18 / 5 / 5 | 73% |
| ATO / Tax Compliance | 29 | 17 / 8 / 4 | 72% |
| Operations / DevOps | 17 | 10 / 4 / 3 | 71% |
| Governance / Board | 19 | 10 / 7 / 2 | 71% |
| Security (ISO/SOC2/ASD) | 23 | 14 / 3 / 6 | 67% |
| DSPANZ / Tax Agent | 5 | 1 / 3 / 1 | 50% |
| Auditors / Assurance | 18 | 9 / 0 / 9 | 50% |
| Legal (TASA/Privacy/ACL) | 19 | 5 / 5 / 9 | 39% |
| Investors / CSF | 15 | 0 / 2 / 13 | 7% |
| Market / Commercial | 8 | 0 / 0 / 8 | 0% |
| **TOTAL** | **181** | **84 / 37 / 60** | — |

---

## 1. Investor / CSF Stakeholders

**Score: 7% (0 MET, 2 PARTIAL, 13 NOT MET)**

**Source:** `docs/csf/CSF_OFFER_DOCUMENT.md`, `docs/executive/INVESTOR-EVALUATION.md`, `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md`, `docs/legal/LEGAL_REQUIREMENTS_GUIDE.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | CSF Offer Document complete (Part 6D.3A Corporations Act) | NOT MET | 73 placeholders remain (ACN, ABN, founder names, pricing, cap table, financials, share rights) |
| 2 | CSF data room complete (constitution, audited financials, cap table, governance summary, use of funds) | NOT MET | All templates have 8-36 placeholders; constitution not in repo; financial statements not prepared |
| 3 | Licensed CSF intermediary engaged (e.g. Birchal) | NOT MET | Birchal identified but not yet engaged |
| 4 | Directors' formal sign-off on offer document (Corp Act s738K) | NOT MET | Not addressed in any document |
| 5 | Annual reporting to CSF shareholders (Corp Act s738ZI) | PARTIAL | Acknowledged in offer document but no ongoing procedure documented |
| 6 | Ongoing disclosure obligations (Corp Act s738ZM) | NOT MET | No procedure documented |
| 7 | Pre-money valuation established | NOT MET | No valuation in repo |
| 8 | Revenue model and pricing tiers validated with customers | PARTIAL | Pricing in PRICING_AND_PRODUCT.md but not validated with customers |
| 9 | Investor re-engagement trigger: 30+ active users, 1+ BAS agent partnership | NOT MET | Zero active users, zero revenue |
| 10 | $1,000+ MRR from paying customers | NOT MET | Pre-revenue |
| 11 | NPS > 40 from first 30 users | NOT MET | No users |
| 12 | Activation rate > 60% (onboard + prepare first BAS) | NOT MET | No users |
| 13 | Bus factor > 1 | NOT MET | Solo founder only |
| 14 | Working Xero integration (real API, not mock) | NOT MET | All 17 connectors are mock implementations |
| 15 | Independent security assessment (automated pen test minimum) | NOT MET | No external assessment conducted |

---

## 2. ATO / Tax Compliance Stakeholders

**Score: 72% (17 MET, 8 PARTIAL, 4 NOT MET)**

**Source:** `docs/compliance/REGULATORY-AUDIT.md`, `docs/compliance/dsp-osf-mapping.md`, `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md`, `docs/assessments/COMPREHENSIVE_ASSESSMENT_2026.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | PAYGW calculations match ATO NAT 1004 Schedule 1 coefficient formula | MET | 381 coefficient tests pass, formula `y = ax - b` verified |
| 2 | GST at 10% with inclusive/exclusive formula and exemptions | MET | GST Act 1999 compliant, 8 exemption categories |
| 3 | Super Guarantee at 11.5% (FY2025) / 12% (FY2026) with quarterly cap | MET | Both rates implemented and tested in au-2024 and au-2025 plugins |
| 4 | FBT at 47% with Type 1 (2.0802) and Type 2 (1.8868) gross-up factors | MET | Correct rates verified |
| 5 | Medicare Levy 2% with shade-in and surcharge tiers | MET | Standalone calculator with 27 unit tests |
| 6 | PAYG Instalments calculator (rate and amount methods, 4% GDP uplift) | MET | Implemented in paygiCalculator.ts |
| 7 | BAS lodgment dates (Q1-Q4) per ATO calendar | MET | All 4 quarter deadlines correct |
| 8 | 5-year data retention for tax records (TAA 1953 s262A) | MET | Soft deletes only, no hard deletes on compliance data |
| 9 | Immutable audit trail (append-only ledger, hash-chained audit logs) | MET | Enforced at Prisma middleware and PostgreSQL trigger layer |
| 10 | DSP D1 Governance | MET | ISP, RMF, change management documented |
| 11 | DSP D3 Information Security | MET | Encryption, key management, threat model comprehensive |
| 12 | DSP D5 Communications Security | MET | TLS, CORS, rate limiting, input validation |
| 13 | DSP D6 Access Control | MET | RBAC, tenant isolation, regulator tokens |
| 14 | DSP D7 System Development | MET | 6-scanner CI, 2,853+ tests, secure SDLC |
| 15 | DSP D9 Incident Management | MET | Full IR plan with compliance procedures |
| 16 | DSP D12 Privacy | MET | Privacy Policy, PIA, retention policy |
| 17 | Annual legislative update process | MET | Pluggable jurisdiction plugin architecture exists |
| 18 | DSP D2 Personnel Security | PARTIAL | Policy not finalised; training not operationalised |
| 19 | DSP D4 Physical Security | PARTIAL | Cloud shared responsibility statement not formalised |
| 20 | DSP D8 Supplier Management | PARTIAL | Vendor Management Policy not finalised |
| 21 | DSP D10 Business Continuity | PARTIAL | BCP exists; formal RTO/RPO targets not complete |
| 22 | DSP D11 Compliance | PARTIAL | ISO/SOC2 mappings not finalised |
| 23 | DSP registration application submitted to ATO | PARTIAL | Self-assessment complete (7/12 Compliant); application not submitted |
| 24 | Legislative monitoring/deployment process documented | PARTIAL | Architecture supports it; no documented monitoring cadence |
| 25 | Mechanism for retrospective legislative amendments | PARTIAL | Plugin architecture allows it; no documented process |
| 26 | ATO conformance testing against official test packs | NOT MET | Internal golden fixtures only; ATO-published packs not run |
| 27 | SBR XML generation for electronic BAS lodgment | NOT MET | BAS preparation only; no SBR XML; cannot lodge electronically |
| 28 | Single Touch Payroll (STP) Phase 2 integration | NOT MET | Noted explicitly as unimplemented |
| 29 | Timestamp Authority (TSA/RFC 3161) for evidence packs | NOT MET | Server-generated timestamps only; no independent certification |

---

## 3. Security Stakeholders (ISO 27001, SOC 2, OWASP, ASD E8)

**Score: 67% (14 MET, 3 PARTIAL, 6 NOT MET)**

**Source:** `docs/security/threat-model.md`, `docs/assurance/certification-status.md`, `docs/security/auth-model.md`, `docs/security/permissions.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | JWT authentication with 15-min access tokens, 7-day refresh tokens, bcrypt(12) | MET | SHA-256 hashed refresh tokens |
| 2 | Header-based auth disabled in production | MET | Programmatically enforced |
| 3 | RBAC with 6 roles and 49 actions; static capability matrix | MET | Compile-time constants, authorizeOrThrow() on all routes |
| 4 | Cross-tenant isolation on 34 tenant-scoped models | MET | AsyncLocalStorage + Prisma middleware; default-deny |
| 5 | AES-256-GCM for connector credentials | MET | Per-encryption random IV |
| 6 | TLS 1.3 in transit | MET | HTTPS enforced; HSTS headers |
| 7 | Ed25519 digital signatures on evidence packs | MET | EVIDENCE_SIGNING_KEY required at production startup |
| 8 | Idempotency enforcement on all mutation endpoints | MET | SHA-256 fingerprint checked at middleware |
| 9 | Input validation (Zod) on all API endpoints | MET | Zod validation before business logic |
| 10 | Rate limiting per endpoint category | MET | 5-tier: auth 20/min, regulator 60/min, evidence 30/min, ai 40/min, default 100/min |
| 11 | Audit log hash chain with tamper detection | MET | Per-org advisory lock; verifyChain() function |
| 12 | Security headers (CSP, HSTS, X-Frame, X-Content-Type) | MET | Helmet middleware configured |
| 13 | Refresh token rotation on each use | MET | Old token invalidated, new token issued |
| 14 | MFA (TOTP/WebAuthn) for OWNER/ADMIN roles | MET | TOTP + WebAuthn with recovery codes; 88 tests; ASD E8 ML2 |
| 15 | Redis-backed distributed rate limiting | PARTIAL | Redis pluggable backend configured; in-memory default in dev |
| 16 | HMAC/certificate pinning for connector API calls | PARTIAL | Framework exists; not implemented for any live connector |
| 17 | Automated JWT secret rotation with dual-key overlap | PARTIAL | Architecture supports it; manual rotation only |
| 18 | PostgreSQL Row Level Security as defence-in-depth | NOT MET | Application-layer only; planned Q2 2026 |
| 19 | Independent penetration test by CREST assessor | NOT MET | Planned Q2 2026; estimated $15-30k |
| 20 | WAF (AWS WAF or Cloudflare) for DDoS protection | NOT MET | No WAF configured |
| 21 | Audit log anchoring to external immutable store | NOT MET | Planned improvement |
| 22 | pgAudit or database-level audit logging | NOT MET | Application-layer logging only |
| 23 | Automated JWT secret rotation | NOT MET | Manual rotation only |

---

## 4. Legal Stakeholders (TASA, Privacy Act, Corporations Act, ACL)

**Score: 39% (5 MET, 5 PARTIAL, 9 NOT MET)**

**Source:** `docs/legal/LEGAL_REQUIREMENTS_GUIDE.md`, Terms of Use, Privacy Policy

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | "Not a registered tax agent" disclaimer in Terms of Use | MET | TOU-001 Section 3 implemented |
| 2 | Consumer guarantees preserved in ToU (ACL s60-62) | MET | TOU-001 s7.2 correct preservation clause |
| 3 | Notifiable Data Breaches scheme compliance | MET | Procedures in PP-001 and incident response |
| 4 | Data retention schedule aligning with TAA 1953 s262A (7 years) | MET | DRP-001 documented |
| 5 | Privacy Policy with APP 1-13 mapping | MET | Comprehensive mapping |
| 6 | "Not tax advice" disclaimer in marketing | PARTIAL | In TOU; not in Birchal campaign copy |
| 7 | Privacy Impact Assessment signed off | PARTIAL | PIA exists; sign-off pending |
| 8 | Unfair contract terms review (ACL Part 2-3) | PARTIAL | s8 and s11 flagged as medium risk; no legal review |
| 9 | No misleading/deceptive conduct in marketing (ACL s18) | PARTIAL | "Regulator-grade" claims need review |
| 10 | Full data erasure workflow (right to deletion) | PARTIAL | Soft delete only; no full erasure |
| 11 | ClearLearn "educational only, not tax advice" disclaimer | NOT MET | No disclaimer in education module |
| 12 | BAS lodgment TASA boundary analysis (legal opinion) | NOT MET | No legal analysis documented |
| 13 | Terms of Use placeholders completed | NOT MET | 3 [INSERT] placeholders remain |
| 14 | Privacy Policy ABN completed | NOT MET | ABN placeholder remains |
| 15 | TFN handling policy documented | NOT MET | Gap identified; no procedure |
| 16 | Cross-border disclosure assessment for Claude AI API (APP 8) | NOT MET | Anthropic API may transmit PII overseas |
| 17 | Professional Indemnity Insurance ($2M+) | NOT MET | No insurance documented |
| 18 | Cyber Liability Insurance | NOT MET | No insurance documented |
| 19 | TASA legal opinion confirming "tool" not "BAS agent" | NOT MET | No legal opinion obtained |

---

## 5. Users / End Customers

**Score: 73% (18 MET, 5 PARTIAL, 5 NOT MET)**

**Source:** `docs/marketing/MARKETING_COPY.md`, `docs/demo/DEMO-SCRIPT.md`, `docs/assessments/COMPREHENSIVE_ASSESSMENT_2026.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | Dashboard with KPIs | MET | Active periods, alerts, obligations, quick actions |
| 2 | Period management (OPEN/LOCKED/ARCHIVED) | MET | Full lifecycle |
| 3 | Immutable double-entry ledger with 8 entry types | MET | Enforced at middleware |
| 4 | Automated BAS preparation (W1/W2/W4/1A/1B from ledger) | MET | Auto-populated from ledger |
| 5 | BAS with 14 manual override fields | MET | G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C |
| 6 | Reconciliation-gated period locking | MET | Variance threshold enforced |
| 7 | Cryptographically signed evidence packs | MET | Ed25519 + SHA-256 |
| 8 | Compliance alerts with severity and remediation | MET | Fully implemented |
| 9 | Multi-tenant architecture | MET | 30-model tenant isolation |
| 10 | RBAC with 6 roles | MET | Owner/Admin/Member/Regulator/Agent/System |
| 11 | ClearLearn education module | MET | 20 courses (62 lessons), progress, certificates |
| 12 | AI anomaly detection | MET | Z-score on PAYGW/GST (3+ periods) |
| 13 | AI BAS forecasting | MET | Linear regression on locked periods |
| 14 | AI natural language search | MET | Claude API with keyword fallback |
| 15 | AI compliance chatbot | MET | Claude API with org context |
| 16 | JWT-based signup/login with wizard | MET | 6-step onboarding |
| 17 | PayTo mandate management | MET | Create, activate, suspend, revoke |
| 18 | Trust account management | MET | BSB/Account/Name with summary |
| 19 | 17 connectors across 6 categories | PARTIAL | All mock implementations; no live API integrations |
| 20 | Multi-organisation agent access | PARTIAL | Model exists; limited UI for agent switching |
| 21 | Regulator portal with read-only token | PARTIAL | Backend complete; no dedicated regulator UI |
| 22 | User consent management (granular) | PARTIAL | Signup flow only; no granular consent |
| 23 | Mobile app | PARTIAL | Android platform added; iOS needs macOS; desktop-only banners on complex pages |
| 24 | P&L statements / custom financial reporting | NOT MET | Identified as a gap |
| 25 | Bulk operations (multi-period actions) | NOT MET | Identified as a gap |
| 26 | Scheduled report delivery (email) | NOT MET | Not implemented |
| 27 | "Simple mode" / non-accountant UX | NOT MET | Terminology requires accounting expertise |
| 28 | Data staleness warnings | NOT MET | No warnings when connector data is stale |

---

## 6. Auditors / Assurance Stakeholders

**Score: 50% (9 MET, 0 PARTIAL, 9 NOT MET)**

**Source:** `docs/assurance/audit-report.md`, `docs/assurance/certification-status.md`, `docs/assurance/risk-assessment.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | 2,853+ automated tests (0 failures) | MET | 165 test files, 100% pass rate |
| 2 | RBAC: 49 actions across 6 roles verified | MET | Unit tested |
| 3 | Determinism verification (100-run consistency) | MET | All calculators verified |
| 4 | BAS field mapping traceable to source entries | MET | Full traceability |
| 5 | Period state machine: invalid transitions blocked | MET | All invalid paths tested |
| 6 | RFC 7807 Problem Details error format | MET | All endpoints |
| 7 | Health check endpoints | MET | /health and /health/ready |
| 8 | SOC 2 Type II external audit | NOT MET | Planned Q3 2026; internal audit only |
| 9 | ISO 27001 gap assessment by external body | NOT MET | Planned Q3 2026 |
| 10 | ASD Essential Eight: MFA at Maturity Level 2 | MET | TOTP + WebAuthn with recovery codes; 88 tests |
| 11 | Automated daily hash chain verification | MET | Daily `audit-chain-verify` scheduled task verifies SHA-256 chain integrity for all orgs |
| 12 | Backup restoration testing (quarterly) | NOT MET | No restore tests performed |
| 13 | DR/BCP testing with formal RTO/RPO | NOT MET | BCP exists but untested |
| 14 | Tabletop incident response exercise | NOT MET | IR plan documented; no exercises |
| 15 | Formal asset register (ISO 27001 A.8) | MET | Asset register at docs/governance/asset-register.md; 20 assets catalogued |
| 16 | Documented supplier assessments (ISO 27001 A.15) | NOT MET | Dependabot only; no formal assessments |
| 17 | All governance documents formally signed off | NOT MET | All signatures "Pending" |
| 18 | Evidence pack independent public verification | NOT MET | No public verification endpoint |

---

## 7. Operations / DevOps Stakeholders

**Score: 71% (10 MET, 4 PARTIAL, 3 NOT MET)**

**Source:** `docs/operations/deployment.md`, `docs/operations/monitoring.md`, `docs/operations/runbooks.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | Terraform IaC for 3 environments | MET | 21 files across 5 modules |
| 2 | CI/CD pipeline (lint, unit, E2E, integration, commitlint) | MET | 7 GitHub Actions workflows |
| 3 | Canary deployment (20% traffic, auto-rollback) | MET | Defined in deploy.yml |
| 4 | Security pipeline (dependency, CodeQL, secret, container, license) | MET | On push and weekly |
| 5 | Health check endpoints | MET | /health and /health/ready |
| 6 | Secrets in AWS Secrets Manager | MET | Documented; provisioned on deploy |
| 7 | Fail-fast startup validation via Zod | MET | EVIDENCE_SIGNING_KEY and JWT_SECRET mandatory |
| 8 | Sentry error monitoring with PII redaction | MET | DSN configured |
| 9 | Structured logging with request correlation IDs | MET | Pino with requestId |
| 10 | Desktop app (Electron) for offline use | MET | Windows/Linux/macOS |
| 11 | AWS ECS Fargate with Multi-AZ RDS | PARTIAL | Terraform written; not yet deployed |
| 12 | Redis-backed distributed rate limiting | PARTIAL | Redis configured; in-memory default |
| 13 | Mobile app (Capacitor) | PARTIAL | Android added; iOS needs macOS |
| 14 | Automated backup restoration test | PARTIAL | Manual only; no quarterly cadence |
| 15 | Distributed tracing (X-Ray/OpenTelemetry) | NOT MET | Planned post-launch |
| 16 | Custom metrics and APM profiling | NOT MET | Not implemented |
| 17 | Cross-region replication | NOT MET | Single region; planned Q4 2026 |

---

## 8. Governance / Board Stakeholders

**Score: 71% (10 MET, 7 PARTIAL, 2 NOT MET)**

**Source:** `docs/governance/`, `docs/executive/board-briefing.md`, `docs/executive/REVIEW-BOARD-ASSESSMENT.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | Risk Management Framework with quarterly reviews | MET | RMF documented with register and treatment plans |
| 2 | Secure SDLC Policy with security gates | MET | 6-phase security gates |
| 3 | Data Retention and Destruction Policy (7 years) | MET | DRP-001 |
| 4 | Incident Response Plan with P1-P4 severity | MET | Communication templates; escalation paths |
| 5 | Architecture Decision Records | MET | 12 ADRs in Nygard format at docs/adr/ |
| 6 | Privacy Policy with APP 1-13 mapping | MET | PP-001 |
| 7 | Acceptable Use Policy | MET | Document exists |
| 8 | Breach Notification Procedure | MET | 72-hour OAIC timeline |
| 9 | Data Retention Policy | MET | 7-year schedule |
| 10 | Vulnerability Management Policy | MET | Documented |
| 11 | ISP formally approved | PARTIAL | Documented; sign-off "Pending" |
| 12 | Vendor Management Policy | PARTIAL | Framework exists; not finalised |
| 13 | Business Continuity Plan | PARTIAL | Plan exists; RTO/RPO not tested |
| 14 | Personnel Security Policy | PARTIAL | Defined; not finalised (applicable when staff > 1) |
| 15 | Change management with peer review | PARTIAL | Conventional commits + CI/CD; no CAB; solo developer |
| 16 | Disaster Recovery tested | PARTIAL | Documented; not tested |
| 17 | Penetration Testing Process | PARTIAL | Process documented; not yet executed |
| 18 | Physical Security Statement | NOT MET | Cloud shared responsibility not formalised |
| 19 | Named individuals for CISO, Privacy Officer roles | NOT MET | Roles defined; no named individuals |

---

## 9. DSPANZ / Tax Agent Community Stakeholders

**Score: 50% (1 MET, 3 PARTIAL, 1 NOT MET)**

**Source:** `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md`, `docs/compliance/PROVIDER_CERTIFICATION_READINESS.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | Clear workflow: platform prepares BAS; user lodges separately | MET | Blue banner in BAS page clarifies boundary |
| 2 | Tax agent disclosure in marketing | PARTIAL | In TOU; not in all materials |
| 3 | Product positioned as additive (not replacing accountant) | PARTIAL | Needs explicit "not replacing your accountant" positioning |
| 4 | Calculation verification against ATO conformance packs | PARTIAL | Internal golden fixtures only; ATO packs not run |
| 5 | TPB registration or legal opinion that platform is not a BAS service | NOT MET | No legal opinion obtained |

---

## 10. Market / Commercial Stakeholders

**Score: 0% (0 MET, 0 PARTIAL, 8 NOT MET)**

**Source:** `docs/marketing/`, `docs/executive/INVESTOR-EVALUATION.md`, `docs/csf/CSF_OFFER_DOCUMENT.md`

| # | Requirement | Status | Detail |
|---|-------------|--------|--------|
| 1 | Xero App Marketplace listing | NOT MET | No listing |
| 2 | BAS agent partnership(s) with 10+ clients | NOT MET | Zero partnerships |
| 3 | "Tax debt prevented" metric published | NOT MET | No users to measure |
| 4 | SaaS pricing validated with customers | NOT MET | Zero paying customers |
| 5 | Customer acquisition strategy documented | NOT MET | Placeholder in CSF doc |
| 6 | Competitive landscape analysis | NOT MET | Placeholder in CSF doc |
| 7 | ACN, ABN, registered office, incorporation | NOT MET | All placeholders |
| 8 | Government grants explored | NOT MET | No documentation |

---

## Critical Gap Themes

### Theme 1: Nothing is live yet
All 17 connectors are mock implementations. No live Xero, no live bank feeds, no live ATO submission. This blocks real-world use entirely. Xero PKCE + webhook support and SSO have been added at the connector route level, but no live API calls are made.

### Theme 2: Legal entity doesn't exist
No ACN, ABN, incorporation, insurance, or legal opinions. The CSF Offer Document has 73 placeholders making it legally unusable.

### Theme 3: External validation hasn't started
No DSP registration application, no penetration test, no SOC 2 or ISO 27001 engagement, no governance documents signed.

### Theme 4: Remaining security hardening
PostgreSQL RLS now active on all tenant tables. External audit log shipping to S3/CloudWatch implemented. MFA step-up enforcement on 20 privilege-sensitive actions. Field-level AES-256-GCM encryption available. Break-glass superuser monitoring active. Remaining: no WAF deployment.

### Theme 5: Market validation is zero
Zero users, zero revenue, zero partnerships, zero marketplace listings.

---

## Path to Production

### Tier 1: Real users can use it (4-8 weeks, $5-10k)
- 1 real connector (Xero) -- PKCE + webhook + SSO framework in place
- 1 real bank feed (Basiq sandbox)
- ~~MFA for OWNER/ADMIN~~ DONE (TOTP + WebAuthn, 88 tests)
- Automated pen test
- Deploy to AWS (Terraform already written)
- Company incorporated, TOU placeholders filled

### Tier 2: Investor-ready / CSF raise (3-6 months, $30-60k)
- Everything in Tier 1
- ATO DSP registration submitted
- TASA legal opinion ($3-5k)
- CSF Offer Document completed (lawyer + accountant)
- PI + Cyber insurance ($5-10k/year)
- 10-30 beta users with NPS measured
- External security assessment ($15-30k)

### Tier 3: ATO-conformant DSP (6-12 months, $100-200k)
- Everything in Tier 2
- SBR XML generation for electronic BAS lodgment
- ATO conformance testing against official test packs
- STP Phase 2 integration
- Machine credential provisioning
- SOC 2 Type II engagement ($50-100k)

---

## Changes Since v1.21.0

| Version | Key Changes |
|---------|-------------|
| v1.22.0-v1.24.0 | Xero PKCE + webhook support, Xero SSO (backend + frontend callback), 9 external assessment checklists added |
| v1.25.0 | Structured logging migration to Pino with request correlation IDs complete |
| v1.26.0 | POS connector categorization fix (displayCategory for Square/Lightspeed) |
| v1.27.0-v1.29.0 | MFA fully implemented (TOTP, WebAuthn, recovery codes), 88 MFA tests, formal asset register (20 assets), 12 ADRs formalized, production load test (1000 VU) |
| v1.30.0-v1.43.0 | Assessment updated; test count 2,853+ across 99 files |

---

## Methodology

Requirements extracted from all documents in `docs/` directory. Each requirement assessed against implementation evidence in source code, test suites, configuration files, and infrastructure definitions. MET = fully implemented and tested. PARTIAL = framework or documentation exists but incomplete. NOT MET = no evidence of implementation.
