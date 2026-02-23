# Australian Financial Services Licence — Applicability Opinion

**Document ID:** AFSL-001
**Version:** 1.0
**Classification:** Internal — Legal Review Required
**Owner:** Legal Counsel / Compliance Lead
**Assessment Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document assesses whether ClearCompliance Pty Ltd requires an Australian Financial Services Licence (AFSL) under Chapter 7 of the Corporations Act 2001 (Cth). It analyses each platform feature against the definitions of "financial service" and "financial product" to determine regulatory exposure.

**Key question:** Does ClearCompliance carry on a financial services business requiring an AFSL under s911A of the Corporations Act?

---

## 2. Legislative Framework

### 2.1 Key Definitions

| Term | Reference | Definition Summary |
|------|-----------|-------------------|
| Financial service | s766A | Providing financial product advice, dealing in a financial product, making a market for a financial product, operating a registered scheme, or providing a custodial or depository service |
| Financial product advice | s766B(1) | A recommendation or a statement of opinion, or a report of either, intended to or that could reasonably be regarded as intended to influence a person in making a decision about a particular financial product or class of financial products |
| General advice | s766B(3)(b) | Financial product advice that is not personal advice — does not take into account the person's particular objectives, financial situation, or needs |
| Personal advice | s766B(3)(a) | Financial product advice given having regard to the person's particular objectives, financial situation, or needs |
| Financial product | s763A-764A | A facility through which a person makes a financial investment, manages financial risk, or makes non-cash payments |
| Dealing in a financial product | s766C | Issuing, applying for, acquiring, or disposing of a financial product |

### 2.2 AFSL Requirement

Section 911A(1): "A person who carries on a financial services business in this jurisdiction must hold an Australian financial services licence covering the provision of the financial services."

### 2.3 Exemptions

| Exemption | Reference | Relevance |
|-----------|-----------|-----------|
| General information | ASIC RG 36 | Factual information (not opinion/recommendation) is not financial product advice |
| Class order CO 05/1195 | ASIC | Information service providers exemption (media, data providers) |
| Software tools | ASIC RG 175.28 | Calculators and comparison tools that do not make recommendations |

---

## 3. Feature-by-Feature Analysis

### 3.1 Tax Calculation Features

| Feature | Financial Product Advice? | Analysis |
|---------|--------------------------|----------|
| PAYGW calculation | **No** | Applies ATO rates to payroll data. Mathematical computation, not advice. Does not relate to a financial product. |
| GST calculation | **No** | Aggregates tax amounts. Not related to financial products. Tax obligations are not financial products. |
| Super Guarantee calculation | **Low risk** | Calculates SG obligations using statutory rates. Superannuation is a financial product, but calculating employer contribution obligations is a statutory compliance function, not product advice. |
| FBT calculation | **No** | Applies FBT rate per legislation. Not related to financial products. |
| PAYG Instalment calculation | **No** | Applies ATO-notified rates. Not product-related. |

### 3.2 BAS and Compliance Features

| Feature | Financial Product Advice? | Analysis |
|---------|--------------------------|----------|
| BAS preparation | **No** | Data aggregation into ATO form fields. Does not recommend financial products. |
| BAS lodgment tracking | **No** | Records lodgment status. Administrative, not advisory. |
| Compliance alerts | **Low risk** | Notifies of due dates and thresholds. Factual reminders, not recommendations about financial products. However, alerts that suggest specific actions (e.g., "Consider making a voluntary super contribution") could approach advice — current implementation is limited to payment reminders. |
| Evidence packs | **No** | Document packaging. No advisory content. |

### 3.3 Payment Features

| Feature | Financial Product Advice? | Analysis |
|---------|--------------------------|----------|
| PayTo agreements | **Medium risk** | PayTo is a payment facility. ClearCompliance facilitates PayTo mandate creation and payment execution. This is closer to "dealing" in payment facilities. However, the NPP PayTo framework is designed for third-party initiation and is not a financial product itself — it is a payment instrument. |
| Outbound payment automation | **Medium risk** | Initiates payments to ATO on behalf of user. This is payment facilitation, not financial product dealing. Analogous to BPAY bill payments. |
| Trust account management | **Low risk** | Records trust account balances and holds. Not dealing in financial products — trust accounts are held at ADIs, not ClearCompliance. |

### 3.4 AI Features

| Feature | Financial Product Advice? | Analysis |
|---------|--------------------------|----------|
| AI compliance chatbot | **Medium-High risk** | If the chatbot responds to questions about superannuation strategies, investment choices within super, or insurance within super, this could constitute general financial product advice. Current implementation is tax-compliance focused, but the boundary is narrow. |
| AI BAS forecasting | **Low risk** | Statistical projection of future tax amounts. Not related to financial product decisions. |
| AI anomaly detection | **No** | Data quality analysis. No financial product recommendations. |

### 3.5 ClearLearn Education Module

| Course | Financial Product Advice? | Analysis |
|--------|--------------------------|----------|
| PAYGW Fundamentals | **No** | Educational content about withholding mechanics. |
| GST Compliance | **No** | Educational content about GST obligations. |
| Super Guarantee | **Low risk** | General education about employer SG obligations. If content discusses SG rates, timing, and the SG Charge, this is factual compliance information. If it discusses super fund selection, investment options, or salary sacrifice strategies, it could constitute general advice. Current content is limited to employer obligation calculations. |
| FBT Overview | **No** | Educational content about FBT calculation methodology. |
| Evidence Packs | **No** | Educational content about compliance documentation. |

---

## 4. Risk Assessment

### 4.1 Overall AFSL Risk

| Risk Factor | Assessment | Reasoning |
|-------------|-----------|-----------|
| Core product (tax calculations) | **Low** | Deterministic calculations applying statutory rates. Not financial product advice. |
| Payment features | **Medium** | Payment facilitation approaches "dealing" in payment facilities, but PayTo/BPAY/NPP are payment instruments, not financial products per s763A. ClearCompliance does not issue or control the payment products. |
| AI chatbot | **Medium-High** | Potential for responses to cross into financial product advice territory, particularly regarding superannuation. Requires strong guardrails. |
| Education module | **Low** | Factual compliance education, not financial product advice. |

### 4.2 Key Distinctions

The critical distinction is between:

1. **Tax compliance information** (what you owe, when it's due, how to calculate it) — NOT financial product advice
2. **Financial product advice** (what super fund to choose, how to structure investments, whether to salary sacrifice) — IS financial product advice

ClearCompliance operates firmly in category 1. The controls below ensure it does not drift into category 2.

---

## 5. Existing Controls

### 5.1 Terms of Use (TOU-001)

| Section | Content | AFSL Compliance |
|---------|---------|-----------------|
| s3 | "The Software does not provide financial product advice within the meaning of the Corporations Act 2001" | **Compliant** |
| s3 | "ClearCompliance is not a financial services licensee" | **Compliant** |
| s4.5 | "For financial advice, consult a licensed financial adviser" | **Compliant** |

### 5.2 AI Feature Controls

| Control | Implementation | Status |
|---------|---------------|--------|
| System prompt restriction | Claude instructed to provide factual tax compliance information only; never recommend financial products | Implemented |
| Super fund advice prohibition | System prompt explicitly prohibits advice on super fund selection, investment options, or insurance | Implemented |
| Disclaimer footer | Every AI response includes "General information only, not financial advice" | Implemented |
| Scope limitation | Chatbot context limited to organisation's own compliance data | Implemented |

### 5.3 Education Module Controls

| Control | Implementation | Status |
|---------|---------------|--------|
| Course scope | Courses limited to employer compliance obligations (PAYGW, GST, Super, FBT) | Implemented |
| No investment content | No content about super fund selection, investment strategies, or insurance products | Implemented |
| Disclaimer | "For educational purposes only. Not financial advice." on all course pages | Implemented |

---

## 6. Conclusion

### 6.1 Assessment Finding

**ClearCompliance does NOT require an AFSL.**

The platform provides tax compliance calculation, data organisation, and payment facilitation services. It does not:
- Provide financial product advice (s766B)
- Deal in financial products (s766C)
- Make a market for financial products (s766D)
- Operate a registered scheme or provide custodial services

Tax obligations (PAYGW, GST, FBT, PAYG Instalments) are not "financial products" under s763A. Superannuation calculations relate to employer statutory obligations, not financial product recommendations.

### 6.2 Conditions for Maintaining This Position

1. **No super fund recommendations:** Must never recommend specific super funds, investment options, or insurance products
2. **No salary sacrifice advice:** Must not advise on salary sacrifice arrangements (these involve financial product decisions)
3. **AI guardrails maintained:** Chatbot must remain constrained to factual tax compliance information
4. **Payment facilitation only:** Must not advise on payment timing strategies, debt management, or working capital optimisation in a way that constitutes financial advice
5. **Education scope maintained:** ClearLearn must remain limited to employer compliance obligations

### 6.3 Recommended Actions

| # | Action | Priority | Owner | Status |
|---|--------|----------|-------|--------|
| 1 | Obtain formal legal opinion from AFSL specialist confirming no-licence position | High | Legal Counsel | [INPUT REQUIRED] |
| 2 | Add AI chatbot guardrail: explicit rejection of super fund / investment questions | Medium | Engineering | Recommended |
| 3 | Review any future feature additions for AFSL implications before development | Low | Compliance Lead | Ongoing process |
| 4 | Annual review of this assessment when features change | Low | Compliance Lead | Scheduled 2026-08-24 |
| 5 | Monitor ASIC regulatory guidance updates re: software and fintech | Low | Compliance Lead | Ongoing |

---

## 7. Sign-off

| Reviewer | Role | Status | Date | Signature |
|----------|------|--------|------|-----------|
| [INPUT REQUIRED] | Legal Counsel | Pending Review | — | — |
| [INPUT REQUIRED] | Compliance Lead | Pending Review | — | — |
| [INPUT REQUIRED] | CEO | Pending Approval | — | — |

---

## 8. Related Documents

| Document | Reference |
|----------|-----------|
| Legal Requirements Guide | LRG-001 (`docs/legal/LEGAL_REQUIREMENTS_GUIDE.md`) |
| Terms of Use | TOU-001 (`docs/legal/TERMS_OF_USE.md`) |
| TASA Applicability Assessment | TASA-001 (`docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md`) |
| AML/CTF Risk Assessment | AML-001 (`docs/legal/AML_CTF_RISK_ASSESSMENT.md`) |

---

*This document is an internal working document. It is not legal advice. The assessment herein must be reviewed and confirmed by a qualified Australian legal practitioner specialising in financial services regulation before reliance.*

*AFSL Applicability Opinion v1.0 — ClearCompliance Pty Ltd*
*Document ID: AFSL-001*
