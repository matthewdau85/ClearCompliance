# AI & Machine Learning Roadmap

> Version 1.33.0 | 2026-02-19

---

## 1. What's Already Built

ClearCompliance has five AI capabilities deployed today. All degrade gracefully without an API key.

### 1.1 Anomaly Detection (Statistical — No External API)

- **Algorithm:** Population z-score on two time series per organisation
- **Signals:** PAYGW effective withholding rate, GST collected totals
- **Thresholds:** |z| > 2 = WARNING, |z| > 3 = CRITICAL
- **Minimum data:** 3 periods (practically 6+ for reliable triggers)
- **Limitation:** No seasonality correction, org-level only, population stddev biased on small N

### 1.2 BAS Forecasting (Linear Regression)

- **Algorithm:** OLS linear regression (y = slope * x + intercept)
- **Inputs:** PAYGW withheld, GST net, total — per locked period
- **Confidence:** 4+ periods = HIGH, 3 = MEDIUM, 2 = LOW, <2 = null
- **Limitation:** No seasonality, no calendar features, assumes globally linear trend

### 1.3 Natural Language Search (Claude API)

- Sends period + account context to Claude, receives structured filter JSON
- Executes Prisma query on LedgerEntry, returns up to 50 results
- **Fallback:** Case-insensitive `contains` search on description

### 1.4 Smart Categorisation (Claude API)

- Transaction description + amount sent to Claude
- Returns entryType, accountId, confidence score
- **Fallback:** Keyword matching (payroll, super, GST, ATO)

### 1.5 Compliance Chatbot (Claude API)

- Gathers org context (periods, accounts, alerts, BAS, recent entries, balances)
- 20-message conversation history persisted per session
- **Fallback:** Pattern-matched keyword responses

---

## 2. Where AI/ML Adds Value Next

### The Core Pipeline Today

```
Connectors → Ledger → Tax Calc → Allocations → Reconciliation → BAS → Payment
             (data)   (deterministic)  (deterministic)   (threshold)  (event-driven)
```

Tax calculation is and must remain deterministic — ATO-published NAT 1004 coefficients, not predictions. But everything around the calculation has ML-shaped opportunities.

### 2.1 Predictive BAS (High Value, Medium Complexity)

**What it does:** Given N quarters of ingested data, predict the next BAS period's line items before the period closes.

**Why it matters:** Businesses can pre-fund trust accounts weeks before BAS is due. Cash flow is the #1 pain point for SMEs.

**Current state:** Linear regression on locked-period totals. No seasonality, no decomposition.

**Upgrade path:**

| Stage | Model | Minimum Data | What It Predicts |
|-------|-------|-------------|-----------------|
| Current | OLS linear | 2 periods | Total PAYGW, GST, combined |
| Stage 1 | Seasonal decomposition (STL) | 8 quarters (2 years) | Per-line-item with quarterly seasonality |
| Stage 2 | Prophet / NeuralProphet | 8 quarters | Per-line-item with holidays, trend changepoints |
| Stage 3 | Gradient boosted ensemble | 12 quarters + features | Per-payee PAYGW, per-account GST, with macro indicators |

**Stage 1 is the sweet spot.** STL decomposition (Seasonal-Trend-Loess) runs locally, needs no external API, handles quarterly BAS cycles natively, and only needs 2 years of data. This is the realistic near-term path.

**Data requirements per org:**
- 8+ locked periods (quarterly) for seasonal decomposition
- Ledger entries typed as PAYROLL_GROSS, PAYGW_WITHHELD, GST_COLLECTED, GST_PAID, SUPER_CONTRIBUTED
- Ingestion consistency (no multi-month gaps)

### 2.2 Automated Pre-Funding (High Value, Low Complexity)

**What it does:** When the BAS forecast produces a high-confidence prediction, automatically transfer predicted funds from the operating account to the trust account.

**Why it matters:** Eliminates the "BAS surprise" — money is already set aside.

**How it connects to existing code:**

```
Forecast (predicted BAS total)
    |
    v
Pre-funding rule engine (new)
    | confidence >= HIGH
    | predicted total >= $X
    | org.autoPreFundEnabled = true
    v
TrustSubLedgerService.fundTrustAccount()
    | → creates FUNDING_ALLOCATED ledger entry
    | → trust balance increases
    v
When actual BAS is prepared:
    AllocationService.calculateAllocations()
    | → gap = expected - already_allocated (from pre-fund)
    | → smaller or zero gap remaining
    v
BAS lodged → OutboundPaymentService.initiatePayment()
    | → trust balance check passes (pre-funded)
    | → payment succeeds immediately
```

**The gap is small.** The trust account, allocation engine, and payment pipeline already exist. The missing piece is a confidence-gated trigger that connects forecast output to `fundTrustAccount()`.

### 2.3 Transaction Categorisation (Medium Value, Low Complexity)

**Current:** Claude API call per transaction, keyword fallback.

**Upgrade:** Fine-tuned classifier on the org's own historical categorisations.

| Approach | Training Data | Latency | Cost |
|----------|--------------|---------|------|
| Current (Claude API) | None (zero-shot) | 1-3s per txn | ~$0.002/txn |
| TF-IDF + logistic regression | 500+ categorised txns per org | <10ms | $0 |
| Sentence embeddings + kNN | 200+ categorised txns per org | <50ms | $0 |
| Fine-tuned Haiku | 1000+ txns across all orgs | 200ms | ~$0.0005/txn |

**Sentence embeddings + kNN is the sweet spot.** Precompute embeddings on historical entries (via Claude or open-source model), store in a vector column, classify new transactions by nearest-neighbour vote. Runs locally, improves with every correction.

### 2.4 Anomaly Detection v2 (Medium Value, Medium Complexity)

**Current:** Org-level z-score on 2 metrics, no seasonality.

**Upgrade path:**
- **Per-payee anomaly detection** — flag individual employees whose withholding rate deviates from their historical norm
- **Isolation Forest** — unsupervised anomaly detection across multiple features (amount, timing, counterparty, category)
- **Seasonal adjustment** — BAS quarters have inherent cycles (December quarter ≠ June quarter); adjust z-scores for expected seasonal variation
- **Cross-org benchmarking** — with consent, compare an org's ratios against anonymised industry peers

### 2.5 Smart Reconciliation (Medium Value, Low Complexity)

**Current:** Hard threshold (±1%, ±$5 absolute tolerance).

**Upgrade:** ML-assisted variance explanation.

When reconciliation shows a variance, instead of just "UNDER by $3,200", the system could:
1. Identify which specific transactions are likely missing (by comparing to historical patterns)
2. Suggest which connector might have the missing data
3. Auto-categorise the variance (timing difference vs genuine error vs rounding)

### 2.6 Compliance Risk Scoring (Lower Value Now, High Value at Scale)

**What it does:** Score each organisation's compliance risk based on behavioural signals.

**Signals available today:**
- Alert frequency and severity
- Reconciliation variance history
- BAS lodgement timing (early/late patterns)
- Payment success/failure rate
- Anomaly detection hit rate
- Wizard completion and feature adoption

**Value:** Powers tiered service (high-risk orgs get proactive outreach), pricing differentiation, and regulator-facing compliance dashboards.

---

## 3. The Path to Predicted-BAS Auto-Payment

This is the specific end-to-end flow the user asked about.

### Prerequisites

| Prerequisite | Status | Gap |
|-------------|--------|-----|
| Ingestion pipeline | Built | Need consistent multi-quarter data |
| Ledger with typed entries | Built | None |
| Tax calculation engine | Built | None (deterministic, stays as-is) |
| BAS preparation | Built | None |
| Trust account & sub-ledger | Built | None |
| Outbound payment automation | Built | None |
| BAS forecasting | Built (linear) | Needs seasonal upgrade |
| Pre-funding trigger | Not built | New service needed |
| Confidence gating | Not built | New config + rules |

### Implementation Phases

**Phase 1: Seasonal Forecasting (2-3 weeks)**

Replace OLS linear regression with STL decomposition:

```typescript
// New: services/forecastService.ts
class ForecastService {
  // Decompose historical series into trend + seasonal + residual
  // Project next period = trend(n+1) + seasonal(n+1 mod 4)
  // Confidence interval from residual variance
  async forecastNextPeriod(organisationId: string): Promise<BASForecast> {
    const history = await this.getLockedPeriodSeries(organisationId);
    if (history.length < 8) return this.fallbackLinearForecast(history);

    const paygw = this.stlDecompose(history.map(h => h.paygwCents), 4);
    const gst = this.stlDecompose(history.map(h => h.gstNetCents), 4);
    // ...
    return {
      predictedPaygwCents: paygw.forecast,
      predictedGstCents: gst.forecast,
      predictedTotalCents: paygw.forecast + gst.forecast,
      confidenceIntervalLow: ...,
      confidenceIntervalHigh: ...,
      confidence: this.assessConfidence(history.length, paygw.residualVariance),
    };
  }
}
```

- No external dependencies (STL is a well-known statistical method)
- Runs in <100ms per org
- Needs 8+ locked quarterly periods (2 years of history)

**Phase 2: Pre-Funding Engine (1-2 weeks)**

New service that connects forecast → trust account:

```typescript
// New: services/preFundingService.ts
class PreFundingService {
  async evaluatePreFunding(organisationId: string): Promise<void> {
    const forecast = await this.forecastService.forecastNextPeriod(organisationId);
    const org = await this.getOrgSettings(organisationId);

    if (!org.autoPreFundEnabled) return;
    if (forecast.confidence < org.preFundMinConfidence) return; // e.g. 'HIGH'

    const targetCents = Math.round(
      forecast.predictedTotalCents * org.preFundPercent // e.g. 0.90 = 90%
    );

    const currentBalance = await this.trustService.getBalance(organisationId);
    const deficit = targetCents - currentBalance;
    if (deficit <= 0) return; // already sufficiently funded

    await this.trustService.fundTrustAccount(organisationId, deficit, {
      source: 'AI_PRE_FUND',
      forecastId: forecast.id,
      confidence: forecast.confidence,
    });

    // Ledger entry created automatically by fundTrustAccount
    // Audit log created automatically by middleware
  }
}
```

**Phase 3: Scheduling & Guardrails (1 week)**

- Run pre-funding evaluation on a schedule (e.g. 6 weeks before quarter end)
- Org-level config: `autoPreFundEnabled`, `preFundMinConfidence`, `preFundPercent`, `preFundMaxCents`
- Hard cap: never pre-fund more than 120% of the highest historical BAS
- Manual override: owner can adjust or cancel any pre-fund
- Audit trail: every AI-initiated fund movement logged with forecast ID and confidence

**Phase 4: Closed-Loop Learning (2-3 weeks)**

After each BAS is actually lodged:
1. Compare predicted vs actual line items
2. Store prediction error as training signal
3. Adjust model weights for that org (if using per-org fine-tuning)
4. Surface accuracy metrics on the dashboard ("Last 4 predictions: ±3.2% average error")

### When Can It Work?

| Org History | Forecast Quality | Auto-Fund? |
|-------------|-----------------|-----------|
| < 2 quarters | No forecast | No |
| 2-3 quarters | Linear trend only (LOW confidence) | No |
| 4-7 quarters | Linear with basic trend (MEDIUM) | Optional (conservative %) |
| 8+ quarters | Seasonal decomposition (HIGH) | Yes (90%+ of predicted) |
| 12+ quarters | Full seasonal + trend + changepoint | Yes (95%+ of predicted) |

**Realistic timeline for a new customer to reach auto-funding:** 2 years of consistent data ingestion (8 quarterly BAS periods). This could be accelerated by importing historical data from Xero/MYOB on initial connector setup.

---

## 4. Architecture Principles

1. **Tax calculation stays deterministic.** ML predicts what the BAS *will probably be*. The actual BAS is always calculated from real ledger data using ATO-published formulas. ML never overrides the tax engine.

2. **Confidence gating on all automated actions.** No AI-initiated fund transfer without HIGH confidence + org opt-in + hard caps. Every automated action is reversible.

3. **Graceful degradation.** Every ML feature has a rule-based fallback. No API key? No problem. Insufficient data? Fall back to simpler model. Model produces garbage? Hard caps prevent damage.

4. **Audit everything.** Every AI decision is logged: forecast ID, confidence level, input data hash, model version. A regulator can trace exactly why money moved.

5. **Per-org models where possible.** Each business has unique patterns. Cross-org models are useful for cold-start, but per-org fine-tuning is the goal.

---

## 5. Technology Choices

| Capability | Recommended Tech | Reason |
|-----------|-----------------|--------|
| Seasonal decomposition | `simple-statistics` + custom STL | No Python dependency, runs in Node |
| Prophet-style forecasting | Python microservice (FastAPI) | Prophet/NeuralProphet need Python |
| Transaction embeddings | Claude API (batch) or `@xenova/transformers` | ONNX models run in Node |
| Isolation Forest | `isolation-forest` npm or Python | Lightweight, well-understood |
| Vector similarity search | pgvector extension | Already on PostgreSQL |
| Confidence intervals | Bootstrap resampling | Standard statistical technique |

**Phase 1-3 require no Python.** STL decomposition and confidence intervals can be implemented in pure TypeScript with `simple-statistics`. Python is only needed if pursuing Prophet or neural approaches in later phases.

---

## 6. Data Requirements Summary

| Feature | Min Periods | Min Entries/Period | External API? |
|---------|------------|-------------------|--------------|
| Current anomaly detection | 3 (6 ideal) | 1+ per type | No |
| Current forecast | 2 | 1+ per type | No |
| Seasonal forecast (STL) | 8 quarterly | 10+ per type | No |
| Pre-funding automation | 8 quarterly | 10+ per type | No |
| Transaction classification | N/A | 200+ historical | Optional |
| Per-payee anomaly | 3 | 5+ payees | No |
| Cross-org benchmarking | 4 per org | 10+ per type | No |
| Compliance risk scoring | 4 | Any | No |

---

## 7. Priority Ranking

| # | Feature | Business Value | Complexity | Data Needed | Timeline |
|---|---------|---------------|-----------|-------------|----------|
| 1 | Seasonal BAS forecast | Very High | Medium | 8 quarters | 2-3 weeks |
| 2 | Automated pre-funding | Very High | Low | 8 quarters | 1-2 weeks |
| 3 | Transaction classification v2 | High | Low | 200+ txns | 1-2 weeks |
| 4 | Anomaly detection v2 | Medium | Medium | 6 periods | 2-3 weeks |
| 5 | Smart reconciliation | Medium | Low | 4 periods | 1 week |
| 6 | Compliance risk scoring | Medium | Medium | 4 periods | 2 weeks |
| 7 | Cross-org benchmarking | Low (until scale) | High | 50+ orgs | 4+ weeks |

Items 1 and 2 together deliver the headline feature — "your BAS payment is pre-funded before you even prepare it" — in approximately 4 weeks of development.
