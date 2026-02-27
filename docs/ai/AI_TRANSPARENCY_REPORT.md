# AI Transparency Report & Model Cards

**Document ID:** AI-TR-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Platform Engineering
**Effective Date:** 2026-02-27
**Next Review:** 2026-08-27

---

## 1. Overview

ClearCompliance APGMS integrates five AI capabilities. All features are optional, degrade gracefully without an API key, and include mandatory disclaimers. This document provides transparency documentation (model cards) for each AI feature per the Australian AI Ethics Framework.

**Global Disclaimer (applied to all AI responses):**
> "AI-generated analysis only. Does not constitute tax, financial, or legal advice."

---

## 2. Model Cards

### 2.1 Anomaly Detection

| Field | Value |
|-------|-------|
| **Feature** | Statistical anomaly detection on PAYGW rates and GST amounts |
| **Method** | Z-score analysis (deterministic — no ML model) |
| **Input** | Historical period data (locked periods only) |
| **Output** | Anomaly alerts with severity: WARNING (\|z\| > 2), CRITICAL (\|z\| > 3) |
| **Minimum Data** | 3 periods (≥6 recommended for meaningful z-scores) |
| **Accuracy** | Deterministic — no false positives when statistical thresholds are met |
| **Bias Considerations** | Seasonal businesses may trigger false positives (e.g., retail Q4 spikes). Z-score assumes normal distribution which may not hold for all business types. |
| **Limitations** | Does not detect slowly drifting errors; requires sufficient historical data; single-variable analysis only |
| **Data Handling** | All data remains within tenant boundary; no external API calls |
| **Fallback** | N/A — always available (pure statistical calculation) |
| **Human Override** | Users can dismiss alerts; alerts do not block any workflow |

### 2.2 BAS Forecasting

| Field | Value |
|-------|-------|
| **Feature** | Forecast next-period BAS amounts based on historical trends |
| **Method** | Ordinary Least Squares (OLS) linear regression (deterministic — no ML model) |
| **Input** | Historical locked period amounts |
| **Output** | Predicted amounts with confidence levels (Low/Medium/High based on data points) |
| **Minimum Data** | 2 periods (confidence improves with more data) |
| **Accuracy** | Linear extrapolation only — accuracy degrades for non-linear trends |
| **Bias Considerations** | Systematic bias toward linear growth; does not account for economic cycles, regulatory changes, or business pivots |
| **Limitations** | Cannot predict structural changes (e.g., new tax obligations, business restructuring); confidence intervals are heuristic, not statistically rigorous |
| **Data Handling** | All data remains within tenant boundary; no external API calls |
| **Fallback** | N/A — always available (pure statistical calculation) |
| **Human Override** | Forecasts are informational only; no automated actions taken |

### 2.3 Natural Language Search

| Field | Value |
|-------|-------|
| **Feature** | Search accounts, obligations, and transactions using natural language |
| **Method** | Claude API (Anthropic) with keyword fallback |
| **Model** | Claude (latest available via Anthropic API) |
| **Input** | User search query + organisation context |
| **Output** | Ranked search results with relevance explanations |
| **Data Sent to API** | Search query, entity names and types (no financial amounts, no TFNs, no PII) |
| **Data Residency** | Anthropic API (US-hosted); query data crosses border per APP 8 |
| **Accuracy** | Depends on Claude model performance; keyword fallback ensures results even on API failure |
| **Bias Considerations** | May favour English-language queries; abbreviation handling depends on model training |
| **Limitations** | Latency depends on external API; relevance ranking is model-dependent |
| **Fallback** | Case-insensitive `contains` keyword search on entity names |
| **Human Override** | Users can always use direct filters instead of NL search |
| **Consent** | AI features require `ANTHROPIC_API_KEY` configuration (opt-in) |

### 2.4 Smart Categorisation

| Field | Value |
|-------|-------|
| **Feature** | Automatically categorise bank feed transactions to chart of accounts |
| **Method** | Claude API (Anthropic) with rule-based fallback |
| **Model** | Claude (latest available via Anthropic API) |
| **Input** | Transaction description, amount, date + organisation's account list |
| **Output** | Suggested account category with confidence |
| **Data Sent to API** | Transaction description (anonymised), account names (no financial amounts in categorisation prompt) |
| **Data Residency** | Anthropic API (US-hosted); transaction descriptions cross border per APP 8 |
| **Accuracy** | Not yet validated against production data; accuracy metrics will be established post-launch |
| **Bias Considerations** | May perform differently across industry types; training data may under-represent Australian-specific terminology |
| **Limitations** | Requires internet connectivity; categorisation quality depends on account chart quality |
| **Fallback** | Rule-based keyword matching on transaction descriptions |
| **Human Override** | All categorisations are suggestions — user confirms before posting to ledger |
| **Consent** | AI features require `ANTHROPIC_API_KEY` configuration (opt-in) |

### 2.5 Compliance Chatbot

| Field | Value |
|-------|-------|
| **Feature** | Conversational assistant for BAS compliance questions |
| **Method** | Claude API (Anthropic) with organisation context |
| **Model** | Claude (latest available via Anthropic API) |
| **Input** | User question + organisation compliance status + 20-message conversation history |
| **Output** | Contextual compliance guidance with mandatory disclaimer |
| **Data Sent to API** | User question, organisation compliance summary (obligation statuses, period states — no financial amounts, no TFNs) |
| **Data Residency** | Anthropic API (US-hosted); conversation data crosses border per APP 8 |
| **Accuracy** | Dependent on Claude model; may provide incorrect or outdated regulatory guidance |
| **Bias Considerations** | Trained primarily on general knowledge; may not reflect latest ATO guidance or rulings |
| **Limitations** | Not a substitute for professional tax advice; cannot access real-time ATO data; conversation history limited to 20 messages |
| **Fallback** | Returns error message directing user to ATO website; no degraded functionality |
| **Human Override** | Conversational — user decides whether to act on guidance |
| **Consent** | AI features require `ANTHROPIC_API_KEY` configuration (opt-in) |

---

## 3. Cross-Cutting AI Principles

### 3.1 Data Minimisation
- Financial amounts are **never** sent to external AI APIs
- TFNs, ABNs, and PII are **never** sent to external AI APIs
- Only structural metadata (entity names, descriptions, statuses) is shared
- All AI-processed data remains within tenant isolation boundaries

### 3.2 Graceful Degradation
All five AI features degrade gracefully:
- **No API key**: Features 1-2 (anomaly, forecasting) work fully (deterministic); Features 3-5 fall back to non-AI alternatives
- **API failure**: Automatic fallback to rule-based/keyword alternatives
- **No internet**: Deterministic features continue; API features show clear error state

### 3.3 Transparency
- Every AI-generated response includes the standard disclaimer
- The webapp displays `LegalDisclaimer` component on all pages with AI-augmented content
- `LegalPage.tsx` provides comprehensive "Disclaimer of Professional Advice" accessible from footer

### 3.4 Human-in-the-Loop
- No AI feature takes automated action — all outputs are suggestions or informational
- Categorisation requires explicit user confirmation before ledger posting
- Chatbot guidance includes "consult a registered tax agent" recommendation
- Anomaly alerts can be dismissed; they do not block BAS preparation or lodgment

### 3.5 Cross-Border Data Handling (APP 8)
- AI features using Anthropic Claude API involve cross-border data transfer to the US
- Only non-sensitive metadata is transferred (no financial amounts, no TFNs)
- Anthropic's data handling: API inputs are not used for model training
- Users opt in to AI features by configuring `ANTHROPIC_API_KEY`
- Data Sovereignty Assessment documents this flow: `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md`

---

## 4. Accuracy Metrics (Planned)

| Feature | Metric | Target | Current Status |
|---------|--------|--------|----------------|
| Anomaly Detection | False positive rate | < 5% at WARNING threshold | Not yet measured (deterministic — depends on data distribution) |
| BAS Forecasting | MAPE (Mean Absolute Percentage Error) | < 15% for organisations with ≥6 periods | Not yet measured |
| NL Search | Precision@5 | > 80% | Not yet measured |
| Smart Categorisation | Top-1 accuracy | > 85% | Not yet measured |
| Compliance Chatbot | User satisfaction (thumbs up/down) | > 70% positive | Not yet measured |

Accuracy metrics will be established through production usage data. Monthly reporting will begin after 90 days of production operation (Phase D3 in improvement plan).

---

## 5. Responsible AI Commitments

1. **No automated tax decisions**: AI never lodges BAS, makes payments, or modifies ledger entries without explicit user action
2. **No profiling**: AI features do not profile users or make decisions about service access
3. **Auditability**: All AI interactions are logged in AuditLog (immutable, hash-chained)
4. **Opt-in only**: AI features requiring external APIs are disabled by default
5. **Regular review**: AI accuracy and fairness will be reviewed quarterly (Phase D3)

---

## 6. Related Documents

- `docs/architecture/AI_ML_ROADMAP.md` — AI feature roadmap and technical details
- `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` — Cross-border data assessment
- `docs/legal/TERMS_OF_USE.md` — Terms of Use including AI disclaimers
- `apps/api-gateway/src/routes/ai.ts` — AI route implementations with disclaimers
- `apps/webapp/src/pages/legal/LegalPage.tsx` — Legal disclaimer page

---

*AI Transparency Report v1.0 — ClearCompliance Pty Ltd*
*Document ID: AI-TR-001*
