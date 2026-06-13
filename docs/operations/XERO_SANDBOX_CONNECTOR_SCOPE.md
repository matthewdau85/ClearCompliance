# Scope: Wire One Real Connector — Xero Developer Sandbox

**Date:** 2026-06-13
**Goal:** Connect the trial to a **real Xero developer sandbox** (Xero's free "Demo Company")
so the demo can show a genuine live import — OAuth consent → transactions pulled from Xero →
flowing into the Buffer Tracker — alongside the four seeded personas. No real client data, no money,
no ATO lodgment.

> **Bottom line:** this is a **configuration + live-test** task, not a coding task. The Xero
> connector and the entire OAuth/sync pipeline are already built. Estimated **½–1 day**, almost all
> of it your Xero account setup plus ironing out first-contact-with-the-real-API issues.

---

## What already exists (verified in code)

The hard part is done and is genuinely production-grade:

- **`packages/connectors/src/accounting/xero.ts`** — full OAuth 2.0 + PKCE, JWKS ID-token signature
  verification, token refresh, paginated `BankTransactions` fetch, balanced `ManualJournals` push,
  chart-of-accounts fetch, webhook HMAC-SHA256 verification, and 429 rate-limit retry.
- **HTTP flow already wired** (all under the `/v1` prefix, in `apps/api-gateway/src/routes/connectors.ts`):
  - `POST /v1/connectors/credentials` — store encrypted client ID/secret (AES-256-GCM)
  - `POST /v1/connectors/integrations` — create an integration
  - `POST /v1/connectors/integrations/:id/authorize` — returns the Xero consent URL
  - `GET  /v1/connectors/callback/xero` — handles the OAuth callback, stores tokens + tenant
  - `GET/POST /v1/connectors/integrations/:id/tenants` + `/tenant` — list/select Xero org
  - `POST /v1/connectors/integrations/:id/sync` — **imports transactions into ledger entries**
  - `POST /v1/connectors/webhooks/xero` — webhook receiver
- **Config already wired** (`packages/shared/src/config/schema.ts`): `XERO_CLIENT_ID`,
  `XERO_CLIENT_SECRET`, `XERO_WEBHOOK_KEY` env vars; credentials encrypted at rest.
- **Safety confirmed:** `SIMULATION_MODE` only fences *outbound* money and *ATO lodgment*
  (autoSweep, outboundPayment, PayTo, SBR). It does **not** touch Xero import, because Xero is
  read-only inbound data. So this connection is unblocked and cannot trigger anything dangerous.

**So there is no connector code to write.** The audit's "Xero ~70%, untested against real API" is
exactly right — the missing 30% is real-world testing and config, which is what this scope covers.

---

## What's needed

### Step A — Xero side (you, ~20–30 min)
1. Create a free **Xero developer account** at `developer.xero.com` (no paid Xero subscription needed).
2. You automatically get a **"Demo Company"** sandbox org full of realistic fake data — that's our test target.
3. **My Apps → New app** → type **Web app** → set:
   - **Redirect URI** (must match exactly):
     - Local testing: `http://localhost:3000/v1/connectors/callback/xero` (Xero allows `http` for localhost)
     - Oracle VM: `https://<your-trial-domain>/v1/connectors/callback/xero` (needs the Caddy HTTPS domain from the deploy guide)
   - **Scopes:** `openid profile email accounting.transactions.read accounting.transactions accounting.settings.read accounting.contacts.read offline_access` (these match what the connector requests)
4. Copy the **Client ID** and **Client Secret**.

### Step B — App config (trivial)
Add to `.env` (local) or the VM's `.env`:
```
XERO_CLIENT_ID=<from step A>
XERO_CLIENT_SECRET=<from step A>
# XERO_WEBHOOK_KEY=   # optional, only if testing webhooks
```
Restart the API (`docker compose up -d`). No code change.

### Step C — Walk the flow (you + me; I can script it)
Using a logged-in demo user's JWT, against `/v1`:
1. `POST /connectors/credentials` — store the Xero client ID/secret for the org.
2. `POST /connectors/integrations` — create a Xero integration (with `redirectUri`).
3. `POST /connectors/integrations/:id/authorize` — returns `authorizationUrl`.
4. Open that URL in a browser → consent in Xero → pick the **Demo Company** → Xero redirects to
   `/v1/connectors/callback/xero` → tokens + tenant stored (encrypted).
5. `POST /connectors/integrations/:id/sync` — pulls Demo Company transactions into ledger entries.
6. Open the webapp → the imported transactions appear in the dashboard / Buffer Tracker.

### Step D — Verify & capture for demo
- Confirm sandbox transactions show up with correct GST split feeding the buffer.
- Screen-record the consent → import for the investor walkthrough ("here it is connecting to a real
  accounting system, live").

---

## Effort & risk

| Item | Effort | Risk |
|---|---|---|
| Xero account + app setup | 20–30 min (you) | Low |
| Env config | 5 min | Low |
| First live OAuth round-trip | 1–2 h | **Medium** — first contact with the real API; redirect-URI exact-match and HTTPS are the usual snags |
| First real sync / response-shape issues | 1–3 h | **Medium** — "untested against real API" means Xero's real JSON may differ slightly from the typed assumptions; minor mapping fixes possible |
| Verify in Buffer Tracker + capture demo | 30 min | Low |

**Main unknown:** the connector has never met a live Xero, so expect 1–2 small fixes (a field name,
a date format, a scope) the first time real data flows. That's normal and is *exactly* the value of
doing this — it converts "70%, untested" into "proven against the real API," which is a real
de-risking milestone for both the DSP self-assessment and investors.

---

## Why this is the right "one connector" to do

- **Free and safe:** Xero's Demo Company is fake data; no subscription, no real PII, no money.
- **Highest payoff:** Xero is your most-complete connector and closest to certification — proving it
  live is the strongest single "yes it really integrates" signal for investors.
- **Read-only:** import only; `SIMULATION_MODE` stays on; nothing can lodge or pay.
- **Reusable evidence:** a working live import is a concrete artdefact for the ATO DSP OSF
  self-assessment and the Birchal campaign.

---

## What I can do next (on your go-ahead)
1. Write a small **`scripts/xero-sandbox-walkthrough.ts`** (or a ready-to-run REST sequence) that
   drives steps C1–C5 against a local instance, so you only have to do the browser consent.
2. Pre-stage the `.env` keys and a checklist.
3. Be on hand to fix any response-shape mismatches the first live sync surfaces.

You do: create the Xero developer account + app and paste in the client ID/secret (I can't create
that account for you).
