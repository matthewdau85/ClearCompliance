# Legal Opinions Required Before Commercial Launch

**Date:** 28 February 2026
**Status:** Awaiting external counsel engagement
**Detailed Brief:** `docs/governance/EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md` (ELB-001)

---

## Why This Is a Binary Gate

ClearCompliance cannot launch commercially until four external legal opinions confirm the platform's regulatory classification. Internal assessments (AFSL-001, AML-001, TASA-001) conclude the platform is a **software tool**, not a regulated service provider — but internal assessments carry no legal weight. One wrong classification exposes the company to penalties ranging from $82,500 to $55,000/day.

---

## The Four Opinions

### Opinion 1: AFSL (Australian Financial Services Licence)

**Question:** Do the AI forecasting, automated payment processing, or trust account features require an AFSL under the Corporations Act 2001?

| Feature at Risk | Regulatory Trigger | Penalty if Wrong |
|----------------|-------------------|-----------------|
| AI BAS forecasting (linear regression) | "Financial product advice" (s766B) | Up to $11.1M per contravention |
| PayTo/BPAY/NPP payment initiation | "Dealing in a financial product" (s766C) | Up to $11.1M per contravention |
| Trust account sub-ledger | "Non-cash payment facility" (s763D) | Up to $11.1M per contravention |
| AI compliance chatbot | "General advice" (s766B(3)(b)) | Up to $11.1M per contravention |

**Internal assessment:** AFSL not required. Platform is a payment instruction originator, not a payment facility operator.

**If unfavourable:** Remove payment features or partner with an AFSL holder (e.g., Stripe).

**Internal reference:** `docs/legal/AFSL_APPLICABILITY_OPINION.md`

---

### Opinion 2: AML/CTF (Anti-Money Laundering)

**Question:** Does automated tax payment processing via PayTo/NPP/BPAY trigger "reporting entity" obligations under the AML/CTF Act 2006?

| Feature at Risk | Regulatory Trigger | Penalty if Wrong |
|----------------|-------------------|-----------------|
| PayTo mandate creation | "Remittance arrangement" (s6 Table 1 Items 31-32) | Up to $22.2M per contravention |
| Trust account holds | "Facility for transmitting funds" (s6 Table 1 Item 32) | 2 years imprisonment (individual) |

**Internal assessment:** Not a reporting entity. ClearCompliance never holds, receives, or controls funds.

**If unfavourable:** Register with AUSTRAC, implement KYC/CDD, add suspicious matter reporting.

**Internal reference:** `docs/legal/AML_CTF_RISK_ASSESSMENT.md`

---

### Opinion 3: Banking Act 1959

**Question:** Does trust account management and PayTo orchestration constitute "banking business" requiring ADI authorisation from APRA?

| Feature at Risk | Regulatory Trigger | Penalty if Wrong |
|----------------|-------------------|-----------------|
| Trust account sub-ledger (BSB, balance, holds) | "Banking business" (s5) | 5 years imprisonment; $55,000/day |
| 72-hour hold mechanism | "Taking money on deposit" (s5) | Criminal offence (s8, s66) |
| PayTo mandate orchestration | Operating as an ADI | APRA mandatory wind-down (s13A) |

**Internal assessment:** Not banking business. Trust accounts are held at the customer's ADI. ClearCompliance only records balances and sends instructions.

**If unfavourable:** Remove trust account features entirely, or partner with an ADI.

**Internal reference:** Covered in `docs/governance/EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md` (Section 5)

---

### Opinion 4: TASA 2009 (Tax Agent Services Act)

**Question:** Does automated BAS preparation, AI chatbot, and ClearLearn education constitute "tax agent services" or "BAS services" requiring TPB registration?

| Feature at Risk | Regulatory Trigger | Penalty if Wrong |
|----------------|-------------------|-----------------|
| Automated BAS field population | "Ascertaining liabilities" (s90-5(1)) | $412,500 per contravention (body corporate) |
| AI compliance chatbot | Service users "reasonably rely on" (s90-5(1)(c)) | $412,500 per contravention |
| ClearLearn education module | Providing information on satisfying tax obligations | $82,500 per contravention (advertising) |
| SBR2 lodgment (future) | "BAS service" (s90-10) | $412,500 per contravention |

**Internal assessment:** ClearCompliance is a software tool within TPB(I) 09/2014, analogous to Xero/MYOB. Deterministic calculations using ATO-published rates, not professional judgement.

**If unfavourable:** Restrict to B2B (registered agents only), or register as a BAS agent with the TPB.

**Internal reference:** `docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md`

---

## Engagement Plan

### Recommended Structure: Two Firms

| Firm | Opinions | Expertise Needed | Est. Cost |
|------|---------|-----------------|-----------|
| **Firm 1** (Financial services) | A1 (AFSL) + A2 (AML/CTF) + A3 (Banking Act) | Corporations Act, AML/CTF Act, Banking Act, ASIC/APRA/AUSTRAC advisory | $11,000 - $22,000 |
| **Firm 2** (Tax specialist) | A4 (TASA/TPB) | Tax Agent Services Act, TPB interpretive decisions, software tool classification | $4,000 - $8,000 |
| **Total** | | | **$15,000 - $30,000** |

### Suggested Firms

**Financial Services (Opinions 1-3):**
- King & Wood Mallesons — Top-tier, extensive ASIC/APRA advisory
- Gilbert + Tobin — Strong fintech practice, payments focus
- Hall & Wilcox — Mid-tier, pragmatic, strong fintech client base
- Gadens — Payments regulation expertise, AUSTRAC advisory

**Tax (Opinion 4):**
- Greenwoods & Herbert Smith Freehills — Leading tax practice, TPB experience
- Arnold Bloch Leibler — Boutique top-tier, specialist tax
- Thomson Geer — Mid-tier, tax and technology crossover

### Timeline

| Phase | Duration |
|-------|----------|
| Firm selection + engagement letters | 1 week |
| Briefing + document handover | 2-3 days |
| Analysis + drafting | 2-4 weeks per opinion |
| Draft review (factual accuracy) | 3-5 days |
| Final opinions delivered | 1 week after review |
| **Total** | **5-7 weeks** |

Commission A1-A3 simultaneously from Firm 1. Commission A4 in parallel from Firm 2.

---

## What You Need to Provide Counsel

1. **Platform demo** — 15-minute walkthrough of BAS preparation, payment flow, trust accounts, AI features
2. **Internal assessments** — AFSL-001, AML-001, TASA-001 (full documents)
3. **Architecture diagrams** — Payment instruction flow (user's ADI → ATO), trust account data model
4. **AI system prompts** — Chatbot factual-only prompt, disclaimer text, forecasting methodology
5. **Terms of Use** — TOU-001
6. **Screenshots** — In-app disclaimers, BAS review step, AI consent flow

All materials are already prepared in the repository. See the detailed engagement brief at `docs/governance/EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md`.

---

## Decision Tree After Opinions

```
All 4 opinions favourable?
├── YES → Proceed to pilot with 3 BAS agents
│         (Get PI + Cyber insurance, complete ATO DSP registration)
│
└── NO → For each unfavourable opinion:
         ├── Can the feature be removed/restructured?
         │   ├── YES → Remove/restructure, get updated opinion confirming compliance
         │   └── NO → Apply for relevant licence/registration
         │            ├── AFSL: 6-12 months, $50-100K+ (consider limited AFSL)
         │            ├── AUSTRAC: 2-4 weeks enrolment, $5-10K KYC implementation
         │            ├── ADI: Not feasible → remove trust features
         │            └── TPB BAS agent: 3-6 months, PI insurance required
         │
         └── Regardless: adjust marketing materials, Terms of Use, disclaimers
             as recommended by counsel
```

---

## Priority Order

1. **Opinion 4 (TASA) is most urgent** — determines whether BAS agents can legally use this tool at all. If the platform is classified as a BAS service provider, the entire B2B model needs restructuring.

2. **Opinion 1 (AFSL) is second** — determines whether payment and AI features can ship. These features can be deferred if needed.

3. **Opinions 2 and 3 (AML/CTF + Banking Act)** — these are primarily driven by the payment features. If payment features are deferred (waiting for AFSL clarity), these opinions become less urgent but should still be obtained.

---

*This document is a summary. For the full engagement brief with detailed questions, risk tables, and materials lists, see `docs/governance/EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md`.*
