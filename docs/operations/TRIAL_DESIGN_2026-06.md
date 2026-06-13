# ClearCompliance APGMS — Trial Design

**Date:** 2026-06-13
**Driver:** Matthew (developing with Claude/agent assistance)
**Funding context:** feeds the Birchal CSF raise + lender/investor conversations
**Guiding rule:** **demo/synthetic data only** until the real-data hardening is done. This keeps the
whole trial outside privacy/TFN/residency obligations and lets us move fast and safely.

> This is an engineering + go-to-market plan, not legal/tax/financial advice. The TASA/TPB legal
> opinion and ATO DSP registration are external gates handled in Track A.

---

## What this trial can and can't do (honest framing)

| Goal | What the trial delivers | What it does NOT do by itself |
|---|---|---|
| Technical shakedown | Proves the stack runs hosted, end-to-end, repeatably | — |
| Use-case validation | Confirms the weekly tax-buffer workflow actually works for 4 personas | — |
| Real-user feedback | Honest reactions from a few trusted testers | Not a paid pilot (keep it free — see TASA gate) |
| Pre-sales / demo | A stable, seeded, shareable demo URL + script | Doesn't close sales on its own |
| **ATO DSP approval** | **Evidence** (working controls, OSF self-assessment) that *supports* registration | Does **not** grant DSP status — that's Track A, separate ATO process + EVTE conformance |
| **Investors (CSF)** | Working product + early traction to strengthen the Birchal campaign | Doesn't replace the offer doc / ASIC compliance work |
| **Loans** | A credible, demonstrable asset | Pre-revenue SaaS loans are genuinely hard — see Track B note |

---

## The core trial: 3 staged phases (≈6 weeks, capacity-aware)

Each phase has an **exit criterion** — don't move on until it's met. Phases can slip without breaking
anything; this is paced for a solo founder at moderate capacity, not a death march.

### Phase 0 — Pre-trial hardening (Week 1, ~½ day of my work for your review)
Close the small items so even the technical trial is clean. None are big.
- Add pino `redact` (tfn/password/token/authorization) — H1
- Make `acceptTerms` required in `SignupSchema` — APP 5
- Resolve the RLS claim: either set `app.current_org` per transaction or remove the DB-level-RLS wording — B1
- (Optional hygiene) run `migrateOrgTFNs` + promote the plaintext-`tfn` drop — H2
- **Exit:** `pnpm -r test` green, `docker compose up` healthy locally.

### Phase 1 — Technical shakedown (Week 1–2, demo data, you driving)
- Run locally first (Docker Desktop, PowerShell guide), then deploy to **Oracle Cloud free VM, Sydney
  or Melbourne home region**, HTTPS via Caddy.
- Verify: clean build on ARM, migrations apply, health checks, restart-survival, basic concurrent use,
  the deploy/update loop is repeatable, backups (even a nightly `pg_dump` to the VM + your machine).
- **Exit:** the app is reachable at a stable HTTPS URL, survives a reboot, and you can redeploy a code
  change in one documented command.

### Phase 2 — Use-case validation (Week 2–3, you driving every path)
- I build **4 realistic demo personas** into the seed: sole trader, cafe, tradie, online seller —
  each with a quarter of GST/PAYGW/Super/income activity so the Buffer Tracker and ATO calendar have
  something real-looking to show.
- You walk every feature end-to-end as each persona; we log every gap/bug/confusion.
- This doubles as **building the demo script** for Phases 3–4.
- **Exit:** all 4 personas complete the core weekly-buffer journey with no blocking bugs; gap list triaged.

### Phase 3 — Friendly testers (Week 3–5, 3–5 trusted people, demo data, free)
- Recruit a tradie, a cafe owner, a sole trader, and ideally an accountant you know.
- They use **demo data or their own non-sensitive figures** — **no TFNs, no real lodgment** (simulation
  mode stays on). Keep it **free** (the TASA gate means don't charge for anything advice-like yet).
- I prepare: a 1-page tester brief, a short structured feedback form (usefulness, clarity, would-you-pay,
  what's missing), and a simple NDA if you want one.
- **Exit:** ≥3 testers complete the journey; you have written feedback + at least 1–2 quotable reactions.

---

## Parallel Track A — ATO DSP approval (start now, long lead, external)

This runs alongside, not after. The trial produces the evidence; the registration is its own process.
- **Now:** set up **myID** + **RAM** linkage; refresh the **OSF self-assessment** (you already have
  `docs/compliance/dsp-osf-mapping.md` — I can update it against the now-verified controls from the audit).
- **Trial as evidence:** the working MFA, encryption, audit-immutability and tenant isolation we're
  demonstrating are exactly what the OSF questionnaire asks about. Screenshots/logs from Phases 1–3 become
  attachments.
- **The hard gate (post-trial):** real BAS/STP lodgment requires **ATO conformance testing in EVTE** and
  DSP registration approval. Keep `SIMULATION_MODE` on until that's passed. Don't let a tester or investor
  demo imply live lodgment works — show it as "sandbox/simulated."
- **Mandatory:** TLS 1.3 for any ATO interaction (already met via Caddy/your config).

## Parallel Track B — Investors & loans

- **Birchal CSF (your primary path):** the demo URL + tester feedback + the trial readiness audit + the
  DSP self-assessment together make a far stronger campaign than a deck alone. Investors fund *traction +
  credible compliance path*, both of which the trial creates. The offer document / ASIC compliance is a
  separate workstream (needs the securities-lawyer review already flagged in your CSF notes).
- **Loans — honest note:** pre-revenue SaaS with no recurring income is very hard to finance with debt,
  and given your credit-repair situation I'd treat a business loan as unlikely near-term. The realistic
  capital ladder is: **grants / R&D incentives → CSF equity → revenue**, not a bank loan. Happy to map
  grant options (e.g. R&D Tax Incentive once you have eligible spend) separately.
- **The real unlock for funding is the same as for DSP: a stable demo + a few real users who say it's
  useful.** That's what Phases 1–3 produce.

---

## Demo / investor environment (built from Phase 2–3, used in Track B)
- Stable HTTPS URL on the Oracle AU VM, seeded with the 4 personas, branded enough to not look raw.
- A 5–7 minute walkthrough script: problem → weekly buffer concept → live persona → ATO calendar →
  "here's the compliance architecture" (one slide from the audit). Same asset serves prospects and investors.

---

## Risks to respect (don't trip these)
1. **Don't take real TFNs or do real lodgment in the trial** — hardening isn't done and you're not DSP-registered.
2. **Don't charge testers** until the TASA/TPB legal opinion clears — your own audit rates that RED/FATAL.
3. **Don't imply DSP approval or live ATO lodgment** to anyone — show simulation explicitly.
4. **Keep it onshore:** Oracle **AU region**, `AI_ENABLED` off (avoids the US-processing APP 8 issue).
5. **Capacity:** this is ~6 weeks at a sustainable pace. If a week is rough, Phase slips are fine — nothing here is time-critical except your own momentum.

---

## Who does what
- **I (agent) can do now:** the Phase 0 code fixes, the 4-persona demo seed, the tester brief + feedback
  form + NDA, the OSF self-assessment refresh, and the demo/investor walkthrough script.
- **You do:** run the deployments (your machine/Oracle account), recruit the testers, set up myID/RAM,
  drive the walkthroughs, own all final compliance/legal/financial decisions.

---

## Immediate next step
Phase 0. Say the word and I'll start the three pre-trial code fixes (log redaction, `acceptTerms`,
RLS decision) and the 4-persona demo seed, all for your review before anything is committed.
