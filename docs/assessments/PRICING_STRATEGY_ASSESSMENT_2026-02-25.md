# ClearCompliance APGMS v1.43.0 -- Pricing & Monetisation Strategy Assessment

> **Date:** 2026-02-25
> **Assessor:** Pricing & Monetisation Strategist
> **Classification:** Commercial-in-Confidence
> **Status:** Pre-revenue prototype. All pricing recommendations are untested hypotheses requiring market validation.

---

## Executive Summary

ClearCompliance has built substantial billing infrastructure -- Plan, Subscription, and BillingInvoice Prisma models, 8 API endpoints, a full billing UI with plan cards/usage tracking/invoice history, Stripe field placeholders, trial auto-provisioning, and feature flags for gating. The foundation is strong. What is missing is a validated pricing model grounded in how BAS agents actually buy and budget for software.

This assessment recommends a **per-client tiered model** as the primary pricing axis, with a free trial and 3 paid tiers. The model is designed to align pricing with the unit economics of BAS agents (who think in per-client costs) while maintaining simplicity. The recommended price range is **$0-$29/client/month** depending on volume, with an all-inclusive Enterprise tier for large firms.

---

## 1. Current Pricing Infrastructure Audit

### What Exists

| Component | Status | Location |
|-----------|--------|----------|
| **Prisma models** | Complete | `Plan`, `Subscription` (5 statuses, 2 billing cycles), `BillingInvoice` (5 statuses) |
| **Stripe integration fields** | Placeholder only | `stripeCustomerId`, `stripeSubId`, `stripeInvoiceId` on models |
| **API routes** | 8 endpoints | `GET/POST/PATCH/DELETE /billing/subscription`, `GET /billing/plans`, `GET /billing/invoices`, `POST /billing/seed-plans`, `POST /billing/subscription/reactivate` |
| **Billing UI** | Fully built | Plan cards with monthly/annual toggle, usage bars, invoice table, cancel/reactivate flow |
| **Feature gating (plan-level)** | 6 boolean flags | `aiFeatures`, `payTo`, `evidencePacks`, `prioritySupport`, `apiAccess`, `customBranding` |
| **Usage tracking** | Real-time | Users, clients, periods, BAS lodgments, evidence packs, storage estimate |
| **Org-level feature toggles** | Working | `learnModuleEnabled`, `payToEnabled`, `autoSweepEnabled`, `autoIngestEnabled` |
| **Trial provisioning** | Auto 30-day | New orgs auto-start on Professional trial |
| **Seed plans** | 4 tiers defined | Free ($0), Starter ($49), Professional ($99), Enterprise ($249) |
| **RBAC for billing** | `ORG_SETTINGS_MANAGE` | OWNER-only (not ADMIN) for billing changes |
| **Audit logging** | Complete | All subscription changes logged with actor, changes, metadata |

### What Is Missing

| Gap | Impact | Effort to Close |
|-----|--------|-----------------|
| **No Stripe integration** | Cannot collect real payments | 2-4 weeks (Stripe Billing API, webhooks, checkout) |
| **No payment method management** | Users cannot add credit cards | 1-2 weeks (Stripe Elements or Checkout) |
| **No metered billing** | Cannot charge per-lodgment or per-client dynamically | 1-2 weeks (Stripe metered billing or usage records) |
| **No proration logic** | Mid-cycle plan changes are instant, no credit/debit | 1 week (Stripe handles this natively) |
| **No dunning/retry** | No handling for failed payments | Stripe provides this out-of-box |
| **No self-serve upgrade prompts** | No in-app upsell when hitting limits | 1-2 days (usage bar already shows limits) |
| **No annual billing discount logic** | UI shows "Save 17%" but backend doesn't enforce discount math | Already partially done (annual prices are separate fields) |
| **No coupon/promo codes** | No mechanism for early adopter discounts | 1 day (Stripe Coupons API) |
| **No tax (GST) on invoices** | `taxCents` field exists but is always 0 | 1 day (10% GST calculation on all AUD invoices) |
| **No webhook-driven status updates** | Subscription status is only changed via API calls | 1 week (Stripe webhook handler for payment events) |

### Current Seed Plan Pricing (as implemented in `billingService.ts`)

| Plan | Monthly | Annual | Max Users | Max Clients | AI | PayTo | Evidence | Priority | API | Branding |
|------|---------|--------|-----------|-------------|-----|-------|----------|----------|-----|----------|
| Free | $0 | $0 | 2 | 1 | No | No | No | No | No | No |
| Starter | $49 | $490 | 5 | 5 | No | Yes | Yes | No | No | No |
| Professional | $99 | $990 | 25 | 100 | Yes | Yes | Yes | No | No | No |
| Enterprise | $249 | $2,490 | Unlimited | Unlimited | Yes | Yes | Yes | Yes | Yes | Yes |

**Assessment of current pricing:** These prices are placeholder values that do not reflect market research or BAS agent economics. The Professional tier at $99/month for 100 clients implies $0.99/client/month -- far below what the market would bear for compliance automation. The Starter at $49/month for 5 clients implies $9.80/client -- a more realistic range but inconsistent with the Professional tier. The pricing structure needs fundamental rethinking.

---

## 2. Pricing Model Analysis

### Model A: Per-Seat (Per BAS Agent User)

**How it works:** Charge per user account on the platform, regardless of how many clients they manage.

| Pros | Cons |
|------|------|
| Simple to understand and implement | Penalises collaboration -- firms avoid adding team members |
| Predictable revenue per customer | Does not scale with value delivered (one agent managing 100 clients pays the same as one managing 5) |
| Standard SaaS model, familiar to buyers | BAS agents work alone or in small teams (2-5 people), limiting revenue per account |
| Easy to track and enforce | Creates perverse incentive to share logins |

**Revenue ceiling problem:** A typical BAS agent practice has 1-3 users. At $49/user/month, maximum revenue per customer is $147/month. A large accounting firm with 20 users might pay $980/month, but these are rare. The addressable revenue per customer is too low relative to the value delivered.

**Verdict:** Not recommended as primary model. Per-seat pricing undervalues the platform for multi-client practices and caps revenue from the most valuable customers.

### Model B: Per-Client (Per SME Managed)

**How it works:** Charge based on the number of SME client organisations managed on the platform.

| Pros | Cons |
|------|------|
| Aligns with how BAS agents think about costs (they budget per client) | Revenue drops if agents offboard clients (seasonal variation in some practices) |
| Scales with value -- more clients = more compliance work automated | Requires tracking "active clients" which needs clear definition |
| Natural expansion revenue as agents onboard more clients | Some agents have many inactive/dormant clients that inflate count |
| Encourages adoption across entire client book | Metered billing adds implementation complexity |
| Familiar model in accounting software (Xero Practice Manager charges per client) | |

**Revenue potential:** A BAS agent with 40 clients at $15/client/month = $600/month ($7,200/year). This is in the sweet spot -- meaningful revenue per customer, with natural expansion as they add clients. A large firm with 200 clients at $10/client/month (volume discount) = $2,000/month ($24,000/year).

**Verdict:** Strongly recommended as primary pricing axis. This is how BAS agents budget, how they perceive value, and how the platform creates value (per client managed).

### Model C: Per-Lodgment (Per BAS Lodged)

**How it works:** Charge a fee each time a BAS is lodged through the platform.

| Pros | Cons |
|------|------|
| Pure pay-for-value model | Highly seasonal and unpredictable revenue (BAS deadlines are quarterly) |
| Zero cost when not actively using | Discourages usage -- agents may avoid lodging through the platform to save money |
| Low barrier to start | Revenue concentrated in 4 lodgment windows per year (28 Oct, 28 Feb, 28 Apr, 28 Jul) |
| Easy to understand the value exchange | Cannot recognise revenue evenly (lumpy cash flow) |
| | Requires ATO SBR integration to actually lodge -- not yet available |

**Revenue modelling:** A BAS agent with 40 clients lodging quarterly BAS = 160 lodgments/year. At $25/lodgment = $4,000/year. At $50/lodgment = $8,000/year. The per-lodgment prices need to be high enough to be meaningful, but at $50/lodgment, agents compare directly to their own hourly rate for BAS preparation.

**Verdict:** Not recommended as primary model. Revenue is too seasonal and unpredictable. Could work as a secondary add-on (e.g., $5/lodgment fee on top of subscription) once ATO lodgment capability is live.

### Model D: Flat Monthly Subscription with Tiers

**How it works:** Fixed monthly price per tier, with each tier offering a bundle of features and limits.

| Pros | Cons |
|------|------|
| Simple to understand | "Cliff pricing" -- agents sitting just above a tier limit feel forced into an expensive upgrade |
| Predictable revenue | Does not scale linearly with value (agent with 6 clients pays same as agent with 90 on same tier) |
| Easy to implement (already built) | Requires getting tier boundaries exactly right |
| No usage tracking complexity | Under-monetises large practices on mid-range tiers |

**Current implementation problem:** The seed plans have a 20x jump in client capacity between Starter (5 clients) and Professional (100 clients). An agent with 15 clients is forced into the $99/month tier, paying the same as an agent with 95 clients. This is neither fair nor optimal.

**Verdict:** Acceptable as a simplified variant of per-client pricing, but the tiers need restructuring. Use tiered pricing where each tier represents a client-count band, not a feature cliff.

### Model E: Freemium with Premium Features

**How it works:** Core compliance features free forever for a limited scope; premium features (AI, evidence packs, payments, API) require a paid plan.

| Pros | Cons |
|------|------|
| Zero-friction onboarding for BAS agents to evaluate | BAS agents are professionals -- they expect to pay for professional tools |
| Product-led growth through word-of-mouth | Free users consume support resources without revenue |
| Large top-of-funnel for conversion | Feature gating creates a confusing "what can I actually do?" experience |
| Competitive against Xero's built-in BAS (which is included in Xero subscription) | Risk of "free forever" users who never convert |
| | Compliance software buyers prioritise trust over price -- free can signal "not serious" |

**BAS agent conversion dynamics:** BAS agents are not consumer software users who try free tools casually. They evaluate tools during quieter periods (post-BAS deadline), test with 1-2 clients, then commit for their full book. The free tier needs to be useful enough to prove value (real BAS calculations for a few clients) but limited enough that scaling requires payment.

**Verdict:** Recommended as an entry mechanism (free trial or limited free tier), but not as the core model. A 30-day trial on the full platform (already implemented) is more appropriate than a permanent free tier for this market.

---

## 3. Willingness-to-Pay Analysis

### BAS Agent Economics

| Cost Centre | Current Cost | Notes |
|-------------|-------------|-------|
| BAS preparation time | $50-100/hour x 2-4 hours/client/quarter | Manual BAS prep from Xero/MYOB data |
| BAS preparation revenue | $200-500/client/quarter | What the agent charges the SME client |
| Xero Practice Manager | $0 (included) or ~$55/partner/month | Xero partner programme includes practice tools |
| MYOB Partner Connect | $0-40/month | Varies by partner tier |
| LodgeiT | ~$50/month | BAS lodgment-focused tool |
| GovReports | ~$20-30/month | Tax form preparation |
| Professional indemnity insurance | $100-300/month | Mandatory for registered BAS agents |
| TPB registration | $300/year | Tax Practitioners Board annual fee |

**Key insight:** A BAS agent charges $200-500 per client per quarter for BAS preparation. ClearCompliance automates 60-80% of this work. The platform's value per client per quarter is roughly:

- Time saved: 2-3 hours/client/quarter x $75/hour = **$150-225/client/quarter saved**
- Error reduction: Avoided ATO penalties (variable, but $222 per incorrect BAS statement is the base penalty)
- Evidence packs: No direct monetary equivalent -- this is a differentiation value, not a cost saving

**Willingness-to-pay anchor:** If ClearCompliance saves $150-225 per client per quarter, agents would rationally pay up to 30-50% of that saving for the tool: **$45-112/client/quarter** or **$15-37/client/month**.

This benchmarks well against the execution plan's Business tier pricing of $29/org/month (min 5) from the pitch deck.

### Competitive Price Benchmarks

| Product | Pricing Model | Effective Cost for 40-Client Practice | Notes |
|---------|--------------|--------------------------------------|-------|
| **Xero Practice Manager** | Included with Xero partner ($0-55/mo) | $0-55/month | Basic practice management, no compliance provability |
| **MYOB Partner Connect** | Per partner tier | $0-40/month | Legacy tools, no evidence packs |
| **LodgeiT** | ~$50/month flat | $50/month | BAS lodgment forms only, no calculations |
| **GovReports** | ~$25/month | $25/month | Tax form preparation only |
| **PwC ONESOURCE** | Enterprise pricing | $50,000+/year | Not comparable -- enterprise only |
| **Yellow Canary** | Per-employee audit | $2-5/employee/month | Retrospective audit, not forward compliance |
| **Manual process** | Agent time | $500-750/month (at $75/hr) | Opportunity cost of manual BAS preparation |
| **ClearCompliance (proposed)** | Per-client tiered | $300-600/month | See recommended pricing below |

**Critical observation:** The competitive set for BAS agents is effectively "$0-55/month" for basic tools, versus "$500-750/month" in manual effort. ClearCompliance's pricing sweet spot is between these two anchors -- premium to basic tools (justified by automation and evidence packs) but significantly cheaper than manual effort.

---

## 4. Feature Gating Strategy

### Feature-to-Tier Mapping

The existing infrastructure provides 6 plan-level feature flags (`aiFeatures`, `payTo`, `evidencePacks`, `prioritySupport`, `apiAccess`, `customBranding`) and 4 org-level toggles (`learnModuleEnabled`, `payToEnabled`, `autoSweepEnabled`, `autoIngestEnabled`). The RBAC system has 49 capabilities across 6 roles.

Recommended feature gating by tier:

| Feature | Free Trial | Solo | Practice | Firm | Gating Mechanism |
|---------|-----------|------|----------|------|-----------------|
| **Core tax calculations** (PAYGW, GST, Super) | Yes | Yes | Yes | Yes | Always on |
| **BAS preparation** | Yes | Yes | Yes | Yes | Always on (core value prop) |
| **Immutable ledger** | Yes | Yes | Yes | Yes | Always on (architectural, not gatable) |
| **Period management** | Yes | Yes | Yes | Yes | Always on |
| **Reconciliation** | Yes | Yes | Yes | Yes | Always on |
| **Evidence packs** | Yes | No | Yes | Yes | `features.evidencePacks` on Plan |
| **AI anomaly detection** | Yes | No | No | Yes | `features.aiFeatures` on Plan |
| **AI BAS forecasting** | Yes | No | No | Yes | `features.aiFeatures` on Plan |
| **AI NL search** | Yes | No | No | Yes | `features.aiFeatures` on Plan |
| **AI compliance chatbot** | Yes | No | No | Yes | `features.aiFeatures` on Plan |
| **PayTo automated payments** | Yes | No | Yes | Yes | `features.payTo` on Plan + `payToEnabled` org toggle |
| **Auto tax sweep** | Yes | No | Yes | Yes | `autoSweepEnabled` org toggle |
| **Automated ingestion** | Yes | No | Yes | Yes | `autoIngestEnabled` org toggle |
| **ClearLearn education** | Yes | Yes | Yes | Yes | `learnModuleEnabled` org toggle |
| **Multi-org agent model** | No | No | Yes | Yes | Plan `maxClients` > 1 |
| **API access** | No | No | No | Yes | `features.apiAccess` on Plan |
| **Custom branding** | No | No | No | Yes | `features.customBranding` on Plan |
| **Priority support** | No | No | No | Yes | `features.prioritySupport` on Plan |
| **Regulator portal tokens** | No | No | Yes | Yes | `REGULATOR_TOKEN_ISSUE` RBAC capability |
| **Outbound payment automation** | No | No | Yes | Yes | `PAYTO_MANAGE` RBAC + plan gate |
| **Desktop app** | Yes | Yes | Yes | Yes | Always on (distribution channel) |
| **Mobile app** | Yes | Yes | Yes | Yes | Always on (distribution channel) |

### Gating Principles

1. **Never gate core compliance calculations.** A BAS agent must be able to calculate PAYGW, GST, and Super on every tier. Gating the core value proposition destroys trust.
2. **Gate convenience and automation features.** AI, automated payments, and evidence packs are premium differentiation -- gate these to paid tiers.
3. **Gate scale, not features where possible.** The primary upgrade trigger should be "I need more clients" not "I need this feature unlocked." This means client limits are the primary tier differentiator.
4. **Evidence packs are the upsell wedge.** They are the single most unique feature. Include them in Practice tier and above, exclude from Solo. This creates a clear reason to upgrade.
5. **AI features are enterprise-grade value.** Reserve for Firm tier. AI costs money (Claude API calls), and gating them to the highest tier controls cost while positioning them as premium.

---

## 5. Competitive Pricing Positioning

### Position: Premium to basic tools, justified by unique value

ClearCompliance should price **above** Xero add-ons and basic BAS tools, and **well below** enterprise compliance platforms. The justification:

| Positioning vs. Competitor | Strategy | Rationale |
|---------------------------|----------|-----------|
| vs. Xero Practice Manager ($0-55/mo) | **2-3x premium** | Xero does not produce evidence packs, does not have AI compliance features, does not offer trust account automation |
| vs. LodgeiT ($50/mo) | **3-5x premium** | LodgeiT is form-filling; ClearCompliance is end-to-end compliance automation |
| vs. GovReports ($25/mo) | **5-8x premium** | GovReports is tax form prep; ClearCompliance is a fundamentally different category |
| vs. Manual BAS preparation ($600+/mo for 40 clients) | **50-75% discount** | ClearCompliance automates the work at a fraction of the manual cost |
| vs. PwC ONESOURCE ($50K+/yr) | **90% discount** | Same category of compliance automation, SME-accessible pricing |

**The pricing narrative:** "ClearCompliance costs more than your current tools because it does more. It costs less than your time because it automates the work. And it does something no other tool can -- it proves your compliance is correct."

This is a value-based pricing position, not a cost-based one. The price is anchored to the value delivered (time saved, errors avoided, audit protection), not to the cost of running the software.

---

## 6. Recommended Pricing Model

### Structure: Per-Client Tiered with Volume Discounts

The recommended model uses **client count** as the primary pricing axis, with **4 tiers** that correspond to distinct customer segments. Users (seats) are included generously in each tier to avoid per-seat friction.

### Tier Definitions

#### Tier 1: Solo -- $0/month (30-day trial, then $29/month)

**Target:** Individual sole traders managing their own single-entity compliance.

| Attribute | Value |
|-----------|-------|
| Price (monthly) | $29 AUD |
| Price (annual) | $290 AUD ($24.17/mo -- 17% saving) |
| Included organisations | 1 |
| Included users | 2 |
| BAS preparation | Yes |
| Tax calculations (all 9 types) | Yes |
| Evidence packs | No (upgrade trigger) |
| AI features | No |
| PayTo / auto-sweep | No |
| ClearLearn | Yes |
| Support | Community + email |

**Why this tier exists:** Captures the SME self-lodger segment. At $29/month ($348/year), it is cheaper than a single quarter of bookkeeper-prepared BAS ($200-500). The absence of evidence packs creates a natural upgrade path.

#### Tier 2: Practice -- $15/client/month (minimum 5 clients = $75/month)

**Target:** Registered BAS agents and solo bookkeepers managing 5-50 SME clients.

| Attribute | Value |
|-----------|-------|
| Price (monthly) | $15 AUD per client organisation |
| Price (annual) | $150 AUD per client/year ($12.50/mo -- 17% saving) |
| Minimum | 5 clients ($75/month) |
| Included users | 5 |
| Additional users | $10/user/month |
| BAS preparation | Yes |
| Tax calculations (all 9 types) | Yes |
| Evidence packs | Yes |
| AI features | No (upgrade trigger) |
| PayTo / auto-sweep | Yes |
| Auto-ingestion | Yes |
| ClearLearn | Yes |
| Regulator portal tokens | Yes |
| Support | Email + chat (business hours) |

**Unit economics for a 30-client agent:** 30 x $15 = $450/month ($5,400/year). The agent charges clients $200-500/quarter for BAS prep. ClearCompliance saves 2-3 hours per client per quarter. The tool pays for itself if it saves the agent 6 hours of work per month (at $75/hour) -- easily achievable with 30 clients.

#### Tier 3: Firm -- $10/client/month (minimum 20 clients = $200/month)

**Target:** Accounting firms and larger BAS agent practices with 20-200+ clients.

| Attribute | Value |
|-----------|-------|
| Price (monthly) | $10 AUD per client organisation |
| Price (annual) | $100 AUD per client/year ($8.33/mo -- 17% saving) |
| Minimum | 20 clients ($200/month) |
| Included users | 15 |
| Additional users | $10/user/month |
| BAS preparation | Yes |
| Tax calculations (all 9 types) | Yes |
| Evidence packs | Yes |
| AI features | Yes (all 5: anomaly, forecast, search, categorise, chatbot) |
| PayTo / auto-sweep | Yes |
| Auto-ingestion | Yes |
| ClearLearn | Yes |
| Regulator portal tokens | Yes |
| API access | No (Enterprise only) |
| Custom branding | No (Enterprise only) |
| Support | Email + chat + phone (business hours) |

**Unit economics for a 60-client firm:** 60 x $10 = $600/month ($7,200/year). This is a significant but justifiable expense for a firm that bills $12,000-30,000/quarter in BAS preparation fees. The AI features at this tier provide competitive differentiation -- anomaly detection flags unusual PAYGW rates before lodgment, forecasting helps clients plan cash flow.

#### Tier 4: Enterprise -- Custom pricing (starting at $1,500/month)

**Target:** Large accounting firms, multi-office practices, white-label partners.

| Attribute | Value |
|-----------|-------|
| Price | Custom (from $1,500/month) |
| Clients | Unlimited |
| Users | Unlimited |
| All features | Yes |
| API access | Yes |
| Custom branding | Yes |
| White-label option | Available |
| Priority support | Dedicated account manager |
| SLA | 99.9% uptime guarantee |
| Onboarding | Assisted onboarding programme |
| Data export | Full API + bulk export |
| Custom integrations | Available (scoping required) |

**Why custom pricing:** Firms with 200+ clients represent 80/20 revenue concentration. Each Enterprise customer is worth $18,000-36,000+/year. These deals justify relationship selling, custom onboarding, and negotiated pricing.

### Pricing Summary Table

| Tier | Monthly | Annual (17% discount) | Clients | Users | Evidence Packs | AI Features |
|------|---------|----------------------|---------|-------|---------------|-------------|
| **Solo** | $29 flat | $290/year | 1 | 2 | No | No |
| **Practice** | $15/client (min 5) | $150/client/year | 5-49 | 5 included | Yes | No |
| **Firm** | $10/client (min 20) | $100/client/year | 20-unlimited | 15 included | Yes | Yes |
| **Enterprise** | Custom (from $1,500) | Custom | Unlimited | Unlimited | Yes | Yes + API |

---

## 7. Revenue Projections

### Assumptions

- Customer mix: 40% Solo, 35% Practice (avg 25 clients), 20% Firm (avg 60 clients), 5% Enterprise
- Monthly churn: 3% (Year 1), 2.5% (Year 2), 2% (Year 3)
- Annual billing adoption: 30% of customers (improves cash flow and reduces churn)
- Enterprise ARPU: $2,000/month average

### At 100 Customers

| Tier | Customers | Avg MRR/Customer | Monthly Revenue |
|------|-----------|-----------------|-----------------|
| Solo | 40 | $29 | $1,160 |
| Practice | 35 | $375 (25 clients) | $13,125 |
| Firm | 20 | $600 (60 clients) | $12,000 |
| Enterprise | 5 | $2,000 | $10,000 |
| **Total** | **100** | **$363** | **$36,285** |

**ARR at 100 customers: ~$435,000**

### At 500 Customers

| Tier | Customers | Avg MRR/Customer | Monthly Revenue |
|------|-----------|-----------------|-----------------|
| Solo | 200 | $29 | $5,800 |
| Practice | 175 | $375 | $65,625 |
| Firm | 100 | $600 | $60,000 |
| Enterprise | 25 | $2,500 | $62,500 |
| **Total** | **500** | **$388** | **$193,925** |

**ARR at 500 customers: ~$2,327,000**

### At 1,000 Customers

| Tier | Customers | Avg MRR/Customer | Monthly Revenue |
|------|-----------|-----------------|-----------------|
| Solo | 400 | $29 | $11,600 |
| Practice | 350 | $400 (growth) | $140,000 |
| Firm | 200 | $700 (growth) | $140,000 |
| Enterprise | 50 | $3,000 | $150,000 |
| **Total** | **1,000** | **$442** | **$441,600** |

**ARR at 1,000 customers: ~$5,299,000**

### Revenue Milestones

| Milestone | Customers Required | Customer Mix | Timeline Estimate |
|-----------|-------------------|-------------|-------------------|
| **$100K ARR** | ~25 | 8 Solo + 10 Practice + 5 Firm + 2 Enterprise | Month 8-12 |
| **$500K ARR** | ~120 | 50 Solo + 40 Practice + 25 Firm + 5 Enterprise | Month 15-20 |
| **$1M ARR** | ~230 | 90 Solo + 80 Practice + 50 Firm + 10 Enterprise | Month 20-28 |
| **$5M ARR** | ~1,000 | 400 Solo + 350 Practice + 200 Firm + 50 Enterprise | Month 36-48 |

---

## 8. Competitive Price Comparison Table

| Capability | ClearCompliance (Practice) | Xero (+ Practice Manager) | MYOB (+ Partner) | LodgeiT | GovReports | Manual Process |
|------------|--------------------------|--------------------------|-------------------|---------|------------|---------------|
| **Monthly cost (40-client practice)** | **$600** | $0-55 | $0-40 | $50 | $25 | $0 (time cost) |
| **Effective cost per client/month** | **$15** | $0-1.38 | $0-1.00 | $1.25 | $0.63 | $0 |
| **BAS preparation** | Automated | Semi-auto | Semi-auto | Form-fill | Form-fill | Manual (2-4hr) |
| **PAYGW calculation** | Transparent NAT 1004 | Black box | Black box | None | None | Manual lookup |
| **Evidence packs** | Cryptographic | None | None | None | None | None |
| **Immutable audit trail** | Hash-chained | None | None | None | None | Paper files |
| **PayTo payments** | Automated | None | None | None | None | Manual bank |
| **Trust account management** | Built-in | None | None | None | None | Separate system |
| **Compliance scoring** | Real-time | None | None | None | None | None |
| **Time saved per client/quarter** | 2-3 hours | 0.5-1 hour | 0.5-1 hour | 0.5 hours | 0.25 hours | 0 hours |
| **Annual cost (40 clients)** | **$7,200** | $0-660 | $0-480 | $600 | $300 | $0 (+ $24-36K time) |

**The value gap:** ClearCompliance at $7,200/year is 10-24x more expensive than basic tools. The justification must be the time saving (80-120 hours/year at $75/hour = $6,000-9,000 saved) plus the unique value of evidence packs and compliance scoring. The ROI case is positive, but only if the agent genuinely uses the automation features and the platform connects to real data (Xero integration is prerequisite).

---

## 9. SAM/SOM Revenue Viability

### Market Size Context (from Pitch Deck)

| Metric | Value |
|--------|-------|
| SAM (BAS agents + accounting firms + SME clients) | $150-170M annually |
| Registered BAS agents | ~17,000 |
| Accounting firms | ~12,000 |
| Actively trading businesses | ~2.4 million |
| Quarterly BAS filers | ~800,000 |

### Market Share Required for Revenue Targets

| ARR Target | Required Revenue Share of SAM | Required Customers (at $388 ARPU) | Market Penetration |
|-----------|------------------------------|-----------------------------------|-------------------|
| **$500K** | 0.3% | ~120 | 0.4% of BAS agents |
| **$1M** | 0.6% | ~230 | 0.8% of BAS agents |
| **$5M** | 3.0% | ~1,000 | 3.4% of BAS agents |
| **$10M** | 5.9% | ~2,100 | 7.2% of BAS agents |

**Assessment:** Reaching $1M ARR requires fewer than 250 customers, which represents less than 1% of the addressable BAS agent market. This is achievable with focused B2B sales and BAS agent partnerships. Reaching $5M ARR requires ~1,000 customers or 3.4% of BAS agents -- ambitious but realistic within 3-4 years given strong product-market fit and effective distribution.

The SAM of $150-170M is large enough that even modest penetration produces meaningful revenue. The constraint is not market size but distribution speed and sales execution.

---

## 10. Freemium Conversion Economics

### Should ClearCompliance Offer a Permanent Free Tier?

**Recommendation: No permanent free tier. Instead, offer a generous 30-day trial (already implemented) with an optional extension mechanism.**

#### Why Not Freemium for BAS Agents

| Factor | Assessment |
|--------|-----------|
| **BAS agents are professionals** | They expect to pay for professional tools. A free tier signals "not serious" or "startup that might disappear." |
| **Support burden** | Free users ask the same questions as paid users. At pre-revenue scale, every support hour is founder time. |
| **Conversion timeline** | BAS agents evaluate during quiet periods (post-deadline) and commit for the next quarter. The evaluation cycle is 4-12 weeks, not indefinite. A 30-day trial covers this. |
| **Network effects are weak** | BAS agents don't recommend tools to other BAS agents (they are competitors). Viral growth from free users is limited. |
| **AI feature costs** | Free users on an AI-enabled tier cost money (Claude API calls). Gating AI to paid tiers is essential. |

#### Realistic Conversion Rates

| Scenario | Conversion Rate | Basis |
|----------|----------------|-------|
| 30-day trial to paid (current model) | 15-25% | B2B SaaS trial benchmarks for professional software |
| Permanent free tier to paid | 3-5% | B2B SaaS freemium benchmarks (low for niche professional tools) |
| Free trial with one real BAS prepared | 35-50% | If the agent prepares a real BAS successfully during trial, switching cost is high |

**The critical conversion event:** The moment a BAS agent successfully prepares a BAS for one real client using ClearCompliance and the numbers match their manual calculation, the trial has effectively converted. Everything before that is evaluation. The trial should be designed to get agents to this moment as fast as possible.

#### Recommended Trial Strategy

1. **30-day trial on Practice tier** (not Solo -- agents need multi-client to evaluate)
2. **No credit card required to start** (reduce friction)
3. **Trial extension: additional 30 days if agent requests** (shows engagement)
4. **Trial includes evidence packs** (demonstrate the differentiation)
5. **Trial does NOT include AI features** (reserve for paid upgrade discovery)
6. **At trial end: downgrade to Solo ($29/month) or upgrade to Practice/Firm**
7. **"Founding Partner" pricing for trial converters in Year 1** (see early adopter section)

---

## 11. Channel Pricing: BAS Agents as Distribution Channel

### The B2B2C Pricing Question

BAS agents are both the user AND the distribution channel. They use ClearCompliance to prepare BAS for their SME clients. The SME client may never see the platform, or the agent may give them read-only access.

This creates a pricing tension:

| Perspective | Implication |
|-------------|------------|
| **Agent as user** | Agent pays ClearCompliance; passes cost to client via higher fees or absorbs it as a tool cost |
| **Agent as channel** | Agent resells ClearCompliance access to clients; earns margin on the tool |
| **SME as direct user** | SME pays ClearCompliance directly; agent is advisor, not intermediary |

### Recommended Channel Pricing

**Primary model: Agent pays, cost absorbed into practice overhead.**

The BAS agent pays $15/client/month on the Practice tier. This cost is:
- Absorbed as a business expense (tax-deductible)
- Passed through to clients as part of BAS preparation fees (invisible to client)
- Justified by time savings (the agent bills fewer hours per client but maintains fee levels)

**Do not offer a revenue-share or reseller model at this stage.** The execution plan mentions "$5/client/month revenue share for BAS agents" -- this is premature. Revenue share adds complexity (tracking, payouts, tax implications) and reduces revenue per customer. The value proposition for agents should be "this tool saves you time and makes your work provable," not "earn a referral fee."

**Future option (Year 2+):** If agents want to give clients direct access to dashboards and compliance scores (read-only), offer a "Client Portal" add-on at $5/client/month. This creates a B2B2C revenue stream where the agent passes the cost to the SME client.

---

## 12. Early Adopter Pricing Strategy

### Phase 1: First 10 Customers (Beta Partners)

| Element | Detail |
|---------|--------|
| **Pricing** | Free for 6 months. No obligation to continue. |
| **Commitment** | Weekly 30-minute feedback call for first month, then fortnightly |
| **Value exchange** | Agent gets free compliance automation; ClearCompliance gets product validation, testimonials, and "tax debt prevented" metric |
| **Target** | 3-5 BAS agents (each bringing 5-15 clients) + 5 direct SMEs |
| **After 6 months** | Convert to "Founding Partner" pricing (see below) |
| **Selection criteria** | Agents using Xero (integration priority), managing 10+ clients, willing to do parallel runs |

### Phase 2: First 50 Customers (Founding Partners)

| Element | Detail |
|---------|--------|
| **Pricing** | 50% off standard pricing, locked for 24 months |
| **Solo tier** | $15/month (instead of $29) |
| **Practice tier** | $8/client/month (instead of $15) |
| **Firm tier** | $5/client/month (instead of $10) |
| **Commitment** | Annual billing required for Founding Partner pricing |
| **Perks** | "Founding Partner" badge in-app, priority feature requests, quarterly founder briefing |
| **Expiry** | First 50 paying customers only. Price locked for 24 months, then transitions to 25% discount for life. |
| **Why this works** | BAS agents value being "first" and having influence. The 50% discount makes the ROI undeniable during the trust-building phase. |

### Phase 3: First 100 Customers (Early Adopter)

| Element | Detail |
|---------|--------|
| **Pricing** | 25% off standard pricing, locked for 12 months |
| **Solo tier** | $22/month (instead of $29) |
| **Practice tier** | $11/client/month (instead of $15) |
| **Firm tier** | $8/client/month (instead of $10) |
| **Commitment** | Annual billing required for Early Adopter pricing |
| **Perks** | "Early Adopter" badge, access to beta features, direct support channel |
| **Expiry** | Customers 51-100 only. After 12 months, transitions to standard pricing. |

### Phase 4: General Availability (Customer 101+)

Standard pricing as defined in the tier structure above.

### Implementation via Stripe Coupons

| Coupon Code | Discount | Duration | Max Redemptions |
|-------------|----------|----------|----------------|
| `FOUNDING50` | 50% off | 24 months | 50 |
| `EARLY25` | 25% off | 12 months | 50 (customers 51-100) |
| `ANNUAL17` | 17% off | Perpetual (annual billing) | Unlimited |
| `BASAGENT2026` | First month free | 1 month | 200 (conference/event promo) |

---

## 13. Pricing Page Requirements

### What the Billing Page Should Show

The current billing page (`BillingPage.tsx`) has the right structure but needs content updates to reflect the recommended pricing model.

#### Required Changes

| Current State | Required Change |
|---------------|----------------|
| 4 plan cards (Free/Starter/Professional/Enterprise) | 4 plan cards (Solo/Practice/Firm/Enterprise) with per-client pricing |
| Static user/client limits | Dynamic per-client pricing with quantity selector for Practice/Firm |
| "Save 17%" annual toggle | Keep as-is (works correctly) |
| Feature checkmarks (6 features) | Expand to 10+ features with clearer descriptions |
| Usage bars (users, clients) | Add: BAS lodgments this quarter, evidence packs generated, AI queries used |
| Invoice history table | Keep as-is (well-built, ready for Stripe integration) |
| No payment method management | Add credit card/payment method section (Stripe Elements) |
| No upgrade prompts | Add contextual upgrade prompts when approaching plan limits |
| No annual billing display | Show savings clearly ("$X/year saves $Y vs monthly") |
| Enterprise shows $249/month | Enterprise shows "Contact Us" with a demo booking button |

#### New Sections Needed

1. **Plan comparison table** -- Full feature comparison below the plan cards (expandable/collapsible)
2. **Cost calculator** -- "How many clients do you manage?" slider that shows monthly/annual cost
3. **ROI calculator** -- "How many hours per client do you spend on BAS?" input that shows time savings
4. **Testimonial/social proof** -- Quotes from beta partners (once available)
5. **FAQ section** -- Common pricing questions (billing cycle, cancellation, client definition, GST)
6. **GST notice** -- "All prices shown are AUD and exclude GST" or "All prices include GST" (decide and be consistent)

#### Plan Card Updates for `billingService.ts`

The `DEFAULT_PLANS` array should be updated to:

```
Solo:     monthlyCents=2900, annualCents=29000, maxUsers=2,  maxClients=1
Practice: monthlyCents=7500, annualCents=75000, maxUsers=5,  maxClients=49  (base: 5 clients)
Firm:     monthlyCents=20000, annualCents=200000, maxUsers=15, maxClients=9999 (base: 20 clients)
Enterprise: monthlyCents=150000, annualCents=1500000, maxUsers=9999, maxClients=9999
```

Note: Per-client pricing requires either metered billing (Stripe usage records) or a client-count-based plan selection. The simplest initial implementation is to create multiple plan variants (Practice-10, Practice-20, Practice-30, etc.) or use Stripe's per-unit pricing mode.

---

## 14. Feature Gating Roadmap

### Phase 1: Launch (Month 0-3)

| Feature Gate | Implementation | Priority |
|-------------|---------------|----------|
| Client count limits | `maxClients` on Plan model (already exists) | P0 |
| User count limits | `maxUsers` on Plan model (already exists) | P0 |
| Evidence pack generation | `features.evidencePacks` boolean check before generation | P0 |
| AI features | `features.aiFeatures` boolean check before Claude API calls | P0 |
| In-app upgrade prompt when approaching limit | UsageBar component already shows "approaching limit" | P1 |

### Phase 2: Monetisation (Month 3-6)

| Feature Gate | Implementation | Priority |
|-------------|---------------|----------|
| Stripe Checkout integration | Add Stripe Billing, replace mock plan changes with real payments | P0 |
| Metered client billing | Stripe usage records or per-unit pricing | P0 |
| Promo code support | Stripe Coupons, apply at checkout | P1 |
| Invoice PDF generation | `evidencePdfService.ts` pattern, generate real invoices | P1 |
| Webhook-driven subscription status | Stripe webhooks for payment success/failure/cancellation | P0 |

### Phase 3: Optimisation (Month 6-12)

| Feature Gate | Implementation | Priority |
|-------------|---------------|----------|
| Per-client metered billing (true usage-based) | Track active clients per billing period, charge accordingly | P1 |
| API rate limiting by plan | Rate limit middleware based on plan tier | P2 |
| Storage quotas | Evidence pack and ledger storage limits per plan | P2 |
| Self-serve annual/monthly switching | Stripe proration handling | P1 |
| Automated dunning emails | Stripe dunning + in-app notification | P1 |
| Upgrade/downgrade proration | Stripe handles natively | P1 |

### Phase 4: Scale (Month 12+)

| Feature Gate | Implementation | Priority |
|-------------|---------------|----------|
| Enterprise SSO gate | SAML/OIDC only on Enterprise tier | P2 |
| White-label/custom branding | `features.customBranding` enforcement in UI theming | P2 |
| API key management | `features.apiAccess` gate on API key generation endpoints | P2 |
| Compliance benchmarking (cross-org) | Firm tier gate on anonymised industry comparison data | P3 |
| Multi-entity/group reporting | Enterprise gate on consolidated compliance views | P3 |

---

## 15. Risks and Sensitivities

### Pricing Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| **Price too high for market** | 40% | Critical -- zero adoption | Founding Partner 50% discount provides downside protection; adjust based on trial conversion data |
| **Price too low, leaving money on the table** | 30% | Medium -- revenue growth slower than possible | Annual price increases of 5-10% for new customers; grandfathered pricing for existing |
| **Per-client model confuses buyers** | 25% | Medium -- friction in purchase decision | Clear pricing page with calculator; sales support for Practice/Firm tiers |
| **Agents resist paying for tool they previously did manually** | 50% | High -- adoption blocked by cost objection | ROI calculator showing time saved; evidence pack value prop (unique, cannot be replicated manually) |
| **Enterprise customers demand custom pricing below floor** | 35% | Medium -- margin compression | Set minimum Enterprise floor at $1,500/month; walk away from unprofitable deals |
| **Churn spikes at Founding Partner price lock expiry** | 40% | Medium -- revenue dip at 24-month mark | Transition gradually (25% discount for life, not full price); communicate value delivered during discount period |
| **Competitors copy evidence packs and undercut on price** | 15% | High -- differentiation erodes | Patent protection (provisional filed); 18-24 month head start; continuous feature innovation |
| **ATO mandates evidence packs (free through MyGov)** | 5% | Critical -- entire value prop commoditised | Unlikely in 3-5 year horizon; ClearCompliance would pivot to implementation partner for ATO standard |

### Sensitivity Analysis

| Variable | Base Case | Optimistic | Pessimistic |
|----------|-----------|-----------|-------------|
| Practice ARPU | $375/month (25 clients) | $525/month (35 clients) | $225/month (15 clients) |
| Trial-to-paid conversion | 20% | 35% | 10% |
| Monthly churn | 3% | 1.5% | 5% |
| Customer mix (Practice+Firm %) | 55% | 65% | 40% |
| Time to 100 customers | 12 months | 8 months | 18 months |
| ARR at 12 months | $435K | $680K | $180K |

### Break-Even Analysis

| Cost Item | Monthly | Annual |
|-----------|---------|--------|
| Cloud infrastructure (AWS) | $500-1,500 | $6,000-18,000 |
| Stripe fees (2.9% + $0.30) | ~3% of revenue | ~3% of revenue |
| Claude API (AI features) | $200-1,000 | $2,400-12,000 |
| Founder salary | $0-8,000 | $0-96,000 |
| First hire (Customer Success) | $7,000-9,000 | $84,000-108,000 |
| Insurance (PI + Cyber) | $800-2,000 | $10,000-24,000 |
| Legal/compliance | $500-1,000 | $6,000-12,000 |
| **Total monthly burn** | **$9,000-22,500** | **$108,000-270,000** |

**Break-even at ~$15,000 MRR** (lean) or ~$22,500 MRR (with first hire). This requires:
- Lean: ~40 customers at blended $375 ARPU
- With hire: ~60 customers at blended $375 ARPU

At 20% trial conversion and 50 trials/month (aggressive), break-even is reached at month 6-8. At 15% conversion and 20 trials/month (conservative), break-even is month 12-18.

---

## 16. Strategic Recommendations

### Immediate Actions (Before First Customer)

1. **Update `DEFAULT_PLANS` in `billingService.ts`** to reflect Solo/Practice/Firm/Enterprise tiers with recommended pricing
2. **Add per-client pricing display** to `BillingPage.tsx` (client count selector)
3. **Implement evidence pack gating** -- check `features.evidencePacks` before generation
4. **Implement AI feature gating** -- check `features.aiFeatures` before Claude API calls
5. **Create Stripe account** and begin Stripe Billing integration
6. **Set trial to Practice tier** (change from Professional to Practice for agent evaluation)

### Pre-Revenue Validation

7. **Test pricing with 3-5 BAS agents** before committing to public pricing. Show them the pricing page, ask: "Would you pay this?" and "What would you pay?" Record exact responses.
8. **Run a Van Westendorp price sensitivity survey** with 20+ BAS agents (4 questions: too expensive, expensive but acceptable, good value, too cheap to trust)
9. **Validate the per-client model** by asking agents: "Do you prefer per-client pricing or flat monthly?" Record preference split.

### Post-Launch Iteration

10. **Track conversion by tier** -- if Solo converts well but Practice does not, the per-client price may be too high
11. **Monitor expansion revenue** -- Practice customers adding clients over time is the health metric
12. **A/B test annual discount** -- 17% may be too low for annual commitment; test 20% and 25%
13. **Introduce per-lodgment add-on** when ATO SBR integration is live ($5/lodgment on top of subscription)

---

## Appendix A: Price Comparison with Execution Plan

The Execution Plan (Section 6) proposed different tiers:

| Execution Plan Tier | Price | This Assessment's Equivalent | Price | Difference |
|--------------------|-------|------------------------------|-------|-----------|
| Sole Trader | $29/month | Solo | $29/month | Aligned |
| SME | $79/month | Solo (single entity) | $29/month | Reduced -- $79 is too high for a single SME |
| Professional | $149/month | Practice ($15/client x 10) | $150/month | Aligned at 10 clients |
| Firm | $499/month | Firm ($10/client x 50) | $500/month | Aligned at 50 clients |

The key difference: this assessment replaces flat tiers with per-client pricing for the Practice and Firm tiers. This better aligns with how BAS agents think about costs and scales revenue with value delivered.

## Appendix B: Pitch Deck Pricing vs. This Assessment

The Pitch Deck (Slide 6) proposed:

| Pitch Deck Tier | Price | This Assessment | Change |
|----------------|-------|-----------------|--------|
| Starter | $0 | 30-day trial | Remove permanent free tier |
| Professional | $49/org/month | Solo $29/month | Reduced; single-entity focus |
| Business | $29/org/month (min 5) | Practice $15/client/month (min 5) | Per-client, slightly higher effective price |
| Enterprise | $999+/month | Enterprise $1,500+/month | Increased -- $999 undervalues Enterprise |

**Rationale for changes:**
- The $0 Starter tier is removed because BAS agents do not need a permanent free tool -- they need a trial period to evaluate, then commit. Free tiers attract non-target users and consume support resources.
- The $49/org Professional tier is replaced by $29 Solo tier because single entities do not need "professional" features.
- The $29/org Business tier is replaced by $15/client Practice tier because per-client pricing is more granular and captures expansion revenue.
- Enterprise is increased from $999 to $1,500 because firms with 100+ clients derive $10,000+/month in BAS fee revenue and will pay premium pricing for compliance automation with evidence packs.

## Appendix C: Implementation Priority for Billing System

| Priority | Task | Effort | Revenue Impact |
|----------|------|--------|---------------|
| P0 | Update seed plans to Solo/Practice/Firm/Enterprise | 1 day | Required for launch |
| P0 | Stripe Checkout integration (payment collection) | 2 weeks | Cannot collect revenue without this |
| P0 | Stripe webhook handler (payment events) | 1 week | Required for reliable subscription management |
| P0 | Evidence pack feature gating | 2 hours | Prevents free users accessing premium feature |
| P0 | AI feature gating | 2 hours | Controls API costs |
| P1 | Client count tracking + enforcement | 3 days | Prevents over-use on lower tiers |
| P1 | Stripe Coupons for Founding Partner pricing | 1 day | Enables early adopter programme |
| P1 | Upgrade prompt when approaching limits | 1 day | Drives organic upgrades |
| P1 | GST calculation on invoices | 1 day | Legal requirement for Australian billing |
| P2 | Per-client metered billing | 1 week | True usage-based pricing |
| P2 | Self-serve payment method management | 3 days | Reduces support burden |
| P2 | Invoice PDF generation | 3 days | Professional billing experience |
| P3 | ROI calculator on pricing page | 2 days | Conversion optimisation |
| P3 | Annual billing proration | 2 days | Mid-cycle switching support |

---

*ClearCompliance Pricing & Monetisation Strategy Assessment -- 2026-02-25 -- Commercial-in-Confidence*
