# ClearCompliance x SavvyWise — Partnership Proposal

**Document ID:** PART-001
**Version:** 1.0
**Date:** 24 February 2026
**Classification:** Confidential — Strategic
**Prepared by:** ClearCompliance Pty Ltd
**For:** SavvyWise Pty Ltd (ABN 52 689 383 391)

---

## 1. Executive Summary

ClearCompliance operates a compliance-grade tax obligations control platform (APGMS) for Australian businesses. SavvyWise operates an AI-powered Australian tax research assistant for accounting firms. Both companies target the same downstream user — the Australian accountant — but from opposite ends of the compliance workflow: SavvyWise helps accountants **research** tax questions; ClearCompliance helps them **execute** the resulting compliance actions.

This proposal outlines a partnership structure where SavvyWise's tax intelligence layer is embedded within ClearCompliance's compliance workflow, and ClearCompliance's real-time compliance data feeds context into SavvyWise's research interface. The result: accountants move from research to action without switching platforms, and compliance actions are informed by the latest tax authority guidance.

**Why now:**
- SavvyWise is 7 months post-incorporation, seed-funded ($600K at $10M valuation), with 500+ firm registrations and no software integrations. A strategic integration partnership would accelerate their value proposition without diverting engineering from core product.
- ClearCompliance is pre-scale but architecturally complete (204 API endpoints, 2,211+ tests, 8 tax types, Ed25519-signed evidence packs). Adding authoritative tax research intelligence addresses the #1 gap identified in our product assessment: regulatory change latency.
- Neither company competes with the other. The overlap is zero. The complementarity is near-total.

**What we propose:**
A phased technical integration beginning with a 90-day pilot, structured as a revenue-share referral partnership evolving toward a co-branded embedded experience, with clear exit terms for both parties.

---

## 2. Strategic Fit Analysis

### 2.1 Market Position Comparison

| Dimension | ClearCompliance | SavvyWise |
|-----------|----------------|-----------|
| **Core function** | Tax compliance execution & evidence | Tax research & interpretation |
| **Primary user** | Accountants, BAS agents, finance teams | Accountants, bookkeepers, tax lawyers |
| **Workflow position** | Middle-to-end (calculate, lodge, pay, prove) | Beginning (research, interpret, advise) |
| **Data assets** | Ledger data, BAS history, payment records | ATO rulings, legislation, PBRs, PCGs |
| **AI approach** | Statistical anomaly detection, forecasting | LLM-powered research with source citation |
| **Stage** | Pre-scale, architecturally mature (v1.37.0) | Seed stage, beta product, high traction |
| **Revenue model** | Per-org SaaS | Per-firm SaaS (unlimited seats) |
| **Geography** | Australia-only | Australia-only |
| **Integrations** | 18 connectors (Xero, MYOB, KeyPay, banks, ATO) | None (standalone) |
| **Team size** | Solo developer + automated CI | ~2 co-founders + early hires |
| **Funding** | Bootstrapped | $600K seed at $10M valuation |

### 2.2 Complementarity Score

| Workflow Stage | SavvyWise | ClearCompliance | Together |
|---------------|-----------|----------------|----------|
| Research a tax question | Strong | Absent | Strong |
| Interpret ATO ruling | Strong | Absent | Strong |
| Ingest financial data | Absent | Strong | Strong |
| Calculate tax obligations | Absent | Strong | Strong |
| Reconcile & lock periods | Absent | Strong | Strong |
| Prepare & lodge BAS | Absent | Strong | Strong |
| Generate evidence packs | Absent | Strong | Strong |
| Automate tax payments | Absent | Strong | Strong |
| Detect anomalies | Absent | Strong | Strong |
| Forecast future liabilities | Absent | Strong | Strong |

**Complementarity: 10/10 categories are non-overlapping.** This is the strongest possible partnership profile — zero cannibalisation risk.

### 2.3 Shared Customer Base

Both platforms target the ~45,000 registered tax agents and BAS agents in Australia (TPB register). SavvyWise's 500+ firm registrations in 3 months demonstrates rapid adoption in exactly the segment ClearCompliance needs to penetrate. SavvyWise is, effectively, an acquisition channel into the exact buyer persona ClearCompliance targets.

---

## 3. Integration Use-Cases

### UC-1: Contextual Tax Research from Compliance Workflow

**Scenario:** An accountant is preparing a monthly BAS in ClearCompliance. The GST anomaly detection flags an unusual pattern — input tax credits are 40% higher than the 6-period average. The accountant needs to verify whether a recent ATO ruling affects the GST treatment of the flagged transactions.

**Integration:** A "Research this" button in the ClearCompliance anomaly alert panel opens a SavvyWise research session pre-loaded with context:
- Tax type: GST
- Period: January 2026
- Anomaly: ITC spike, 40% above mean
- Relevant BAS labels: 1B (GST on purchases)
- Transaction descriptions (de-identified)

SavvyWise returns relevant ATO rulings, PCGs, and Private Binding Rulings. The accountant resolves the query and returns to ClearCompliance to adjust or confirm the BAS.

**Value:** Reduces context-switching. Accountant stays in workflow. Research is grounded in actual compliance data rather than abstract questions.

### UC-2: Legislative Change Alerting

**Scenario:** The ATO publishes updated NAT 1004 coefficients for 2026-27. SavvyWise's knowledge base detects the change (they monitor ATO Legal Database content). ClearCompliance needs to update its PAYGW calculation plugin.

**Integration:** SavvyWise pushes a structured alert to ClearCompliance's policy change pipeline:
```json
{
  "source": "ATO Legal Database",
  "changeType": "TAX_TABLE_UPDATE",
  "taxType": "PAYGW",
  "reference": "NAT 1004 Schedule 1",
  "effectiveDate": "2026-07-01",
  "summary": "Updated coefficient tables for 2026-27 financial year",
  "impactedCalculations": ["PAYGW"],
  "atoUrl": "https://ato.gov.au/law/..."
}
```

ClearCompliance's `AtoMonitorService` ingests this as an `AtoMonitorEvent`, auto-creates a triage ticket, and begins the encoding process per the Policy Change Pipeline (PCP-001).

**Value:** Reduces ClearCompliance's regulatory change detection latency from days (SHA-256 content polling) to near-real-time (SavvyWise's curated knowledge base). Directly addresses the #1 product risk: regulatory-change latency.

### UC-3: Compliance Chatbot Enhancement

**Scenario:** An accountant asks ClearCompliance's AI chatbot: "Can my client claim a GST credit on the $15,000 office fit-out?"

**Current behaviour:** ClearCompliance's chatbot responds with context from the client's ledger data (amounts, periods, account types) but cannot cite ATO rulings or legislation.

**Integration:** ClearCompliance's chatbot routes the interpretive component of the query to SavvyWise's research API, receives cited ATO guidance, and combines it with the client's actual financial data to produce a response that is both data-grounded and legally-cited.

**Value:** Transforms the chatbot from a data-only tool to a research+data tool. Accountants get cited answers without leaving the compliance workflow.

### UC-4: Evidence Pack Enrichment

**Scenario:** During an ATO review of a client's GST refund (retained under s 8AAZLGA), the accountant needs to provide supporting evidence for input tax credit claims.

**Integration:** ClearCompliance's evidence pack includes a new section: "Applicable ATO Guidance" — populated by SavvyWise with relevant rulings and legislative provisions that support the specific tax positions taken in the BAS. This transforms the evidence pack from pure financial data into a compliance argument.

**Value:** Stronger evidence packs. Faster ATO review resolution. Differentiated product feature for both platforms.

### UC-5: Cross-Platform Referral

**Scenario:** A SavvyWise user researches a complex FBT question and needs to actually calculate and lodge the FBT return.

**Integration:** SavvyWise displays a "Calculate & Lodge with ClearCompliance" CTA that deep-links into ClearCompliance's BAS/obligation workflow with the relevant tax type pre-selected.

**Value:** Revenue-generating referral channel for both platforms.

---

## 4. Technical Integration Architecture Options

### Option A: API-to-API (Recommended for Pilot)

```
                    ClearCompliance                          SavvyWise
                    ┌─────────────┐                      ┌─────────────┐
                    │   Webapp    │                       │   Webapp    │
                    │  (React)   │                       │  (Web app)  │
                    └──────┬──────┘                       └──────┬──────┘
                           │                                     │
                    ┌──────┴──────┐                       ┌──────┴──────┐
                    │ API Gateway │◄──── REST/JSON ──────►│  SavvyWise  │
                    │  (Fastify)  │    (mTLS + API key)   │     API     │
                    └──────┬──────┘                       └─────────────┘
                           │
                    ┌──────┴──────┐
                    │   Prisma    │
                    │  PostgreSQL │
                    └─────────────┘
```

**How it works:**
1. ClearCompliance exposes a partner API endpoint (e.g., `/v1/partner/context`) that provides de-identified compliance context (tax type, period, anomaly summary, BAS field values) to SavvyWise.
2. SavvyWise exposes a research endpoint (e.g., `/api/v1/research`) that accepts a structured query with context and returns cited ATO guidance.
3. Authentication: Mutual TLS + API key exchange. No user credentials shared.
4. Data minimisation: Only de-identified, aggregated data crosses the boundary. No TFNs, no ABNs, no PII.

**Pros:** Lowest engineering effort. Each platform maintains full control. SavvyWise doesn't need to build a public API — just a private partner endpoint.
**Cons:** Two API calls per user action (latency). Limited UX integration.
**Estimated effort:** 2-3 weeks per side (ClearCompliance: new route file + service; SavvyWise: private endpoint).

### Option B: Embedded iFrame / Web Component

```
                    ClearCompliance Webapp
                    ┌───────────────────────────────┐
                    │                               │
                    │  ┌─────────────────────────┐  │
                    │  │   BAS Workflow Page      │  │
                    │  │                         │  │
                    │  │  ┌───────────────────┐  │  │
                    │  │  │  SavvyWise Panel  │  │  │
                    │  │  │  (iframe/embed)   │  │  │
                    │  │  │  Tax research     │  │  │
                    │  │  │  with context     │  │  │
                    │  │  └───────────────────┘  │  │
                    │  └─────────────────────────┘  │
                    └───────────────────────────────┘
```

**How it works:**
1. SavvyWise provides an embeddable research widget (iframe or Web Component).
2. ClearCompliance passes compliance context via `postMessage` or URL parameters.
3. SavvyWise widget renders research results within ClearCompliance's UI.
4. SSO via JWT token exchange (SavvyWise trusts ClearCompliance's auth assertion).

**Pros:** Seamless UX. Accountant never leaves ClearCompliance. Deeper integration feel.
**Cons:** Higher engineering effort. Requires SavvyWise to build embeddable UI. CSP/CORS configuration. SSO trust establishment.
**Estimated effort:** 4-6 weeks per side.

### Option C: Webhook Event Bus

```
    ClearCompliance                              SavvyWise
    ┌─────────────┐    webhook POST             ┌─────────────┐
    │ Domain Event │───────────────────────────► │  Ingest     │
    │  Emitter     │  BAS_PREPARED, ANOMALY_    │  Handler    │
    │              │  DETECTED, PERIOD_LOCKED   │             │
    └─────────────┘                             └──────┬──────┘
                                                       │
    ┌─────────────┐    webhook POST             ┌──────┴──────┐
    │   Ingest    │◄──────────────────────────── │  Change     │
    │   Handler   │  TAX_LAW_CHANGED,           │  Detector   │
    └─────────────┘  RULING_PUBLISHED           └─────────────┘
```

**How it works:**
1. ClearCompliance emits domain events (BAS_PREPARED, ANOMALY_DETECTED, PERIOD_LOCKED) as webhook POSTs to a SavvyWise endpoint.
2. SavvyWise emits legislative change events (TAX_LAW_CHANGED, RULING_PUBLISHED) as webhook POSTs to ClearCompliance's AtoMonitorService.
3. Asynchronous. Idempotent. Retry with exponential backoff.

**Pros:** Decoupled. Event-driven. Scales independently. Enables UC-2 (legislative alerting) natively.
**Cons:** Not user-facing — needs to be combined with Option A or B for UC-1/UC-3.
**Estimated effort:** 1-2 weeks per side.

### Recommended Approach: Option A + C

Start with API-to-API for user-facing research queries (UC-1, UC-3) and webhook event bus for legislative change alerting (UC-2). Evolve to Option B (embedded widget) in Phase 2 after validating user demand.

---

## 5. Commercial Partnership Models

### Model 1: Revenue-Share Referral (Lowest Friction)

| Term | Detail |
|------|--------|
| **Structure** | Each platform refers users to the other via in-app CTAs |
| **Revenue share** | 15-20% of first-year subscription for referred conversions |
| **Tracking** | UTM parameters + partner referral codes |
| **Billing** | Each platform bills its own customers directly |
| **Exclusivity** | Non-exclusive |
| **Term** | 12 months, auto-renew |

**Best for:** Initial validation. Minimal contractual complexity. Either party can exit cleanly.

### Model 2: Bundled Offering (Medium Commitment)

| Term | Detail |
|------|--------|
| **Structure** | ClearCompliance offers SavvyWise as an add-on module |
| **Pricing** | ClearCompliance charges a bundled price; pays SavvyWise a per-seat wholesale rate |
| **Wholesale rate** | 40-60% of SavvyWise's retail per-firm price |
| **Billing** | ClearCompliance is the merchant of record for the bundle |
| **Exclusivity** | Non-exclusive, but preferential pricing for ClearCompliance |
| **Term** | 24 months with 6-month break clause |

**Best for:** Deeper integration. ClearCompliance controls the customer relationship. SavvyWise gets distribution without sales effort.

### Model 3: Technology Licensing (Highest Commitment)

| Term | Detail |
|------|--------|
| **Structure** | SavvyWise licenses its research API to ClearCompliance for embedding |
| **Fee** | Monthly platform fee ($X,000) + per-query usage fee ($0.01-0.05/query) |
| **SLA** | 99.5% uptime, <2s p95 latency |
| **Data rights** | ClearCompliance retains all customer data; SavvyWise retains all research data |
| **Exclusivity** | Exclusive in "compliance platform" category for 12 months |
| **IP** | Each party retains full IP; integration code jointly owned |
| **Term** | 24 months, renewable |

**Best for:** Deep product integration. Requires SavvyWise to build and maintain a partner API. Higher revenue potential for SavvyWise.

### Recommended Model: Start with Model 1, Contract for Model 2

Begin with revenue-share referrals to validate demand (90-day pilot). Simultaneously negotiate Model 2 terms with a trigger clause: if referrals generate >$X in ARR during the pilot, automatically transition to bundled offering.

---

## 6. Revenue Model Scenarios

### Assumptions

| Parameter | Conservative | Base | Optimistic |
|-----------|-------------|------|-----------|
| ClearCompliance firms (Year 1) | 50 | 150 | 400 |
| SavvyWise firms (Year 1) | 800 | 1,500 | 3,000 |
| Cross-referral conversion rate | 3% | 8% | 15% |
| ClearCompliance ARPU/firm | $2,400/yr | $3,600/yr | $6,000/yr |
| SavvyWise ARPU/firm (estimated) | $1,200/yr | $2,400/yr | $4,800/yr |
| Revenue share rate | 15% | 18% | 20% |

### Scenario A: Referral Revenue (Model 1)

**ClearCompliance receives from SavvyWise referrals:**

| Scenario | Firms referred | Conversions | ARR generated | CC share (18%) |
|----------|---------------|-------------|---------------|----------------|
| Conservative | 800 × 3% = 24 | 24 | $57,600 | — (CC keeps 100%) |
| Base | 1,500 × 8% = 120 | 120 | $432,000 | — |
| Optimistic | 3,000 × 15% = 450 | 450 | $2,700,000 | — |

**SavvyWise receives from ClearCompliance referrals:**

| Scenario | Firms referred | Conversions | ARR generated | SW share (18%) |
|----------|---------------|-------------|---------------|----------------|
| Conservative | 50 × 3% = 1.5 → 2 | 2 | $2,400 | — |
| Base | 150 × 8% = 12 | 12 | $28,800 | — |
| Optimistic | 400 × 15% = 60 | 60 | $288,000 | — |

**Net referral value to ClearCompliance:** SavvyWise's larger installed base generates 10x more referral volume. This is the core asymmetry: SavvyWise is the distribution channel; ClearCompliance is the monetisation engine.

### Scenario B: Bundled Revenue (Model 2)

Assume ClearCompliance charges $300/yr add-on for SavvyWise research, pays SavvyWise 50% wholesale ($150/yr):

| Scenario | CC firms with add-on | Revenue to CC | Revenue to SW |
|----------|---------------------|---------------|---------------|
| Conservative | 50 × 30% = 15 | $2,250/yr | $2,250/yr |
| Base | 150 × 50% = 75 | $11,250/yr | $11,250/yr |
| Optimistic | 400 × 70% = 280 | $42,000/yr | $42,000/yr |

### Scenario C: API Licensing (Model 3)

Assume $500/mo platform fee + $0.03/query, 200 queries/firm/month:

| Scenario | Monthly queries | Platform fee | Query fees | Total to SW |
|----------|----------------|-------------|------------|-------------|
| Conservative | 50 × 200 = 10K | $500 | $300 | $9,600/yr |
| Base | 150 × 200 = 30K | $500 | $900 | $16,800/yr |
| Optimistic | 400 × 200 = 80K | $500 | $2,400 | $34,800/yr |

### Revenue Summary

| Model | Year 1 Revenue to ClearCompliance (Base) | Year 1 Revenue to SavvyWise (Base) |
|-------|----------------------------------------|-----------------------------------|
| Referral (Model 1) | $432,000 ARR from SW referrals | $28,800 ARR from CC referrals |
| Bundled (Model 2) | $11,250 add-on margin | $11,250 wholesale |
| API License (Model 3) | Improved retention (indirect) | $16,800 licensing |

**Key insight:** The referral model is where the real money is for ClearCompliance — SavvyWise's 500+ firms (growing fast) are a distribution channel worth far more than the direct add-on revenue. For SavvyWise, the bundled/licensing models provide steadier revenue than referrals (since ClearCompliance has fewer firms today).

---

## 7. Value Proposition to SavvyWise

### What SavvyWise Gets

1. **First integration partner.** SavvyWise has zero integrations today. Being "integrated with ClearCompliance" is a credibility signal for investors, customers, and future partners. First-mover advantage in the Australian compliance integration space.

2. **Distribution into compliance buyers.** ClearCompliance's target customer (accountants managing multi-client BAS workflows) is SavvyWise's ideal power user. These are not casual tax question askers — they're daily research-intensive professionals who will generate high query volume and low churn.

3. **Revenue without sales effort.** Bundled or licensed model means SavvyWise earns recurring revenue from ClearCompliance's customer base without additional CAC.

4. **Product enrichment.** Receiving real compliance context (anonymised BAS data, anomaly patterns, tax type distributions) allows SavvyWise to tune its research relevance. Over time, this data loop creates a defensible advantage over generic tax research tools.

5. **Competitive moat.** If SavvyWise is embedded in compliance workflows, switching costs increase dramatically. An accountant won't switch away from a research tool that already knows their compliance context.

6. **Investment narrative.** "Integrated into compliance platforms" is a stronger Series A pitch than "standalone research tool."

### What SavvyWise Fears

| Fear | Mitigation |
|------|-----------|
| ClearCompliance builds its own research tool | Contractual non-compete clause for the partnership term. CC's AI chatbot uses ledger data, not ATO rulings — fundamentally different capability. |
| Data privacy liability (APP 8) | All data crossing the boundary is de-identified and aggregated. No TFNs, ABNs, or PII. Consent captured via CC's existing APP 8 consent flow. |
| Integration maintenance burden | Option A (API-to-API) requires minimal SavvyWise engineering. CC handles all UI integration. |
| Cannibalisation of direct sales | Non-exclusive agreement. SW keeps full direct sales channel. Bundled pricing set above SW's direct price floor. |
| Dependency on a pre-scale partner | Revenue-share model means SW risks nothing upfront. No minimum commitments. Pilot with exit clause. |

---

## 8. Value Proposition to ClearCompliance

### What ClearCompliance Gets

1. **Regulatory change intelligence.** The #1 product risk (regulatory-change latency) is directly addressed. SavvyWise monitors ATO Legal Database, legislation, rulings, and PCGs — exactly the sources ClearCompliance needs to track. Webhook integration (UC-2) reduces detection latency from days to hours.

2. **Distribution channel.** SavvyWise has 500+ firm registrations growing at ~150+/month. These are exactly the firms ClearCompliance needs as customers. A referral CTA in SavvyWise ("Calculate & Lodge with ClearCompliance") is worth more than any marketing campaign.

3. **Product differentiation.** "Research + Execute" is a workflow that no competitor offers. Xero doesn't do tax research. MYOB doesn't cite ATO rulings. No compliance platform embeds authoritative tax intelligence. This is a genuine moat.

4. **Chatbot upgrade.** ClearCompliance's AI chatbot currently uses ledger context but cannot cite ATO guidance. With SavvyWise integration, the chatbot becomes uniquely powerful — data-grounded AND legally-cited.

5. **Evidence pack enrichment.** Including relevant ATO guidance in evidence packs transforms them from financial records into compliance arguments. This directly supports the refund verification use case (s 8AAZLGA).

6. **Reduced support burden.** When accountants can self-serve tax research from within the compliance workflow, they don't need to email support with "how should I treat this transaction?" questions.

### What ClearCompliance Fears

| Fear | Mitigation |
|------|-----------|
| SavvyWise builds compliance features | SavvyWise is a 2-person team focused on research. Building a compliance platform with 204 endpoints, 2,211 tests, and payment automation is a multi-year effort. Not a realistic near-term threat. |
| SavvyWise API instability | Pilot validates reliability before deep integration. Circuit breaker pattern on CC side. Fallback to CC's existing chatbot if SW API is unavailable. |
| SavvyWise shuts down | Early-stage risk. Mitigation: no hard dependency. All CC features work without SW. SW integration is additive, not required. |
| SavvyWise acquired by a competitor | IP and data clauses in the partnership agreement. CC retains all customer data. 90-day wind-down period if acquisition changes terms. |
| Brand risk from beta-quality partner | Pilot with 5-10 firms before general availability. Quality gates before co-branded launch. |

---

## 9. Risk Analysis + Mitigations

### Technical Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|-----------|
| SavvyWise has no API (must build from scratch) | High | Medium | Start with Option C (webhooks) for UC-2 while SW builds partner API. Manual referral links for UC-5 in interim. |
| Latency — dual API calls slow UX | Medium | Medium | Async prefetch. Cache SavvyWise responses for 24h (legislation doesn't change hourly). Show loading state with CC's own data first, enrich with SW when ready. |
| Data privacy breach during integration | Low | Critical | Data minimisation by design. No PII crosses boundary. Mutual NDA + DPA. Separate audit logs for partner API calls. APP 8 consent already implemented in CC. |
| SavvyWise API rate-limited or throttled | Medium | Low | Circuit breaker with graceful degradation. CC chatbot falls back to keyword-only mode. |

### Commercial Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|-----------|
| Low referral conversion (< 3%) | Medium | Medium | A/B test referral placement. Use contextual CTAs (not banner ads). Track per-use-case conversion. |
| SavvyWise raises Series A and pivots strategy | Medium | Medium | Lock in 24-month partnership terms before Series A. Include change-of-control clause. |
| Competitor approaches SavvyWise for exclusive deal | Medium | High | Move fast. First mover gets preferential terms. Negotiate right-of-first-refusal on exclusive arrangements. |
| Neither platform has enough users to generate meaningful revenue | High (Year 1) | Low | Structure as zero-cost pilot. No minimum commitments. Revenue share means zero downside risk. |
| Regulatory change makes integration illegal | Very Low | Critical | Both platforms operate under same regulatory framework. Monthly compliance review of integration data flows. |

### Strategic Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|-----------|
| SavvyWise becomes a competitor | Low (next 24 months) | Critical | Non-compete clause for partnership term. CC's 18-month head start on compliance execution is substantial. |
| Integration becomes a dependency | Medium | Medium | Ensure all CC features work standalone. SW integration is additive. Feature flags for instant rollback. |
| Co-branding dilutes ClearCompliance's compliance positioning | Low | Low | CC maintains primary brand. SW appears as "Powered by SavvyWise" in research panel, not co-equal. |

---

## 10. Go-To-Market Strategy

### Phase 1: Stealth Pilot (Days 0-30)

**Audience:** 5-10 accounting firms hand-selected from SavvyWise and ClearCompliance user bases.

**What they see:**
- ClearCompliance: "Tax Research (Beta)" button in the AI features panel, linking to SavvyWise with UTM tracking
- SavvyWise: "Calculate & Lodge" CTA in research results, linking to ClearCompliance with UTM tracking

**Metrics:**
- Click-through rate on referral CTAs
- Referral-to-signup conversion rate
- Time spent in cross-platform sessions
- NPS for the integrated experience

### Phase 2: Co-Branded Launch (Days 31-60)

**Audience:** All SavvyWise and ClearCompliance users.

**Marketing:**
- Joint blog post: "Research + Execute: The Complete Australian Tax Compliance Workflow"
- SavvyWise newsletter feature (reaches 1,500+ accountants)
- ClearCompliance in-app announcement
- Accountants Daily press pitch (SavvyWise already has relationship)
- Joint webinar: Drew Pflaum (SavvyWise) + ClearCompliance demo

**Positioning:**
- To accountants: "Stop switching between research and compliance. SavvyWise + ClearCompliance = complete workflow."
- To firms: "Your team researches in SavvyWise. Your compliance runs in ClearCompliance. They talk to each other."

### Phase 3: Embedded Experience (Days 61-90+)

**Audience:** Power users and enterprise firms.

**What they see:**
- SavvyWise research panel embedded directly in ClearCompliance's BAS workflow (Option B architecture)
- Context-aware research: SavvyWise automatically shows relevant rulings based on the BAS field the accountant is editing
- Legislative change alerts in ClearCompliance dashboard, powered by SavvyWise's monitoring

---

## 11. Negotiation Leverage & Positioning Strategy

### ClearCompliance's Leverage

| Lever | Detail |
|-------|--------|
| **First integration offer** | SavvyWise has zero integrations. CC's offer is novel and can set the terms template for all future SW partnerships. |
| **Technical readiness** | 204 API endpoints, existing AI infrastructure (consent, chatbot, anomaly detection), partner-ready architecture. CC can ship the integration in weeks, not months. |
| **Compliance depth** | No other Australian platform offers CC's combination: evidence packs, hash-chained audit, reconciliation-gated locking, automated payment. SW can't find this elsewhere. |
| **Patent portfolio** | Provisional patent on evidence pack system (Ed25519 + hash chain). This IP has licensing value if the partnership deepens. |

### SavvyWise's Leverage

| Lever | Detail |
|-------|--------|
| **Distribution** | 500+ firms, 1,500+ accountants, growing rapidly. CC has far fewer users. SW is the distribution channel, not the other way around. |
| **Domain content** | ATO Legal Database, PBRs, PCGs, tax rulings — curated and structured. This is SW's moat and CC cannot replicate it without massive effort. |
| **Brand in accountant community** | Drew Pflaum is a known CPA with accounting firm credibility. SW has Accountants Daily coverage and community goodwill. |
| **Multiple suitors** | As SW grows, other platforms (Xero marketplace, MYOB add-ons, practice management tools) will approach for integration. CC must move before the window closes. |

### Negotiation Dynamics

**What ClearCompliance should push for:**
- Right-of-first-refusal on exclusive "compliance platform" integration category
- Access to SavvyWise's research API at cost (not retail)
- Co-marketing commitment (minimum 2 joint activities per quarter)
- Legislative change webhook access (UC-2) included at no extra cost

**What ClearCompliance should concede:**
- Higher referral share to SavvyWise (20% vs 15%) — CC benefits more from the distribution
- Non-exclusive agreement (SavvyWise won't accept exclusive this early)
- "Powered by SavvyWise" branding in the research panel
- Quarterly integration health reviews (shows commitment to partnership maintenance)

**What SavvyWise will likely push for:**
- Per-query revenue (not flat fee) to align payment with usage
- Non-exclusive terms
- Right to build their own compliance features in future
- Data access to anonymised compliance patterns (for product improvement)

**What SavvyWise will likely concede:**
- Private API access for ClearCompliance (they need an integration success story)
- Reasonable SLA on API availability
- Joint press release (free marketing)
- Preferential pricing for early adopter status

### Deal-Breakers

| For ClearCompliance | For SavvyWise |
|--------------------|---------------|
| SavvyWise demands exclusive rights to CC's customer data | CC demands exclusive partnership (SW can't partner with anyone else) |
| SavvyWise API has no SLA and no commitment to stability | CC requires SavvyWise to build features to CC's specification (scope creep) |
| SavvyWise requires CC to display SW branding as co-equal (dilutes CC's compliance positioning) | CC requires revenue minimums from SW in Year 1 (unrealistic for pre-scale) |
| Partnership terms prevent CC from building any AI research features independently | Terms prevent SW from ever building compliance features |

---

## 12. Partnership Roadmap (30 / 60 / 90 Day Milestones)

### Days 0-30: Establish

| Week | Milestone | Owner |
|------|-----------|-------|
| 1 | Initial outreach email sent to Drew Pflaum | CC |
| 1-2 | Discovery call: product demos, mutual Q&A | Both |
| 2-3 | NDA signed. Technical feasibility assessment | Both |
| 3 | Partnership term sheet drafted (Model 1 referral + API pilot) | CC |
| 3-4 | Term sheet negotiation | Both |
| 4 | Partnership agreement signed | Both |
| 4 | Technical kick-off: API specs, auth mechanism, data schemas | Both |

**Exit gate:** Signed partnership agreement with clear pilot scope.

### Days 31-60: Build & Pilot

| Week | Milestone | Owner |
|------|-----------|-------|
| 5-6 | ClearCompliance: Build partner route (`/v1/partner/context`), referral CTAs | CC |
| 5-6 | SavvyWise: Build private research endpoint, webhook emitter | SW |
| 7 | Integration testing in staging environments | Both |
| 7-8 | Pilot launch: 5-10 hand-selected firms | Both |
| 8 | Pilot feedback collection: surveys, usage metrics | Both |

**Exit gate:** Pilot NPS > 7. Referral CTR > 2%. No critical bugs.

### Days 61-90: Scale & Publicise

| Week | Milestone | Owner |
|------|-----------|-------|
| 9 | Pilot review. Go/no-go decision for general availability | Both |
| 9-10 | Joint blog post + press release | Both |
| 10-11 | General availability launch to all users | Both |
| 11-12 | Joint webinar for accountant audience | Both |
| 12 | Quarterly review: metrics, revenue, roadmap for Phase 2 (embedded widget) | Both |

**Exit gate:** Measurable referral revenue. User retention improvement. Roadmap for embedded experience.

---

## 13. Suggested Outreach Email Draft

**To:** Drew Pflaum, Co-founder & CEO, SavvyWise
**From:** [Your Name], Founder, ClearCompliance
**Subject:** ClearCompliance + SavvyWise — Research Meets Compliance

---

Drew,

I've been watching SavvyWise's progress — impressive traction with 500+ firms in three months. Congratulations on the seed round.

I'm building ClearCompliance, a compliance platform for Australian businesses that automates BAS preparation, tax obligation tracking, reconciliation, and evidence pack generation. We handle the execution side of compliance — calculating, lodging, paying, and proving.

The gap I keep running into: my platform knows *what* the numbers are, but it can't tell an accountant *why* a particular ATO ruling applies or *how* a legislative change affects their client's position. That's exactly what SavvyWise does.

I think there's a natural integration here:

1. **For your users:** A "Calculate & Lodge" button in SavvyWise research results that takes accountants straight into ClearCompliance's BAS workflow. Research flows into action.

2. **For my users:** A "Research This" panel in ClearCompliance that pulls relevant ATO rulings from SavvyWise when an accountant flags an anomaly or prepares a BAS. Compliance actions are informed by the latest guidance.

3. **For both of us:** Accountants get a complete workflow without switching platforms. Neither of us builds what the other already has.

I'm not proposing anything heavy — a 90-day pilot with mutual referral links, evolving into a deeper API integration if the numbers work. No exclusivity required. No upfront cost for either side.

Would you be open to a 30-minute call to explore this? I can demo the platform and walk through the technical integration options.

Best,
[Your Name]
ClearCompliance
[email] | [phone]

---

## 14. Appendix: Questions to Ask SavvyWise

### Product & Technical

1. Does SavvyWise have any API capability today, even internal? What's the technical architecture (Python/FastAPI? Django? Serverless?)
2. How is the ATO Legal Database content structured internally? Is it a vector store (RAG), fine-tuned model, or structured database with keyword search?
3. What LLM provider does SavvyWise use? (Relevant for understanding latency, cost per query, and APP 8 implications if both platforms use Anthropic.)
4. What's the current query volume? Average queries per firm per month?
5. How often is the knowledge base updated? Is ATO Legal Database monitoring automated or manual?
6. Is there a structured data format for search results (JSON), or only rendered HTML?
7. What's the average response latency for a research query?
8. Does SavvyWise store conversation history? Per-user or per-firm?

### Commercial

9. What is the current per-firm pricing? Is there a tier structure?
10. What's the current firm retention rate (even if early)?
11. Has SavvyWise been approached by other platforms for integration?
12. Is there a partner program or API access roadmap on SavvyWise's product roadmap?
13. What does Drew see as SavvyWise's 12-month product roadmap? (Specifically: "Embedded Firm Knowledge" feature — does this overlap with compliance context?)
14. What's the Series A timeline? (Important for locking in partnership terms before valuation increases.)

### Strategic

15. Does SavvyWise view compliance platforms as potential competitors or complementary?
16. Would SavvyWise consider a co-branded offering, or prefer a "powered by" relationship?
17. Is SavvyWise open to sharing anonymised usage patterns (e.g., most-searched tax types) to help ClearCompliance prioritise compliance features?
18. What's SavvyWise's position on data residency? Is all processing done in Australia? (Relevant for combined APP 8 compliance.)
19. Who at SavvyWise would lead the technical integration? (Likely Agastya Patel.)
20. Would Drew be open to a joint presentation at an accounting industry event (e.g., Accountants Daily webinar)?

---

## Appendix B: Competitive Landscape Context

### Why This Partnership Must Move Fast

| Threat | Timeline | Impact |
|--------|----------|--------|
| **Blue J** expands Australian AI capabilities | 6-12 months | Blue J (Canada, 10-year head start) already operates in Australia. If they build compliance workflow features, the CC+SW value proposition weakens. |
| **Xero/MYOB** build AI tax research | 12-24 months | Large incumbents have the data and distribution. If Xero embeds tax research, SW's standalone value decreases. |
| **SavvyWise acqui-hired by incumbent** | 6-18 months | At $10M valuation with strong traction, SW is an attractive acquisition target for Wolters Kluwer, Thomson Reuters, or even Xero. Post-acquisition, partnership terms may change. |
| **Another compliance startup approaches SW** | 3-6 months | As SW grows, other compliance tools will notice. First mover sets the template. |

**Bottom line:** The window for establishing this partnership is 3-6 months. After SavvyWise's Series A (likely Q3-Q4 2026), terms will be less favourable and competition for partnership will increase.

---

## Appendix C: Data Flow & Privacy Architecture

```
    Accountant's Browser
           │
    ┌──────┴──────┐
    │ ClearComp   │     De-identified context:
    │ Webapp      │     - Tax type (GST/PAYGW)
    │             │     - Period dates
    │   [Research │     - Anomaly type + z-score
    │    Panel]   │     - BAS field codes affected
    │      │      │     - Dollar ranges (not exact)
    │      ▼      │
    │  CC API     │────────────────────────────────► SavvyWise API
    │  Gateway    │  POST /api/v1/research            │
    │             │  Headers: X-Partner-Key            │
    │             │  Body: {context, query}            │
    │             │                                    │
    │             │◄────────────────────────────────── │
    │             │  Response: {rulings[], citations[],│
    │             │    summary, confidence}            │
    │  [Display]  │                                    │
    └─────────────┘                              ┌────┴────┐
                                                 │SavvyWise│
    Data that NEVER crosses boundary:            │Knowledge│
    - TFNs, ABNs                                 │  Base   │
    - Individual names                           └─────────┘
    - Bank account numbers
    - Exact ledger entry amounts
    - Raw transaction descriptions
    - Audit log user identifiers
```

**Privacy compliance:**
- APP 8 consent already captured in ClearCompliance (POST /v1/ai/consent)
- SavvyWise research queries treated as cross-border if SavvyWise uses a non-AU LLM provider
- If both platforms use Anthropic (USA), single consent covers both data flows
- Data minimisation: context is aggregated and de-identified before transmission
- No PII in transit. No TFNs. No ABNs. No names.

---

**Document status:** Ready for internal review before external distribution.
**Next action:** Send outreach email to Drew Pflaum after internal approval.
**Review date:** Within 7 days of creation.
