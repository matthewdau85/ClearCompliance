# ClearCompliance — Routes to Market, Revenue, and Exit

**Date:** 20 February 2026
**Classification:** Founder-only strategic document
**Status:** Pre-revenue analysis based on current prototype (v1.34.0)

---

## Overview

This document maps every realistic path to monetise, grow, or sell ClearCompliance. Each option is assessed for effort, timeline, revenue potential, and probability of success given the current state: a functional prototype with zero users, zero revenue, and strong technical architecture.

---

## PART A — Routes to Market (Generate Revenue)

### 1. BAS Agent Partnership Model (B2B2C)

**How it works:** Partner with 3-5 registered BAS agents. They use ClearCompliance to prepare BAS for their SME clients. You charge per-client or per-agent-seat pricing. Each agent brings 10-50 clients organically.

| Dimension | Detail |
|-----------|--------|
| **Revenue model** | $99-199/month per agent seat, or $10-29/month per client managed |
| **Time to first dollar** | 3-6 months (find agent, pilot, convert) |
| **Effort** | Medium — requires Xero integration, GUIDED mode, agent outreach |
| **Revenue at 5 agents x 20 clients** | $6,000-$15,000/month |
| **Probability** | **60%** — most viable path based on all assessments |

**Why this is the best first move:**
- BAS agents are the buyers AND the distribution channel
- Each agent multiplies your customer base 10-50x without direct marketing
- Agents tolerate technical UX (PROFESSIONAL mode) — their clients use GUIDED mode
- Agents validate your calculations against their manual checks (free QA)
- The investor evaluation identifies this as the #1 catalyst (60% probability)

**Prerequisites:**
1. Working Xero integration (real API, not mock)
2. BAS output that matches an agent's manual calculation to the cent
3. Agent-friendly pricing page and terms of service
4. PROFESSIONAL mode UX (current UI is close)

**First steps:**
- Search ABR for BAS agents in your area
- Post in "BAS Agent Network" and "Australian Bookkeepers Network" (Facebook)
- Offer free 6-month pilot + founding pricing
- Sit with them for a day and watch their actual workflow

---

### 2. Direct-to-SME SaaS (B2C)

**How it works:** Self-service signup, freemium or free trial, convert to paid subscription. Target sole traders and micro-businesses (1-5 employees) who currently DIY their BAS or ignore compliance.

| Dimension | Detail |
|-----------|--------|
| **Revenue model** | Freemium: free tier (1 entity, basic) + $29-79/month paid |
| **Time to first dollar** | 4-8 months (build signup flow, marketing, conversion funnel) |
| **Effort** | High — requires GUIDED mode, Xero integration, content marketing, self-service onboarding |
| **Revenue at 100 users, 30% conversion** | $870-$2,370/month |
| **Probability** | **30%** — high friction, low willingness to pay, long sales cycles |

**Challenges:**
- Sole traders currently pay $0 for compliance (DIY) or $200-500/quarter to a bookkeeper
- $79/month ($948/year) is more than many bookkeepers charge
- Trust barrier is extreme — "I should trust a new app with my tax data?"
- Requires significant content marketing and SEO investment
- BAS season is quarterly — users forget about you between deadlines

**When this makes sense:** After BAS agent validation proves the product works. Agents' clients who want visibility between meetings become natural D2C converts.

---

### 3. Accounting Firm White-Label (B2B Enterprise)

**How it works:** A mid-tier accounting firm (50-200 SME clients) licenses ClearCompliance as their internal compliance tool or white-labels it under their brand. Single enterprise contract.

| Dimension | Detail |
|-----------|--------|
| **Revenue model** | $30,000-$100,000/year per firm |
| **Time to first dollar** | 6-12 months (enterprise sales cycle, customisation, security review) |
| **Effort** | Very high — SOC 2, SLAs, customisation, dedicated support |
| **Revenue at 2 firms** | $60,000-$200,000/year |
| **Probability** | **20%** — requires SOC 2, PI insurance, proven track record |

**Prerequisites:** SOC 2 Type II (or ISO 27001), PI insurance ($2M+), reference client, SLA guarantees, and bus factor > 1.

**When this makes sense:** After 6-12 months of BAS agent success and formal compliance certifications. This is a Year 2-3 play.

---

### 4. Xero App Marketplace

**How it works:** List ClearCompliance on the Xero App Marketplace (xero.com/marketplace). 800k+ AU businesses use Xero. Even 0.1% conversion = 800 users. Xero's brand trust reduces your trust barrier.

| Dimension | Detail |
|-----------|--------|
| **Revenue model** | $29-79/month per connected user |
| **Time to first dollar** | 4-6 months (build Xero integration, pass Xero App Partner review) |
| **Effort** | Medium-High — Xero certification, real API integration, listing copy |
| **Revenue at 200 users** | $5,800-$15,800/month |
| **Probability** | **40%** — requires working Xero integration and Xero's approval |

**Why this matters:** This is the highest-leverage distribution channel available. Xero's marketplace drives organic discovery. Their brand trust transfers to you. Integration eliminates the #1 adoption friction (manual data entry).

**Prerequisites:**
1. Working Xero OAuth integration with real data sync
2. Pass Xero's App Partner certification (security + UX review)
3. Compelling marketplace listing

---

### 5. Government / Public Sector Contracts

**How it works:** Target local councils, state government departments, and federal agencies that manage compliance obligations. Government procurement via Digital Marketplace or direct tender.

| Dimension | Detail |
|-----------|--------|
| **Revenue model** | $50,000-$500,000 per contract (annual) |
| **Time to first dollar** | 12-24 months (procurement cycles, security assessments) |
| **Effort** | Extreme — WCAG 2.1 AA, IRAP assessment, security clearances, escrow |
| **Revenue at 1 contract** | $50,000-$500,000/year |
| **Probability** | **10%** — extremely long sales cycles, high compliance bar |

**When this makes sense:** Year 3+ after ISO 27001, SOC 2, and established track record.

---

### 6. Birchal Crowd-Source Funding (CSF) Campaign

**How it works:** Raise $200,000-$500,000 from retail investors via Birchal's CSF platform. Uses the platform as a fundraising mechanism AND a marketing event.

| Dimension | Detail |
|-----------|--------|
| **Capital raised** | $200,000-$500,000 at $2-3M pre-money valuation |
| **Timeline** | 3-4 months to prepare, 1 month campaign |
| **Effort** | High — legal, financials, campaign copy, ASIC compliance |
| **Probability** | **45%** — Birchal RegTech campaigns have mixed track record |

**Advantages:**
- Non-dilutive awareness — every investor becomes an advocate
- Media coverage — "Aussie startup tackles $34B tax debt" is a good story
- Forces financial discipline — you must prepare a CSF Offer Document with real numbers

**Risks:**
- Minimum raise threshold — if you don't hit it, you get nothing
- Retail investors don't understand RegTech — the narrative must be about the *problem*, not the architecture
- Costs $10-20k in legal + platform fees even if successful

---

## PART B — Exit Strategies (Sell or Cash Out)

### 7. Acqui-Hire by Accounting Software Vendor

**How it works:** Xero, MYOB, Sage, or Intuit acquires ClearCompliance primarily for the engineering talent and codebase. They absorb the compliance engine into their existing platform.

| Dimension | Detail |
|-----------|--------|
| **Likely buyers** | Xero, MYOB, Sage, Intuit, Reckon |
| **Valuation range** | $500,000-$2,000,000 (acqui-hire, minimal traction) |
| **Timeline** | 6-18 months from first conversation |
| **Probability** | **25%** — requires getting noticed; no traction makes it a weak signal |

**What makes this attractive to buyers:**
- Pre-built compliance engine saves them 12-18 months of development
- Tax calculation accuracy already verified (2,202+ tests)
- Multi-year plugin architecture handles the annual tax rule changes they hate
- Evidence pack system is genuinely novel

**What makes this unattractive:**
- Zero users means no proven demand
- Solo founder = key person risk (what if you leave post-acquisition?)
- No ATO DSP registration means they still need to do the regulatory work

**How to get noticed:** Attend Xerocon. Apply to Xero's app partner program. Ship the Xero integration. Once listed in the marketplace, you're on their radar.

---

### 8. Strategic Acquisition by Mid-Tier Accounting Firm

**How it works:** A mid-tier accounting firm (Top 20-50 in Australia) acquires ClearCompliance to differentiate their service offering. They white-label it for their clients and use it internally.

| Dimension | Detail |
|-----------|--------|
| **Likely buyers** | BDO, Grant Thornton, Pitcher Partners, William Buck, HLB Mann Judd, Findex |
| **Valuation range** | $1,000,000-$5,000,000 (with some traction) |
| **Timeline** | 12-24 months |
| **Probability** | **15%** — requires proven product-market fit and 50+ active users |

**Why this could work:**
- Accounting firms are under margin pressure — automation is their response
- ClearCompliance offers a differentiation story ("our compliance system uses cryptographic proof")
- The firm provides instant distribution (their client base) and compliance credibility (their name)

---

### 9. IP Licensing / Patent Sale

**How it works:** License the patent (30 claims covering deterministic tax engine, hash-chained evidence, adaptive UX, penalty estimation) to one or more parties. Or sell the patent outright.

| Dimension | Detail |
|-----------|--------|
| **License revenue** | $50,000-$200,000/year per licensee |
| **Patent sale** | $200,000-$1,000,000 (depends on claims breadth and market interest) |
| **Timeline** | 6-18 months (after patent grant) |
| **Probability** | **10%** — software patents are hard to enforce in Australia, patent is provisional |

**Reality check:** Australian software patents are narrower than US patents. The defensive value (preventing copycats) is real. The offensive value (licensing revenue) is limited. The patent's primary value is as a credibility signal for investors and acquirers.

---

### 10. Revenue-Based Financing + Bootstrap

**How it works:** Reach $10k+ MRR through BAS agent partnerships, then take revenue-based financing (e.g., Capchase, Pipe, Clearco equivalent in AU) to accelerate growth without equity dilution.

| Dimension | Detail |
|-----------|--------|
| **Funding** | 3-6x monthly revenue as upfront capital |
| **Timeline** | 12-18 months to reach qualifying MRR |
| **Probability** | **35%** — requires consistent revenue, which requires customers |

**Why this is underrated:** No equity dilution. Forces unit economics discipline. You keep 100% ownership. If BAS agent model works and generates $10-20k MRR, revenue-based financing provides $30-120k to hire without giving up equity.

---

### 11. VC Pre-Seed / Seed Round

**How it works:** Raise $250-500k from angel investors or a pre-seed fund at $1.5-2.5M pre-money valuation.

| Dimension | Detail |
|-----------|--------|
| **Capital** | $250,000-$500,000 |
| **Dilution** | 15-25% |
| **Timeline** | 3-6 months to close (after meeting re-engagement triggers) |
| **Probability** | **20%** at current state; **50%** after 30 users + 1 BAS agent partner |

**Re-engagement trigger (from Investor Evaluation):** 30+ active users who have prepared at least one real BAS, and at least one BAS agent partnership generating referrals.

**Key investors to target:**
- Reinventure (RegTech focus, CBA-backed)
- Square Peg (enterprise SaaS)
- AirTree (AU early-stage)
- Artesian (fintech, gov connections)
- NAB Ventures (banking + compliance alignment)

---

### 12. Full Sale / Exit to International Player

**How it works:** An international tax/compliance platform (Avalara, Vertex, Thomson Reuters, Wolters Kluwer) acquires ClearCompliance to enter the Australian market.

| Dimension | Detail |
|-----------|--------|
| **Valuation range** | $3,000,000-$20,000,000 (with traction + ATO DSP) |
| **Timeline** | 3-5 years |
| **Probability** | **10%** — requires significant traction and regulatory standing |

**What makes AU market attractive to international players:**
- Australian tax system is complex enough to justify specialised tooling
- Mandatory STP and GST reporting creates a captive market
- Few credible compliance automation vendors exist (fragmented, legacy)
- Entry point to APAC — NZ, Singapore share similar structures

---

## PART C — Recommended Sequence

Based on all assessments, the optimal path is:

```
Month 1-3:   BAS Agent Pilot (Option 1)
             ├── Find 2-3 BAS agents
             ├── Ship Xero integration
             └── Validate calculations against manual

Month 3-6:   Xero Marketplace (Option 4)
             ├── Pass App Partner certification
             ├── List on marketplace
             └── Reach 30-50 users

Month 4-6:   Birchal CSF Campaign (Option 6)
             ├── Use "30 users + BAS agent partner" as proof
             ├── Raise $300-500k
             └── Hire customer success + domain expert

Month 6-12:  Scale BAS Agent Model (Option 1 at scale)
             ├── 10+ agents, 200+ clients
             ├── $15-30k MRR
             └── Begin DSP registration

Month 12-18: Decision Point
             ├── If working → Revenue-based financing (Option 10)
             │                or VC Seed (Option 11)
             ├── If plateaued → White-label deal (Option 3)
             │                  or Strategic acquisition (Option 8)
             └── If failing → IP sale (Option 9)
                              or Acqui-hire (Option 7)
```

---

## PART D — Valuation Benchmarks

| Stage | Revenue | Users | Likely Valuation | Basis |
|-------|---------|-------|-----------------|-------|
| **Now** (prototype) | $0 | 0 | $500k-$1.5M | IP + architecture + TAM potential |
| **Pre-seed ready** | $1k MRR | 30+ | $1.5M-$2.5M | Standard AU pre-seed RegTech |
| **Seed ready** | $10-15k MRR | 200+ | $3M-$6M | Revenue multiple + growth rate |
| **Series A ready** | $50-100k MRR | 1,000+ | $10M-$25M | Requires DSP, SOC 2, team of 10+ |
| **Acquisition target** | $200k+ MRR | 2,000+ | $15M-$40M | Strategic premium for compliance IP |

**Current realistic valuation:** $500k-$1.5M based on IP, architecture, and market positioning. Would increase to $1.5-2.5M with 30 users and one BAS agent partner (the investor evaluation's re-engagement threshold).

---

## PART E — What You Can Do This Week

| Action | Cost | Time | Impact |
|--------|------|------|--------|
| Search ABR for local BAS agents | $0 | 2 hours | Identify 10 potential pilot partners |
| Post in BAS Agent Network (Facebook) | $0 | 30 min | Gauge interest, find early adopters |
| Start Xero OAuth integration | $0 | 2-3 weeks | Unlock the #1 adoption blocker |
| Register for ABR web services GUID | $0 | 1 hour | Enable ABN verification in wizard |
| Get PI insurance quotes | $0 | 1 hour | Know the actual cost (estimate: $5-15k/year) |
| Draft 1-page pitch for BAS agents | $0 | 2 hours | "What's in it for them" document |
| Apply for Xero App Partner program | $0 | 1 hour | Start the 3-month certification process |
| Register for R&D Tax Incentive | $0 | 2 hours | 43.5% refundable offset on eligible spend |

---

*Document prepared: 20 February 2026 | ClearCompliance v1.34.0 | Pre-revenue*
