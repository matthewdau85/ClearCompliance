# Tax Agent Services Act 2009 — Applicability Assessment

**Document ID:** TASA-001
**Version:** 1.0
**Classification:** Internal — Legal Review Required
**Owner:** Legal Counsel / Compliance Lead
**Assessment Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document assesses ClearCompliance Pty Ltd's position under the Tax Agent Services Act 2009 (Cth) ("TASA") and the Tax Agent Services Regulations 2009 (Cth). It determines whether ClearCompliance provides "tax agent services" or "BAS services" within the meaning of the Act, and documents the controls and disclaimers in place to maintain the platform's position as a software tool.

**Key question:** Does ClearCompliance require registration as a tax agent (s50-5) or BAS agent (s50-10) with the Tax Practitioners Board (TPB)?

---

## 2. Legislative Framework

### 2.1 Definitions (TASA Part 1, Division 2)

| Term | TASA Reference | Definition Summary |
|------|---------------|-------------------|
| Tax agent service | s90-5(1) | A service that relates to ascertaining liabilities, obligations, or entitlements of an entity under a taxation law; is provided to the entity; and is provided in circumstances where the entity can reasonably be expected to rely on the service for the purpose of satisfying taxation law obligations. |
| BAS service | s90-10 | A tax agent service to the extent that it relates to the preparation of activity statements (BAS), GST returns, PAYGW obligations, or FBT instalments. |
| Tax agent | s90-1 | A person registered under s50-5 to provide tax agent services. |
| BAS agent | s90-1 | A person registered under s50-10 to provide BAS services. |

### 2.2 Offence Provisions

| Section | Offence | Penalty |
|---------|---------|---------|
| s50-5(1) | Providing tax agent services for a fee while unregistered | 250 penalty units ($82,500 individual / $412,500 body corporate) |
| s50-10(1) | Providing BAS services for a fee while unregistered | 250 penalty units |
| s50-17 | Advertising unregistered tax/BAS agent services | 50 penalty units |

### 2.3 Exemptions and Safe Harbours

| Exemption | TASA Reference | Relevance |
|-----------|---------------|-----------|
| Legal practitioners | s50-5(3)(a) | Not applicable |
| Software providers | TPB(I) 09/2014 | Software that performs calculations is a "tool", not a provider of services |
| Payroll services | TPB(I) 01/2010 | Payroll providers not providing BAS agent services if they don't prepare activity statements for lodgment |
| Bookkeeping services | s50-10(2) | Basic bookkeeping (recording transactions) does not constitute BAS services |

---

## 3. ClearCompliance Feature Analysis

### 3.1 Feature-by-Feature Assessment

| Feature | Description | TASA Risk | Classification | Reasoning |
|---------|-------------|-----------|---------------|-----------|
| PAYGW calculation | Applies ATO-published NAT 1004 Schedule 1 coefficients to gross wages | Low | **Tool** | Deterministic mathematical computation using publicly available ATO rates. No discretion, no advice. Equivalent to a calculator. |
| GST calculation | Aggregates ledger entries by tax type, applies 1/11 divisor | Low | **Tool** | Arithmetic operation on user-provided data. No classification decisions made by software. |
| Super Guarantee calculation | Applies SG rate (11.5% for 2024-25) to OTE | Low | **Tool** | Single statutory rate applied to user-reported OTE. No advice on SG eligibility. |
| FBT calculation | Applies 47% FBT rate with Type 1/2 gross-up | Low | **Tool** | Formula application per ATO-published methodology. User determines FBT liability existence. |
| BAS preparation | Aggregates calculated amounts into BAS field format (G1-G20, W1-W5, T1-T9, F1-F4, Label 9) | Medium | **Tool** — with controls | Populates BAS fields from ledger data. Does NOT make classification decisions (e.g., whether a supply is GST-free). User must review and verify before lodging. |
| BAS lodgment (simulated) | Records BAS as "LODGED" with ATO reference number | Medium | **Not BAS service** — with controls | ClearCompliance does NOT lodge BAS with the ATO. User must lodge via ATO Business Portal, myGov, or their registered agent. Platform records the confirmation. |
| Evidence packs | Generates cryptographically signed compliance evidence bundles | Low | **Tool** | Data packaging and verification. No tax advice or opinion provided. |
| Compliance alerts | Notifies users of upcoming due dates and thresholds | Medium | **Tool** — with disclaimers | Informational reminders based on ATO-published deadlines. Does not advise on liability or strategy. |
| AI compliance chatbot | Answers natural language questions about tax obligations | **High** | **Requires controls** | Natural language responses could be construed as tax advice. Requires prominent disclaimers, factual-only responses, and referral to registered agents. |
| AI BAS forecasting | Linear regression predictions of future BAS amounts | Medium | **Tool** — with disclaimers | Statistical projection, not advice. Disclaimer required: "Forecast only, not tax advice." |
| AI anomaly detection | Z-score analysis flagging unusual PAYGW/GST patterns | Low | **Tool** | Mathematical analysis alerting to data anomalies. No tax advice or opinion. |
| ClearLearn education module | Courses on PAYGW, GST, Super, FBT, Evidence Packs | Medium | **Educational** — with disclaimers | General educational content. Must disclaim: "For educational purposes only. Not tax advice. Consult a registered tax agent." |

### 3.2 Summary Classification

ClearCompliance is a **software tool** that:

1. **Performs calculations** using ATO-published rates, schedules, and formulas
2. **Organises data** from user-connected source systems (payroll, accounting)
3. **Generates reports** for user review and verification
4. **Does NOT lodge** BAS or other returns with the ATO
5. **Does NOT provide** tax advice, opinions, or recommendations
6. **Does NOT exercise** professional judgment or discretion on tax matters

This positions ClearCompliance analogously to accounting software (Xero, MYOB, QuickBooks), which the TPB has consistently treated as tools rather than providers of tax agent services.

---

## 4. Risk Assessment

### 4.1 Risk Matrix

| Risk | Likelihood | Impact | Controls | Residual Risk |
|------|-----------|--------|----------|---------------|
| BAS preparation construed as BAS service | Medium | High | User review required; no auto-lodgment; disclaimers | Low |
| AI chatbot responses construed as tax advice | Medium | High | Disclaimer on every response; referral to registered agent; factual-only prompt engineering | Medium |
| Marketing implies tax agent services | Low | High | TASA-compliant language review; no "we do your BAS" claims | Low |
| ClearLearn construed as tax education requiring registration | Low | Medium | "Educational only, not tax advice" disclaimer on all content | Low |
| Compliance alerts imply advisory relationship | Low | Medium | "Informational only" framing; user responsible for obligations | Low |

### 4.2 Highest-Risk Feature: AI Compliance Chatbot

The AI compliance chatbot presents the highest TASA risk because:
- Natural language responses may appear authoritative
- Users may rely on responses as if they were professional advice
- The conversational format creates an apparent advisory relationship

**Existing controls (implemented in codebase):**
1. System prompt instructs Claude to provide factual information only, never advice
2. Every response includes: "This is general information only, not tax advice. Consult a registered tax agent for advice specific to your circumstances."
3. Rule-based fallback when API key not configured (no AI-generated content)
4. Conversation history limited to prevent apparent ongoing advisory relationship

**Recommended additional controls:**
- [INPUT REQUIRED] Legal review of chatbot disclaimer wording by TASA specialist
- [INPUT REQUIRED] Consider adding "I'm a software tool, not a tax agent" to chatbot persona

---

## 5. Existing Controls and Disclaimers

### 5.1 Terms of Use (TOU-001)

| Section | Content | TASA Compliance |
|---------|---------|-----------------|
| s3 | "ClearCompliance is not a registered tax agent or BAS agent" | **Compliant** |
| s3 | "The Software does not provide tax advice" | **Compliant** |
| s4.2 | "You must verify all calculations independently" | **Compliant** |
| s4.5 | "You should consult a registered tax agent for advice" | **Compliant** |

### 5.2 In-Application Disclaimers

| Location | Disclaimer | Status |
|----------|-----------|--------|
| BAS preparation screen | "Review all amounts before lodging via ATO Business Portal" | Implemented |
| Evidence pack footer | "Generated by software. Not a substitute for professional tax advice." | Implemented |
| AI chatbot responses | "General information only, not tax advice" | Implemented |
| ClearLearn course pages | "Educational purposes only" | Implemented |

### 5.3 Marketing Materials

| Document | TASA Compliance | Gap |
|----------|-----------------|-----|
| Birchal Campaign Copy | Partial — no explicit "not a registered agent" disclaimer | Add disclaimer to FAQ section |
| Product website (planned) | Not yet created | Must include TASA disclaimer prominently |

---

## 6. TPB Guidance Alignment

### 6.1 TPB(I) 09/2014 — Tax Agent Services

The TPB has issued guidance clarifying that software tools are not providers of tax agent services. Key principles:

1. **A software tool that applies published rates and formulas is a calculator**, not a provider of services
2. **The critical distinction is whether professional judgment is exercised** — software applying deterministic rules does not exercise judgment
3. **The entity providing the software is not "providing services to" the taxpayer** in the TASA sense; the software is a tool used by the taxpayer or their agent

ClearCompliance aligns with this guidance because all tax calculations are deterministic applications of ATO-published rates with no professional discretion.

### 6.2 TPB(I) 01/2010 — Payroll Services

The TPB has clarified that payroll service providers who calculate PAYGW for employer clients are not providing BAS services, provided they:
- Do not prepare or lodge activity statements
- Do not give advice on withholding amounts or BAS obligations

ClearCompliance satisfies both conditions — it calculates withholding amounts using published rates but does not prepare activity statements for lodgment with the ATO (the user reviews, verifies, and lodges independently).

---

## 7. Conclusion

### 7.1 Assessment Finding

**ClearCompliance does NOT require registration as a tax agent or BAS agent under TASA.**

The platform is a software tool that performs deterministic calculations using ATO-published rates and organises data for user review. It does not:
- Provide tax agent services (s90-5)
- Provide BAS services (s90-10)
- Lodge activity statements on behalf of clients
- Exercise professional judgment on tax matters

### 7.2 Conditions for Maintaining This Position

This assessment is contingent on ClearCompliance maintaining the following boundaries:

1. **No auto-lodgment:** BAS must never be lodged with the ATO without user-initiated action via external ATO channels
2. **No tax advice:** AI features must be constrained to factual information; responses must never constitute opinions or recommendations
3. **Disclaimers maintained:** All in-app, ToU, and marketing disclaimers must remain in place
4. **No advertising as agent:** Marketing must never use language implying ClearCompliance is a registered tax agent or BAS agent
5. **User verification required:** Users must always be prompted to review and verify all calculated amounts

### 7.3 Recommended Actions

| # | Action | Priority | Owner | Status |
|---|--------|----------|-------|--------|
| 1 | Obtain formal legal opinion from TASA specialist confirming tool classification | High | Legal Counsel | [INPUT REQUIRED] |
| 2 | Add TASA disclaimer to Birchal campaign FAQ | Medium | Marketing | Pending |
| 3 | Legal review of AI chatbot disclaimer wording | Medium | Legal Counsel | [INPUT REQUIRED] |
| 4 | Annual review of this assessment when features change | Low | Compliance Lead | Scheduled 2026-08-24 |
| 5 | Monitor TPB guidance updates for software classification changes | Low | Compliance Lead | Ongoing |

---

## 8. Sign-off

| Reviewer | Role | Status | Date | Signature |
|----------|------|--------|------|-----------|
| [INPUT REQUIRED] | Legal Counsel | Pending Review | — | — |
| [INPUT REQUIRED] | Compliance Lead | Pending Review | — | — |
| [INPUT REQUIRED] | CEO | Pending Approval | — | — |

---

## 9. Related Documents

| Document | Reference |
|----------|-----------|
| Legal Requirements Guide | LRG-001 (`docs/legal/LEGAL_REQUIREMENTS_GUIDE.md`) |
| Terms of Use | TOU-001 (`docs/legal/TERMS_OF_USE.md`) |
| Privacy Impact Assessment | PIA-001 (`docs/compliance/privacy-impact-assessment.md`) |
| AFSL Applicability Opinion | AFSL-001 (`docs/legal/AFSL_APPLICABILITY_OPINION.md`) |

---

*This document is an internal working document. It is not legal advice. The assessment herein must be reviewed and confirmed by a qualified Australian legal practitioner specialising in tax agent regulation before reliance.*

*TASA 2009 Applicability Assessment v1.0 — ClearCompliance Pty Ltd*
*Document ID: TASA-001*
