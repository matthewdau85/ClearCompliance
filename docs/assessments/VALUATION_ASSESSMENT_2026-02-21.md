# ClearCompliance — Expert Panel Valuation Assessment

> **Date:** 2026-02-21
> **Format:** Multi-expert panel assessment across 5 maturity stages
> **Panel:** RegTech VC, Accounting Industry Strategist, Technical Due Diligence Lead, M&A Advisor (SaaS), Patent Attorney, Go-To-Market Specialist

---

## What Exists Today

- 416 source files, 2,213+ passing tests, 167 HTTP endpoints, 0 known failures
- 10 Australian tax types across 5 financial year plugins (au-2021 through au-2025)
- Complete BAS preparation, lodgment, and payment pipeline
- Cryptographically signed evidence packs (Ed25519 + SHA-256 hash chains)
- 3-layer tenant isolation, immutable ledger, reconciliation-gated locking
- AI features (anomaly detection, forecasting, chatbot, NL search, smart categorisation)
- Desktop app (Electron, offline-capable), mobile app (Capacitor iOS/Android)
- JWT auth with MFA (TOTP + WebAuthn), 6 RBAC roles, 48 granular actions
- 14 connector integrations (Xero, MYOB, Big 4 banks, payroll systems, ATO)
- Event-driven outbound payment automation with trust holds and ATO routing
- ClearLearn education module (5 courses with certificates)
- Comprehensive documentation (marketing, pricing, architecture, SOC-style controls catalogue)

---

## Stage 1: Current State — Functional Prototype

### RegTech VC Perspective

**Value: $0-250K (prototype stage, pre-revenue)**

This is unusually complete for a prototype. Most seed-stage RegTech pitches have a slide deck and a demo with hard-coded data. This is a genuinely functional system with production-grade architecture — hash-chained immutable ledger, signed evidence packs, multi-tenant isolation. That is differentiated.

However, prototype value is almost entirely about the team and market opportunity, not the code. Code at this stage is a proof of capability, not an asset. No revenue, no users, no ATO DSP registration. The IP and prototype together are worth $100-250K as a contribution to a seed round, primarily because it de-risks the technical execution question.

### Technical Due Diligence Lead

**Assessment: Exceptionally strong for a single-developer prototype**

2,213+ tests with 0 failures across 99 test files is unusual for any startup, let alone a pre-revenue one. The architecture decisions are sound — integer cents arithmetic, optimistic concurrency with version checks, deterministic canonical JSON for hash reproducibility.

The audit findings (backend: 3 high, 4 medium; frontend: 4 critical, 5 high) are normal for a pre-production system and none are show-stoppers. All high-priority items are TOCTOU race conditions or missing cache invalidations — standard pre-launch hardening work.

The main risk is single-developer bus factor. The codebase is well-structured but carries the complexity of a 5-person team's output. Maintenance burden is high.

### Patent Attorney

**Assessment: File now, before any public deployment**

The evidence pack system (hash-chain + Ed25519 + canonical JSON + 7-point verification) is the only feature with meaningful patent potential. File a provisional patent before any public disclosure. Cost: AU$3-5K. The clock has not started since no public deployment exists.

---

## Stage 2: MVP Launch (3-6 Months)

**Assumes:** ATO DSP application in progress, 5-10 beta users, basic hardening fixes applied, hosted on AWS.

### Accounting Industry Strategist

**Value: $500K-1.5M**

The Australian compliance software market is dominated by Xero, MYOB, and a handful of niche BAS tools. None of them offer cryptographically signed evidence packs or hash-chained immutable ledgers. That is genuinely novel positioning.

The target market (12,000 accounting firms, 17,000 BAS agents) is well-defined but conservative — they do not switch tools easily. The key unlock is ATO DSP registration. Without it, this is a sophisticated calculator with no lodgment capability. With it, it can position as the only compliance tool that proves correctness rather than just claims it.

At MVP with 5-10 paying users, the value is primarily the validated product-market fit signal plus the IP.

### Go-To-Market Specialist

**Assessment: Strong positioning, narrow initial wedge needed**

Do not try to sell all 10 tax types and 167 endpoints to a BAS agent. Sell one thing: "We prove your PAYGW calculations are correct with a signed evidence pack the ATO can independently verify." That is the wedge.

The Business tier at $29/org (min 5 at $145/month) is reasonable for the BAS agent segment. A self-serve onboarding path that gets them to value in under 30 minutes is essential — which the Startup Wizard is designed for. The demo mode is smart for try-before-you-buy.

---

## Stage 3: Early Traction (12-18 Months)

**Assumes:** ATO DSP registered, 50-100 paying organisations, $50-150K ARR, SOC 2 Type I in progress.

### RegTech VC (Seed / Pre-Series A)

**Value: $2-5M (3-5x ARR multiple for early RegTech)**

At $100K ARR with 50+ orgs, the market has validated the product. The evidence pack differentiation is real — no competitor offers it. The multi-tenant architecture means scaling without re-architecture.

For a seed round ($1-2M raise at $5-8M pre-money), the requirements would be:

1. Net revenue retention > 100% (orgs adding more clients over time)
2. Monthly churn < 5%
3. ATO DSP registration completed or credibly in progress
4. A path to $500K ARR in 12 months

The code quality and test coverage de-risk the technical execution story significantly.

### M&A Advisor (SaaS)

**Assessment: Acqui-hire or strategic acquisition candidate**

At this stage, the most likely exit path is acquisition by a larger accounting software vendor (Xero, MYOB, Intuit) or a RegTech platform. The value breakdown:

- **Technology:** Evidence pack system, hash-chained ledger, plugin architecture — these would take an acquirer 12-18 months to build internally
- **Domain expertise:** 10 tax types correctly implemented with ATO NAT 1004 coefficients is non-trivial
- **Speed to market:** For an acquirer, buying this is faster than building it

Acqui-hire value: $1-3M. Strategic acquisition (with revenue): $3-8M at this stage.

---

## Stage 4: Growth (2-3 Years)

**Assumes:** 500+ paying organisations, $500K-1.5M ARR, SOC 2 Type II, ATO DSP registered, 3-5 person team.

### RegTech VC (Series A)

**Value: $10-25M**

RegTech SaaS companies at $1M+ ARR with strong retention trade at 10-20x ARR. The compliance space has high switching costs — once an accounting firm embeds evidence packs into their audit workflow, they do not leave easily.

The Enterprise tier ($999+/month) is where the real value unlocks. A single large accounting firm with 200 client orgs at $29/org = $5,800/month = $70K/year from one customer. Ten of those produces $700K ARR from Enterprise alone.

At Series A ($3-5M raise at $15-25M pre-money), the requirement would be a credible path to $5M ARR.

### Patent Attorney

**Assessment: Granted patent adds 15-25% valuation premium**

At growth stage, a granted patent on the evidence pack method would:

- Block competitors from replicating the exact approach in the Australian market
- Increase valuation by 15-25% in due diligence (buyers pay premium for defensible IP)
- Provide licensing revenue opportunity to accounting software vendors who want to offer evidence packs
- Strengthen the moat narrative for fundraising

Cost of full prosecution: AU$15-25K. ROI is strongly positive if the company reaches $1M+ ARR.

---

## Stage 5: Scale / Exit (4-5 Years)

**Assumes:** 2,000+ orgs, $3-5M ARR, ISO 27001, team of 10-15, APAC expansion potential.

### M&A Advisor (SaaS)

**Value: $30-75M (strategic acquisition)**

At $5M ARR with 85%+ gross margins and < 3% monthly churn, this is a premium acquisition target. Strategic buyers and rationale:

| Buyer | Rationale | Likely Multiple |
|-------|-----------|----------------|
| **Xero** | Compliance module gap — they do tax calculations but not evidence packs or hash-chained audit trails | 10-15x ARR |
| **MYOB** | Needs modernisation — multi-tenant SaaS architecture replaces their legacy stack | 10-15x ARR |
| **Intuit (QuickBooks)** | Australian market entry — ATO integration and Australian tax expertise is the buy | 12-15x ARR |
| **Private Equity** | SaaS roll-up play in accounting tech | 8-12x ARR |

The plugin architecture is particularly valuable — APAC expansion (NZ, Singapore, UK VAT) is a data configuration exercise, not a re-architecture. New jurisdiction = new plugin with jurisdiction-specific rates and thresholds. Zero code changes.

### Accounting Industry Strategist

**Assessment: Platform play emerges**

At 2,000+ orgs, the data network effect kicks in. Aggregate compliance data across hundreds of BAS agents provides market-level insights that no individual firm has. Benchmarking services ("your client's effective PAYGW rate is in the 85th percentile for their industry") become a premium feature.

The API (167 HTTP endpoints, OpenAPI 3.1) enables a partner ecosystem: payroll vendors embed ClearCompliance for compliance calculations, banking platforms use it for automated tax payments, practice management tools integrate for workflow orchestration.

---

## Summary Valuation Table

| Stage | Timeline | Revenue | Valuation Range | Key Value Driver |
|-------|----------|---------|----------------|------------------|
| **Prototype** (current) | Now | $0 | **$0-250K** | IP, technical capability proof, de-risked execution |
| **MVP Launch** | +3-6 months | $0-10K ARR | **$500K-1.5M** | ATO DSP progress, beta user validation |
| **Early Traction** | +12-18 months | $50-150K ARR | **$2-5M** | Product-market fit, retention metrics, acqui-hire value |
| **Growth** | +2-3 years | $500K-1.5M ARR | **$10-25M** | Enterprise customers, SOC 2, evidence pack patent |
| **Scale / Exit** | +4-5 years | $3-5M ARR | **$30-75M** | Strategic acquisition by Xero/MYOB/Intuit/PE |

---

## Why This Has Value

### The Core Insight

No one else is treating Australian tax compliance as a cryptographic verification problem. Every competitor does tax calculations. No one produces a portable, self-verifying evidence archive with hash-chained audit trails and Ed25519 signatures. That is the moat.

### The Architecture Insight

The system is built for the acquirer. Multi-tenant, plugin-based tax data, 167 REST endpoints, comprehensive test coverage. Any accounting software vendor looking at this sees 12-18 months of engineering they do not have to do.

### The Market Insight

Australian tax compliance is a $2B+ market with entrenched incumbents who are not innovating on auditability. The ATO is increasingly digital-first (STP Phase 2, PayTo adoption, DSP programme). A tool that produces cryptographic proof of compliance is aligned with the regulatory direction.

### The Risk

Single developer, pre-revenue, no users. Everything above assumes successful execution on go-to-market. The code is worth far less than the business it could become. The gap between "functional prototype" and "paying customers" is where most startups fail — not on technology, but on distribution.

---

## Recommended Next Steps by Priority

| Priority | Action | Impact | Cost |
|----------|--------|--------|------|
| 1 | **File provisional patent** on evidence pack system | Protects most novel IP before any disclosure | AU$3-5K |
| 2 | **Apply for ATO DSP registration** | Unlocks lodgment capability; required for credibility | AU$0 (application) |
| 3 | **Deploy to AWS** (Terraform IaC exists) | Enables beta access for accounting firms | ~$200/month |
| 4 | **Recruit 5 beta BAS agents** | Validates product-market fit; generates testimonials | Time |
| 5 | **SOC 2 Type I preparation** | 36 controls already documented; formalise for Enterprise sales | AU$15-30K |
| 6 | **Hire first engineer** | Eliminates bus factor; enables parallel development | $120-150K/year |
