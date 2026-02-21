# Independent Multi-Disciplinary Review Board Assessment

**Subject:** ClearCompliance / APGMS
**Date:** 15 February 2026 (updated 20 February 2026)
**Classification:** Candid, adversarial review

**Panel Roles:**
- Fintech CTO
- RegTech Compliance Auditor
- Government Systems Procurement Assessor
- Startup CFO
- SaaS Scaling Operator

---

## Status Update (20 February 2026)

Since original assessment, the following changes affect claim verdicts:

| Claim | Original Verdict | Change |
|-------|-----------------|--------|
| Claim 5 (ATO evaluation criteria) | Partially Correct — missing SBR, privacy, BCP | **No change.** SBR, privacy compliance, and BCP remain unimplemented. The founder has documented an ATO DSP approach timeline (see `docs/specs/BAS_WORKFLOW_ENHANCEMENT.md` appendix) but has not yet engaged with the ATO Developer Portal. |
| Claim 6 (Solo founder vs team for regulator trust) | Incorrect | **No change.** Bus factor remains 1. However, the founder has produced extensive operational documentation (32 route files, ~190 endpoints, 290+ source files, 2,211 tests) which partially mitigates handoff risk. Still insufficient for regulator confidence. |
| Claim 8 (Architecture substitutes for team size) | Correct | **Strengthened.** Additional evidence: 8-step onboarding wizard with ABN validation, mobile app distribution, desktop app with embedded PostgreSQL, JWT auth system, and GUIDED/PROFESSIONAL UX mode design demonstrate architectural maturity that reduces operational overhead. Verdict confidence increased from 75% to 80%. |
| Section 4 — Hidden Requirements | 11 items missing | **3 partially addressed.** Terms of Service page now exists (wizard step 6 with consent tracking). Privacy Policy referenced in terms step. Data Sovereignty addressed in AWS architecture (ap-southeast-2). Remaining 8 items still unaddressed: PI insurance, cyber liability, TPB registration, pentest, WCAG, SLAs, DR/RTO/RPO, escrow. |
| Section 5 — Staffing: Scenario A (100 customers) | 3.5 FTE minimum | **No change.** Valid assessment. |
| Section 6 — Founder risk: "demo mode confidence" | Overestimate risk | **Partially addressed.** Demo mode now includes 139 mocked API methods with mutation persistence, realistic data flow, and connector sync simulation. BAS workflow spec includes Coastline Café dataset (48 transactions, $820K turnover, 8 employees) for credible demos. Demo vs Production gap documented in `docs/assessments/MOCK_VS_PRODUCTION.md`. |
| Cost Reality Audit | $450-600k realistic lean range | **No change.** Valid assessment. Insurance, legal, and compliance costs remain unbudgeted. |

---

## SECTION 1 — Claim Validation Table

### Claim 1: A launch-capable team can be ~4 FTE using fractional roles.

**Verdict:** Partially Correct

**Why:** 4 FTE can build and ship. 4 FTE cannot safely *operate* a compliance-grade financial platform handling real tax data. Building and operating are fundamentally different activities. A tax compliance platform that miscalculates withholding or loses data creates direct financial harm and legal liability. You need at minimum one person whose sole job is not writing code — someone handling support, compliance documentation, and customer communication. At 4 FTE with fractional roles, everyone is coding, and nobody is watching the system in production.

**Evidence:** Xero launched with ~15 staff. MYOB's cloud transition team was 40+. Even micro-SaaS fintech products like Rounded (AU freelancer tax) had 5-6 at launch. The 4 FTE claim is plausible only if "launch" means "private beta with 5-10 friendly users who accept risk."

**Confidence:** 65% — achievable for beta, not for commercial launch

---

### Claim 2: Trust-ready credibility requires ~7 FTE.

**Verdict:** Correct

**Why:** 7 FTE is actually the right ballpark for a credible compliance vendor. This would cover: technical lead, 2 developers, 1 QA/compliance, 1 customer success, 1 operations/security, 1 business/sales. The ATO and enterprise customers need to see that there are humans behind the system who can answer questions, maintain it, and respond to incidents. 7 is lean but defensible.

**Evidence:** Australian RegTech vendors like Red Marker, Arctic Intelligence, and Frankie Financial all operated in the 6-12 FTE range during their credibility-building phase. The TPB (Tax Practitioners Board) expects demonstrable organisational capacity.

**Confidence:** 80%

---

### Claim 3: Annual lean cost approx $350k-$550k.

**Verdict:** Partially Correct — lower bound is unrealistic

**Why:** $350k for 4 FTE in Australia is $87.5k per person all-in. That is below market for anyone competent enough to build a compliance-grade financial system. A senior developer in Australia costs $130-180k salary, plus super (12%), plus payroll tax, plus equipment. Even using offshore contractors, you need at least one senior AU-based person for compliance credibility. The $550k upper bound is more realistic for a mix of 1-2 AU-based and 2-3 offshore/contractor roles.

**Evidence:** Hays 2025 AU salary guide: Senior Software Engineer $130-170k. DevOps/Platform: $140-180k. Super adds 12%. Payroll tax adds ~5% above threshold. Workers comp insurance. Equipment. SaaS tooling (GitHub, CI, monitoring, error tracking) runs $500-2k/month alone. AWS/infrastructure for a compliance platform: $1-3k/month minimum.

**Confidence:** 55% — $450k-$600k is the realistic lean range

---

### Claim 4: Institutional credibility cost approx $900k-$1.3M.

**Verdict:** Correct

**Why:** 7 FTE at Australian market rates with proper infrastructure, insurance, legal, and compliance costs lands squarely in this range. This is well-calibrated.

**Evidence:** 7 FTE average $120k salary = $840k. Add super (12%) = $940k. Add payroll tax, insurance, infrastructure, legal, accounting, office/tools: $1.0-1.2M. The range accounts for salary mix (senior vs junior, onshore vs offshore).

**Confidence:** 85%

---

### Claim 5: The ATO primarily evaluates determinism, auditability, correctness, governance maturity, and incident readiness.

**Verdict:** Partially Correct — missing critical items

**Why:** The ATO's DSP (Digital Service Provider) evaluation framework cares about all five listed items, but the claim omits several factors the ATO weights equally or higher: (a) **data sovereignty** — where is the data stored, (b) **SBR conformance** — Standard Business Reporting XML schema compliance, (c) **operational security** — ISO 27001 or equivalent, (d) **change management** — how updates are tested and deployed, (e) **client consent and data handling** — privacy act compliance, (f) **business continuity** — what happens if the vendor disappears. The ATO also evaluates through their **DSP operational framework**, which includes annual attestation, not just technical review.

**Evidence:** ATO DSP Operational Framework (publicly available). SBR SDK conformance testing. Privacy Act 1988 (Cth) requirements for tax agents. ATO's "Managing tax agent digital services" guidance notes.

**Confidence:** 60% — the listed items are necessary but not sufficient

---

### Claim 6: A single disciplined founder with strong process can outperform a large unstructured team in regulator trust.

**Verdict:** Incorrect

**Why:** This is a comforting narrative but it is false for regulated financial services. Regulators do not evaluate "discipline." They evaluate **organisational capacity**, **business continuity**, and **key person risk**. A single founder is the definition of key person risk. If that person is hit by a bus, the entire compliance infrastructure for every client disappears. No regulator will accept this. The ATO, ASIC, and TPB all explicitly assess vendor stability and continuity. A well-documented solo operation is still a solo operation. The documentation doesn't fix the bus factor.

**Evidence:** APRA CPS 234 (information security) requires demonstrable organisational resilience. While ClearCompliance isn't APRA-regulated, enterprise clients and accountancy firms apply similar standards. The TPB's fit and proper person test includes organisational capacity. Every government procurement framework (SISA, DTA marketplace) requires business continuity plans that a solo founder cannot credibly provide.

**Confidence:** 90% — this claim is dangerous self-reassurance

---

### Claim 7: Overhiring early is the main startup failure risk.

**Verdict:** Partially Correct

**Why:** Overhiring is *a* significant startup failure risk, but calling it *the main* risk is selection bias. For a compliance-grade tax platform, the top failure risks in order are: (1) building something nobody wants (market risk), (2) compliance/legal incident before achieving scale (regulatory risk), (3) running out of money (cash flow risk), (4) inability to achieve ATO DSP certification (technical barrier), (5) overhiring. Overhiring is real but it ranks behind product-market fit and regulatory exposure for this specific product category.

**Evidence:** CB Insights top startup failure reasons: no market need (42%), ran out of cash (29%), wrong team (23%). Overhiring is a subset of "ran out of cash" but not the primary driver. In regulated fintech specifically, regulatory barriers and compliance costs are outsized risks.

**Confidence:** 50%

---

### Claim 8: Architecture maturity can partially substitute for team size early.

**Verdict:** Correct

**Why:** A well-architected system with immutable audit trails, deterministic calculations, automated testing, and comprehensive documentation genuinely reduces the operational team needed. If the system is provably correct (reproducible outputs, hash-chained audit logs, signed evidence packs), you need fewer humans watching it. This is the core value proposition of engineering-first approaches. The keyword is "partially" — it buys time, not permanent exemption.

**Evidence:** The codebase demonstrates this: 2,211+ automated tests, Prisma middleware-enforced immutability, database triggers, tenant isolation via AsyncLocalStorage. These architectural decisions genuinely reduce operational risk compared to a system that depends on human vigilance.

**Confidence:** 75%

---

### Claim 9: Credibility infrastructure matters more than staff count.

**Verdict:** Partially Correct

**Why:** Credibility infrastructure (certifications, compliance documentation, audit reports, insurance, legal structure) matters enormously. But it doesn't matter *more* than staff count — they are complementary. A solo founder with ISO 27001 certification is more credible than one without it, but still less credible than a 5-person team without it. The market evaluates both simultaneously. Enterprise procurement evaluates vendor financial stability (headcount is a proxy), reference clients (requires support staff), and response capability (requires humans).

**Evidence:** Government procurement panels (DTA, state gov marketplaces) require minimum revenue thresholds, insurance levels, and reference clients. These are easier to achieve with more people. ISO 27001 certification itself requires defined roles and responsibilities — auditors will question a single-person ISMS.

**Confidence:** 55%

---

### Claim 10: Scaling hiring should only occur after traction.

**Verdict:** Correct

**Why:** This is standard lean startup practice and it is correct for this domain. Hiring ahead of revenue in a compliance startup creates cash burn without the feedback loops needed to know what roles actually matter. The only caveat is that "traction" in compliance software is not just revenue — it includes regulatory engagement, pilot programs, and formal expressions of interest from accounting firms. Waiting for pure revenue traction before hiring support staff could mean your first paying customers get poor service, killing word-of-mouth in a referral-driven market.

**Evidence:** Standard practice in AU SaaS. Employment Hero, Deputy, and SafetyCulture all hired after initial traction. The caution is that compliance software has longer sales cycles than typical SaaS, so "traction" may take 12-18 months.

**Confidence:** 80%

---

## SECTION 2 — Cost Reality Audit

### Salary and Team Costs (Australian Market, 2026)

| Role | AU Market Rate (Total Cost) | Offshore/Contract Rate | Plan Likely Assumes |
|------|-----------------------------|------------------------|---------------------|
| Senior Full-Stack Dev | $150-200k + 12% super = $168-224k | $80-120k (contract) | $90-110k |
| DevOps / Platform | $140-180k + super = $157-202k | $70-100k | $80-100k |
| QA / Test Engineer | $110-140k + super = $123-157k | $50-80k | Not budgeted |
| Customer Success | $80-110k + super = $90-123k | N/A (must be AU-based) | Not budgeted |
| Compliance / Legal | $120-160k + super = $134-179k | N/A (must be AU-based) | Not budgeted |
| Founder (opportunity cost) | $0 cash but $150-250k forgone | N/A | $0 |

### Underestimates

| Item | Actual Cost | Impact |
|------|-------------|--------|
| **Professional indemnity insurance** | $5-20k/year (compliance software) | Cannot operate without it; clients will demand it |
| **Cyber liability insurance** | $3-10k/year | Required for enterprise clients |
| **Legal — terms of service, privacy policy, DSP agreements** | $15-40k (initial), $5-10k/year ongoing | Non-negotiable for financial software |
| **Accounting and tax compliance (own business)** | $5-15k/year | Ironic if a tax compliance vendor doesn't have clean books |
| **SOC 2 or ISO 27001 audit** | $20-50k (initial), $10-20k/year | Enterprise gate; accounting firms will ask |
| **ATO DSP registration and SBR conformance testing** | $10-30k in developer time + fees | Barrier to entry for real ATO integration |
| **Domain, SSL, email, business registration** | $2-5k/year | Trivial but real |
| **Infrastructure (AWS/cloud)** | $12-36k/year at scale | $1-3k/month is minimum for compliant hosting |
| **Founder salary (even deferred)** | $0 budgeted, $150k+ real | Founder burnout is a cost |
| **Error and omissions reserve** | Unbudgeted | One miscalculation affecting 50 clients = financial exposure |

### Overestimates

| Item | Observation |
|------|-------------|
| **None identified** | The plan's cost estimates are already aggressive-low. There are no overestimates. |

### Missing Costs (Total)

Estimated **$80-170k/year** in costs not accounted for. This pushes the lean budget from $350-550k to **$430-720k** and the institutional budget from $900k-1.3M to **$980k-1.47M**.

---

## SECTION 3 — Regulator Expectations Audit

### What Actually Matters Most to the ATO

Ranked by weight in DSP evaluation:

1. **SBR Conformance** — Can you generate valid Standard Business Reporting XML? This is a hard technical gate. Without it, you cannot lodge BAS electronically. Currently: **not implemented.**
2. **Data Correctness** — Do your tax calculations match ATO's own calculations to the cent? This is tested via conformance test packs. Currently: **implemented for PAYGW (NAT 1004), partially for GST.**
3. **Data Security and Privacy** — How is taxpayer data stored, encrypted, transmitted? Privacy Act compliance. Notifiable Data Breaches scheme. Currently: **strong architecture, no formal certification.**
4. **Business Continuity** — What happens if you go down? What is the recovery plan? What if you cease trading? Currently: **no formal BCP documented.**
5. **Operational Governance** — Change management, incident response, release management. Currently: **exists informally in code, not documented as formal processes.**
6. **Client Consent** — How do you obtain and manage consent for accessing tax data? Currently: **not addressed.**

### What Was Overstated

- **"Determinism"** — The ATO does not use this word. They care about **reproducibility** and **correctness**. Deterministic architecture is a means to correctness, not an evaluation criterion itself.
- **"Architecture maturity"** — The ATO does not evaluate your code architecture. They evaluate outputs, processes, and controls. A beautifully architected system that produces wrong BAS figures fails. A messy system that produces correct figures and has proper controls passes.

### What Was Missing

- **SBR (Standard Business Reporting)** — The entire SBR/XBRL integration layer. This is the actual technical interface with the ATO. Without it, "BAS preparation" is a spreadsheet, not a compliance tool.
- **Client authorisation** — Linking to a client's ATO record requires their authorisation via myGov or agent linking. This workflow is non-trivial.
- **Tax Agent registration** — If the platform acts on behalf of taxpayers, the operating entity may need to be a registered tax agent or operate under one. TPB oversight applies.
- **Notifiable Data Breaches** — Mandatory under Privacy Act for organisations with >$3M revenue or handling tax file numbers.

### What Regulators Actually Reject Vendors For

1. **Incorrect calculations** — producing wrong tax amounts
2. **Security breaches** — data leaks of taxpayer information
3. **Non-conformant SBR submissions** — malformed XML rejected by ATO gateway
4. **Failure to maintain DSP attestation** — missing annual re-certification
5. **Inadequate incident response** — not having a documented, tested plan
6. **Key person dependency** — no continuity if the primary operator is unavailable

---

## SECTION 4 — Hidden Requirements Not Mentioned

| Requirement | Status |
|-------------|--------|
| **Professional Indemnity Insurance** | Not mentioned |
| **Cyber Liability Insurance** | Not mentioned |
| **Tax Agent Registration (TPB)** | Not mentioned |
| **Privacy Act Compliance** | Not mentioned |
| **Data Sovereignty** | Not mentioned |
| **Support SLAs** | Not mentioned |
| **Disaster Recovery / RTO / RPO** | Not mentioned |
| **Penetration Testing** | Not mentioned |
| **Accessibility (WCAG)** | Not mentioned |
| **Terms of Service / Limitation of Liability** | Not mentioned |
| **Escrow** | Not mentioned |

**Impact if ignored:**

- **Professional Indemnity Insurance** — Cannot sign enterprise contracts. Accounting firms will require evidence of PI cover ($1-5M minimum). Operating without it creates personal financial exposure for the founder.
- **Cyber Liability Insurance** — Required by most enterprise clients and government contracts. Covers breach notification costs, forensic investigation, legal defence.
- **Tax Agent Registration (TPB)** — If the platform files BAS or provides tax advice on behalf of clients, the operating entity needs TPB registration or a formal arrangement with a registered agent. Penalty: up to $52,500 per offence.
- **Privacy Act Compliance** — Handling TFNs triggers specific obligations under Tax File Number Guidelines. Notifiable Data Breaches scheme applies. Penalty: up to $50M for serious/repeated breaches.
- **Data Sovereignty** — Australian tax data stored offshore is a red flag for enterprise clients and regulators. AWS Sydney region is fine, but this needs to be explicitly guaranteed in contracts.
- **Support SLAs** — Enterprise clients and accounting firms expect defined response times. A solo founder cannot provide 24/7 support or guaranteed 4-hour response. This limits the addressable market.
- **Disaster Recovery / RTO / RPO** — A compliance platform needs documented Recovery Time Objective and Recovery Point Objective. "We use PostgreSQL backups" is not a DR plan.
- **Penetration Testing** — Enterprise clients and SOC 2 require annual penetration testing by an independent party. Cost: $10-30k/year.
- **Accessibility (WCAG)** — Government contracts require WCAG 2.1 AA compliance. This is a hard gate for public sector procurement.
- **Terms of Service / Limitation of Liability** — The platform calculates tax. If it calculates wrong, who is liable? Without proper ToS and limitation clauses, the founder is personally exposed for every client's tax debt.
- **Escrow** — Enterprise clients may require source code escrow in case the vendor ceases trading. Cost: $2-5k/year.

---

## SECTION 5 — Staffing Reality Stress Test

### Scenario A — First 100 Customers (Sole Traders / Small SMEs)

| Role | Count | Why |
|------|-------|-----|
| Founder/CTO | 1 | Architecture, development, operations, everything |
| Full-stack developer | 1 | Feature development, bug fixes, maintenance |
| Customer support / success | 1 | Onboarding, support tickets, documentation |
| Part-time bookkeeper/accountant | 0.5 | Validate that the platform's outputs are actually correct |

**Minimum: 3.5 FTE**

**Critical risk:** A single miscalculation bug that affects 100 clients' BAS lodgments. Who detects it? Who communicates it? Who fixes it?

---

### Scenario B — First Enterprise Client (Accounting Firm, 50+ SME Clients)

| Role | Count | Why |
|------|-------|-----|
| Founder/CTO | 1 | Technical lead, architecture decisions |
| Senior developer | 1 | Feature development, integrations |
| Developer | 1 | Maintenance, bug fixes, client-specific customisation |
| DevOps / SRE | 0.5 | Uptime guarantees, monitoring, incident response |
| Customer success manager | 1 | Enterprise relationship, onboarding, training, QBR |
| Compliance / QA | 1 | SOC 2 preparation, calculation validation, testing |
| Support | 0.5 | Tier 1 support for the firm's staff |

**Minimum: 6 FTE**

---

### Scenario C — Regulator Interest (ATO Invites You to DSP Program)

| Role | Count | Why |
|------|-------|-----|
| Founder/CTO | 1 | Technical lead, ATO liaison |
| Senior developer | 1 | SBR integration, conformance testing |
| Developer | 1 | Platform maintenance during integration project |
| Security / compliance officer | 1 | ISMS documentation, controls evidence, audit preparation |
| QA engineer | 1 | Conformance test pack execution, regression testing |
| Operations / support | 1 | Production operations, incident response |
| Legal / regulatory advisor | 0.5 | TPB implications, contract review, privacy compliance |

**Minimum: 6.5 FTE**

---

## SECTION 6 — Founder Risk Analysis

### Where a Technical Founder Will Underestimate Effort

1. **Customer support burden** — Tax software generates 5-10x more support queries than typical SaaS because users are anxious about getting numbers wrong. Budget 30-40% of one FTE purely for support even at 50 customers.

2. **Sales cycle length** — Accountants and SMEs change tax software reluctantly. The sales cycle is 3-9 months, not 30-day free trial to paid conversion.

3. **Compliance documentation** — SOC 2, ISO 27001, privacy impact assessments, and incident response plans require extensive documentation that has nothing to do with code.

4. **Accounting domain expertise** — Being able to implement the NAT 1004 formula is not the same as understanding how a BAS accountant actually works. Edge cases in tax law will surface as bug reports that require accounting expertise to resolve.

5. **Integration maintenance** — Maintaining 10+ third-party integrations is a continuous tax on development time that compounds over time. Budget 20-30% of developer time purely for integration maintenance.

### Where a Technical Founder Will Overestimate Readiness

1. **"The system works" does not equal "The system is ready"** — 2,211+ passing tests is impressive engineering. Market readiness requires: pricing page, terms of service, privacy policy, customer onboarding, documentation for non-developers, support channel, and accountant-friendly exports.

2. **Demo mode confidence** — A demo with mock data always works. The first real customer with messy data (partial periods, mixed GST supplies, mid-year employee starts) will expose assumptions baked into the demo data.

3. **Security posture** — The code is secure. The organisation is not yet assessed. Security posture includes vulnerability disclosure policy, penetration test results, incident response plan, and breach notification process.

### Where a Technical Founder Will Misjudge Market Expectations

1. **Accountants don't care about architecture** — "Immutable ledger with hash-chained audit trails" means nothing to a BAS agent. They care about: "Does it match my manual calculation?"

2. **Price sensitivity** — Sole traders currently pay $0 or $50-150/month to a bookkeeper. The real money is in accounting firms (B2B2C), not direct-to-SME.

3. **Trust takes time** — In financial services, trust is earned over years, not demonstrated through features.

---

## SECTION 7 — True Minimum Viable Team

| Role | FTE | Non-Negotiable Because |
|------|-----|------------------------|
| **Founder / CTO** | 1.0 | Technical leadership, architecture, regulatory engagement |
| **Full-Stack Developer** | 1.0 | Bus factor of 1 is unacceptable for financial software |
| **Customer Support / Success** | 0.5 | Tax software users require responsive, knowledgeable support |
| **Accounting / Domain Expert** | 0.3 | Validates calculations against real-world scenarios |
| **Legal / Compliance** | 0.2 | ToS, privacy, TPB compliance, contracts |

**True minimum: 3.0 FTE** — This is a survival configuration, not a credibility configuration.

---

## SECTION 8 — Probability Model

| Metric | Probability | Reasoning |
|--------|-------------|-----------|
| Plan is financially realistic | 40% | $350k lower bound unrealistic with insurance, legal, infrastructure. $550k achievable only with $0 founder salary and offshore contractors. |
| Team assumptions hold | 35% | 4 FTE can build. 4 FTE cannot build + operate + support + sell simultaneously. By month 9, context-switching overwhelms the team. |
| Regulator expectations are accurate | 45% | Listed expectations are real but incomplete. SBR conformance, privacy compliance, business continuity, and TPB registration are missing. |
| Timeline is achievable | 50% | Architecture is mature. "Ship a working product" is near. "Achieve paying customers and regulatory credibility" adds 12-18 months. |

---

## SECTION 9 — Strategic Verdict

### B — Mostly realistic but needs adjustment

The core technical execution is strong. The adjustments needed are:

1. **Budget realism** — Add $80-170k/year for insurance, legal, compliance. Lean budget is $450-650k, not $350-550k.
2. **Team composition** — First non-founder hire should be customer-facing with accounting domain knowledge, not another developer.
3. **Regulatory preparation** — Read the ATO DSP Operational Framework. Begin SBR integration design. Get professional indemnity insurance.
4. **Market positioning** — Target accounting firms (B2B2C), not sole traders (B2C).
5. **Bus factor** — Business operations and compliance processes need to be documented and transferable.

---

## Reality Summary

If this founder executes this plan exactly as described, the following will happen: The product will ship and it will work technically. The first 10-20 customers will be acquired through personal network and direct outreach. Within 3-6 months, the founder will discover that customer support consumes 30-40% of their time, that accounting firms want SOC 2 reports and PI insurance before signing, and that the ATO DSP program requires SBR conformance and formal business continuity plans that do not yet exist. The $350k budget will run out in 8-10 months instead of 12 because insurance, legal, and infrastructure costs were underbudgeted. The founder will face a choice between raising capital (dilution), taking on consulting work (distraction), or cutting corners on compliance infrastructure (risk). The product itself will not be the problem — it is well-built. The business around the product will be the constraint. With the adjustments outlined above — realistic budgeting, a domain-expert hire, insurance, and an accounting-firm-first go-to-market — the plan has a genuine path to viability. Without them, it will stall at 20-30 customers as the founder burns out trying to be developer, support agent, sales rep, compliance officer, and CEO simultaneously.
