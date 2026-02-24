# User Input Required — Comprehensive Register

> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** Content verified (updated Phase 2/3)

This register catalogues every placeholder field across the ClearCompliance documentation suite that requires business owner input. Fields are grouped by topic and prioritised by urgency. Each entry specifies the file, line, what is needed, and the standard or context that requires it.

**Marker conventions used across the docs:**
- `[INPUT REQUIRED: description]` — New documents (25 files created 24 Feb 2026)
- `[NEED: description]` — CSF and investor documents (pre-existing)
- `[TBD]` — Operational documents (pre-existing)

**Total placeholders:** ~420+ individual fields across 38 files

---

## Professional Advisors Required

The following professional advisors are needed to review, sign off, or provide formal opinions across the document suite. Engage them in the order shown.

### Advisor 1: Australian Legal Counsel (Regulatory)

**Scope:** TASA, AFSL, AML/CTF applicability, EULA, DPA, Privacy Policy, governing law clauses

| Document | What They Do | Deliverable |
|----------|-------------|-------------|
| `TASA_2009_APPLICABILITY_ASSESSMENT.md` | Review and confirm ClearCompliance is not a tax/BAS agent | Formal written opinion (TASA specialist or general regulatory) |
| `AFSL_APPLICABILITY_OPINION.md` | Confirm no AFSL required; review "general information" vs "financial advice" boundary | Formal written opinion (AFSL specialist) |
| `AML_CTF_RISK_ASSESSMENT.md` | Confirm non-reporting-entity status under AML/CTF Act | Formal written opinion (AML/CTF specialist) |
| `EULA.md` | Review all terms, liability clauses, governing law | Marked-up draft or sign-off |
| `DATA_PROCESSING_AGREEMENT.md` | Review data processing terms, liability cap, sub-processor obligations | Marked-up draft or sign-off |
| `SLA_TEMPLATE.md` | Review SLA commitments, remedy/credit terms | Marked-up draft or sign-off |

**When to engage:** Before commercial launch. Regulatory opinions (TASA, AFSL, AML/CTF) can be sought from the same firm if they cover all three specialities, or separate specialists.

**Estimated cost:** $5,000-$15,000 for regulatory opinions; $3,000-$8,000 for contract review.

### Advisor 2: Privacy Lawyer / Data Protection Officer (DPO)

**Scope:** Privacy Act 1988, APP compliance, cross-border data flows, PIA sign-off

| Document | What They Do | Deliverable |
|----------|-------------|-------------|
| `pia-signoff-checklist.md` | Review PIA findings, confirm APP compliance, sign off | DPO signature on checklist |
| `DATA_SOVEREIGNTY_ASSESSMENT.md` | Review cross-border data flow assessment (Claude API → US) | Written confirmation of APP 8 compliance approach |
| `sub-processor-list.md` | Review sub-processor list for Privacy Act compliance | Confirmation letter |
| `dsar-procedure.md` | Review DSAR procedure for APP 12 compliance | Marked-up draft |

**When to engage:** Before processing any personal information in production. Must be engaged before the PIA can be formally signed off.

**Estimated cost:** $3,000-$8,000.

### Advisor 3: Insurance Broker

**Scope:** Obtain PI, Cyber, D&O, Public Liability, Workers Comp policies

| Document | What They Do | Deliverable |
|----------|-------------|-------------|
| `INSURANCE_COVERAGE_SUMMARY.md` | Source and bind all 5 policy types | Policy schedules with numbers, coverage amounts, excess, dates |

**When to engage:** Before commercial launch (PI and Cyber are typically required by enterprise customers and CSF intermediaries).

**Estimated cost:** Broker fee included in premiums. Budget $15,000-$30,000/year total premiums for a pre-revenue SaaS startup.

### Advisor 4: External Auditor / Penetration Tester

**Scope:** SOC 2 readiness, ISO 27001 certification, penetration testing

| Document | What They Do | Deliverable |
|----------|-------------|-------------|
| `pentest-results-template.md` | Conduct penetration test and complete template | Completed pentest report |
| `SOC2_SYSTEM_DESCRIPTION.md` | Review system description for SOC 2 Type I readiness | Readiness assessment |
| `internal-audit-programme.md` | Conduct quarterly internal audits per programme | Audit reports |

**When to engage:** 3-6 months before ATO Product Register application. Pentest first, then SOC 2 readiness.

**Estimated cost:** Pentest $10,000-$20,000; SOC 2 Type I $25,000-$50,000.

### Advisor 5: Accountant / Tax Advisor

**Scope:** Financial model validation, CSF offer pricing, tax structure

| Document | What They Do | Deliverable |
|----------|-------------|-------------|
| `FINANCIAL_MODEL_TEMPLATE.md` | Review assumptions, validate projections | Reviewed model with commentary |
| `CSF_OFFER_DOCUMENT.md` | Review financial disclosures for Corporations Act compliance | Sign-off on financial sections |

**When to engage:** Before CSF campaign launch.

### Sign-off Matrix

| Document | Legal Counsel | Privacy/DPO | CEO | CTO | Compliance Lead |
|----------|:---:|:---:|:---:|:---:|:---:|
| TASA Assessment | Review + Opinion | — | Approve | — | Review |
| AFSL Opinion | Review + Opinion | — | Approve | — | Review |
| AML/CTF Assessment | Review + Opinion | — | Approve | — | Review |
| Data Sovereignty | Review | Review + Sign | Approve | Sign | — |
| PIA Sign-off | Review | Sign | — | Sign | — |
| EULA | Review + Sign | — | Approve | — | — |
| DPA | Review + Sign | Review | Approve | — | — |
| SLA Template | Review | — | Approve | Review | — |
| ISMS Scope | — | — | Approve | — | Review |
| Risk Treatment Plan | — | — | Approve | — | Review |

---

## How to Use This Document

1. **Start with Priority 1** — Company identity fields are reused across 15+ documents. Filling these once lets you cascade the values everywhere.
2. **Work through each priority level** in order. Each section tells you what to fill in, where, and to what standard.
3. **Engage advisors** per the matrix above — regulatory opinions (P2A) should be commissioned early as they have 2-4 week turnaround.
4. **After filling a field**, remove the `[INPUT REQUIRED]` / `[NEED]` / `[TBD]` marker and replace with the actual value.
5. **Format standard:** All values should be plain text in Markdown. Dollar amounts use `$X,XXX` format. Dates use `DD Month YYYY`. Percentages use `X%`.

---

## Priority 1 — Company Identity (Cascades to 15+ Documents)

These values appear repeatedly. Fill them once, then search-and-replace across all docs.

### 1.1 ABN (Australian Business Number)

| Field | What to enter |
|-------|---------------|
| **Value** | 11-digit ABN in format `XX XXX XXX XXX` |
| **Standard** | Corporations Act 2001; ASIC requirement; appears on all legal/compliance docs |

**Files requiring ABN:**

| File | Line(s) |
|------|---------|
| `docs/compliance/ISMS_SCOPE_STATEMENT.md` | 37 |
| `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md` | 22 |
| `docs/executive/INSURANCE_COVERAGE_SUMMARY.md` | 17, 33 |
| `docs/executive/PITCH_DECK.md` | 407 |
| `docs/executive/FINANCIAL_MODEL_TEMPLATE.md` | (via approval record) |
| `docs/legal/DATA_PROCESSING_AGREEMENT.md` | 24 |
| `docs/legal/EULA.md` | 17 |
| `docs/governance/employee-handbook.md` | 486 |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 110 |
| `docs/csf/data-room/CORPORATE_STRUCTURE.md` | 19 |

### 1.2 ACN (Australian Company Number)

| Field | What to enter |
|-------|---------------|
| **Value** | 9-digit ACN in format `XXX XXX XXX` |
| **Standard** | Corporations Act 2001 |

**Files requiring ACN:**

| File | Line(s) |
|------|---------|
| `docs/compliance/ISMS_SCOPE_STATEMENT.md` | 38 |
| `docs/executive/INSURANCE_COVERAGE_SUMMARY.md` | 34 |
| `docs/executive/PITCH_DECK.md` | 408 |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 109 |
| `docs/csf/data-room/CORPORATE_STRUCTURE.md` | 18 |

### 1.3 Registered Business Address

| Field | What to enter |
|-------|---------------|
| **Value** | Full street address, suburb, state, postcode |
| **Standard** | ASIC registered office requirement |

**Files requiring address:**

| File | Line(s) |
|------|---------|
| `docs/compliance/ISMS_SCOPE_STATEMENT.md` | 43 |
| `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md` | 23, 24 |
| `docs/executive/INSURANCE_COVERAGE_SUMMARY.md` | 35 |
| `docs/legal/DATA_PROCESSING_AGREEMENT.md` | 25, 342 |
| `docs/legal/EULA.md` | 380 |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 111, 112 |
| `docs/csf/data-room/CORPORATE_STRUCTURE.md` | 51 |

### 1.4 Founder / CEO Name

| Field | What to enter |
|-------|---------------|
| **Value** | Full legal name of the founder |
| **Standard** | Required by ISO 27001 (management commitment), SOC 2 (management description), Corporations Act (director disclosure), Privacy Act (responsible person) |

**Files requiring founder name (as CEO / Managing Director):**

| File | Line(s) | Context |
|------|---------|---------|
| `docs/governance/security-metrics-report.md` | 347 | Approval record |
| `docs/governance/risk-treatment-plan.md` | 226 | Approval record |
| `docs/governance/internal-audit-programme.md` | 369 | Approval record |
| `docs/governance/information-security-objectives.md` | 308 | Approval record |
| `docs/governance/management-review-records.md` | 226, 233 | Meeting chair + attendee |
| `docs/compliance/ISMS_SCOPE_STATEMENT.md` | 322 | Approval record |
| `docs/executive/PITCH_DECK.md` | 281, 399 | Team slide + contact |
| `docs/executive/FINANCIAL_MODEL_TEMPLATE.md` | 277 | Approval record |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 80 | Founder disclosure |
| `docs/csf/data-room/CORPORATE_STRUCTURE.md` | 33, 41 | Shareholder + director |
| `docs/csf/investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md` | 96 | Sign-off |
| `docs/csf/investor-comms/QUARTERLY_UPDATE_TEMPLATE.md` | 184 | Sign-off |
| `docs/csf/investor-comms/MONTHLY_UPDATE_TEMPLATE.md` | 84 | Sign-off |

### 1.5 CISO / Security Lead Name

| Field | What to enter |
|-------|---------------|
| **Value** | Full name of the person designated as CISO (may be the founder in early stage) |
| **Standard** | ISO 27001 Clause 5.3 (roles and responsibilities) |

**Files requiring CISO name:**

| File | Line(s) |
|------|---------|
| `docs/governance/security-metrics-report.md` | 346 |
| `docs/governance/risk-treatment-plan.md` | 225 |
| `docs/governance/internal-audit-programme.md` | 368 |
| `docs/governance/information-security-objectives.md` | 307 |
| `docs/governance/management-review-records.md` | 227, 234 |
| `docs/compliance/ISMS_SCOPE_STATEMENT.md` | 321 |

### 1.6 State / Jurisdiction

| Field | What to enter |
|-------|---------------|
| **Value** | Australian state name (e.g., "New South Wales", "Victoria") |
| **Standard** | Governing law clause for all contracts; Corporations Act s.100 |

**Files requiring state:**

| File | Line(s) | Context |
|------|---------|---------|
| `docs/legal/DATA_PROCESSING_AGREEMENT.md` | 58 | Governing law |
| `docs/legal/EULA.md` | 344, 348 | Governing law + jurisdiction |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 114 | State of registration |
| `docs/csf/data-room/CORPORATE_STRUCTURE.md` | 21 | Jurisdiction |

### 1.7 Current Employee / Team Count

| Field | What to enter |
|-------|---------------|
| **Value** | Number (e.g., "1" if solo founder) |
| **Standard** | SOC 2 system description; ISO 27001 ISMS scope |

**Files:**

| File | Line(s) |
|------|---------|
| `docs/compliance/ISMS_SCOPE_STATEMENT.md` | 44 |
| `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md` | 146 |
| `docs/executive/INSURANCE_COVERAGE_SUMMARY.md` | 37 |

### 1.8 Date of Incorporation

| File | Line(s) |
|------|---------|
| `docs/csf/CSF_OFFER_DOCUMENT.md` | 113 |

### 1.9 Contact Details

| Field | Files | Lines |
|-------|-------|-------|
| **Legal contact email** | `docs/legal/EULA.md` | 379, 405 |
| **Privacy contact email** | `docs/governance/dsar-procedure.md` | 62; `docs/legal/DATA_PROCESSING_AGREEMENT.md` | 341, 402; `docs/compliance/sub-processor-list.md` | 143, 212 |
| **Support email** | `docs/legal/SLA_TEMPLATE.md` | 157 |
| **Support phone** | `docs/legal/SLA_TEMPLATE.md` | 158; `docs/legal/EULA.md` | 406 |
| **Engineering contact email** | `docs/compliance/sub-processor-list.md` | 215 |
| **Postal address** | `docs/governance/dsar-procedure.md` | 64 |
| **Open source enquiries email** | `docs/legal/EULA.md` | 199 |
| **Phishing report channel** | `docs/governance/security-awareness-training.md` | 136 |
| **Incident report channel** | `docs/governance/security-awareness-training.md` | 199 |
| **Website URL** | `docs/executive/PITCH_DECK.md` | 402; `docs/legal/EULA.md` | 407 |
| **LinkedIn URL** | `docs/executive/PITCH_DECK.md` | 403 |
| **Phone number** | `docs/executive/PITCH_DECK.md` | 401 |
| **Founder email** | `docs/executive/PITCH_DECK.md` | 400 |
| **Forum URL** | `docs/legal/SLA_TEMPLATE.md` | 159 |
| **Whistleblower contact** | `docs/governance/employee-handbook.md` | 435 |
| **Grievance contact** | `docs/governance/employee-handbook.md` | 314 |

---

## Priority 2 — Legal and Regulatory (Required Before Commercial Launch)

### 2.1 Legal Agreement Terms

| Field | File | Line(s) | What to enter |
|-------|------|---------|---------------|
| DPA liability cap | `docs/legal/DATA_PROCESSING_AGREEMENT.md` | 282 | Dollar amount or formula (e.g., "fees paid in preceding 12 months") |
| DPA signatory name | `docs/legal/DATA_PROCESSING_AGREEMENT.md` | 373 | Authorised signatory full name |
| DPA signatory title | `docs/legal/DATA_PROCESSING_AGREEMENT.md` | 374 | Title (e.g., "Managing Director") |
| SLA signatory name | `docs/legal/SLA_TEMPLATE.md` | 395 | Authorised signatory full name |
| SLA signatory title | `docs/legal/SLA_TEMPLATE.md` | 396 | Title |
| SLA availability % | `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md` | 66 | Target uptime (e.g., "99.9%") |

### 2.2 Regulatory Assessment Sign-offs (Phase 2 — Created 24 Feb 2026)

These documents contain internal working assessments. Each requires a formal external legal opinion to confirm the conclusions, plus CEO approval. **Do not rely on these assessments without obtaining professional legal advice.**

#### TASA 2009 Applicability Assessment (`docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md`)

| # | Field | Line(s) | What to enter | Who provides it |
|---|-------|---------|---------------|-----------------|
| 1 | Chatbot disclaimer wording review | 110 | Confirm disclaimer is adequate for TASA compliance | TASA specialist lawyer |
| 2 | Chatbot persona adjustment | 111 | Decision on whether to limit chatbot responses | Product owner + legal |
| 3 | Formal TASA legal opinion | 192 | Completion date once obtained | TASA specialist lawyer |
| 4 | Chatbot disclaimer review date | 193 | Completion date | Legal counsel |
| 5 | Legal Counsel name | 204 | Full name + signature | External lawyer |
| 6 | Compliance Lead name | 205 | Full name + signature | Internal (may be founder) |
| 7 | CEO name | 206 | Full name + signature | Founder |

#### AFSL Applicability Opinion (`docs/legal/AFSL_APPLICABILITY_OPINION.md`)

| # | Field | Line(s) | What to enter | Who provides it |
|---|-------|---------|---------------|-----------------|
| 1 | Formal AFSL legal opinion date | 173 | Completion date once obtained | AFSL specialist lawyer |
| 2 | Legal Counsel name | 185 | Full name + signature | External lawyer |
| 3 | Compliance Lead name | 186 | Full name + signature | Internal (may be founder) |
| 4 | CEO name | 187 | Full name + signature | Founder |

#### AML/CTF Risk Assessment (`docs/legal/AML_CTF_RISK_ASSESSMENT.md`)

| # | Field | Line(s) | What to enter | Who provides it |
|---|-------|---------|---------------|-----------------|
| 1 | Formal AML/CTF legal opinion date | 190 | Completion date once obtained | AML/CTF specialist lawyer |
| 2 | Legal Counsel name | 201 | Full name + signature | External lawyer |
| 3 | Compliance Lead name | 202 | Full name + signature | Internal (may be founder) |
| 4 | CEO name | 203 | Full name + signature | Founder |

#### Data Sovereignty Assessment (`docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md`)

| # | Field | Line(s) | What to enter | Who provides it |
|---|-------|---------|---------------|-----------------|
| 1 | Review Anthropic DPA for APP 8 | 105 | Mark complete after review | Privacy lawyer / DPO |
| 2 | Data retention/deletion policies | 106 | Mark complete after defining | Product owner |
| 3 | Update Privacy Policy for AI cross-border | 107 | Mark complete after update | Privacy lawyer |
| 4 | Privacy Policy update completion | 217 | Status + date | Privacy lawyer |
| 5 | Anthropic DPA review completion | 218 | Status + date | Privacy lawyer / DPO |
| 6 | Privacy Officer name | 230 | Full name + signature | Internal (may be founder) |
| 7 | CTO name | 231 | Full name + signature | Internal |
| 8 | Legal Counsel name | 232 | Full name + signature | External lawyer |
| 9 | CEO name | 233 | Full name + signature | Founder |

#### PIA Sign-off Checklist (`docs/compliance/pia-signoff-checklist.md`)

| # | Field | Line(s) | What to enter | Who provides it |
|---|-------|---------|---------------|-----------------|
| 1 | Engage privacy lawyer for APP 8 review | 58 | Mark complete after engaging | Privacy lawyer |
| 2 | Data Protection Officer name | 62 | Full name + date + signature | Internal DPO or external |
| 3 | CTO name | 63 | Full name + date + signature | Internal |
| 4 | Legal Counsel name | 64 | Full name + date + signature | External lawyer |

### 2.3 CSF Offer Document (54 Placeholders — Required Before Fundraising)

> **Who reviews:** Accountant (financial sections), Legal Counsel (disclosure obligations), CSF intermediary (Birchal — format requirements)

The CSF Offer Document (`docs/csf/CSF_OFFER_DOCUMENT.md`) contains the highest concentration of required input. These are mandatory disclosures under Corporations Act Part 6D.3A.

| Category | Lines | Count | What to enter |
|----------|-------|-------|---------------|
| **Business model** | 48-53 | 6 | Revenue model, pricing tiers, customer segments, acquisition strategy, revenue to date, customer count |
| **Market** | 57-60 | 4 | TAM, SAM, competitive landscape, market growth |
| **Regulatory** | 72 | 1 | ATO DSP registration status |
| **Team** | 80-84, 98 | 6 | Founder background, management team, board, advisors, hires, named individuals |
| **Corporate details** | 109-119 | 7 | ACN, ABN, registered office, principal address, incorporation date, state, subsidiaries |
| **IP** | 129-130 | 2 | Domain names, trademarks |
| **Capital structure** | 140-165 | 18 | Share classes, share counts, ownership %, dilution tables, valuation, >5% holders |
| **Offer terms** | 177-184 | 8 | Price per share, min/max raise, min subscription, offer dates, cooling-off, platform |
| **Use of funds** | 190-209 | 28 | Min raise allocation (9 categories), max raise allocation (9 categories) |
| **Risks** | 233 | 1 | Key person risk description |
| **Share rights** | 254 | 1 | Full rights per constitution |
| **Conflicts** | 308-309 | 2 | Conflicts of interest, related party transactions |

### 2.3 CSF Data Room Documents

| File | Placeholder Count | What to enter |
|------|-------------------|---------------|
| `docs/csf/data-room/CAP_TABLE_TEMPLATE.md` | ~22 | All shareholding data: names, share counts, percentages, ESOP details |
| `docs/csf/data-room/CORPORATE_STRUCTURE.md` | ~18 | ACN, ABN, shareholders, directors, secretary, registered office |
| `docs/csf/data-room/USE_OF_FUNDS_TEMPLATE.md` | ~32 | Min and max raise amounts, allocation per category |
| `docs/csf/data-room/GOVERNANCE_SUMMARY_TEMPLATE.md` | ~14 | Board members, secretary, constitution details, named role holders |
| `docs/csf/data-room/RISK_REGISTER_TEMPLATE.md` | ~8 | Key person dependencies, anti-dilution protections, valuation basis |

### 2.4 Birchal Campaign Copy

| File | Line(s) | What to enter |
|------|---------|---------------|
| `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md` | 37 | EOI CTA and raise timeline |
| | 52 | Maximum raise amount |
| | 84 | ATO application timeline |
| | 88 | Target customer description |
| | 92 | Revenue model description |
| | 96 | Competitive landscape narrative |
| | 100 | Use of funds summary |
| | 124 | Revenue model detailed response |
| | 142 | Founder/team background narrative |
| | 164 | CSF intermediary name |

---

## Priority 3 — Financial and Business (Required for Investor Materials)

### 3.1 Insurance Policies (INS-001)

`docs/executive/INSURANCE_COVERAGE_SUMMARY.md` — 5 insurance types, each requiring:

| Field | Format | Standard |
|-------|--------|----------|
| Policy number | Alphanumeric | Insurer's format |
| Insurer name | Company name | |
| Coverage amount | Dollar amount (e.g., "$5,000,000") | Industry standard for SaaS: PI $5M+, Cyber $5M+, D&O $2M+ |
| Excess / deductible | Dollar amount | |
| Policy period (start-end) | DD Month YYYY | |
| Status | "Active" / "Pending" / "Not yet obtained" | |
| Broker name and contact | Name, email, phone | |
| Annual revenue | Dollar amount | For premium calculation |

**Lines:** 53-59 (PI), 87-93 (Cyber), 122-128 (D&O), 157-163 (Public Liability), 182-188 (Workers Comp), 208-212 (gap analysis), 291-296 (broker details)

### 3.2 Financial Model (FM-001)

`docs/executive/FINANCIAL_MODEL_TEMPLATE.md` — ~110 fields:

| Section | Lines | What to enter |
|---------|-------|---------------|
| Revenue projections (base) | 42-49 | Org counts and revenue by tier, 3 years |
| Revenue projections (upside) | 55-58 | Optimistic scenario |
| Revenue projections (downside) | 64-67 | Pessimistic scenario |
| Fixed monthly costs | 77-86 | 10 cost categories with monthly and annual |
| Personnel costs | 93-99 | 7 roles: start month, monthly cost, annual |
| One-off costs | 106-112 | 7 items: SOC 2, pentest, ATO, Xero, MYOB, legal, CSF |
| Unit economics | 123-129 | CAC, LTV, LTV:CAC, payback, churn, NRR, gross margin |
| ARPU blending | 135-137 | Weighted ARPU by tier |
| Monthly cash flow | 148-159 | 12 months x 4 columns |
| Annual summary | 165-171 | 3 years: revenue, costs, cash flow, burn, runway, break-even |
| Funding requirements | 181-183 | 3 scenarios: min, target, stretch |
| Use of funds | 189-195 | 6 categories with amounts and percentages |
| Funding timeline | 201-204 | Founder investment, planned raise, break-even, next raise |
| Sensitivity analysis | 214-218 | 5 variables x 3 scenarios |
| Scenario outcomes | 224-227 | 4 scenarios: ARR, cash, runway |
| Key assumptions | 235-244 | 10 numbered assumptions |
| Comparable companies | 252-254 | 3 comparables with metrics |
| Valuation | 264-269 | 4 methods with inputs |

### 3.3 Pitch Deck (PD-001)

`docs/executive/PITCH_DECK.md` — ~60 fields:

| Section | Lines | What to enter |
|---------|-------|---------------|
| Problem stats | 43-44 | Verify ATO penalty revenue figure; verify SME burden % |
| SOM estimate | 100 | Refined SOM based on go-to-market plan |
| Product screenshots | 114 | Actual UI screenshots (6 views) |
| Traction metrics | 160-173 | Users, revenue, pipeline, milestones |
| Team details | 278-284 | Founder background, photo, advisors |
| Financial projections | 323-354 | Revenue, unit economics, cost structure (3 years) |
| Fundraise details | 362-387 | Raise amount, instrument, valuation, use of funds, CSF details |
| Contact info | 395-408 | All contact details + ABN/ACN |
| IP status | 438-444 | Patents, trademarks, domains |

---

## Priority 4 — Operational (Required Before Production Go-Live)

### 4.1 Infrastructure and DR Decisions

| Field | File | Line(s) | What to enter |
|-------|------|---------|---------------|
| Backup window | `cloud-security-policy.md` | 270 | Preferred time (e.g., "16:00-17:00 UTC") |
| Recovery Time Objective (RTO) | `cloud-security-policy.md` | 288 | Target hours (e.g., "4 hours") |
| Recovery Point Objective (RPO) | `cloud-security-policy.md` | 289 | Target hours (e.g., "1 hour" or "24 hours") |
| AWS Support plan level | `cloud-security-policy.md` | 313 | "Business" or "Enterprise" |
| Core collaboration hours | `employee-handbook.md` | 82 | Time range (e.g., "10:00-14:00 AEST") |
| Performance review frequency | `employee-handbook.md` | 257 | "Quarterly", "bi-annually", or "annually" |
| EAP provider | `employee-handbook.md` | 290 | Provider name or "To be established" |

### 4.2 External Auditor Assignments

`docs/governance/internal-audit-programme.md`:

| Quarter | Line | What to enter |
|---------|------|---------------|
| Q1 2026 | 160 | External security consultant name/firm |
| Q2 2026 | 161 | External consultant for incident response audit |
| Q3 2026 | 162 | External consultant for SDLC audit |
| Q4 2026 | 163 | External consultant for BCP/DR audit |

### 4.3 Budget Estimates for Security Activities

| Activity | File | Line | What to enter |
|----------|------|------|---------------|
| SOC 2 audit budget | `information-security-objectives.md` | 110 | Dollar estimate (e.g., "$25,000-$50,000") |
| Pentest budget | `information-security-objectives.md` | 195 | Dollar estimate (e.g., "$10,000-$20,000") |
| External audit resource budget | `information-security-objectives.md` | 229 | Year 1 external audit total |
| Pentest budget (mgmt review) | `management-review-records.md` | 344 | Estimated budget |
| SOC 2 readiness budget | `management-review-records.md` | 345 | Estimated budget |

### 4.4 Management Review Meeting Details

`docs/governance/management-review-records.md`:

| Field | Line | What to enter |
|-------|------|---------------|
| Q1 review date | 223 | Actual date (suggested week of 24 Mar 2026) |
| Meeting time | 224 | Time and timezone |
| Meeting location | 225 | Location or video link |
| CTO name | 235 | Full name |
| Engineering Lead name | 236 | Full name |

### 4.5 ATO Product Register Timeline

`docs/compliance/ATO_PRODUCT_REGISTER_PREPARATION.md`:

| Milestone | Line | What to enter |
|-----------|------|---------------|
| ATO liaison contact | 150 | Name if assigned |
| SOC 2 / ISO 27001 target date | 240 | Target completion date |
| ATO Software Developers application | 241 | Target date |
| Production infrastructure deployment | 243 | Target date |
| SBR2 implementation complete | 244 | Target date |
| Penetration test | 245 | Target date |
| ATO conformance testing | 246 | Target date |
| Conformance results submitted | 247 | Target date |
| Product Register listing granted | 248 | Target date (typically 4-8 weeks after submission) |
| First production BAS lodgment | 249 | Target date |

### 4.6 SBOM and Security Tooling Dates

`docs/security/SBOM.md`:

| Tool | Line | What to enter |
|------|------|---------------|
| Last SBOM generation date | 102 | Date |
| SBOM generated by | 104 | Name |
| Total SBOM components | 106 | Count |
| Snyk implementation date | 258 | Target date |
| Trivy implementation date | 259 | Target date |
| Grype implementation date | 260 | Target date |
| Socket.dev implementation date | 261 | Target date |

### 4.7 Policy Change Pipeline

`docs/operations/POLICY_CHANGE_PIPELINE.md`:

| Tax Type | Line | What to enter |
|----------|------|---------------|
| PAYGW (Div 12, 16) | 40 | Monitor source + review frequency |
| GST (BAS, refunds) | 41 | Monitor source + review frequency |
| Super Guarantee | 42 | Monitor source + review frequency |
| FBT | 43 | Monitor source + review frequency |
| PAYG Instalments | 44 | Monitor source + review frequency |
| WET / LCT | 45 | Monitor source + review frequency |

---

## Priority 5 — Competency and People (Required for ISO 27001 Certification)

### 5.1 Competency Matrix

`docs/governance/competency-matrix.md`:

| Field | Line(s) | What to enter |
|-------|---------|---------------|
| Team member details | 179, 189, 193 | Name, role, competency areas, current/target levels |
| Current competent persons | 199-204 | Names for each competency area (InfoSec, SDLC, Cloud, Privacy, IR, Risk) |
| Actual gaps identified | 216 | Document real competency gaps and action plans |

### 5.2 ISMS Scope Statement

`docs/compliance/ISMS_SCOPE_STATEMENT.md`:

| Field | Line | What to enter |
|-------|------|---------------|
| Investor reporting cadence | 92 | Method and frequency |
| Client agreement reference | 107 | Standard agreement document ID |
| Developer workstation count | 160 | Number of developer locations |

---

## Priority 6 — Templates (Fill When Executing — Not Urgent)

These are templates designed to be completed when the activity occurs. They do not need input now.

### 6.1 Investor Communication Templates

| File | Placeholder Count | When to Fill |
|------|-------------------|-------------|
| `docs/csf/investor-comms/QUARTERLY_UPDATE_TEMPLATE.md` | ~36 `[NEED]` | Each quarter after raising |
| `docs/csf/investor-comms/MONTHLY_UPDATE_TEMPLATE.md` | ~18 `[NEED]` | Each month after raising |
| `docs/csf/investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md` | ~3 `[NEED]` | Only if material adverse event |

### 6.2 Pentest Results Template

`docs/security/pentest-results-template.md` — ~18 `[INPUT REQUIRED]` fields. Fill after engaging a penetration testing firm.

### 6.3 Postmortem Template

`docs/operations/postmortem-template.md` — Template fields. Fill after each production incident.

---

## Summary by File

| # | File | Marker Type | Count | Priority |
|---|------|-------------|-------|----------|
| 1 | `docs/executive/FINANCIAL_MODEL_TEMPLATE.md` | INPUT REQUIRED | ~110 | P3 |
| 2 | `docs/executive/PITCH_DECK.md` | INPUT REQUIRED | ~60 | P3 |
| 3 | `docs/csf/CSF_OFFER_DOCUMENT.md` | NEED | ~54 | P2 |
| 4 | `docs/executive/INSURANCE_COVERAGE_SUMMARY.md` | INPUT REQUIRED | ~50 | P3 |
| 5 | `docs/csf/data-room/USE_OF_FUNDS_TEMPLATE.md` | NEED | ~32 | P2 |
| 6 | `docs/csf/data-room/CAP_TABLE_TEMPLATE.md` | NEED | ~22 | P2 |
| 7 | `docs/csf/data-room/CORPORATE_STRUCTURE.md` | NEED | ~18 | P2 |
| 8 | `docs/security/pentest-results-template.md` | INPUT REQUIRED | ~18 | P6 |
| 9 | `docs/governance/competency-matrix.md` | INPUT REQUIRED | ~11 | P5 |
| 10 | `docs/governance/management-review-records.md` | INPUT REQUIRED | ~11 | P4 |
| 11 | `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md` | NEED | ~13 | P2 |
| 12 | `docs/compliance/ATO_PRODUCT_REGISTER_PREPARATION.md` | INPUT REQUIRED | ~11 | P4 |
| 13 | `docs/csf/data-room/GOVERNANCE_SUMMARY_TEMPLATE.md` | NEED | ~14 | P2 |
| 14 | `docs/legal/EULA.md` | INPUT REQUIRED | ~9 | P1/P2 |
| 15 | `docs/legal/DATA_PROCESSING_AGREEMENT.md` | INPUT REQUIRED | ~9 | P1/P2 |
| 16 | `docs/csf/data-room/RISK_REGISTER_TEMPLATE.md` | NEED | ~8 | P2 |
| 17 | `docs/compliance/ISMS_SCOPE_STATEMENT.md` | INPUT REQUIRED | ~7 | P1/P5 |
| 18 | `docs/security/SBOM.md` | INPUT REQUIRED | ~7 | P4 |
| 19 | `docs/governance/internal-audit-programme.md` | INPUT REQUIRED | ~6 | P4 |
| 20 | `docs/governance/information-security-objectives.md` | INPUT REQUIRED | ~5 | P4 |
| 21 | `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md` | INPUT REQUIRED | ~5 | P1/P2 |
| 22 | `docs/legal/SLA_TEMPLATE.md` | INPUT REQUIRED | ~5 | P1/P2 |
| 23 | `docs/governance/cloud-security-policy.md` | INPUT REQUIRED | 4 | P4 |
| 24 | `docs/governance/employee-handbook.md` | INPUT REQUIRED | ~6 | P4 |
| 25 | `docs/compliance/sub-processor-list.md` | INPUT REQUIRED | 3 | P1 |
| 26 | `docs/governance/dsar-procedure.md` | INPUT REQUIRED | 2 | P1 |
| 27 | `docs/governance/security-awareness-training.md` | INPUT REQUIRED | 2 | P1 |
| 28 | `docs/governance/security-metrics-report.md` | INPUT REQUIRED | 2 | P1 |
| 29 | `docs/governance/risk-treatment-plan.md` | INPUT REQUIRED | 2 | P1 |
| 30 | `docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md` | INPUT REQUIRED | 7 | P2 |
| 31 | `docs/legal/AFSL_APPLICABILITY_OPINION.md` | INPUT REQUIRED | 4 | P2 |
| 32 | `docs/legal/AML_CTF_RISK_ASSESSMENT.md` | INPUT REQUIRED | 4 | P2 |
| 33 | `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` | INPUT REQUIRED | 9 | P2 |
| 34 | `docs/compliance/pia-signoff-checklist.md` | INPUT REQUIRED | 4 | P2 |
| 35 | `docs/csf/investor-comms/QUARTERLY_UPDATE_TEMPLATE.md` | NEED | ~36 | P6 |
| 36 | `docs/csf/investor-comms/MONTHLY_UPDATE_TEMPLATE.md` | NEED | ~18 | P6 |
| 37 | `docs/csf/investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md` | NEED | ~3 | P6 |
| 38 | `docs/operations/POLICY_CHANGE_PIPELINE.md` | TBD | 6 | P4 |

---

## Quick-Start Checklist

If you only have 30 minutes, fill these first — they cascade to the most documents:

- [ ] ABN (10+ documents)
- [ ] ACN (5+ documents)
- [ ] Registered business address (8+ documents)
- [ ] Founder full name (15+ documents)
- [ ] CISO designation (6+ documents — may be same as founder)
- [ ] State of registration / governing law (5+ documents)
- [ ] Employee count (3+ documents)
- [ ] Privacy contact email (5+ documents)
- [ ] Legal contact email (3+ documents)
- [ ] Support email + phone (3+ documents)

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.1 | 2026-02-24 | Added Phase 2/3 regulatory docs (5 files, ~28 fields); added Professional Advisors Required section with sign-off matrix |
| 1.0 | 2026-02-24 | Initial register — catalogued ~400+ placeholders across 36 files |
