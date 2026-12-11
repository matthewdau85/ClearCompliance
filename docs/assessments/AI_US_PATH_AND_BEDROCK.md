# AI US path and Bedrock reconciliation

**Date:** 29 November 2026
**Base verified:** live main `d7e5d69`.
**Status:** DRAFT PR only. Nothing merged, nothing deployed, no vendor contacted.

## 1. The live path in code is Anthropic US (flagged, not deleted)

`services/aiService.ts` calls `https://api.anthropic.com/v1/messages` (model `claude-sonnet-4-5-20250929`) from three places:

| Call site | What is sent |
|---|---|
| `naturalLanguageSearch` | The user's query + period/account lists (JSON) |
| `categorizeTransaction` | The bank transaction (description, amount, date, reference) + account list |
| `chat` | The system prompt (organisation context JSON) + the last 20 chat messages + the user's message |

There is **no Bedrock client on main**. The blind-spot review (§3 R-10) reports **three Bedrock clients in three unmerged trees** with different model IDs, config shapes, and test fakes. Those trees were not verified in this session (no PR numbers are asserted here).

### What this PR does about it

- **Flags, does not delete.** The service header now states plainly that this is the first-party Anthropic US path, that it is off by default, and that it is not AU-hosted, de-identified, or per-client consented. Deleting the path outright would remove the AI feature; that is a product decision for Matthew, not a security patch. If the decision is to delete it, the deletion is: remove `callClaudeAPI` and its three call sites (the statistical anomaly/forecast paths do not call any external API and stay).
- **Strips TFN-like patterns before transmission** (`utils/aiSanitize.ts`, choke point `callClaudeAPI` + structural sanitising at the categorise site). Pattern-based, checksum-gated — a backstop, not a guarantee (see §3).

## 2. Consent model — what exists and what does not

What exists today (verified on main):

- `AI_ENABLED=false` by default; the AI routes refuse to serve when it is off.
- Org-level consent: `POST /ai/consent` (requires `ORG_SETTINGS_MANAGE`) sets `organisation.aiDataConsentAt` to now. `requireAiConsent` blocks the chat/search/categorise endpoints until it is set.
- The cross-border notice (`routes/ai.ts`) now states plainly that data goes to Anthropic in the USA, is identified (not de-identified), and that TFN-like patterns are stripped on a best-effort basis.

What does NOT exist (do not claim otherwise):

- **No per-client consent.** Consent is a single org-level timestamp, set by whoever holds org-settings permission. There is no per-client consent record, no per-client toggle, and no way for an individual client (whose TFN/pay data is in the org's books) to consent or refuse.
- **No withdrawal endpoint.** Once `aiDataConsentAt` is set there is no API to withdraw it (only a manual DB edit). No notice-version record: if the notice wording changes, there is no record of which version an org consented to.
- **No AI-output review trail.** A practitioner remains accountable for AI output (TPB(GS) 55/2026); the code keeps no record of who reviewed an AI answer before acting on it.
- **No token caps / metering, no prompt-injection defence, no Bedrock Guardrails** on main.

Until per-client consent exists, the honest product rule is: **AI stays off for any org that has not recorded org-level consent, and agents must be told the AI path is org-consented only** — the trial agreement and agent onboarding must say so.

## 3. Sanitisation — what it does and its limits

`utils/aiSanitize.ts`:

- Masks 9-digit runs (3-3-3, spaces/dashes optional) **only if they pass the TFN check-digit algorithm** (mirrors `TfnService.isValidTFN`), so ordinary 9-digit numbers are left alone.
- Masks any digit run explicitly labelled as a TFN ("TFN 123 456 782"), including 8-digit legacy TFNs.
- Never touches numbers (amounts pass through unchanged); ABNs are not masked (public identifier).
- Applied at `callClaudeAPI` (user message + every history message) and structurally to the transaction object at the categorise site. Redactions are counted and warned about (count only, never the text).

Limits:

- A TFN split across lines, with dots, or otherwise obfuscated will pass through.
- The user's message is still **stored** in `aiChatMessage` (org's own DB) before sanitisation — sanitising the outbound call does not scrub what the user typed into the stored history. Stored history containing a TFN is the org's data at rest (encrypted at rest only if the DB is), not a cross-border disclosure — but agents should still be told not to type TFNs.
- The system prompt (structured org context) is not rewritten — it contains no TFN fields by design (periods, accounts, balances). If a future context field carries identifiers, it must be added to the sanitiser, not assumed safe.

## 4. Bedrock reconciliation — FLAGGED FOR MATTHEW (do not reconcile here)

The three Bedrock clients in the three unmerged trees must be reconciled to **ONE** before any of them merges. This PR deliberately does not reconcile them: picking the client is a product/architecture decision (model ID, config shape, test fakes, AU region pinning, Guardrails) that needs Matthew's call, and reconciling in this PR would hide the choice inside a security patch.

What the chosen client must have before it merges (acceptance criteria for the reconciling PR):

1. Region pinned to `ap-southeast-2` (Sydney) with no US fallback.
2. One model ID, one config shape, one set of test fakes.
3. Bedrock Guardrails (or equivalent) enabled; prompt-injection handling documented.
4. Token caps / metering, so a runaway chat cannot produce an unbounded bill.
5. The same TFN sanitiser applied (it is provider-independent).
6. Per-client consent + withdrawal (see §2) or an explicit decision, recorded, that org-level consent is sufficient for the trial — with the TPB AI guidance (TPB(GS) 55/2026) cited.
7. The first-party Anthropic path deleted or put behind an explicit, separate opt-in once Bedrock lands — not left running in parallel silently.

## 5. What still needs a human

- The Bedrock choice (§4).
- Per-client consent design (§2) — product + privacy advice.
- Whether to delete the Anthropic path outright (§1).
- No pen test, no DPA for Anthropic, no APP 8 assessment update reflecting the sanitiser.
