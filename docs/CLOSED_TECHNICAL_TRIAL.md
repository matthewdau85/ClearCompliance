# Closed Technical Trial — Framework ($0)

> **Status:** DRAFT framework only. No trial has started, no participants have
> been recruited, no dates have been set, and no data has been collected.
> This document describes *how* a trial would run, so the decision to run
> one can be made on a written basis. Nothing in this document authorises
> contact with any person, any spend, any lodgement, or any use of real
> client data.
>
> **Cost target:** $0. Every item in §11 is marked $0 or PAID (out of scope).
> If any item stops being $0, the trial does not proceed until the cost is
> approved separately.

## 0. What ClearCompliance is (and is not) today

- ClearCompliance is a **prototype** Australian PAYGW / GST compliance
  platform: TypeScript monorepo (Fastify API, React webapp, Prisma).
- BAS calculation fix PR #121 passes 10/10 local tests (29 Nov 2026).
  That is a local test result, not proof of accuracy on real returns.
- **PayTo / trust features are mock only. `SIMULATION_MODE` is on by
  design.** No real money moves in this product in any trial.
- **No DSP registration, no EVTE, no PVT, no ATO whitelisting.** No live
  ATO service can be used. No live Xero data has flowed through the
  product. There are no users and no revenue.
- Legal opinions are **outstanding** (AFSL, AML/CTF, Banking Act,
  TASA / Tax Practitioners Board). See
  [`docs/LEGAL_OPINIONS_REQUIRED.md`](./LEGAL_OPINIONS_REQUIRED.md).
  Nothing in this trial substitutes for those opinions.

This trial is therefore a **closed technical trial of a prototype**, not
a product launch, not a pilot with paying customers, and not a
demonstration that the product is ready for market.

Related docs (do not duplicate — this framework sits alongside them):

- [`docs/demo/DEMO_GUIDE.md`](./demo/DEMO_GUIDE.md) and
  [`docs/demo/DEMO-SCRIPT.md`](./demo/DEMO-SCRIPT.md) — how to demo the
  product. A demo is a scripted walkthrough; this trial is hands-on use
  by BAS agents on synthetic, then read-only sandbox, data.
- [`docs/LOCAL_PROTOTYPING.md`](./LOCAL_PROTOTYPING.md) — local mock /
  real modes for developers.
- [`docs/BAS_ACCURACY_TEST_GUIDE.md`](./BAS_ACCURACY_TEST_GUIDE.md) —
  how BAS accuracy is tested locally. The trial reuses that method on
  trial returns (§5).
- [`docs/TRIAL_RECRUITMENT.md`](./TRIAL_RECRUITMENT.md) — how the
  cohort is recruited (channels, offer, scripts, objections). No
  participant is named in either document.

## 1. Trial type

| Rule | Detail |
|---|---|
| Money | **Simulated money only.** No real TFN, no real bank account, no real payment, no real lodgement with the ATO. Ever. |
| Mode | `SIMULATION_MODE` **stays on** for the whole trial. If it is found off, the trial stops (§7). |
| Access | Invite-only. No public signup, no open beta, no waitlist. |
| Data | Synthetic data first (§4, Phase 1), then **read-only Xero sandbox** data only (Phase 2). No live client Xero data, no production Xero connection. |
| Lodgement | **No lodgement.** BAS returns prepared in the trial are never lodged. The agent's normal process remains the lodgement path throughout. |
| Advice | ClearCompliance gives **no tax advice** in the trial. Agents apply their own professional judgement; the product is a calculation / preparation aid under test. |

## 2. Cohort

- **3 BAS agents** (registered BAS agents), each with **1–2 clients**
  represented in the trial — so 3–6 client entities in total.
- Small on purpose: 3 agents is enough to surface workflow and accuracy
  problems and small enough to run safely with one operator.
- **Cohort is to be recruited, not named.** No participant, agent, or
  client is named in this document or in the recruitment plan. Names are
  added only to the (private, off-repo) trial register once a signed
  participation agreement exists (§8).
- Selection criteria (all must hold):
  1. Registered BAS agent, in good standing.
  2. Currently prepares BAS for at least one small-business client.
  3. Willing to run the trial workflow in parallel with their normal
     process (never instead of it) and to check every figure manually.
  4. Willing to attend a weekly 30-minute check-in for 6 weeks.
  5. No conflict of interest with the operator (e.g. not a family member
     acting as a favour — the feedback must be honest, including negative).
- If fewer than 3 agents are recruited, the trial does **not** start
  with 1–2 and call it a trial — it waits, or it is redesigned. A
  1-agent trial cannot test cross-tenant isolation (§5) or give a
  meaningful go/no-go signal.

## 3. Scope — one workflow only

### In scope (the single workflow under test)

```
Xero import → BAS preparation → agent review → client approval → evidence pack
```

1. **Xero import** — read-only import from a Xero sandbox (Phase 2) or
   from the synthetic dataset (Phase 1).
2. **BAS preparation** — the product calculates the BAS from the
   imported data.
3. **Agent review** — the agent checks every figure against their own
   manual calculation before anything proceeds.
4. **Client approval** — the (synthetic / sandbox) client approves the
   prepared BAS inside the product. This is an approval of a *draft
   prepared for testing*, not an approval to lodge.
5. **Evidence pack** — the product generates a signed evidence pack for
   the return, which must verify offline (§5).

### Explicitly out of scope / frozen

| Item | Status in this trial |
|---|---|
| Desktop app | Out of scope — not used, not tested |
| Mobile app | Out of scope — not used, not tested |
| PayTo live debit | **Frozen — mock only.** No live debit is attempted |
| Trust money movement | **Frozen — mock only.** No real money moves |
| AI chatbot | Out of scope — not used as a trial workflow (it may be visible in the UI; agents are told not to rely on it) |
| Real lodgement / ATO filing | **Prohibited** (§1) |
| Pricing, billing, Stripe checkout | Out of scope — no money is charged or taken |
| New features requested mid-trial | Frozen — requests are logged for after the trial, not built during it |

Anything not listed as in scope is out of scope. If an agent asks for
something out of scope, the answer is "logged, not in this trial".

## 4. Data

- **Phase 1 — synthetic data only.** Invented businesses, invented
  figures. No real TFN, ABN, bank account, name, or address. Synthetic
  data is labelled `SYNTHETIC — NOT REAL` everywhere it appears.
- **Phase 2 — read-only Xero sandbox only.** A Xero demo/sandbox
  organisation, read-only connection. No production Xero organisation,
  no live client data.
- **Never:** real TFNs, real bank details, real client names/addresses,
  or exports of live client data into the trial environment.
- **Data residency:** no trial data (including PII) leaves Australia
  without the participant's consent (§5, §8). If any component would
  send data offshore, that component is disabled for the trial.
- **Separation:** each agent's trial data is isolated per tenant.
  Cross-tenant access is tested deliberately (§5) and any leak is a
  kill criterion (§7).
- **Close-out:** all trial data is returned or deleted at the end
  (§9). Participants confirm deletion in writing.

## 5. Success criteria — written before day 1

These are the pass/fail measures. They are fixed **before** the trial
starts and are not rewritten mid-trial to fit the results. "Partial
pass" is recorded as a fail against that criterion, with the reason.

| # | Criterion | Pass threshold | How measured |
|---|---|---|---|
| 1 | **BAS accuracy** | **100% vs manual** on 10 returns | Each trial BAS is independently calculated by hand (or in the agent's existing tool) and compared field-by-field. Method: [`docs/BAS_ACCURACY_TEST_GUIDE.md`](./BAS_ACCURACY_TEST_GUIDE.md). One wrong field = criterion failed. |
| 2 | **Time saved** | Measured, not assumed | Agent records time on the trial workflow vs their current process for the same return. Success is a *measured* saving (or a measured nil/negative result, honestly reported). No target % is promised in advance. |
| 3 | **Evidence pack verifies offline** | 100% of packs verify | Every evidence pack generated in the trial is verified offline (no network, no server) by someone other than the person who generated it. A pack that does not verify = criterion failed. |
| 4 | **Zero cross-tenant leaks** | Zero | Deliberate cross-tenant access attempts during the trial (agent A tries to see agent B's data, and vice versa). Any success = criterion failed and a kill event (§7). |
| 5 | **Zero PII outside Australia without consent** | Zero | Audit of where trial data went (logs, exports, support tickets). Any PII found outside Australia without that participant's consent = criterion failed. |
| 6 | **Agent trust** | No agent says "I wouldn't trust this with a client" | Asked directly at the go/no-go review (§6). One such answer = kill criterion (§7), not just a failed criterion. |
| 7 | **No unresolved critical defect** | Zero open criticals at go/no-go | Any defect that could produce a wrong BAS figure or expose data is "critical" and must be fixed *and re-tested* before go/no-go. Unfixed at review = fail. |

Results are recorded per criterion, per agent, in the trial log (a
private, off-repo file — never in this repo, because it contains
participant feedback). The go/no-go decision (§6) is made against this
table, not against a general impression.

## 6. Run plan

Total: **6 weeks** from first onboarding session to go/no-go review.
No dates are set in this document — dates are set only when the cohort
is recruited and are recorded in the trial register.

### Weeks 1–2 — Onboarding

| Step | Detail |
|---|---|
| Legal | Participation agreement signed by each agent (and client consent where a sandbox client entity is involved) — see §8. No access before signature. |
| Demo | 1-hour guided demo per agent (uses [`docs/demo/DEMO_GUIDE.md`](./demo/DEMO_GUIDE.md)). Agents are shown the mock boundaries explicitly: what is simulated, what is not connected, what must never be relied on. |
| Environment | Trial environment set up, `SIMULATION_MODE` verified on, tenant isolation verified, synthetic dataset loaded. |
| Xero sandbox | Read-only Xero sandbox organisation connected and verified read-only (a write attempt is tested and must fail). |
| Baseline | Each agent records their current process and time-per-BAS for the same kind of return, so §5 criterion 2 has a baseline. |

**Gate:** onboarding is not complete until every agent has signed,
seen the demo, and had a successful synthetic-data run end-to-end.
If onboarding is not complete by the end of week 2, the trial start
slips — it does not start incomplete.

### Weeks 3–6 — Live-data phase (sandbox data, not live clients)

- Each agent runs the §3 workflow on their 1–2 sandbox client entities.
- Agents run the trial workflow **in parallel** with their normal
  process and check every figure manually. The trial output is never
  the only copy and never the lodged copy.
- **Weekly check-in** (30 minutes, per agent or as a group — the
  agents' preference): what worked, what was wrong, time taken,
  defects found, trust level. Notes go in the trial log.
- Defects are logged with severity; critical defects pause that
  agent's trial work until fixed and re-tested (§5, criterion 7).
- Week 6 includes the final accuracy count (10 returns, §5) and the
  evidence-pack offline verification.

### After week 6 — Go / no-go review

- Review against the §5 table, criterion by criterion, with the
  agents' input (including their answer to the trust question).
- Possible outcomes:
  - **GO** — all criteria pass: proceed to plan the *next* stage
    (which is a separate decision, with its own costs and legal
    gates — a GO here does not authorise a paid pilot, DSP work, or
    live data).
  - **NO-GO** — any criterion fails or any kill criterion fires:
    trial ends, close-out (§9) runs, findings are written up.
  - **GO WITH CONDITIONS** — only for non-critical, named conditions
    with an owner and a re-test; a failed accuracy, leak, or trust
    criterion can never be "conditional".
- The decision, the §5 table, and the reasons are written up in a
  short trial report (private, off-repo) and a one-page summary may be
  added to this repo afterwards — without naming participants.

## 7. Kill criteria — trial stops

Any one of these stops the trial **immediately** for the affected
agent, or for the whole trial if the cause is systemic. "Stops" means:
stop using the product for trial work, preserve the evidence (logs,
packs, screenshots), tell the other agents, and do not restart until
the cause is understood and fixed and re-tested.

1. **Any BAS error** — any trial BAS figure that is wrong against the
   manual calculation, however small. (A wrong cent is a wrong BAS.)
2. **Any data leak** — any agent seeing another agent's data, any
   trial data appearing where it should not be, any unauthorised
   access.
3. **Any agent saying "I wouldn't trust this with a client"** — in
   those words or in substance. This is a judgement call the agent
   owns; it is not argued with.
4. **`SIMULATION_MODE` found off**, or any real money / real lodgement
   attempted or occurring.
5. **Any real TFN / bank detail entered** into the trial environment.
6. **Any PII found outside Australia** without that participant's
   consent.
7. **Any participant withdraws** (§8) — their part stops at once; the
   rest of the trial continues only if the §2 cohort minimum (3 agents)
   still holds.

After a kill event, the operator writes a short incident note (what
happened, what was preserved, what was told to whom) within 48 hours.
The note is private and off-repo.

## 8. Consent — trial participation agreement (template outline)

A participation agreement must be **signed before any access is
given**. This section is an outline of what must be in it — it is not
legal advice and not a substitute for the legal opinions in
[`docs/LEGAL_OPINIONS_REQUIRED.md`](./LEGAL_OPINIONS_REQUIRED.md).
If a lawyer reviews the agreement, their version governs.

The agreement must cover, at minimum:

1. **Parties** — the operator (The Elite Vending Bros Pty Ltd, the
   company behind ClearCompliance) and the participating BAS agent
   (and, where relevant, the client entity whose sandbox data is used).
2. **Simulated money only** — no real money, no real TFN/bank details,
   no real lodgement, `SIMULATION_MODE` on throughout. The participant
   agrees not to enter real identifiers or attempt a real lodgement.
3. **No tax advice** — ClearCompliance provides no tax advice in the
   trial; the agent remains responsible for their own professional
   work and for any return actually lodged through their normal process.
4. **No lodgement** — nothing prepared in the trial will be lodged;
   the agent's normal process remains the lodgement path.
5. **No ATO endorsement, no DSP status** — the product is not
   registered with the ATO as a DSP, has not passed EVTE/PVT, and is
   not endorsed by the ATO or by Xero. The participant is told this
   in plain language.
6. **No payment** — no fee is charged and no payment is made to
   participants (see §10 for the non-monetary value exchange).
7. **Data use** — what data is collected (trial BAS figures, timings,
   feedback, logs), what it is used for (improving the product and
   writing the trial report), who sees it, that it stays in Australia
   unless the participant consents otherwise, and that no participant
   is named publicly without separate written consent.
8. **Confidentiality** — both sides keep the other's confidential
   information confidential; the product's prototype status and any
   defects found are not disclosed publicly by the participant without
   agreement.
9. **Withdrawal** — the participant may withdraw at any time, for any
   reason, without penalty; on withdrawal their data is returned or
   deleted under §9 and their access is revoked within 2 business days.
10. **Liability limits** — the prototype is provided "as is" for
    testing; the operator's liability is limited as the agreement
    states (to be settled by legal advice — do not invent a cap here);
    nothing in the agreement limits liability that cannot legally be
    limited. The agent remains liable for their own professional work.
11. **Intellectual property** — feedback and suggestions may be used
    to improve the product; the agent's own client data and work
    product remain theirs.
12. **Term and close-out** — the trial term (6 weeks from onboarding
    completion), and the §9 return/deletion obligations.

## 9. Data return / deletion — close-out

At the end of the trial (go/no-go review done, or earlier on a kill
event or withdrawal), for **each** participant:

1. The participant is offered a copy of **their own** trial data
   (their trial BAS figures, their evidence packs, their feedback) in
   a portable form.
2. After they confirm receipt (or decline the copy), their data is
   **deleted from the trial environment**, including backups that
   contain it, within 10 business days — or sooner if they ask.
3. Access is revoked (accounts disabled, sandbox connections removed).
4. The operator confirms deletion **in writing** to the participant.
5. What is kept: the anonymised trial report (counts and findings,
   no names, no figures traceable to a real business) and the signed
   participation agreements (kept for the period legal advice says is
   required, then destroyed).
6. If deletion cannot be completed (e.g. a backup cannot be purged
   within the window), the participant is told why, what remains,
   where it is, and when it will be gone — before the window expires.

No trial data is retained "just in case", and no trial data is reused
for marketing without separate written consent.

## 10. Recruitment

See [`docs/TRIAL_RECRUITMENT.md`](./TRIAL_RECRUITMENT.md) for the full
plan: $0 channels, the non-monetary offer, the time/data/feedback ask,
outreach and follow-up scripts, what must never be promised, and how
to handle no-replies and objections (including "not without DSP" and
"who holds the money").

Summary: recruit 3 BAS agents through $0 professional channels; offer
early access, product influence, and a verified BAS-accuracy report
for their own practice — **no money, no lodgement, no tax advice, no
ATO endorsement, no guarantee the product will launch**. No contact
is made on the operator's behalf by anyone else; the operator sends
the messages personally.

## 11. $0 checklist — provable zero cost

Every line is $0 or PAID-and-out-of-scope. Total trial cost must be
**$0**. If any line becomes non-$0, stop and get separate approval
before spending.

| Item | Cost | Notes |
|---|---|---|
| Trial environment (local / existing hosting already paid for other purposes) | $0 | No new hosting bought for the trial; if new hosting is needed, it is not $0 and needs approval |
| Synthetic dataset creation | $0 | Operator time only |
| Xero sandbox / demo organisation | $0 | Xero demo org; no paid Xero subscription |
| Demo sessions (video call) | $0 | Existing free tooling |
| Weekly check-ins | $0 | Operator + agent time only |
| Evidence-pack verification (offline) | $0 | No tool purchase |
| Participation agreements (template from §8 outline) | $0 | Operator-drafted outline; see paid gate below |
| Trial log / report writing | $0 | Operator time only |
| Agent time | $0 | No payment to participants (§8, §10) |
| **Total** | **$0** | |

### Paid gates — explicitly OUT of this trial

These are real costs that a later stage may need. They are **not**
part of this trial, not budgeted here, and not to be started as a
side-effect of the trial:

| Paid gate | Why it is out |
|---|---|
| Legal opinions (AFSL, AML/CTF, Banking Act, TASA/TPB) | Required before any live / paid stage; see [`docs/LEGAL_OPINIONS_REQUIRED.md`](./LEGAL_OPINIONS_REQUIRED.md). A lawyer-drafted participation agreement is also a paid item if one is commissioned — the §8 outline is not a substitute. |
| Penetration test | Required before live data; not needed for synthetic + read-only sandbox, and not in this trial. |
| Insurance (professional indemnity / cyber) | Required before a live stage; not in this trial. |
| DSP PVT / EVTE / whitelisting | ATO process with its own costs and timeline; not in this trial. |
| Live Xero (paid subscription / production connection) | Not in this trial — sandbox only. |
| Paid recruitment (ads, recruiter, paid listings) | Not in this trial — $0 channels only (§10). |

## 12. What "done" looks like

The framework is done when this document and the recruitment plan are
reviewed and the go/no-go for *starting* recruitment is made. The
trial itself is done when the §6 go/no-go review is held, the §5 table
is complete, and §9 close-out is confirmed in writing for every
participant — including in the NO-GO case, which is a valid and useful
outcome.

---

*Draft framework, 29 Nov 2026. No participants recruited, no dates set,
no money spent, no lodgement made. Do not treat this document as
approval to start the trial — it is the document the start decision is
made against.*
