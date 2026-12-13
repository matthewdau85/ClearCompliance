# AI Transparency Report & Model Cards

**Document ID:** AI-TR-001
**Version:** 1.1
**Classification:** Internal
**Owner:** Platform Engineering
**Effective Date:** 2026-11-30
**Next Review:** 2027-05-30

> **Change in v1.1 (30 Nov 2026, item 4):** AI inference moved from the
> first-party Anthropic API (US) to Amazon Bedrock in Sydney
> (`ap-southeast-2`, `au` inference profile). All references to the
> Anthropic API, the Anthropic API key, and cross-border AI transfer are
> removed. Two statements in v1.0 were incorrect against the code and are
> corrected here: financial amounts **are** sent to the AI service
> (categorisation sends the transaction amount; chat sends account
> balances), and "PII stripping before send" never existed in code —
> what exists now is TFN refusal before any network call plus payload
> minimisation by design. See §3.1.

---

## 1. Overview

ClearCompliance APGMS integrates five AI capabilities. All features are optional, degrade gracefully without Bedrock configured, and include mandatory disclaimers. This document provides transparency documentation (model cards) for each AI feature per the Australian AI Ethics Framework.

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
| **Method** | Claude on AWS Bedrock (Sydney, `au` inference profile) with keyword fallback |
| **Model** | Claude Haiku (`au` profile, from environment — never hard-coded) |
| **Input** | User search query + organisation context |
| **Output** | Ranked search results with relevance explanations |
| **Data Sent to AI** | Search query, period/account structure (no TFNs; no employee records) |
| **Data Residency** | Amazon Bedrock, Sydney, Australia (`ap-southeast-2`, `au` profile — Sydney/Melbourne routing). No AI data leaves Australia. |
| **Accuracy** | Depends on Claude model performance; keyword fallback ensures results even on API failure |
| **Bias Considerations** | May favour English-language queries; abbreviation handling depends on model training |
| **Limitations** | Latency depends on external API; relevance ranking is model-dependent |
| **Fallback** | Case-insensitive `contains` keyword search on entity names |
| **Human Override** | Users can always use direct filters instead of NL search |
| **Consent** | AI features require organisation AI-processing consent (`aiDataConsentAt`) and `AI_ENABLED=true` |

### 2.4 Smart Categorisation

| Field | Value |
|-------|-------|
| **Feature** | Automatically categorise bank feed transactions to chart of accounts |
| **Method** | Claude on AWS Bedrock (Sydney, `au` inference profile) with rule-based fallback |
| **Model** | Claude Haiku (`au` profile, from environment — never hard-coded) |
| **Input** | Transaction description, amount, date + organisation's account list |
| **Output** | Suggested account category with confidence |
| **Data Sent to AI** | Transaction description, amount, date and reference as supplied, plus account codes/names. No TFNs (refused before any network call). Free-text descriptions are sent verbatim — a TFN or name in a bank-feed description would be sent, so descriptions are the residual exposure, not a designed data flow. |
| **Data Residency** | Amazon Bedrock, Sydney, Australia (`ap-southeast-2`, `au` profile — Sydney/Melbourne routing). No AI data leaves Australia. |
| **Accuracy** | Not yet validated against production data; accuracy metrics will be established post-launch |
| **Bias Considerations** | May perform differently across industry types; training data may under-represent Australian-specific terminology |
| **Limitations** | Requires internet connectivity; categorisation quality depends on account chart quality |
| **Fallback** | Rule-based keyword matching on transaction descriptions |
| **Human Override** | All categorisations are suggestions — user confirms before posting to ledger |
| **Consent** | AI features require organisation AI-processing consent (`aiDataConsentAt`) and `AI_ENABLED=true` |

### 2.5 Compliance Chatbot

| Field | Value |
|-------|-------|
| **Feature** | Conversational assistant for BAS compliance questions |
| **Method** | Claude on AWS Bedrock (Sydney, `au` inference profile) with organisation context |
| **Model** | Claude Sonnet (`au` profile, from environment — never hard-coded) |
| **Input** | User question + organisation compliance status + 20-message conversation history |
| **Output** | Contextual compliance guidance with mandatory disclaimer |
| **Data Sent to AI** | User question, organisation compliance summary (obligation statuses, period states, tax-account balances — no TFNs, no employee records). Anything the user types is sent verbatim, so a TFN typed by the user is refused by the client before any network call and the user is told why. |
| **Data Residency** | Amazon Bedrock, Sydney, Australia (`ap-southeast-2`, `au` profile — Sydney/Melbourne routing). No AI data leaves Australia. |
| **Accuracy** | Dependent on Claude model; may provide incorrect or outdated regulatory guidance |
| **Bias Considerations** | Trained primarily on general knowledge; may not reflect latest ATO guidance or rulings |
| **Limitations** | Not a substitute for professional tax advice; cannot access real-time ATO data; conversation history limited to 20 messages |
| **Fallback** | Local templated answers from organisation data; explicit "AI unavailable" notice on Bedrock failure (never a fabricated answer) |
| **Human Override** | Conversational — user decides whether to act on guidance |
| **Consent** | AI features require organisation AI-processing consent (`aiDataConsentAt`) and `AI_ENABLED=true` |

---

## 3. Cross-Cutting AI Principles

### 3.1 Data Minimisation
- **TFNs are never sent to any AI feature.** The canonical Bedrock client
  refuses text containing a checksum-valid TFN (or the words "TFN") before
  any network call. This is a backstop, not a guarantee: a TFN split across
  lines or obfuscated will pass — do not rely on it as the only control.
- **Financial amounts ARE sent to the AI service** where the feature needs
  them: categorisation sends the transaction amount, and chat sends
  tax-account balances and BAS figures. The v1.0 claim that amounts are
  never sent was incorrect against the code and is withdrawn.
- **No employee records, TFNs, or ABNs are constructed in AI payloads.**
  The structured context is aggregates (balances, counts, entry *types*),
  not individual records. The residual exposure is free text: anything a
  user types into chat/search, or anything a bank feed puts in a
  transaction description/reference, is sent verbatim.
- All AI-processed data remains within tenant isolation boundaries.

### 3.2 Graceful Degradation
All five AI features degrade gracefully:
- **No Bedrock configured**: Features 1-2 (anomaly, forecasting) work fully (deterministic); Features 3-5 fall back to non-AI alternatives
- **Bedrock failure**: Automatic fallback to rule-based/keyword alternatives (chat returns an explicit "AI unavailable" notice, never a fabricated answer)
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

### 3.5 Australian AI Processing (no cross-border AI transfer)
- AI features use Claude on Amazon Bedrock in Sydney, Australia
  (`ap-southeast-2`, `au` inference profile). No AI data leaves Australia.
- The previous cross-border transfer to the first-party Anthropic API (US)
  was removed in v1.1 (item 4). There is no US fallback and no legacy-US
  exception.
- Users opt in to AI features by organisation consent (`aiDataConsentAt`)
  and `AI_ENABLED=true` (off by default).
- Data Sovereignty Assessment documents this flow:
  `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` — **re-issue still open**
  (DSA-001 still describes the retired US path; see the item-4 PR body).
- **Automated decision-making transparency (APP 1.7–1.9, from 10 Dec 2026):**
  the Bedrock move does NOT remove the ADM duty — it applies wherever the
  AI substantially/directly informs a significantly-affecting decision
  using personal information, regardless of where the model runs. Draft
  APP 1.8 wording is in §7 below; it must be settled by a privacy lawyer
  and published in the privacy policy before 10 Dec 2026.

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
4. **Opt-in only**: AI features are disabled by default
5. **Regular review**: AI accuracy and fairness will be reviewed quarterly (Phase D3)

---

## 7. Draft Automated Decision-Making Disclosure (APP 1.8) — DO NOT PUBLISH AS-IS

> **STATUS: DRAFT ONLY — DO NOT PUBLISH. Needs privacy lawyer / adviser
> check before use. This is wording to be checked and then inserted into a
> real privacy policy; it must not be published as-is, and it must be
> published and dated before 10 December 2026 if APP 1.7 is met.**
>
> Context: from 10 December 2026, APP entities that use automated
> decision-making (ADM) which could reasonably be expected to significantly
> affect a person's rights or interests must disclose in their privacy
> policy the kinds of decisions made and the kinds of personal information
> used (APP 1.7–1.9). Whether ClearCompliance / The Elite Vending Bros Pty
> Ltd is an APP entity (small-business $3m exemption) is **for the adviser
> to confirm**; do not build on the exemption lasting. Bedrock Sydney does
> NOT remove ADM — the duty applies regardless of where the model runs.
> Before publication, the wording must describe reality: the live code
> path after item 4 is Bedrock Sydney only with TFN refusal — verify
> against the code, not the plan.
>
> **Automated decision-making**
>
> ClearCompliance uses automated processes to help your registered BAS
> agent or tax agent prepare and check BAS work. A human agent always
> makes the final decision: ClearCompliance prepares, flags, and suggests
> — it does not lodge a BAS, pay the ATO, or decide what you owe. Your
> agent reviews every BAS, obtains your approval, and remains responsible
> for the BAS service.
>
> **Kinds of decisions and flags ClearCompliance makes automatically:**
>
> 1. **Anomaly flags** — statistical checks (z-score analysis of PAYGW
>    rates and GST amounts across periods) that highlight figures that
>    look unusual compared with the rest of the file, for your agent to
>    review. A flag is not a finding of error or wrongdoing.
> 2. **BAS forecasts** — a linear-regression estimate of next-period
>    PAYGW/GST liability, shown with a confidence level. A forecast is
>    informational only; it does not set any amount.
> 3. **Transaction categorisation suggestions** — suggested GST and
>    account classifications for imported transactions, which your agent
>    reviews and can change before anything is calculated. A suggestion
>    is never treated as final.
> 4. **Natural-language search results** — ledger entries ranked by an
>    AI interpretation of a query. The underlying ledger lookup is
>    deterministic; the AI only proposes the filters.
> 5. **Explanatory answers in the in-product assistant** — plain-language
>    explanations of BAS labels and workflow steps from your file's
>    figures. The assistant does not give personal tax advice and does
>    not decide any amount.
>
> None of these processes makes a decision about a person's eligibility
> for a benefit, credit, employment, or government service, and none of
> them reports information to the ATO, a credit reporting body, or any
> regulator. Lodgement, payment, and any contact with the ATO remain
> human acts performed by your agent outside ClearCompliance, through
> their normal channel.
>
> **Kinds of personal information used:**
>
> To produce the flags, forecasts, and suggestions above, ClearCompliance
> uses only the information already in the client file for the BAS work
> your agent is doing: BAS figures and labels; transaction descriptions,
> amounts, and dates from your accounting file; payroll information
> including pay, PAYG withholding, and superannuation amounts; and the
> text your agent types into the assistant. Your **Tax File Number is
> never sent to any AI feature and is never used in any automated
> decision-making**.
>
> **Human review and your choices:**
>
> Every automated flag, forecast, or suggestion can be reviewed, accepted,
> changed, or dismissed by your agent, and the agent's decision — not the
> automated output — is what goes into the BAS and the evidence pack. If
> you do not want your information used by the AI-assisted features
> (categorisation suggestions, search, and the in-product assistant),
> tell your agent: AI help is off by default and is only switched on for
> your file with your agent's recorded consent, which you may withdraw at
> any time by telling your agent. Withdrawing consent does not affect BAS
> work already done, and your agent can continue to prepare your BAS
> without the AI-assisted features.
>
> **Where the processing happens:**
>
> Automated processing for client and tax data runs only through Amazon
> Bedrock in Sydney, Australia; no client or tax data is sent to any AI
> provider outside Australia.
>
> **Contact and complaints:** [entity name, contact email, and OAIC
> complaint route to be inserted by the adviser.]

### Checklist before this draft may be published

- [ ] Privacy lawyer/adviser has reviewed and settled the wording,
      including whether the small-business exemption applies.
- [ ] The "where the processing happens" paragraph states the **actual**
      AI path (Bedrock Sydney only) — verified against the code.
- [ ] The inventory of automated decisions above has been checked against
      the **live** system: every anomaly score, forecast, categorisation,
      search, and chatbot flow that exists in code is listed; nothing
      listed is aspirational.
- [ ] TFN statement aligned with the written TFN-handling policy.
- [ ] A real APP 1 privacy policy exists to put this section into, with
      APP 5 collection notices and a consent record (who consented, to
      what version, when) plus a withdrawal path.
- [ ] Published and dated **before 10 December 2026**.

## 8. Related Documents

- `docs/architecture/AI_ML_ROADMAP.md` — AI feature roadmap and technical details
- `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` — Cross-border data assessment
- `docs/legal/TERMS_OF_USE.md` — Terms of Use including AI disclaimers
- `apps/api-gateway/src/routes/ai.ts` — AI route implementations with disclaimers
- `apps/webapp/src/pages/legal/LegalPage.tsx` — Legal disclaimer page

---

*AI Transparency Report v1.1 — ClearCompliance Pty Ltd*
*Document ID: AI-TR-001*
