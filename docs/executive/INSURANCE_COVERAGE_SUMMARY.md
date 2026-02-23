# Insurance Coverage Summary

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** New document

**Document ID:** INS-001
**Version:** 1.0
**Classification:** Commercial-in-Confidence
**Owner:** CFO / Company Secretary
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document summarises the insurance coverage maintained by ClearCompliance Pty Ltd (ABN: [INPUT REQUIRED: ClearCompliance ABN]). It serves as a reference for:

- **Investor due diligence** — Demonstrating adequate risk transfer for a FinTech startup processing sensitive financial and tax data
- **Enterprise customer assessments** — Satisfying procurement and vendor security questionnaires
- **Board governance** — Providing directors with visibility over the company's insurance programme
- **Regulatory compliance** — Supporting ATO DSP and ASIC crowd-sourced funding requirements

This document does not constitute insurance advice. Refer to the individual policy documents for full terms, conditions, and exclusions.

---

## 2. Company Profile

| Item | Detail |
|------|--------|
| **Legal entity** | ClearCompliance Pty Ltd |
| **ABN** | [INPUT REQUIRED: ClearCompliance ABN] |
| **ACN** | [INPUT REQUIRED: ClearCompliance ACN] |
| **Registered address** | [INPUT REQUIRED: registered business address] |
| **Industry** | FinTech / RegTech — Tax compliance SaaS |
| **Employees** | [INPUT REQUIRED: current employee count] |
| **Annual revenue** | [INPUT REQUIRED: current or projected annual revenue] |
| **Data processed** | Payroll data, financial transactions, tax calculations, bank account details, TFN (transient only) |
| **Platform** | Multi-tenant SaaS (AWS), desktop application (Electron), mobile application (Capacitor) |
| **Jurisdictions** | Australia (primary); GDPR-equivalent provisions for international clients |

---

## 3. Insurance Coverage Overview

### 3.1 Professional Indemnity (PI) Insurance

Professional Indemnity insurance is critical for ClearCompliance given the platform performs tax calculations and generates compliance evidence that businesses rely upon for ATO reporting.

| Field | Detail |
|-------|--------|
| **Policy number** | [INPUT REQUIRED: PI policy number] |
| **Insurer** | [INPUT REQUIRED: insurer name] |
| **Coverage amount** | [INPUT REQUIRED: coverage amount, e.g., $5,000,000] |
| **Excess / deductible** | [INPUT REQUIRED: excess amount] |
| **Policy period** | [INPUT REQUIRED: start date] to [INPUT REQUIRED: end date] |
| **Status** | [INPUT REQUIRED: Active / Pending / Not yet obtained] |
| **Broker** | [INPUT REQUIRED: broker name and contact] |

**Coverage scope:**

- Errors or omissions in tax calculation logic (PAYGW, GST, superannuation, FBT, PAYG Instalments)
- Incorrect BAS field population leading to Customer penalties
- Errors in evidence pack generation relied upon during ATO audit
- Incorrect AI-generated compliance advice or anomaly detection
- Failure to maintain accurate tax rates or thresholds following legislative changes
- Professional negligence claims arising from platform usage

**Key exclusions to verify:**

- Deliberate or fraudulent acts
- Known circumstances at policy inception
- Tax advice exclusion (should not apply — ClearCompliance provides calculation tools, not advice)
- Fines and penalties (Customer's own ATO penalties vs ClearCompliance's liability)

**Recommended coverage amount:** $5,000,000 - $10,000,000 for a FinTech startup processing tax-sensitive data. Increase to $20,000,000 as revenue scales above $5M ARR.

---

### 3.2 Cyber Liability Insurance

Cyber Liability insurance is essential given ClearCompliance processes sensitive financial data, payroll information, and banking details across a multi-tenant platform.

| Field | Detail |
|-------|--------|
| **Policy number** | [INPUT REQUIRED: cyber policy number] |
| **Insurer** | [INPUT REQUIRED: insurer name] |
| **Coverage amount** | [INPUT REQUIRED: coverage amount, e.g., $5,000,000] |
| **Excess / deductible** | [INPUT REQUIRED: excess amount] |
| **Policy period** | [INPUT REQUIRED: start date] to [INPUT REQUIRED: end date] |
| **Status** | [INPUT REQUIRED: Active / Pending / Not yet obtained] |
| **Broker** | [INPUT REQUIRED: broker name and contact] |

**Coverage scope:**

- **Data breach response costs** — Forensic investigation, legal advice, OAIC notification (per DBRP-001), credit monitoring for affected individuals
- **Privacy liability** — Third-party claims arising from unauthorised access to or disclosure of personal information
- **Business interruption** — Loss of revenue during cyber incident recovery
- **Cyber extortion** — Ransomware and extortion demands
- **Regulatory fines and penalties** — OAIC fines, ATO penalties arising from data breach (to the extent insurable under Australian law)
- **Media liability** — Reputational damage response costs
- **PCI compliance** — Costs associated with payment card data incidents (if applicable to future payment processing)

**Key exclusions to verify:**

- Failure to maintain minimum security standards (ensure alignment with ISP-001)
- Unencrypted data loss (ClearCompliance uses AES-256-GCM; verify policy recognises this)
- Insider threats (ensure coverage for rogue employee scenarios)
- Infrastructure provider outages (separate from Customer-facing SLA credits)

**Recommended coverage amount:** $5,000,000 - $10,000,000. The Australian Cyber Security Centre recommends cyber insurance for all businesses handling sensitive data. As a multi-tenant platform processing financial data for multiple businesses, a single breach could affect numerous Customer organisations.

---

### 3.3 Directors and Officers (D&O) Insurance

D&O insurance protects the personal assets of company directors, officers, and founders against claims arising from their management decisions.

| Field | Detail |
|-------|--------|
| **Policy number** | [INPUT REQUIRED: D&O policy number] |
| **Insurer** | [INPUT REQUIRED: insurer name] |
| **Coverage amount** | [INPUT REQUIRED: coverage amount, e.g., $2,000,000] |
| **Excess / deductible** | [INPUT REQUIRED: excess amount] |
| **Policy period** | [INPUT REQUIRED: start date] to [INPUT REQUIRED: end date] |
| **Status** | [INPUT REQUIRED: Active / Pending / Not yet obtained] |
| **Broker** | [INPUT REQUIRED: broker name and contact] |

**Coverage scope:**

- **Side A** — Direct coverage for directors/officers when the company cannot indemnify (e.g., insolvency)
- **Side B** — Reimbursement to the company for indemnification of directors/officers
- **Side C** — Entity coverage for securities claims (important for future equity raises or CSF campaigns)
- Claims by regulators (ASIC, ATO, TPB) against directors
- Shareholder claims and investor disputes
- Employment practices liability (wrongful termination, discrimination, harassment)
- Insolvent trading claims under the Corporations Act 2001

**Key exclusions to verify:**

- Prior knowledge of claims or circumstances
- Deliberate fraud or dishonesty (after final adjudication)
- Bodily injury or property damage (covered by Public Liability)
- Pollution liability

**Recommended coverage amount:** $2,000,000 - $5,000,000. Essential before any capital raising activity (CSF campaign or private investment round). Directors face personal liability under the Corporations Act 2001 for insolvent trading (s588G), breach of duties (s180-184), and ATO director penalty notices.

---

### 3.4 Public Liability Insurance

Public Liability insurance covers ClearCompliance for third-party bodily injury or property damage claims.

| Field | Detail |
|-------|--------|
| **Policy number** | [INPUT REQUIRED: public liability policy number] |
| **Insurer** | [INPUT REQUIRED: insurer name] |
| **Coverage amount** | [INPUT REQUIRED: coverage amount, e.g., $10,000,000] |
| **Excess / deductible** | [INPUT REQUIRED: excess amount] |
| **Policy period** | [INPUT REQUIRED: start date] to [INPUT REQUIRED: end date] |
| **Status** | [INPUT REQUIRED: Active / Pending / Not yet obtained] |
| **Broker** | [INPUT REQUIRED: broker name and contact] |

**Coverage scope:**

- Third-party bodily injury occurring at ClearCompliance's premises (office, co-working space)
- Property damage caused by ClearCompliance's operations
- Personal injury (defamation, invasion of privacy) arising from business activities
- Legal defence costs

**Recommended coverage amount:** $10,000,000 (standard for Australian businesses). Lower risk for a SaaS company, but required for office leases and enterprise Customer procurement questionnaires.

---

### 3.5 Workers Compensation Insurance

Workers Compensation insurance is a statutory requirement in all Australian states and territories for employers.

| Field | Detail |
|-------|--------|
| **Policy number** | [INPUT REQUIRED: workers compensation policy number] |
| **Insurer / Scheme** | [INPUT REQUIRED: insurer or state scheme, e.g., icare (NSW), WorkSafe (VIC)] |
| **Coverage** | Statutory — as required by [INPUT REQUIRED: state/territory] Workers Compensation legislation |
| **Premium** | [INPUT REQUIRED: annual premium amount] |
| **Policy period** | [INPUT REQUIRED: start date] to [INPUT REQUIRED: end date] |
| **Status** | [INPUT REQUIRED: Active / Pending / Not yet obtained / Not applicable (no employees)] |
| **Broker** | [INPUT REQUIRED: broker name and contact, or "Direct with state scheme"] |

**Coverage scope:**

- Medical and hospital expenses for work-related injuries
- Income replacement during recovery
- Rehabilitation and return-to-work support
- Lump sum compensation for permanent impairment
- Death benefits

**Note:** Workers Compensation is mandatory once ClearCompliance has employees (including working directors in some jurisdictions). Contractors are generally not covered but misclassification risk should be assessed.

---

## 4. Coverage Gap Analysis

### 4.1 Current Status

| Coverage Type | Required | In Place | Gap | Priority |
|--------------|----------|----------|-----|----------|
| Professional Indemnity (PI) | Yes — critical for tax calculation platform | [INPUT REQUIRED: Yes/No] | [INPUT REQUIRED: describe any gap] | **P1 — Must have before commercial launch** |
| Cyber Liability | Yes — processes sensitive financial data | [INPUT REQUIRED: Yes/No] | [INPUT REQUIRED: describe any gap] | **P1 — Must have before commercial launch** |
| Directors & Officers (D&O) | Yes — required before capital raising | [INPUT REQUIRED: Yes/No] | [INPUT REQUIRED: describe any gap] | **P1 — Must have before CSF or investment** |
| Public Liability | Yes — standard business requirement | [INPUT REQUIRED: Yes/No] | [INPUT REQUIRED: describe any gap] | **P2 — Required for office lease and enterprise sales** |
| Workers Compensation | Statutory once employees are hired | [INPUT REQUIRED: Yes/No/N/A] | [INPUT REQUIRED: describe any gap] | **P2 — Statutory requirement** |

### 4.2 Additional Coverage to Consider

The following coverage types are not currently required but should be evaluated as the business scales:

| Coverage Type | Trigger for Evaluation | Estimated Priority |
|--------------|----------------------|-------------------|
| **Product Liability** | When the Desktop Application is distributed via app stores or retail channels | P3 |
| **Key Person Insurance** | When founder/CTO dependencies create business continuity risk | P3 |
| **Intellectual Property Insurance** | When patent applications are filed or IP disputes are anticipated | P3 |
| **Business Interruption** | Often bundled with Cyber Liability; standalone if not | P2 |
| **Employment Practices Liability (EPL)** | When employee count exceeds 10 | P3 |
| **Crime / Fidelity Insurance** | When processing or holding client funds (PayTo, trust accounts) | P2 |
| **Statutory Liability** | If ATO or TPB regulatory action risks increase | P3 |

---

## 5. Recommended Coverage Amounts

The following recommendations are based on industry benchmarks for an Australian FinTech startup processing sensitive financial data at the seed-to-Series A stage:

| Coverage Type | Minimum Recommended | Target (post-Series A) | Notes |
|--------------|--------------------|-----------------------|-------|
| Professional Indemnity | $5,000,000 | $10,000,000 - $20,000,000 | Scale with number of Customer organisations and ARR |
| Cyber Liability | $5,000,000 | $10,000,000 | Scale with data volume and number of tenants |
| Directors & Officers | $2,000,000 | $5,000,000 | Increase before each capital raise |
| Public Liability | $10,000,000 | $20,000,000 | Standard for Australian business |
| Workers Compensation | Statutory | Statutory | Premium based on remuneration and industry classification |

These amounts should be reviewed annually with the insurance broker and adjusted based on:

- Growth in Customer base and data under management
- Revenue scale and contract values
- Capital raising activities and investor requirements
- Regulatory changes affecting the FinTech/RegTech sector
- Claims history and emerging risk trends

---

## 6. Annual Review Process

### 6.1 Review Schedule

| Activity | Frequency | Responsible | Timing |
|----------|-----------|-------------|--------|
| Policy renewal review | Annual | CFO / Company Secretary | 60 days before each policy expiry |
| Coverage adequacy assessment | Annual | CFO + Legal Counsel | Q4 each financial year |
| Gap analysis update | Annual or on material change | CFO + Insurance Broker | Q4 each financial year |
| Broker market review | Every 2 years | CFO | Aligned with major renewal |
| Board reporting | Annual | CFO / Company Secretary | Included in annual board pack |

### 6.2 Material Change Triggers

The insurance programme should be reviewed outside the annual cycle when:

- A new product line is launched (e.g., PayTo payments, new connector integrations)
- A capital raising round is commenced or completed
- Employee count increases by more than 50%
- Annual revenue increases by more than 100%
- A claim or incident occurs that may affect coverage
- Regulatory requirements change (e.g., new APRA or ASIC requirements)
- The company enters a new jurisdiction

### 6.3 Documentation

Each review shall produce:

- Updated gap analysis (Section 4)
- Renewal recommendation memo
- Broker quotation comparison (if market review)
- Board briefing note

---

## 7. Broker Details

| Field | Detail |
|-------|--------|
| **Broker company** | [INPUT REQUIRED: insurance broker company name] |
| **Contact name** | [INPUT REQUIRED: broker contact person] |
| **Email** | [INPUT REQUIRED: broker email address] |
| **Phone** | [INPUT REQUIRED: broker phone number] |
| **Address** | [INPUT REQUIRED: broker business address] |
| **AFSL / ABN** | [INPUT REQUIRED: broker Australian Financial Services Licence number and ABN] |

---

## 8. Claims Process

### 8.1 Internal Procedure

In the event of a potential claim:

| Step | Action | Responsible | Timeframe |
|------|--------|-------------|-----------|
| 1 | Identify the potential claim or circumstance | Any staff member | Immediate |
| 2 | Notify CFO / Company Secretary | Discoverer | Within 24 hours |
| 3 | Preserve all relevant evidence and documentation | CFO + relevant team | Within 24 hours |
| 4 | Notify insurance broker | CFO | Within 48 hours of becoming aware |
| 5 | Cooperate with insurer's investigation | CFO + Legal Counsel | Ongoing |
| 6 | Do not admit liability or make settlements without insurer approval | All staff | At all times |

### 8.2 Coordination with Other Procedures

Insurance claims should be coordinated with:

- **Data Breach Response Plan** (DBRP-001) — Cyber Liability claims arising from data breaches
- **Incident Response Procedure** — PI claims arising from platform errors
- **DSAR Procedure** (DSAR-001) — Privacy-related claims
- **Legal Counsel** — D&O and regulatory claims

---

## 9. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Data Breach Response Plan | DBRP-001 | Cyber incident response triggering Cyber Liability claims |
| Information Security Policy | ISP-001 | Security controls supporting Cyber Liability coverage |
| Risk Management Framework | RMF-001 | Enterprise risk register informing coverage decisions |
| Terms of Use | TOU-001 | Liability limitations relevant to PI coverage |
| Legal Requirements Guide | LRG-001 | Regulatory obligations driving coverage requirements |
| Business Partner Package | — | Insurance certificates for investor/customer due diligence |
| Privacy Policy | PP-001 | Privacy commitments relevant to Cyber Liability |

---

## 10. Confidentiality Notice

This document is classified **Commercial-in-Confidence**. It contains information about ClearCompliance's insurance programme that is commercially sensitive. Distribution is restricted to:

- ClearCompliance directors and executive leadership
- ClearCompliance's insurance broker and legal counsel
- Investors and prospective investors under NDA
- Enterprise Customers under NDA, where insurance certificates are a procurement requirement

Do not distribute this document externally without authorisation from the CFO or a director of ClearCompliance.

---

*End of Insurance Coverage Summary INS-001*
