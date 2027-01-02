# External Legal Engagement Brief

> **Classification:** Confidential — draft for prospective counsel; legal professional privilege is not established merely by this label.

**Document ID:** ELB-001
**Version:** 1.0
**Date:** 28 February 2026
**Prepared by:** Proposed sole-trader applicant — legal name and ABN to be confirmed
**Status:** Draft — factual review and approval required before distribution

---

## 1. Executive Summary

The current proposal is for a sole trader to operate a software product under the name ClearCompliance. The legal name, ABN, any registered business name, IP ownership, privacy-controller identity and contracting party remain to be verified. No company has been registered for this project. The product is under development and must not be represented as a registered tax/BAS agent, ATO intermediary or approved DSP. Its calculations and BAS preparation functions require review against the actual customer workflow and the Tax Agent Services Act 2009 (Cth).

The repository contains a TypeScript monorepo with a Fastify API, React web application, desktop/mobile application code, ledgering, BAS preparation, evidence-pack and AI-related modules. AI tax-facing features are disabled by default. All SBR routes, credential operations, callbacks, previews and queue access are disabled by the current remediation. Automatic BAS payment is disabled. Any payment or trust-account code is prototype/simulation functionality only. The API refuses non-test startup if SIMULATION_MODE is disabled; no live customer funds movement is authorised in this build.

The repository contains internal issue-spotting documents on AFSL, AML/CTF and TASA topics. They are not legal opinions, have not been validated by external counsel, and do not establish that the product is outside any licensing or registration regime. No final legal classification is adopted. The central question for counsel is how the actual product features, customer workflow, representations and operating model are characterised.

**This brief seeks formal legal opinions on four questions (A1--A4) that represent the highest-severity regulatory risks identified in the platform's legislative compliance audit.** The consequences of incorrect self-assessment range from civil penalties ($82,500--$50M per contravention) to criminal offences under the Banking Act 1959.

---

## 2. Platform Overview

### 2.1 What the Platform Does

| Capability | Description |
|-----------|-------------|
| Tax calculation | Applies ATO-published NAT 1004 coefficients, GST 1/11 divisor, SG rate (11.5%), FBT rates, PAYGI rates to user-provided payroll and financial data |
| BAS preparation | Aggregates calculated amounts into BAS field format (G1-G20, W1-W5, T1-T9, F1-F4) for user review |
| Payment functionality | Automatic payment is disabled; current build does not initiate or transfer customer funds. Any prototype payment code is simulation/internal ledger functionality only |
| Trust-account concepts | Prototype ledger concepts only; no customer funds are held, received, controlled or transferred by the product |
| AI forecasting | Linear regression on historical locked BAS periods to project future liability amounts |
| AI anomaly detection | Z-score analysis on PAYGW withholding rates and GST amounts to flag statistical outliers |
| AI chatbot | Claude API-powered compliance Q&A with factual-only system prompt, mandatory disclaimers, and rule-based fallback |
| Evidence packs | Cryptographically signed (Ed25519) compliance evidence bundles with SHA-256 file checksums |
| Education | 20 built-in courses (62 lessons) across 4 modules covering tax debt prevention, platform mastery, tax fundamentals, and compliance best practices (disclaimer: "Educational only, not tax advice") |

### 2.2 What the Platform Does Not Do

| Excluded Activity | Confirmation |
|------------------|-------------|
| Provide financial product advice | No recommendations on super funds, investment options, insurance products, or salary sacrifice arrangements |
| Manage investment portfolios | No portfolio management, asset allocation, or investment selection |
| Issue financial products | No deposit products, payment cards, insurance, managed investment products |
| Hold, receive, or transmit customer funds | All funds remain at the customer's ADI; platform sends instructions only |
| Accept deposits | No stored value facility, no pooled accounts, no omnibus arrangements |
| Lend money | No credit products |
| Lodge BAS/STP with the ATO | Not available. SBR routes are disabled. Users must lodge independently via ATO Online services or a registered tax/BAS agent |
| Provide tax advice | Deterministic calculations only; all AI responses disclaimed as "general information only" |

### 2.3 Target Users

- Registered BAS agents managing multiple client organisations
- Australian SMBs with employer tax obligations
- The platform uses a multi-tenant architecture with agent/client organisation relationships

---

## 3. Opinion A1 -- Australian Financial Services Licence (AFSL)

### 3.1 Engagement Scope

**Question:** Do any current or proposed ClearCompliance features require an AFSL under Chapter 7 of the Corporations Act 2001 (Cth)? AI tax-facing features and automatic payments are disabled in the current remediation; prototype and roadmap functionality must be assessed separately.

### 3.2 Internal Assessment Reference

No AFSL-001 source assessment file is present in the current branch. Retrieve and verify any historic internal assessment before providing it to counsel; do not rely on the title or summary alone.

No legal conclusion is adopted. Any previous internal AFSL assessment is issue-spotting only and must not be relied on as a conclusion that no AFSL is required. Counsel should assess the product as actually deployed and distinguish disabled prototype/roadmap features.

### 3.3 Specific Questions for Counsel

1. Does AI-powered BAS liability forecasting (linear regression on historical data) constitute "financial product advice" under s766B(1) of the Corporations Act, or does it fall within the software tool/calculator exemption (ASIC RG 175.28)?

2. A historic prototype contemplated payment processing via PayTo, BPAY and NPP. That functionality is disabled in the current build. If reintroduced, would the proposed payment flow constitute "dealing in a financial product" under s766C?

3. The codebase contains prototype trust-account/sub-ledger concepts, but no customer funds are held or controlled. If any such feature is proposed for release, could it constitute "operating a non-cash payment facility" under s763D?

4. Does the AI compliance chatbot, which answers natural language questions about tax obligations with factual-only system prompts and mandatory "not financial advice" disclaimers, risk being characterised as providing "general advice" under s766B(3)(b)?

5. If any feature is found to require an AFSL, can ClearCompliance rely on an exemption (CO 05/1195 information service provider; RG 36 general information)?

### 3.4 Risk if Unfavourable

| Consequence | Reference | Exposure |
|-------------|-----------|----------|
| Civil penalty for carrying on financial services business without AFSL | s911A(1), s1311(1) | Up to $1.11M per contravention (individual); $11.1M (body corporate) |
| ASIC enforcement action | s915C, s1101B | Injunction, banning order, enforceable undertaking |
| Invalid contracts | s925A | Contracts for financial services without AFSL voidable at client's election |
| Reputational and operational | N/A | Potential platform shutdown until licence obtained or features removed |

### 3.5 Mitigation Strategies if Unfavourable

1. **Remove or restructure payment features:** Convert to payment file generation only (ABA export, BPAY reference generation) without direct API-initiated payments
2. **Apply for AFSL:** Engage compliance consultant to prepare application (6-12 month timeline, significant cost)
3. **Partner with AFSL holder:** White-label payment processing through a licensed payment provider (e.g., Stripe under AFSL 504383)
4. **Restrict AI features:** Limit forecasting to historical data display without forward projections; remove chatbot
5. **Apply for limited AFSL:** If only payment facilitation is captured, apply for limited licence covering non-cash payment facilities only

### 3.6 Materials to Provide to Counsel

- Any historic AFSL-001 internal assessment, if retrieved and verified; it is not present in the current branch
- Platform architecture diagrams showing payment instruction flow
- System prompts for AI chatbot and forecasting features
- Terms of Use (TOU-001) relevant sections
- Screenshots of in-application disclaimers

---

## 4. Opinion A2 -- Anti-Money Laundering / Counter-Terrorism Financing

### 4.1 Engagement Scope

**Question:** Would any historic prototype or proposed future payment functionality trigger reporting-entity obligations under the Anti-Money Laundering and Counter-Terrorism Financing Act 2006 (Cth)? No live customer payment or ATO payment processing is offered in the current build.

### 4.2 Internal Assessment Reference

No AML-001 source assessment file is present in the current branch. Retrieve and verify any historic internal assessment before providing it to counsel; do not rely on the title or summary alone.

No legal conclusion is adopted. The earlier internal statement that the product is not a reporting entity is withdrawn pending specialist advice. Counsel must assess the actual and proposed service flows, including any payment initiation, mandate, trust-account or fund-control feature.

### 4.3 Specific Questions for Counsel

1. If PayTo mandate creation or payment initiation is reintroduced, could that activity constitute a designated service under s6 Table 1 Items 31-32 or another AML/CTF provision?

2. If a trust-account sub-ledger or funds-control feature is proposed for release, could it be characterised as operating a facility for transmitting funds or providing another designated service?

3. A historic prototype contemplated one-way payments from a user's bank account to the ATO. Current code-level remediation disables SBR and automatic payment; no live funds movement is offered. How should the historic prototype and any future design be analysed?

4. If the payment architecture were to evolve (e.g., adding supplier payments, employee reimbursements), at what point would AML/CTF obligations be triggered?

5. Regardless of legal obligation, should ClearCompliance voluntarily enrol with AUSTRAC and implement KYC/CDD as a prudential measure?

### 4.4 Risk if Unfavourable

| Consequence | Reference | Exposure |
|-------------|-----------|----------|
| Civil penalty for providing designated services without enrolment | s175A | Up to $22.2M per contravention (body corporate) |
| Criminal offence for failure to have AML/CTF program | s175(2A) | 2 years imprisonment (individual) |
| AUSTRAC enforceable undertaking | s197 | Operational constraints, ongoing reporting |
| Downstream liability | s175B | Directors personally liable for compliance failures |

### 4.5 Mitigation Strategies if Unfavourable

1. **AUSTRAC enrolment:** Register as a reporting entity and implement AML/CTF Program (Part A: identification, Part B: employee training)
2. **Implement KYC/CDD:** Add identity verification at onboarding using government-issued ID (e.g., via IDMatrix, GreenID)
3. **Suspicious matter reporting:** Implement SMR workflow leveraging existing anomaly detection (Z-score alerts)
4. **Restrict payment features:** Revert to payment file generation without direct API-initiated payments
5. **Engage AUSTRAC directly:** Seek informal guidance through AUSTRAC's regulatory relief / no-action letter process

### 4.6 Materials to Provide to Counsel

- Any historic AML-001 internal assessment, if retrieved and verified; it is not present in the current branch
- Payment architecture documentation showing funds flow (user's ADI --> ATO)
- PayTo integration technical specification
- Trust account feature documentation

---

## 5. Opinion A3 -- Banking Act 1959

### 5.1 Engagement Scope

**Question:** Does ClearCompliance's trust account management and PayTo payment orchestration constitute "banking business" within the meaning of s5 of the Banking Act 1959 (Cth), thereby requiring authorisation as an Authorised Deposit-taking Institution (ADI)?

### 5.2 Context

ClearCompliance records trust account information in an application sub-ledger. The trust account itself is a standard bank account held at the customer's ADI (bank). ClearCompliance's features:

- **Record** BSB, account number (masked in UI), and account name for the customer's trust account
- **Display** the trust account balance as reported by the customer's ADI via bank feed connector
- **Create hold entries** in the application sub-ledger (72-hour hold before ATO payment execution) -- these holds are informational constraints within ClearCompliance's database only and do not create or enforce any legal restriction on the underlying bank account
- **Initiate payment instructions** from the trust account to the ATO via PayTo/BPAY/NPP/EFT

ClearCompliance does NOT:
- Open or operate bank accounts
- Accept deposits from any person
- Hold funds in any account it controls
- Have signatory authority over any bank account
- Pool customer funds in an omnibus arrangement
- Lend money or provide credit

### 5.3 Specific Questions for Counsel

1. Does the combination of trust account balance recording + hold management + payment initiation constitute "banking business" under s5 of the Banking Act (defined as "both taking money on deposit and making advances of money, or taking money on deposit and investing money")?

2. Specifically, does the 72-hour hold mechanism -- which is an application-layer constraint with no effect on the underlying bank account -- risk being characterised as "taking money on deposit" or exercising control over deposited funds?

3. Does PayTo mandate orchestration, where ClearCompliance creates the mandate request but the customer's ADI approves and executes it, create a relationship that could be characterised as operating in the capacity of an ADI?

4. Is there a risk that the trust account sub-ledger could be characterised as a "stored value facility" or "purchased payment facility" under the Payment Systems (Regulation) Act 1998?

5. What safeguards should ClearCompliance implement to ensure its trust account features remain clearly within the software tool classification?

### 5.4 Risk if Unfavourable

| Consequence | Reference | Exposure |
|-------------|-----------|----------|
| Criminal offence for conducting banking business without authority | s8, s66 Banking Act 1959 | 5 years imprisonment; $55,000 per day |
| APRA enforcement | s11AF | Directions, removal of officers |
| Mandatory wind-down | s13A | APRA can direct cessation of banking business |

### 5.5 Mitigation Strategies if Unfavourable

1. **Remove trust account features:** Eliminate BSB/account recording, hold management, and balance display; redirect users to their banking portal
2. **Partner with ADI:** Formal partnership with an ADI that provides trust account services, with ClearCompliance acting as a technology interface (not account operator)
3. **Restrict to read-only:** Maintain bank feed balance display but remove all write operations (holds, payment initiation from trust account)
4. **Regulatory sandbox:** Apply to ASIC's Enhanced Regulatory Sandbox (if applicable to Banking Act questions)
5. **Obtain APRA guidance:** Seek informal guidance from APRA on whether the feature set requires ADI authorisation

### 5.6 Materials to Provide to Counsel

- Trust account data model documentation (Organisation fields: trustAccountBSB, trustAccountNumber, trustAccountName)
- Trust hold mechanism technical specification (TrustHold model, 72-hour hold, automatic release)
- Payment flow diagrams showing ClearCompliance's role as instruction originator
- PayTo integration architecture
- Bank feed connector documentation showing read-only balance ingestion

---

## 6. Opinion A4 -- Tax Agent Services Act 2009 / Tax Practitioners Board

### 6.1 Engagement Scope

**Question:** Does ClearCompliance's automated BAS preparation, compliance alerting, AI chatbot, and ClearLearn education module constitute "tax agent services" or "BAS services" under s90-5 and s90-10 of the Tax Agent Services Act 2009 (Cth), requiring registration with the Tax Practitioners Board?

### 6.2 Internal Assessment Reference

Current working reference: `docs/governance/TASA_TPB_REMEDIATION.md`. The earlier brief referenced a separate TASA-001 assessment file that was not located in the current branch; do not rely on that reference until the source document is retrieved and verified.

No legal conclusion is adopted. The earlier internal assessment is issue-spotting only and does not establish that the product is a software tool outside TASA. The TPB guidance, current features, AI outputs, degree of personalisation, workflow, representations, customer arrangements and actual operating conduct require specialist counsel review. Disclaimers and user review do not determine the legal characterisation.

### 6.3 Specific Questions for Counsel

1. Does automated BAS field population from ledger data (applying statutory GST, PAYGW, and PAYGI formulas to source data) constitute "ascertaining liabilities, obligations, or entitlements" under s90-5(1) of TASA? The platform populates BAS fields G1-G20, W1-W5, T1-T9, and F1-F4 automatically.

2. SBR submission is disabled in the current build. If any future SBR2 transmission is proposed, would transmitting a user-reviewed and approved BAS to the ATO on the user's behalf constitute a BAS service under s90-10, and what registrations or arrangements would be required?

3. The AI tax-facing assistant is disabled by default. If enabled, could its use of organisation financial context and responses to user-specific tax questions constitute a tax agent service under s90-5(1)(c)? A factual-only system prompt and disclaimer should not be assumed to determine the outcome.

4. Does the ClearLearn education module (20 courses across 4 modules covering tax debt prevention, platform mastery, tax fundamentals, and compliance best practices) create a risk of being characterised as providing tax agent services, given that it educates users on how to satisfy tax obligations?

5. Does ClearCompliance's positioning as a tool used BY registered BAS agents (rather than a tool replacing them) affect the TASA analysis? The platform's multi-tenant model includes agent organisations managing multiple client organisations.

6. Are the current in-application disclaimers (reviewed in TASA-001 Section 6) adequate to maintain the tool classification, or do they require strengthening?

### 6.4 Risk if Unfavourable

| Consequence | Reference | Exposure |
|-------------|-----------|----------|
| Civil penalty for providing unregistered tax agent / BAS services | s50-5(1), s50-10(1) | 250 penalty units ($82,500 individual / $412,500 body corporate) per contravention |
| Civil penalty for advertising unregistered services | s50-17 | 50 penalty units ($16,500 individual / $82,500 body corporate) |
| TPB investigation and sanction | Part 5 TASA | Public censure, injunction |
| Marketing restrictions | s50-17 | May need to withdraw or substantially modify marketing materials and product descriptions |

### 6.5 Mitigation Strategies if Unfavourable

1. **Restrict BAS features:** If counsel concludes automated BAS field population creates an unacceptable TASA/TPB risk, consider limiting the product to data export for use in software registered with the ATO for the relevant service
2. **Require agent intermediary:** Mandate that all BAS preparation be reviewed and approved by a registered BAS agent before any output is generated (enforce agent role in RBAC)
3. **Register as BAS agent:** Apply for BAS agent registration with the TPB (requires meeting competency, fit-and-proper, and professional indemnity insurance requirements)
4. **Partner with registered agents:** Position ClearCompliance exclusively as a tool supplied to registered agents (B2B model), not directly to taxpayers
5. **Remove AI chatbot:** Eliminate the compliance chatbot or restrict it to non-tax topics (e.g., platform navigation help only)
6. **Remove ClearLearn:** Eliminate or restrict the education module to non-tax content

### 6.6 Materials to Provide to Counsel

- TASA-001 internal assessment (full document)
- Screenshots of BAS preparation workflow showing user review step
- AI chatbot system prompt and disclaimer text
- ClearLearn course outlines and disclaimer placement
- Terms of Use (TOU-001) relevant sections
- Marketing materials and product descriptions for review

---

## 7. Recommended Engagement Structure

### 7.1 Two-Firm Approach

| Engagement | Firm Type | Opinions | Rationale |
|-----------|-----------|----------|-----------|
| **Firm 1** | Financial services regulation (Corporations Act, Banking Act, AML/CTF) | A1 (AFSL), A2 (AML/CTF), A3 (Banking Act) | These three opinions are closely interconnected -- the payment and trust account features raise overlapping questions across all three regulatory regimes. A single firm with financial services expertise can provide consistent, cross-referenced analysis. |
| **Firm 2** | Tax law / tax practitioner regulation | A4 (TASA/TPB) | TASA analysis requires specialist tax law expertise, particularly knowledge of TPB interpretive decisions and the boundary between software tools and tax agent services. |

### 7.2 Firm Selection Criteria

| Criterion | Minimum Requirement |
|-----------|---------------------|
| Accreditation | Admitted legal practitioners in an Australian jurisdiction |
| Specialisation | Demonstrated expertise in the relevant regulatory regime (financial services regulation or tax agent regulation) |
| Fintech experience | Prior experience advising fintech, regtech, or SaaS platforms on Australian regulatory classification |
| Conflicts | No existing engagement with a direct competitor or relevant regulator that would create a conflict |
| Insurance | Current professional indemnity insurance adequate for the engagement |

### 7.3 Suggested Firms (for Evaluation)

**Firm 1 candidates (Financial Services -- A1, A2, A3):**

| Firm | Relevant Practice | Notes |
|------|------------------|-------|
| King & Wood Mallesons | Financial Services Regulation | Top-tier; extensive ASIC and APRA advisory work; fintech clients |
| Gilbert + Tobin | Technology + Digital, Financial Services | Strong fintech practice; payments and digital platforms focus |
| Allens (Linklaters) | Banking & Finance, Financial Services Regulation | Deep APRA and ASIC expertise; ADI and payment facility advice |
| Hall & Wilcox | Financial Services | Mid-tier; pragmatic approach; strong fintech client base |
| Gadens | Financial Services, Banking | Mid-tier; payments regulation expertise; AUSTRAC advisory work |

**Firm 2 candidates (Tax -- A4):**

| Firm | Relevant Practice | Notes |
|------|------------------|-------|
| Greenwoods & Herbert Smith Freehills | Tax | Leading tax practice; TPB engagement experience |
| PwC Legal | Tax Controversy & Dispute Resolution | Tax agent regulatory experience; TPB advisory |
| Clayton Utz | Tax | Strong tax controversy practice; government advisory experience |
| Arnold Bloch Leibler | Tax | Boutique top-tier; specialist tax practice |
| Thomson Geer | Tax, Technology | Mid-tier; tax and technology crossover expertise |

---

## 8. Budget and Timeline

### 8.1 Budget Estimate

| Opinion | Estimated Cost | Basis |
|---------|---------------|-------|
| A1 -- AFSL Opinion | $5,000 -- $10,000 | Complex; requires analysis of 5 feature categories against multiple legislative provisions |
| A2 -- AML/CTF Assessment | $3,000 -- $6,000 | Moderate; designated services analysis with payment architecture review |
| A3 -- Banking Act Opinion | $3,000 -- $6,000 | Moderate; focused on trust account and PayTo features |
| A4 -- TASA/TPB Opinion | $4,000 -- $8,000 | Moderate-complex; requires analysis of BAS preparation, AI features, and education module against TASA and TPB interpretive decisions |
| **Total** | **$15,000 -- $30,000** | |

Fee arrangements should be agreed on a fixed-fee or capped-fee basis where possible. Hourly rate engagements should include a cost estimate with 20% contingency.

### 8.2 Timeline

| Phase | Duration | Activities |
|-------|----------|-----------|
| **Firm selection and engagement** | 1 week | RFP distribution, conflict checks, fee negotiation, engagement letters signed |
| **Briefing and document provision** | 2--3 days | Provide materials listed in each opinion section; briefing call with each firm |
| **Analysis and drafting** | 2--4 weeks per opinion | Counsel reviews materials, may request clarifications or demonstrations of the platform |
| **Draft review** | 3--5 days | ClearCompliance reviews draft opinions for factual accuracy of platform description |
| **Final opinions delivered** | 1 week after draft review | Counsel issues final signed opinions |

**Target completion:** All four opinions finalised by end of Q1 2026 or early Q2 2026.

### 8.3 Sequencing

Commission opinions based on the features actually proposed for release. Payment and trust-account functions are currently disabled or simulation-only; any historic prototype or future roadmap feature should be analysed separately from the current product. The engagement sequence and firms remain to be selected.

---

## 9. Deliverables Expected from Counsel

For each opinion, ClearCompliance expects the following deliverables:

### 9.1 Primary Deliverable: Formal Legal Opinion

| Element | Requirement |
|---------|-------------|
| Format | Signed letter of advice on firm letterhead |
| Addressee | [Verified sole-trader legal name and ABN], trading as ClearCompliance if applicable; no third-party reliance unless expressly agreed |
| Scope | Clear statement of the questions addressed and any assumptions or qualifications |
| Analysis | Detailed analysis of each question against the relevant legislation, including reference to case law, regulatory guidance, ASIC/APRA/TPB/AUSTRAC interpretive decisions, and industry practice |
| Conclusion | Clear "yes/no/qualified" answer to each question posed |
| Conditions | Any conditions or limitations on the conclusion (e.g., "provided the platform continues to operate as described") |
| Risk assessment | Assessment of residual regulatory risk for each feature analysed |
| Recommendations | Practical recommendations for maintaining or strengthening the platform's regulatory position |
| Reliance | State the verified contracting party and any expressly authorised reliance parties; do not assume a company or directors exist |

### 9.2 Secondary Deliverable: Remediation Guidance (if applicable)

If any opinion concludes that licensing or registration is required (or that a feature creates material regulatory risk), counsel should provide:

- Specific changes to the platform required to avoid the licensing trigger
- Estimated timeline and cost for obtaining the relevant licence/registration if needed
- Interim risk mitigation measures pending licence/registration
- Assessment of whether a transitional exemption or regulatory sandbox is available

### 9.3 Ongoing Availability

Counsel should be available for:
- Clarification queries for 30 days following delivery
- Feature-change consultations (on an ad hoc basis) as the platform evolves
- Review of marketing materials for regulatory compliance (optional, quoted separately)

---

## 10. Related Internal Documents

| Document | Current status | Location |
|----------|----------------|----------|
| TASA / TPB remediation record | Working draft; not legal advice | `docs/governance/TASA_TPB_REMEDIATION.md` |
| DSP OSF mapping | Internal draft; not independently verified | `docs/compliance/dsp-osf-mapping.md` |
| Privacy policy | Internal draft; not approved for publication | `docs/governance/privacy-policy.md` |
| Privacy Impact Assessment | Review status must be confirmed | `docs/compliance/privacy-impact-assessment.md` |
| Legal disclaimer and trial terms | Draft UI text; not approved for use | `apps/webapp/src/pages/legal/LegalPage.tsx` |
| NDA template | Template only; party identity and IP rights must be verified | `docs/legal/NDA_TEMPLATE.md` |
| Prior AFSL / AML / TASA assessments | Not located in current branch; retrieve and verify before relying on them | Not available in current branch |
| Separate ATO DSP pack TASA boundary document | Located on a separate documentation branch; merge/review before use | `docs/ato-dsp-pack/13_TPB_AND_TAX_SERVICE_BOUNDARIES.md` |

## 11. Contact

| Role | Contact |
|------|---------|
| Founder / CEO | [To be completed] |
| Technical Lead | [To be completed] |
| Preferred communication | Email (initial); video call for briefing sessions |
| Platform demonstration | Available on request; staging environment accessible for counsel review |

---

## 12. Confidentiality

This draft and related materials should be handled confidentially. Legal professional privilege must be assessed by the retained solicitor in the circumstances; it is not created merely by marking this document privileged. Internal issue-spotting documents are supplied for review and must not be described as legal advice or a concluded legal position.

Counsel engaged under this brief will be required to sign a mutual NDA covering all platform technical details, business information, and assessment documents disclosed during the engagement.

---

*External Legal Engagement Brief — draft for prospective counsel; operator identity to be confirmed*
*Document ID: ELB-001*
