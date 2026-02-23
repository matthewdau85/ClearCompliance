# Financial Model — ClearCompliance

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** New document

**Document ID:** FM-001
**Version:** 1.0
**Classification:** Commercial-in-Confidence
**Owner:** Founder / CEO
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document provides the financial model template for ClearCompliance Pty Ltd. It covers revenue projections, cost structure, unit economics, funding requirements, and scenario analysis. This model supports investor communications (PD-001), CSF offer documents, and board/advisory reporting.

**Related documents:**
- Pitch Deck (PD-001) — references financial projections
- Use of Funds Template (CSF data room) — allocation of raised capital
- Insurance Coverage Summary (INS-001) — cost inputs
- Quarterly Investor Update Template — financial summary reporting

---

## 2. Revenue Model

### 2.1 Pricing Tiers

| Tier | Monthly Price | Annual Price | Target Segment |
|------|-------------|-------------|----------------|
| **Starter** | $0 | $0 | Solo traders, evaluation |
| **Professional** | $49/org/month | $470/org/year | SMEs with employees |
| **Business** | $29/org/month (min 5 orgs) | $278/org/year | BAS agents, small firms |
| **Enterprise** | $999+/month | Custom | Large accounting firms |

### 2.2 Revenue Projections — Base Case

| Metric | Year 1 | Year 2 | Year 3 |
|--------|--------|--------|--------|
| **Starter (free) orgs** | [INPUT REQUIRED: projected free org count, e.g. 500] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Professional orgs** | [INPUT REQUIRED: projected paying SME count, e.g. 100] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Business tier orgs** | [INPUT REQUIRED: projected agent-managed org count, e.g. 250] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Enterprise accounts** | [INPUT REQUIRED: projected enterprise accounts, e.g. 2] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **MRR (end of year)** | [INPUT REQUIRED: calculated from above] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **ARR (end of year)** | [INPUT REQUIRED: MRR x 12] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Revenue (annual)** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Revenue growth rate** | — | [INPUT REQUIRED: e.g. 150%] | [INPUT REQUIRED: e.g. 100%] |

### 2.3 Revenue Projections — Upside Case

| Metric | Year 1 | Year 2 | Year 3 |
|--------|--------|--------|--------|
| **Professional orgs** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Business tier orgs** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Enterprise accounts** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **ARR (end of year)** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |

### 2.4 Revenue Projections — Downside Case

| Metric | Year 1 | Year 2 | Year 3 |
|--------|--------|--------|--------|
| **Professional orgs** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Business tier orgs** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Enterprise accounts** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **ARR (end of year)** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |

---

## 3. Cost Structure

### 3.1 Fixed Monthly Costs

| Category | Monthly Cost | Annual Cost | Notes |
|----------|-------------|------------|-------|
| **Cloud infrastructure (AWS)** | [INPUT REQUIRED: e.g. $500] | [INPUT REQUIRED] | ECS Fargate, RDS, S3, CloudFront — scales with usage |
| **Domain and DNS** | [INPUT REQUIRED: e.g. $20] | [INPUT REQUIRED] | Route 53, domain registrations |
| **Email and comms** | [INPUT REQUIRED: e.g. $50] | [INPUT REQUIRED] | Transactional email, support tools |
| **Software and tools** | [INPUT REQUIRED: e.g. $200] | [INPUT REQUIRED] | GitHub, Sentry, analytics, CI/CD |
| **Anthropic API** | [INPUT REQUIRED: e.g. $100] | [INPUT REQUIRED] | AI features — scales with usage |
| **Insurance** | [INPUT REQUIRED: monthly premium] | [INPUT REQUIRED] | PI, cyber, D&O, public liability (see INS-001) |
| **Legal retainer** | [INPUT REQUIRED] | [INPUT REQUIRED] | Ongoing legal advice, contract review |
| **Accounting** | [INPUT REQUIRED] | [INPUT REQUIRED] | Bookkeeping, BAS preparation, tax returns |
| **Office / co-working** | [INPUT REQUIRED: e.g. $0 if remote] | [INPUT REQUIRED] | |
| **Other fixed** | [INPUT REQUIRED] | [INPUT REQUIRED] | Describe any other fixed costs |
| **Total fixed** | **[CALCULATED]** | **[CALCULATED]** | |

### 3.2 Personnel Costs

| Role | Start Month | Monthly Cost (incl. super) | Annual Cost | Notes |
|------|------------|---------------------------|------------|-------|
| **Founder** | Month 0 | [INPUT REQUIRED: founder salary or draw] | [INPUT REQUIRED] | [INPUT REQUIRED: full-time or part-time; any deferred salary arrangement] |
| **Senior Engineer** | [INPUT REQUIRED: hire month] | [INPUT REQUIRED: e.g. $12,000] | [INPUT REQUIRED] | First engineering hire |
| **Head of Sales / BD** | [INPUT REQUIRED: hire month] | [INPUT REQUIRED: e.g. $10,000] | [INPUT REQUIRED] | Base + commission structure |
| **DevOps / SRE** | [INPUT REQUIRED: hire month] | [INPUT REQUIRED] | [INPUT REQUIRED] | |
| **Customer Success** | [INPUT REQUIRED: hire month] | [INPUT REQUIRED] | [INPUT REQUIRED] | |
| **Compliance Officer** | [INPUT REQUIRED: hire month] | [INPUT REQUIRED] | [INPUT REQUIRED] | |
| **Marketing Manager** | [INPUT REQUIRED: hire month] | [INPUT REQUIRED] | [INPUT REQUIRED] | |
| **Total personnel** | — | **[CALCULATED per month]** | **[CALCULATED]** | Increases as hires made |

### 3.3 One-Off Costs

| Item | Cost | Timing | Notes |
|------|------|--------|-------|
| **SOC 2 Type I audit** | [INPUT REQUIRED: e.g. $25,000-$50,000] | [INPUT REQUIRED: e.g. Q2 2026] | First-year certification |
| **Penetration testing** | [INPUT REQUIRED: e.g. $10,000-$20,000] | [INPUT REQUIRED] | Annual requirement |
| **ATO DSP registration** | [INPUT REQUIRED: e.g. $5,000] | [INPUT REQUIRED] | Application and conformance testing |
| **Xero App Partner** | [INPUT REQUIRED] | [INPUT REQUIRED] | Certification and listing costs |
| **MYOB marketplace** | [INPUT REQUIRED] | [INPUT REQUIRED] | Listing and integration costs |
| **Legal (incorporation, IP)** | [INPUT REQUIRED] | [INPUT REQUIRED] | Company setup, trademark, patents |
| **CSF offer costs** | [INPUT REQUIRED] | [INPUT REQUIRED] | Platform fees, legal review, offer document preparation |
| **Total one-off** | **[CALCULATED]** | — | |

---

## 4. Unit Economics

### 4.1 Key Metrics

| Metric | Target | Calculation | Current Estimate |
|--------|--------|-------------|-----------------|
| **Customer Acquisition Cost (CAC)** | < $200 | Total sales + marketing spend / new paying orgs acquired | [INPUT REQUIRED] |
| **Lifetime Value (LTV)** | > $600 | ARPU / monthly churn rate | [INPUT REQUIRED] |
| **LTV:CAC ratio** | > 3:1 | LTV / CAC | [INPUT REQUIRED] |
| **Payback period** | < 12 months | CAC / monthly ARPU | [INPUT REQUIRED] |
| **Monthly churn rate** | < 3% | Churned orgs / total orgs at start of month | [INPUT REQUIRED: estimate based on comparable SaaS] |
| **Net revenue retention (NRR)** | > 110% | (Starting MRR + expansion - contraction - churn) / Starting MRR | [INPUT REQUIRED] |
| **Gross margin** | > 80% | (Revenue - COGS) / Revenue | [INPUT REQUIRED] |

### 4.2 ARPU by Tier

| Tier | Monthly ARPU | Annual ARPU | Blended ARPU Contribution |
|------|-------------|------------|--------------------------|
| **Professional** | $49 | $470 (with annual discount) | [INPUT REQUIRED: weighted by mix] |
| **Business** | $145 (5 org min) | $1,390 | [INPUT REQUIRED] |
| **Enterprise** | $999+ | $11,988+ | [INPUT REQUIRED] |
| **Blended** | **[CALCULATED]** | **[CALCULATED]** | — |

---

## 5. Cash Flow Projections

### 5.1 Monthly Cash Flow — Year 1

| Month | Revenue | Fixed Costs | Personnel | One-Off | Net Cash Flow | Cumulative Cash |
|-------|---------|------------|-----------|---------|--------------|----------------|
| 1 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 2 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 3 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 4 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 5 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 6 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 7 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 8 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 9 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 10 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 11 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |
| 12 | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [CALCULATED] | [CALCULATED] |

### 5.2 Annual Summary

| Metric | Year 1 | Year 2 | Year 3 |
|--------|--------|--------|--------|
| **Total revenue** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Total costs** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Net cash flow** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Cash balance (end)** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Monthly burn rate** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Runway (months)** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Break-even month** | [INPUT REQUIRED: projected month when revenue covers costs] | — | — |

---

## 6. Funding Requirements

### 6.1 Capital Required

| Scenario | Amount | Runway | Milestone Reached |
|----------|--------|--------|-------------------|
| **Minimum viable** | [INPUT REQUIRED: e.g. $250K] | [INPUT REQUIRED: months] | [INPUT REQUIRED: what this achieves] |
| **Target raise** | [INPUT REQUIRED: e.g. $500K] | [INPUT REQUIRED: months] | [INPUT REQUIRED: what this achieves] |
| **Stretch** | [INPUT REQUIRED: e.g. $1M] | [INPUT REQUIRED: months] | [INPUT REQUIRED: what this achieves] |

### 6.2 Use of Funds — Target Raise

| Category | Amount | % of Total | Purpose |
|----------|--------|-----------|---------|
| **Product development** | [INPUT REQUIRED] | [INPUT REQUIRED]% | Engineering hires, SBR implementation |
| **Sales and marketing** | [INPUT REQUIRED] | [INPUT REQUIRED]% | BAS agent outreach, content, conferences |
| **Security and compliance** | [INPUT REQUIRED] | [INPUT REQUIRED]% | SOC 2 audit, pentest, ATO registration |
| **Cloud infrastructure** | [INPUT REQUIRED] | [INPUT REQUIRED]% | AWS production deployment |
| **Legal and compliance** | [INPUT REQUIRED] | [INPUT REQUIRED]% | IP protection, contracts, compliance |
| **Working capital** | [INPUT REQUIRED] | [INPUT REQUIRED]% | Operating buffer |
| **Total** | **[INPUT REQUIRED]** | **100%** | |

### 6.3 Funding Timeline

| Event | Date | Amount | Type |
|-------|------|--------|------|
| **Founder investment to date** | [INPUT REQUIRED] | [INPUT REQUIRED] | Equity |
| **Planned raise (Round 1)** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED: CSF, SAFE, equity] |
| **Projected break-even** | [INPUT REQUIRED] | — | — |
| **Projected next raise (if any)** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |

---

## 7. Sensitivity Analysis

### 7.1 Key Variables

| Variable | Base Case | Optimistic | Pessimistic |
|----------|-----------|-----------|-------------|
| **Monthly customer acquisition** | [INPUT REQUIRED: e.g. 15 orgs/month] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Monthly churn rate** | [INPUT REQUIRED: e.g. 3%] | [INPUT REQUIRED: e.g. 1.5%] | [INPUT REQUIRED: e.g. 5%] |
| **Blended ARPU** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Time to first paying customer** | [INPUT REQUIRED: e.g. 3 months] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| **Sales conversion rate** | [INPUT REQUIRED: e.g. 5% trial→paid] | [INPUT REQUIRED] | [INPUT REQUIRED] |

### 7.2 Scenario Outcomes (End of Year 2)

| Scenario | ARR | Cash Position | Runway | Key Assumption |
|----------|-----|--------------|--------|----------------|
| **Base** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | Moderate growth, planned hiring |
| **Optimistic** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | Faster adoption, lower churn |
| **Pessimistic** | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | Slower adoption, higher churn |
| **Zero revenue** | $0 | [INPUT REQUIRED] | [INPUT REQUIRED] | No customers — pure burn rate test |

---

## 8. Key Assumptions

| # | Assumption | Basis |
|---|-----------|-------|
| 1 | Australian SME market continues to grow at [INPUT REQUIRED]% annually | ABS business registration data |
| 2 | ATO Product Register listing achieved by [INPUT REQUIRED: target date] | DSP registration timeline estimate |
| 3 | SOC 2 Type I audit completed by [INPUT REQUIRED: target date] | Audit firm engagement timeline |
| 4 | First real connector (Xero) live by [INPUT REQUIRED: target date] | Xero App Partner programme timeline |
| 5 | Starter → Professional conversion rate of [INPUT REQUIRED]% | Industry SaaS benchmark for freemium |
| 6 | Average customer retains for [INPUT REQUIRED] months | Industry SaaS benchmark for SME compliance tools |
| 7 | No significant regulatory changes that invalidate the platform | ATO consultation process typically gives 12+ months notice |
| 8 | AWS infrastructure costs scale linearly with customer count at approximately [INPUT REQUIRED] per org/month | AWS pricing calculator estimates |
| 9 | Founder remains full-time throughout projection period | Commitment statement |
| 10 | No additional equity raises required within [INPUT REQUIRED] months of initial raise | Based on target raise amount and burn rate |

---

## 9. Comparable Company Benchmarks

| Company / Metric | Stage | ARR | Growth | Margin | Valuation Multiple | Notes |
|-----------------|-------|-----|--------|--------|-------------------|-------|
| [INPUT REQUIRED: comparable 1] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | |
| [INPUT REQUIRED: comparable 2] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | |
| [INPUT REQUIRED: comparable 3] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] | |

**Sources:** [INPUT REQUIRED: Crunchbase, PitchBook, public filings, or industry reports]

---

## 10. Valuation Framework

| Method | Inputs | Implied Valuation |
|--------|--------|-------------------|
| **Revenue multiple** | [INPUT REQUIRED: projected ARR] x [INPUT REQUIRED: multiple, e.g. 10-15x for early SaaS] | [CALCULATED] |
| **Comparable transactions** | Based on Section 9 comparables | [INPUT REQUIRED] |
| **DCF (3-year)** | [INPUT REQUIRED: discount rate, terminal value assumptions] | [INPUT REQUIRED] |
| **Cost-to-build** | [INPUT REQUIRED: estimated replacement cost of platform + docs + IP] | [INPUT REQUIRED] |

**Pre-money valuation for raise:** [INPUT REQUIRED: founder's target valuation]

---

## Appendix A: Approval Record

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Founder / CEO | [INPUT REQUIRED: Name] | | 2026-02-24 |

---

*ClearCompliance Pty Ltd — Financial Model FM-001 v1.0 — Commercial-in-Confidence*
