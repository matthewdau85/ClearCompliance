# Institutional Investment Committee Evaluation

**Subject:** ClearCompliance / APGMS
**Date:** 15 February 2026 (updated 20 February 2026)
**Classification:** Investment decision memorandum — internal use only

**Panel:**
- Tier-1 VC Partner (Fintech)
- RegTech Specialist Investor
- SaaS Growth Analyst
- Risk Officer

---

## Status Update (20 February 2026)

### Progress Against Funding Conditions

| # | Condition | Status (15 Feb) | Status (20 Feb) |
|---|-----------|-----------------|-----------------|
| 1 | Working Xero integration with real API | Not started | Not started |
| 2 | BAS prepared from real data matches manual calc | Not verified | Not verified |
| 3 | "Simple mode" dashboard without jargon | Not started | **DESIGNED** — GUIDED vs PROFESSIONAL mode spec complete. Plain-English label mapping for all UI elements. Collapsed 8-item sidebar for SME users. Implementation pending. |
| 4 | Production deployment on AWS Sydney | Architecture defined | Architecture defined (Terraform + ECS Fargate) |
| 12 | Independent security assessment | Not started | Not started |
| 14 | Documented incident response plan | Not started | Not started |
| 15 | PI insurance ($2M+) | Not obtained | Not obtained |
| 18 | ATO DSP framework reviewed with timeline | Not started | **DONE** — DSP approach timeline documented with 5 phases over 12 months. See `docs/specs/BAS_WORKFLOW_ENHANCEMENT.md` appendix. |

### New Capabilities Since Assessment

| Capability | Investor Relevance |
|------------|-------------------|
| **8-step onboarding wizard** with ABN checksum validation, terms consent, PayTo setup, tax type selection | Reduces "onboarding complexity" friction score from 7/10 to ~5/10 |
| **JWT auth system** (signup/login/refresh/logout, bcrypt, 15min access tokens) | Production-grade auth ready |
| **BAS Workflow overhaul** — reformatted dropdown, inline data pull, compliance warning panel spec | Addresses "BAS preparation" as end-to-end guided flow |
| **Penalty/GIC estimation** using ATO-published rates from tax plugins | New value proposition: "See what delay costs you" |
| **Mobile app** (Capacitor iOS/Android) + **Desktop app** (Electron Windows installer) | Multi-platform distribution reduces enterprise friction |
| **Multi-agent testing strategy** — 6 mock business profiles for simulated BAS processing | Path to generating "30+ active users" with realistic data |
| **Demo vs Production audit** — 139 mocked methods mapped to production counterparts, ~90% gap-free | Transparency document for due diligence |

### Assessment Revision

**Decision remains: Monitor.** The UX simplification design is promising but unimplemented. The multi-agent testing strategy could generate demo credibility but not real traction. Zero users and zero revenue remain the blocking factors. The re-engagement trigger is unchanged: 30+ active users with at least one real BAS prepared.

**Adjusted failure probabilities:**

| Failure Mode | Original | Revised | Reason |
|-------------|----------|---------|--------|
| UX complexity drives churn | 55% | **45%** | GUIDED mode design addresses the core concern. If implemented, drops to 35%. |
| Distribution failure | 60% | 60% | Unchanged — no distribution activity yet |
| Trust barrier | 50% | 50% | Unchanged — no external validation yet |
| Regulatory friction | 35% | **30%** | DSP timeline documented; penalty estimation adds compliance value |

**Composite failure probability: ~60%** (was ~65%)

---

## 1. Investment Decision

### **Monitor**

We do not recommend funding this company today. We do not recommend passing. We recommend active monitoring with a defined re-engagement trigger.

**Reasoning:**

The product demonstrates exceptional engineering depth for a solo founder — ~167 API endpoints, 2,213+ automated tests, deterministic tax calculation engines, cryptographic evidence packs, immutable audit trails, a fully functional desktop distribution, and a mobile app. The architecture is genuinely compliance-grade in design, if not yet in certification.

However, this is a product with zero users, zero revenue, zero regulatory engagement, and zero validated distribution. We have seen hundreds of technically impressive products that failed commercially because the founder optimised for engineering elegance over market validation. The technical risk is low. The commercial risk is extreme.

**Why not "Fund With Conditions":**

The conditions required before funding are too numerous and too foundational. We are not talking about "hire a sales lead" — we are talking about "prove that anyone will use this." A Fund With Conditions decision implies the product is 1-2 milestones from investable. This product is 5-7 milestones away. That gap is better categorised as Monitor.

**Why not "Pass":**

The underlying problem is real ($34B AU tax debt), the architecture is genuinely differentiated (no competitor offers deterministic calculations with cryptographic proof), and the B2B2C distribution model through BAS agents is a proven playbook in this market. If the founder demonstrates commercial execution, the risk profile changes materially. Passing would mean losing optionality on a potentially strong deal.

**Re-engagement trigger:** Contact us when you have 30+ active users who have prepared at least one real BAS, and at least one BAS agent partnership generating referrals.

---

## 2. Market Reality Analysis

### TAM Realism

| Claim | Assessment |
|-------|-----------|
| 2.5M actively trading AU businesses | Correct (ABS data) |
| 800k+ quarterly BAS filers | Correct (ATO annual report) |
| 43k registered BAS/tax agents | Correct (TPB register) |
| $500M AU tax compliance software TAM | **Overestimated by 2-3x** |

The $500M TAM figure conflates the entire accounting software market with the tax compliance automation segment. The actual serviceable TAM for a compliance overlay product (not a full accounting suite) is closer to $100-200M. This is calculated as:

- 800k BAS filers x $100/year average willingness to pay for a compliance add-on = $80M direct
- 43k agents x $2,000/year for professional tools = $86M agent channel
- Total realistic TAM: ~$150-170M

This is still a large enough market to build a meaningful business, but it is not a $500M market. Presenting inflated TAM numbers is a credibility risk in investor meetings.

### Buyer vs User Mismatch

**Critical issue.** The product is designed for two fundamentally different users:

| | SME Owner | BAS Agent |
|---|-----------|-----------|
| **Mental model** | "Am I going to get a tax bill?" | "Are these numbers correct?" |
| **Technical literacy** | Low — doesn't know what PAYGW means | High — does this daily |
| **Time in app** | 5 min/quarter (if that) | 2-4 hours/week |
| **Willingness to pay** | Low ($0-30/month) | Moderate ($100-500/month) |
| **Decision process** | Impulse or recommendation | Evaluated against workflow |

The product's current UX is designed for the BAS agent persona but marketed to the SME persona. This mismatch will manifest as: high trial signups from SMEs who see the marketing, followed by high dropout during onboarding when they encounter ledger entry types, reconciliation states, and BAS field codes.

**Resolution:** Commit to one primary persona. Our recommendation: BAS agents first. They pay more, churn less, bring clients, and tolerate technical complexity.

### Willingness to Pay

**Unvalidated.** Zero paying customers exist. The pricing assumptions ($29-499/month) are reasonable benchmarks based on market comparables (LodgeiT ~$30-100/month, Rounded ~$15-35/month), but actual willingness to pay has not been tested.

Key concern: sole traders currently pay $0 for tax compliance (they DIY with spreadsheets or ignore it) or $200-500/quarter to a bookkeeper. A $79/month SaaS subscription ($948/year) is more expensive than many bookkeepers charge. The value proposition must therefore be about more than cost savings — it must be about real-time visibility, audit protection, and peace of mind. These are harder to sell than "cheaper than your current solution."

### Adoption Friction

**High.** Sources of friction:

1. **Data ingestion** — Without functional Xero integration, users must manually enter transactions. This is worse than their current workflow. Friction score: 9/10.
2. **Onboarding complexity** — 6-step wizard, 20+ sidebar items, technical terminology. Friction score: 7/10.
3. **Trust barrier** — "I'm supposed to trust a new app I've never heard of with my tax data?" Friction score: 8/10.
4. **Switching cost from current workflow** — Even switching from "doing nothing" requires behaviour change. Friction score: 6/10.
5. **BAS season timing** — Users only think about this quarterly. Marketing outside BAS season hits deaf ears. Friction score: 5/10.

### Replacement vs Additive Product

**Ambiguous — and this is a problem.**

ClearCompliance is currently positioned as both:
- Additive to Xero/MYOB (a compliance layer on top of existing accounting)
- Replacement for manual BAS preparation (a substitute for bookkeeper work)

The additive positioning is correct and sustainable. The replacement positioning is dangerous because it makes BAS agents — the primary distribution channel — feel threatened. The product should be explicitly positioned as additive. "We make your accountant faster and more accurate" not "we replace your accountant."

---

## 3. Defensibility Analysis

### Moat Strength Scorecard

| Dimension | Score |
|-----------|-------|
| **Technical moat** | 6/10 |
| **Regulatory moat** | 2/10 |
| **Switching costs** | 3/10 |
| **Data advantage** | 2/10 |
| **Network effects** | 1/10 |
| **Time-to-replicate** | 5/10 |

**Assessments:**

- **Technical moat (6/10):** Deterministic engines, hash-chained logs, Ed25519 signatures, and jurisdiction plugins are genuinely differentiated. However, these are implementation choices, not proprietary technology. A well-funded competitor (Xero, MYOB) could replicate the architecture in 6-12 months with a team of 5. The moat is time and attention, not IP. No patents. No proprietary algorithms. The tax formulas are public (NAT 1004).
- **Regulatory moat (2/10):** No regulatory moat exists today. No DSP registration, no SBR conformance, no TPB relationship, no ISO 27001, no SOC 2. If these were obtained, the regulatory moat would increase to 6-7/10, as certification processes are time-consuming and create barriers for new entrants. Currently: zero regulatory standing.
- **Switching costs (3/10):** Low switching costs. Users' primary data lives in Xero/MYOB, not in ClearCompliance. If a user stops using ClearCompliance, they lose their evidence packs and audit history — which is a moderate switching cost for compliance-conscious users — but their accounting data remains in their primary system. For BAS agents managing multiple clients, switching costs are higher (retraining, workflow disruption) — perhaps 5/10 in the agent segment.
- **Data advantage (2/10):** No data advantage today. Zero users means zero data. If the platform achieves scale, aggregated anonymised data on tax compliance patterns could become valuable for benchmarking, risk scoring, and predictive analytics. But this is speculative and years away.
- **Network effects (1/10):** Negligible network effects. One user's experience does not improve because another user joined. The BAS agent model creates weak indirect network effects (more clients per agent = better for agent), but these are linear, not exponential. This is fundamentally a tool, not a platform.
- **Time-to-replicate (5/10):** We estimate 12-18 months for a funded competitor to replicate the core functionality (deterministic engines, evidence packs, BAS preparation). However, a well-funded incumbent like Xero could likely achieve 80% of the functionality in 6-9 months by adding features to their existing platform. The evidence pack system with cryptographic signing would take longer to replicate due to architectural prerequisites (immutable ledger, hash chains), adding 3-6 months. Total: 9-24 months depending on competitor resources.

**Composite defensibility: 3.2/10** — This is a low-moat business in its current state. The path to higher defensibility runs through: regulatory certification (DSP, ISO 27001), data accumulation at scale, and deep integration with accounting firm workflows that create switching costs.

---

## 4. Failure Probability Model

| Failure Mode | Probability |
|-------------|------------|
| **UX complexity drives churn** | 55% |
| **Distribution failure** | 60% |
| **Pricing mismatch** | 40% |
| **Trust barrier** | 50% |
| **Regulatory friction** | 35% |

**Reasoning:**

- **UX complexity drives churn (55%):** The product surfaces accounting jargon (PAYGW_WITHHELD, GST_COLLECTED, LedgerEntryType) to users who think in plain English. The 20+ sidebar navigation items, 6-step onboarding wizard, and BAS field code labels (W1-W5, G1-G20) create cognitive overload. Without a "simple mode" for non-accountant users, direct-to-SME adoption will fail. This risk is mitigated if the primary channel is BAS agents (who can handle the complexity), but the current product and marketing target SMEs directly.
- **Distribution failure (60%):** The product has no distribution strategy beyond "build it and they will come." No Xero marketplace listing. No Google Ads. No BAS agent partnerships. No content marketing. No referral program. The founder's assumption appears to be that product quality drives adoption. In B2B SaaS — especially compliance SaaS — distribution is the constraint, not product quality. Compliance software is sold, not discovered.
- **Pricing mismatch (40%):** The $29-499/month tiered pricing has not been validated. Sole traders resist any subscription. SMEs compare to bookkeeper costs ($200-500/quarter). BAS agents compare to existing tools (LodgeiT ~$30-100/month). The risk is not that the pricing is wrong — it's that the right pricing for each segment has not been discovered through experimentation.
- **Trust barrier (50%):** Tax compliance involves fear and anxiety. Users are afraid of getting it wrong. They need to trust the tool completely before they rely on it for their BAS. Trust in financial tools is built through: brand recognition (absent), referrals from trusted professionals (absent), regulatory endorsement (absent), track record (absent), and independent audit (absent). The technical quality of the product is irrelevant to trust — trust is a social phenomenon, not a technical one.
- **Regulatory friction (35%):** The product cannot electronically lodge BAS without SBR conformance and DSP registration. This means the "BAS preparation" feature produces a document that must be manually re-entered into the ATO portal — making it a sophisticated calculator, not an end-to-end solution. Users who expect automated lodgment will be disappointed. Regulatory friction also includes the risk that the ATO changes requirements, introduces new real-time reporting mandates, or creates barriers that require significant engineering investment.

**Composite failure probability: ~65%** — This is within normal range for pre-revenue startups in regulated markets. The probability is not a reflection of the product's quality (which is high) but of the commercial, distribution, and regulatory challenges that remain unsolved.

---

## 5. What Would Kill This Company

| # | Scenario | Probability |
|---|----------|-------------|
| 1 | **Founder burnout** | 65% |
| 2 | **Zero traction after 12 months** | 50% |
| 3 | **First calculation error with real money** | 40% |
| 4 | **Xero adds native compliance features** | 35% |
| 5 | **Regulatory enforcement action** | 25% |
| 6 | **Pricing death spiral** | 30% |
| 7 | **BAS agents reject the product** | 35% |
| 8 | **Cash runway miscalculation** | 40% |
| 9 | **Key person catastrophe** | 20% |
| 10 | **Market timing miss** | 25% |

**Mechanisms:**

1. **Founder burnout** — Solo founder simultaneously developing, supporting, selling, documenting, and maintaining a compliance-grade platform. BAS season support spikes consume all available time. Quality degrades. Customers leave. No revenue to hire help. Death spiral.
2. **Zero traction after 12 months** — Product continues to add features instead of acquiring users. After 12 months, the product has 200+ features and 3 users. Runway exhausted. No investor interest because "if nobody wants it after a year, the market has spoken."
3. **First calculation error with real money** — A PAYGW coefficient lookup returns the wrong bracket for an edge case (e.g., HELP debt + SFSS + Scale 2 + non-resident). A BAS agent's client underpays by $3,000. The ATO issues a penalty notice. The BAS agent blames the platform publicly. Trust is destroyed in the accounting community. Word travels fast in small professional networks.
4. **Xero adds native compliance features** — Xero announces "Xero Tax" — automated PAYGW calculations, GST reconciliation, and BAS preparation built into Xero's existing platform. 800k AU businesses already use Xero. They don't need to switch. ClearCompliance's differentiation shrinks to evidence packs and deterministic proofs — features that 95% of SMEs don't understand or care about.
5. **Regulatory enforcement action** — The product provides tax obligation calculations without TPB registration. The ATO or TPB determines this constitutes unlicensed tax advice. Penalty: up to $52,500 per offence. Alternatively, a data breach of tax information triggers Notifiable Data Breaches scheme, media coverage, and client exodus.
6. **Pricing death spiral** — Free trial users never convert. Founder lowers price. Revenue per user drops below cost to serve. More users = more loss. Unable to raise prices because competitors (LodgeiT, free ATO tools) set the ceiling. Business is viable only at scale that requires capital that can't be raised because unit economics are negative.
7. **BAS agents reject the product** — BAS agents perceive ClearCompliance as a threat to their livelihood rather than a tool that enhances it. They refuse to recommend it to clients. The B2B2C distribution model fails. Direct-to-SME acquisition costs are prohibitively high ($200-500 CAC) for a $29-79/month product.
8. **Cash runway miscalculation** — Insurance ($15-30k), legal ($15-40k), infrastructure ($12-36k), and compliance costs ($20-50k) not budgeted in the founder's financial model. Actual lean cost is $450-700k/year, not $350-550k. Raise targets are too low. Money runs out 4-6 months earlier than planned.
9. **Key person catastrophe** — Solo founder is the only person who can operate, debug, or maintain the system. Extended illness, personal crisis, or simply quitting due to burnout leaves every client without compliance infrastructure. No business continuity. Insurance and enterprise contracts require this risk to be addressed — and it hasn't been.
10. **Market timing miss** — The ATO announces a government-provided free compliance tool (similar to STP). Or the ATO mandates real-time GST reporting that changes the entire BAS workflow, making ClearCompliance's BAS preparation feature obsolete. Regulatory timing risk is real in this market.

---

## 6. What Would Make This Huge

| # | Catalyst | Probability |
|---|----------|-------------|
| 1 | **One BAS agent partnership proves the model** | 60% |
| 2 | **Xero marketplace listing drives organic acquisition** | 40% |
| 3 | **ATO endorses the approach** | 25% |
| 4 | **"Tax debt prevented" metric goes viral** | 30% |
| 5 | **Accounting firm white-label deal** | 20% |
| 6 | **Government grant accelerates development** | 35% |
| 7 | **Regulatory tailwind — ATO mandates real-time compliance** | 20% |
| 8 | **NZ or UK expansion via jurisdiction plugin** | 15% |
| 9 | **Acquisition by accounting software vendor** | 25% |
| 10 | **Evidence packs become an industry standard** | 10% |

**Mechanisms:**

1. **One BAS agent partnership proves the model** — A single BAS agent onboards 15-20 SME clients, prepares BAS using ClearCompliance for one quarter, and reports: "This saved me 3 hours per client and the numbers were perfect." This testimonial, combined with a "tax debt prevented" metric, becomes the anchor for the Birchal campaign and every subsequent sales conversation. The BAS agent's professional network (other agents, accounting firms) creates organic referrals.
2. **Xero marketplace listing drives organic acquisition** — ClearCompliance listed on the Xero App Marketplace reaches 800k+ AU businesses. Even a 0.1% conversion rate = 800 users. Xero marketplace apps benefit from Xero's brand trust, reducing the trust barrier. Integration with Xero data eliminates manual entry, solving the biggest adoption friction. This single channel could drive 40-60% of all user acquisition.
3. **ATO endorses the approach** — The ATO publicly acknowledges that preventive compliance tools reduce the tax gap. ClearCompliance is cited as an example or receives DSP certification with public recognition. Government endorsement removes the trust barrier overnight. The "tax debt prevented" metric becomes a policy talking point.
4. **"Tax debt prevented" metric goes viral** — "$2M in tax debt prevented for 200 small businesses" becomes a media story. SmartCompany, AFR, or ABC Business cover it. The story is not about software — it's about small businesses avoiding financial ruin. This narrative is more compelling than any product feature. It positions the founder as a social entrepreneur, not a SaaS vendor. Birchal campaign fills based on narrative, not financials.
5. **Accounting firm white-label deal** — A mid-tier accounting firm (100+ SME clients) licenses ClearCompliance as white-label compliance infrastructure. Revenue: $50-100k/year from a single deal. Validates enterprise readiness. Creates a reference client for other firms. Demonstrates that the product can be embedded, not just sold direct.
6. **Government grant accelerates development** — Accelerating Commercialisation ($500k matched), R&D Tax Incentive (43.5% refund on eligible expenditure), or state innovation grant provides non-dilutive capital. This extends runway without equity dilution, allowing the founder to hire earlier and reach traction milestones faster.
7. **Regulatory tailwind — ATO mandates real-time compliance** — The ATO expands Single Touch Payroll to include GST reporting (rumoured). Businesses suddenly need real-time compliance tooling. ClearCompliance is already built for this. First-mover advantage crystallises. Compliance becomes mandatory, not optional — TAM expands dramatically.
8. **NZ or UK expansion via jurisdiction plugin** — The jurisdiction plugin architecture allows expansion to New Zealand (GST + PAYE) or UK (VAT + PAYE) without rewriting the core engine. Each new jurisdiction doubles the TAM. NZ is closest (similar tax structure, smaller market = faster validation). This positions ClearCompliance as a multi-jurisdiction platform, not just an Australian tool.
9. **Acquisition by accounting software vendor** — Xero, MYOB, Sage, or Intuit acquires ClearCompliance for its deterministic engine and evidence pack system. Exit range: $5-20M depending on traction. This is the most probable "big outcome" — not IPO, not unicorn, but a solid acquisition by an incumbent who wants the compliance layer without building it.
10. **Evidence packs become an industry standard** — ATO or professional accounting bodies (IPA, CPA, CA ANZ) adopt cryptographically signed evidence packs as a compliance standard. ClearCompliance, as the originator of this format, becomes the reference implementation. Every competing product must either adopt the standard (benefiting ClearCompliance's ecosystem) or explain why their evidence is less rigorous.

---

## 7. Funding Conditions

If we were to move from Monitor to Fund With Conditions, these milestones would need to be met:

### Product

| # | Condition | Verification |
|---|-----------|-------------|
| 1 | Working Xero integration with real API (not mock) | Live demo showing real Xero data flowing into ClearCompliance |
| 2 | BAS prepared from real Xero data matches manual calculation to the cent | Side-by-side comparison signed off by a registered BAS agent |
| 3 | "Simple mode" dashboard showing one-number tax position without jargon | Product walkthrough demonstrating non-accountant usability |
| 4 | Production deployment on AWS Sydney (not demo mode) | Access to production instance with monitoring dashboards |

### Traction

| # | Condition | Verification |
|---|-----------|-------------|
| 5 | 30+ active users who have prepared at least one real BAS | Database query showing distinct users with completed BAS |
| 6 | At least 1 BAS agent partnership with 10+ active clients | Agent testimonial + client activity logs |
| 7 | NPS > 40 from first 30 users | Survey results with methodology |
| 8 | $1,000+ MRR from paying customers | Stripe/payment dashboard showing recurring revenue |

### Metrics

| # | Condition | Verification |
|---|-----------|-------------|
| 9 | "Tax debt prevented" metric calculated and published | Methodology document + aggregate number |
| 10 | Monthly churn < 5% (measured over at least 3 months) | Cohort analysis showing retention curves |
| 11 | Activation rate > 60% (users who complete onboarding and prepare first BAS) | Funnel analytics |

### Architecture

| # | Condition | Verification |
|---|-----------|-------------|
| 12 | Independent security assessment (at minimum, automated pen test) | Assessment report from third party |
| 13 | Bus factor > 1 (at least one other person can operate the system) | Demonstration of handoff capability |
| 14 | Documented incident response plan | Written plan with roles, communication templates, escalation paths |

### Compliance

| # | Condition | Verification |
|---|-----------|-------------|
| 15 | Professional indemnity insurance ($2M+) obtained | Certificate of currency |
| 16 | Terms of Service with limitation of liability reviewed by lawyer | Signed legal opinion |
| 17 | Privacy impact assessment completed (handling tax data) | Written PIA document |
| 18 | ATO DSP framework reviewed with timeline for registration | Written plan with milestones |

---

## 8. Valuation Tier

### **Pre-Seed**

If the milestones in Section 7 were met, this company would be investable at pre-seed. Not seed.

**Why pre-seed, not seed:**
- Seed-stage companies typically have $5-15k MRR, 100+ active users, proven unit economics, and a clear growth trajectory
- At the milestone thresholds above (30 users, $1k MRR, 1 BAS agent), this is early pre-seed
- Comparable pre-seed RegTech rounds in Australia: $250-500k at $1.5-3M pre-money

**Valuation band:** $1.5M - $2.5M pre-money

The founder's $2.5-3.5M pre-money expectation is aspirational for the current stage. We would negotiate toward $2M pre-money, which values the product architecture, IP, and early traction fairly without over-capitalising a pre-revenue company.

**Deal structure preference:**
- SAFE note with valuation cap at $2.5M
- Pro-rata rights for follow-on
- Information rights (monthly updates, quarterly financials)
- Board observer seat (not board seat — too early)
- $250-400k initial investment
- Reserve $200-300k for follow-on at seed (if milestones hit)

---

## 9. Brutal Verdict

This is a technically excellent product built by a clearly capable engineer who has not yet proven any ability to sell, support, or distribute software to real humans with real money and real anxiety about their taxes. The architecture would be impressive at a 20-person company — at a solo founder with zero customers, it signals a dangerous overinvestment in building versus validating. The product has more features than some publicly traded compliance platforms, yet it has never processed a single real BAS for a single real client. The tax calculation engines implement NAT 1004 correctly, but the user would need a tax law degree to navigate the UI. The evidence pack system is cryptographically elegant and commercially irrelevant to the primary buyer (a stressed sole trader who doesn't know what Ed25519 means). The moat is narrow — no patents, no regulatory certification, no data advantage, no network effects — and a determined competitor with 10 engineers could replicate the core in under a year. The founder's reference to Plaid and Stripe comparisons suggests poor calibration, which concerns us more than any technical gap. The path to a real business exists: it runs through BAS agent partnerships, a working Xero integration, and ruthless UX simplification. But the founder has to stop building and start selling. Every day spent adding another feature to a product with zero users is a day wasted. We will watch, and we will re-engage when there are 30 real users preparing real BAS returns with real money at stake — because that is the only evidence that matters. Everything else is architecture.
