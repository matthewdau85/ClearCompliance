# APGMS — Certification & Registration Process Plan

**Document ID:** CERT-PLAN-001
**Version:** 1.41.0
**Date:** 2026-02-27
**Classification:** Commercial-in-Confidence

---

## 1. Purpose

This document provides a comprehensive, actionable process plan for obtaining all certifications, registrations, and regulatory approvals required to operate APGMS (ClearCompliance) commercially in Australia as a tax compliance SaaS platform.

---

## 2. Summary Table

| # | Requirement | Governing Body | Est. Cost | Timeline | Status | Priority |
|---|-------------|---------------|-----------|----------|--------|----------|
| 1 | ATO DSP Registration | ATO | $50–150K | 3–6 months | NOT STARTED | **P0** |
| 2 | Operational Security Framework (OSF) | ATO | $5–15K | 2–4 weeks | **DONE** (self-assessment) | P0 |
| 3 | Professional Indemnity Insurance | Market | $5–20K/yr | 2–4 weeks | NOT YET | **P0** |
| 4 | Cyber Liability Insurance | Market | $3–10K/yr | 2–4 weeks | NOT YET | **P0** |
| 5 | Penetration Testing | Security Firm | $8–25K | 6–12 weeks | PLANNED (Q2 2026) | **P0** |
| 6 | SOC 2 Type II / ISO 27001 | External Auditor | $15–60K | 6–12 months | PLANNED (Q3 2026) | P1 |
| 7 | Privacy Act / NDB Compliance | OAIC | $5–10K | 4–6 weeks | **SUBSTANTIALLY DONE** | P1 |
| 8 | DSPANZ SSAM Compliance | DSPANZ | $2–5K | 2–4 weeks | **COMPLETE** | P1 |
| 9 | Xero Marketplace Listing | Xero | $0 | 4–8 weeks | NOT STARTED | P2 |
| 10 | MYOB Partnership | MYOB | $0 | 4–8 weeks | PLANNED | P3 |
| 11 | QuickBooks Partnership | Intuit | $0 | 6–12 weeks | PLANNED | P3 |
| 12 | ASIC CSF Compliance (Birchal) | ASIC | $10–20K | 6–8 weeks | PARTIAL | P1 |
| 13 | TPB Registration | TPB | N/A | N/A | **NOT APPLICABLE** | N/A |
| 14 | Patent Protection | IP Australia | $25–40K | 2–3 years | DRAFT SPEC | P4 |
| 15 | ASIC Corporate Compliance | ASIC | $500–1K/yr | Ongoing | ONGOING | P0 |

**Estimated first-year total: $100–360K** (depending on certification pathway and scope)

---

## 3. Critical Path

```
MONTH 1 (March 2026) — Legal Foundation
  ├── Professional Indemnity Insurance ──── P0
  ├── Cyber Liability Insurance ─────────── P0
  ├── Engage penetration testing firm ───── P0
  └── Deploy production infrastructure ──── P0

MONTH 2–3 (April–May 2026) — Security Validation
  ├── Execute penetration test ──────────── P0
  ├── Remediate findings ────────────────── P0
  └── Submit ATO DSP application ────────── P0

MONTH 3–6 (May–August 2026) — ATO Registration
  ├── EVTE conformance testing ──────────── P0
  ├── Production verification ───────────── P0
  ├── Engage SOC 2 auditor ──────────────── P1
  └── SOC 2 observation period begins ───── P1

MONTH 4–8 (June–October 2026) — Market Access
  ├── Xero Marketplace application ──────── P2
  ├── Client onboarding pilot ───────────── P1
  └── Birchal CSF campaign prep ─────────── P1

MONTH 9–12 (November 2026–February 2027) — Scale
  ├── SOC 2 Type II report issued ───────── P1
  ├── MYOB partnership application ──────── P3
  ├── Birchal CSF campaign launch ───────── P1
  └── Annual compliance reviews ─────────── Ongoing
```

---

## 4. Detailed Process Plans

### 4.1 ATO Digital Service Provider (DSP) Registration

**What:** Registration on ATO Product Register as an approved software provider for electronic BAS lodgment.

**Governing Body:** Australian Taxation Office, Software Developers Programme

**Prerequisites:**
- Legal entity (Pty Ltd) — DONE
- OSF compliance (self-assessment or certification) — DONE (self-assessment)
- SBR2 message format implementation — DONE (engineering)
- M2M authentication capability — DONE (engineering)
- ATO Digital Certificate — PENDING
- Production infrastructure deployed — PENDING

**Process:**
1. Register on ATO Online Services using myID (Standard strength)
2. Accept DSP Conditions of Use
3. Submit OSF self-assessment evidence (or SOC 2/ISO 27001 certificate)
4. Receive test Product ID from ATO Digital Partnership Office (DPO)
5. Implement SBR2 message builder and M2M authentication (DONE)
6. Execute EVTE conformance testing in ATO test environment
7. Request ECT entry via DPO@ato.gov.au
8. Achieve production verification
9. Receive production Product ID (whitelisting)

**Cost:** $50–150K (includes SBR implementation, conformance testing, certification)
**Timeline:** 3–6 months from application
**Status:** NOT STARTED — Engineering complete, awaiting production deployment and formal application

---

### 4.2 Operational Security Framework (OSF)

**What:** ATO security assessment framework for DSPs handling taxpayer data.

**Governing Body:** ATO Software Developers Programme

**Two pathways:**

| Pathway | Cost | Timeline | Validity |
|---------|------|----------|----------|
| Self-assessment | $5–15K | 2–4 weeks | 2 years (annual review) |
| Independent certification (SOC 2/ISO 27001) | $25–60K | 6–12 months | Per certification |

**Evidence required (12 control domains):**
- Threat model — DONE (`docs/security/threat-model.md`)
- Information Security Policy — DONE (`docs/governance/information-security-policy.md`)
- Incident Response Plan — DONE (`docs/governance/incident-response.md`)
- Risk assessment — DONE (`docs/assurance/risk-assessment.md`)
- Security testing evidence — PENDING (penetration test)
- Annual review process — DONE

**Status:** Self-assessment COMPLETE (`docs/compliance/dsp-osf-mapping.md`). Gap: external penetration test.

---

### 4.3 Professional Indemnity Insurance

**What:** Insurance covering liability from errors, omissions, or negligence in tax calculation services.

**Process:**
1. Obtain quotes from professional indemnity insurers (Hollard, QBE, Chubb)
2. Provide product description, features, projected user base
3. Disclose known risks (tax calculation errors, data security)
4. Select coverage level ($2–5M recommended for RegTech)
5. Execute policy
6. Maintain continuous coverage (annual renewal)

**Cost:** $5–20K/year (depending on coverage level and user base)
**Timeline:** 2–4 weeks from quote to policy
**Status:** NOT YET OBTAINED — Required before commercial launch
**Deadline:** Month 1 (March 2026)

---

### 4.4 Cyber Liability Insurance

**What:** Insurance covering data breach, cyber extortion, and business interruption.

**Process:**
1. Obtain quotes from cyber insurers (AIG, Chubb, XL Cyber)
2. Disclose scope of customer data (payroll, tax, financial)
3. Document security controls and testing evidence
4. Select coverage (breach notification, forensics, regulatory fines, business interruption)
5. Execute policy

**Cost:** $3–10K/year
**Timeline:** 2–4 weeks
**Status:** NOT YET OBTAINED
**Deadline:** Month 1 (March 2026)

---

### 4.5 Penetration Testing

**What:** Independent security testing by qualified external assessor to identify exploitable vulnerabilities.

**Process:**
1. Engage CREST-accredited penetration testing firm
2. Define scope: web app + API + infrastructure
3. Establish Rules of Engagement
4. Execute testing (5–10 business days):
   - Reconnaissance and scanning
   - Exploitation attempts
   - Reporting with severity and remediation guidance
5. Remediate critical and high-severity findings
6. Retest critical findings
7. Receive final report (valid 12 months)

**Cost:** $8–25K (depending on scope)
**Timeline:** 6–12 weeks (engagement → report)
**Status:** PLANNED for Q2 2026 (April–May)
**Dependencies:** Production or production-equivalent staging environment
**Required for:** SOC 2 engagement, ATO DSP application, commercial launch

---

### 4.6 SOC 2 Type II / ISO 27001

**What:** Independent security audit validating operational controls.

**SOC 2 Type II Process:**
1. Engage SOC 2 auditor (Big 4 or regional firm)
2. Agree on scope (Common Criteria + Confidentiality + Integrity)
3. Prepare control documentation and evidence artifacts
4. Execute 6-month observation period
5. Auditor conducts control design and operating effectiveness testing
6. Address any control deficiencies
7. Receive Type II report (valid 1 year)

**ISO 27001 Alternative:**
1. Gap assessment — DONE (`docs/compliance/iso27001-gap-assessment.md`)
2. Remediate control gaps (2–4 months)
3. Stage 1 audit (documentation review, 2 days)
4. Stage 2 audit (certification, 3–5 days)
5. Receive certificate (valid 3 years, annual surveillance)

| Option | Cost | Timeline | Strength |
|--------|------|----------|----------|
| SOC 2 Type I | $15–25K | 8–12 weeks | Quick external validation |
| SOC 2 Type II | $25–40K | 6–12 months | Full operational assurance |
| ISO 27001 | $30–60K | 12–16 weeks | International recognition |

**Status:** PLANNED — SOC 2 Type I engagement target Q2 2026, Type II observation Q3 2026
**Prerequisites:** Penetration test complete, all policies documented (DONE)
**Evidence:** ISO 27001 Statement of Applicability (`docs/compliance/iso27001-soa.md`)

---

### 4.7 Privacy Act 1988 / Notifiable Data Breaches

**What:** Compliance with Australian Privacy Principles (APPs) and mandatory breach notification.

**13 APPs assessed and documented. Key requirements:**
- APP 1: Privacy Policy — DONE
- APP 3: Data minimisation — DONE
- APP 6: Use/disclosure restrictions — DONE
- APP 8: Cross-border disclosure (all data in AU/NZ) — DONE
- APP 11: Security controls — DONE
- APP 12-13: Access and correction — DONE
- NDB scheme: 30-day breach notification — DONE

**Cost:** $5–10K (legal review)
**Status:** SUBSTANTIALLY COMPLETE
**Evidence:** `docs/compliance/privacy-impact-assessment.md`, `docs/governance/privacy-policy.md`
**Gap:** Minor placeholder in Privacy Policy (ABN insertion)

---

### 4.8 DSPANZ SSAM Compliance

**What:** Self-assessment against Digital Service Providers Australia & New Zealand Security Standard for Add-on Marketplaces — required for Xero, MYOB, Intuit app store listings.

**10 control domains assessed:**
1. OAuth 2.0 Authentication (PKCE for Xero) — PASS
2. Encryption at Rest and in Transit — PASS
3. OWASP Top 10 Mitigation — PASS
4. AU/NZ Data Hosting (ap-southeast-2) — PASS
5. Immutable Audit Logs (7-year retention) — PASS
6. Monitoring and Threat Detection — PASS
7. Server Hardening (Alpine Docker, Fargate) — PASS
8. Minimum Data Access (6 roles, 49 actions) — PASS
9. Breach Reporting (incident response plan) — PASS
10. Annual Self-Assessment — PASS

**Cost:** $2–5K (internal labour)
**Status:** COMPLETE (`docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md`)

---

### 4.9 Xero Marketplace Listing

**What:** App listing on Xero App Marketplace for distribution to Xero customers.

**Prerequisites (all DONE in code):**
- OAuth 2.0 with PKCE
- HMAC-SHA256 webhook verification
- Pagination (100/page, 50-page cap)
- Rate limit handling with exponential backoff

**Process:**
1. Apply to Xero App Marketplace partner program
2. Provide app description, screenshots, support details
3. Submit for security review (OAuth, webhooks, data scope)
4. Address feedback
5. App approved and listed

**Cost:** $0 (free listing)
**Timeline:** 4–8 weeks
**Status:** NOT STARTED — Engineering complete, marketplace application pending
**Dependencies:** Real Xero OAuth integration (currently mock), support process documented
**Target:** Month 4–8

---

### 4.10 ASIC CSF Compliance (Birchal Campaign)

**What:** Regulatory compliance for raising equity via crowd-sourced funding under Corporations Act Part 6D.3A.

**Key requirements:**
- CSF offer document with all required disclosures
- 5-day cooling-off period
- $10,000 per retail investor cap
- $5 million per 12 months maximum raise
- Licensed CSF intermediary (Birchal selected)

**Status:** PARTIAL
- CSF Offer Document drafted — 73 placeholders remain
- Birchal platform identified
- Campaign copy drafted — 13 placeholders remain
- Risk register drafted — 8 placeholders remain

**Cost:** $10–20K (legal + intermediary fees 6–9% of raise)
**Timeline:** 6–8 weeks preparation + 45–60 day campaign
**Target:** Q4 2026 (November, assumes 50+ users and $20–25K MRR traction first)

---

### 4.11 TPB Registration

**What:** Tax Practitioners Board registration as Tax/BAS Agent.

**Status:** NOT APPLICABLE

ClearCompliance is positioned as a **software tool** (comparable to Xero, MYOB, QuickBooks), not a tax agent. It does not provide tax agent services as defined in TASA s90-5. It does not lodge BAS on behalf of clients and does not provide tax advice.

TPB registration would only be required if the company pivots to providing BAS preparation services for fee.

**Evidence:** `docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md`

---

### 4.12 Patent Protection (Optional)

**What:** IP protection for novel aspects (cryptographic evidence packs, deterministic tax engine, hash-chained audit logs).

**Status:** DRAFT SPECIFICATION (`docs/legal/PATENT_SPECIFICATION.md`)
**Cost:** $25–40K (AU only), $40–80K additional for international
**Priority:** P4 — Deprioritised until product-market fit validated

---

## 5. Minimum Viable Compliance (Launch Readiness)

To accept paying customers, the following **minimum set** is required:

| Requirement | Status | Action Needed |
|-------------|--------|---------------|
| Professional Indemnity Insurance | NOT YET | Procure ($5–10K) |
| Cyber Liability Insurance | NOT YET | Procure ($3–10K) |
| Terms of Use | DONE | Legal review before launch |
| Privacy Policy | DONE | Insert ABN |
| Information Security Policy | DONE | — |
| Incident Response Plan | DONE | — |
| Data Retention Policy | DONE | — |
| Production Infrastructure | PENDING | Deploy to AWS |
| Penetration Test | PENDING | Engage firm, execute |

**Estimated cost for MVP compliance: $16–45K**
**Estimated time to readiness: 6–8 weeks**

---

## 6. ATO DSP Registration Readiness

To achieve DSP registration (required for electronic BAS lodgment):

| Requirement | Status | Action Needed |
|-------------|--------|---------------|
| All MVP Compliance above | PARTIAL | Complete above items |
| OSF Self-Assessment | DONE | — |
| Penetration Test Report | PENDING | Execute and obtain report |
| SOC 2 Type I or ISO 27001 | PENDING | Engage auditor |
| SBR2 Message Implementation | DONE | — |
| M2M Authentication | DONE | — |
| Production Infrastructure | PENDING | Deploy to AWS |
| ATO Application Submission | NOT STARTED | Submit after above |
| EVTE Conformance Testing | NOT STARTED | Execute in ATO test env |

**Estimated additional cost beyond MVP: $65–200K**
**Estimated time to DSP registration: 4–6 months (after MVP compliance)**

---

## 7. Annual Recurring Compliance Costs

| Item | Annual Cost |
|------|------------|
| Professional Indemnity Insurance | $5–20K |
| Cyber Liability Insurance | $3–10K |
| Penetration Test (annual retest) | $5–15K |
| SOC 2 / ISO 27001 renewal | $5–10K |
| ASIC corporate compliance | $500–1K |
| Compliance labour (reviews, updates) | $5–10K |
| **Total annual recurring** | **$23–66K** |

---

## 8. Governance & Policy Evidence (Complete)

All internal governance documentation is complete and indexed:

| Policy | Document ID | Location |
|--------|------------|----------|
| Information Security Policy | ISP-001 | `docs/governance/information-security-policy.md` |
| Risk Management Framework | RMF-001 | `docs/governance/risk-management-framework.md` |
| Incident Response Plan | IRP-001 | `docs/governance/incident-response.md` |
| Data Breach Response Plan | — | `docs/governance/DATA_BREACH_RESPONSE_PLAN.md` |
| Data Retention Policy | DRP-001 | `docs/governance/data-retention-policy.md` |
| Secure SDLC Policy | SDLC-001 | `docs/governance/secure-sdlc-policy.md` |
| Vulnerability Management | VMP-001 | `docs/governance/vulnerability-management.md` |
| Penetration Testing Process | PTP-001 | `docs/governance/penetration-testing-process.md` |
| Personnel Security Policy | PSP-001 | `docs/governance/personnel-security-policy.md` |
| Acceptable Use Policy | AUP-001 | `docs/governance/acceptable-use-policy.md` |
| Privacy Policy | — | `docs/governance/privacy-policy.md` |
| Privacy Impact Assessment | PIA-001 | `docs/compliance/privacy-impact-assessment.md` |
| ISMS Scope Statement | — | `docs/compliance/ISMS_SCOPE_STATEMENT.md` |
| ISO 27001 Gap Assessment | — | `docs/compliance/iso27001-gap-assessment.md` |
| ISO 27001 Statement of Applicability | — | `docs/compliance/iso27001-soa.md` |
| SOC 2 TSC Mapping | — | `docs/compliance/soc2-tsc-mapping.md` |
| DSPANZ SSAM Self-Assessment | SSAM-001 | `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md` |
| ATO DSP Preparation | — | `docs/compliance/ATO_PRODUCT_REGISTER_PREPARATION.md` |
| DSP OSF Mapping | — | `docs/compliance/dsp-osf-mapping.md` |
| TASA 2009 Applicability | — | `docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md` |
| Terms of Use | — | `docs/legal/TERMS_OF_USE.md` |

---

*Document prepared: 2026-02-27 | APGMS v1.41.0*
