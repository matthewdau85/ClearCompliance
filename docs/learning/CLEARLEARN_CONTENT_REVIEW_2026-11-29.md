# ClearLearn Content Review — 29 November 2026

Review of the ClearLearn training content and the Help Centre, done against
the repository (not against any external audit). All seed content lives in
`apps/api-gateway/src/services/clearLearnService.ts`
(`getClearLearnCourseData()`); the Help Centre is
`apps/webapp/src/pages/help/HelpPage.tsx`; the course pages are
`apps/webapp/src/pages/learn/LearnPage.tsx`.

## What is actually there (counted from the seed data)

| Item | Count |
|---|---|
| Courses | **20** (Modules A–D: debt prevention 1–4, platform mastery 5–9, tax fundamentals 10–16, compliance 17–20) |
| Lessons | **62** (20 course slugs + 62 lesson slugs = 82 `slug:` entries) |
| Quiz questions | **17** across the 62 lessons (most lessons have 0–1 questions) |
| Help Centre sections | **25** (dashboard, periods, ledger, BAS, evidence, obligations, alerts, incidents, integrations, AI, Learn, audit, regulator, settings, tax, accounts, allocations, reconciliation, PayTo, trust, agents, tokens, profile, wizard, auto-ingest) + Getting Started (4 steps) + keyboard shortcuts + topic search |

## Fixed in this PR

| # | Location | Was | Now | Source |
|---|---|---|---|---|
| 1 | PAYGW lesson (`what-is-paygw`) | Tax-free threshold $18,200 "(2024-25)" | "(2025-26)" | Threshold unchanged at $18,200 in 2025-26; only the year label was stale |
| 2 | FBT lesson (`fbt-overview`) | "FBT Rate: 47% (2024-25)" | "(2025-26)" | FBT rate 47% for the FBT year 1 Apr 2025–31 Mar 2026 |
| 3 | FBT quiz | "What is the FBT rate for 2024-25?" | "for 2025-26?" | Same as #2 (answer 47% unchanged) |
| 4 | LCT lesson (`wet-lct`) | "Key Facts (2024-25)", thresholds $91,387 / $80,567 | "(2025-26)", amounts unchanged | ATO LCT thresholds 2025-26: $91,387 fuel-efficient, $80,567 other — verified against ato.gov.au |
| 5 | Cost-of-debt lesson | Failure-to-lodge "$313/month for up to 5 months" | "$330 per 28-day period, up to 5 periods ($1,650 max for small entities)" | Penalty unit $330 in 2025-26 (multiple 2025-26 sources); "$313/month" was wrong on both the amount and the period |
| 6 | Missed-deadline lesson | FTL "($313 per 28-day period, up to 5 periods = $1,565)" | "($330 … = $1,650 for small entities)" | Same as #5 |

Also fixed in this PR:

- **Stale-seed gap (root cause of #1–#4).** `seedCourses()` was insert-only —
  it skipped any course that already existed, so content corrections never
  reached a database seeded earlier. Added `ClearLearnService.refreshSeededContent()`
  (upserts every course and lesson by slug; idempotent; seed is the source of
  truth) and wired `POST /learn/seed` (admin-only) to call it instead of
  `seedCourses()`. Existing tests + 4 new tests cover it.
- **Education-vs-advice framing.** There was no disclaimer anywhere in
  ClearLearn, the Help Centre, or the seed content (grep: zero hits for
  disclaimer/advice/educational). Added a short notice to `LearnPage.tsx`
  and `HelpPage.tsx`: content is general education about Australian tax
  obligations, not tax advice; check current figures on ato.gov.au; talk to
  a registered tax agent or accountant before acting.

## Verified correct, not changed

- SG rate 12% from 1 July 2025 (was 11.5% in 2024-25) — correct, and
  already labelled as a historical comparison.
- BAS due dates (quarterly 28 Oct / 28 Feb / 28 Apr / 28 Jul; monthly 21st)
  and super quarterly due dates — correct.
- SG Charge components: shortfall on total salary + 10% nominal interest +
  $20/employee/quarter, not tax-deductible — correct.
- GIC "not tax-deductible" — correct from 1 July 2025 (GIC/SIC deductibility
  was removed).
- Record retention "5 years" — correct (TAA 1953).

## Flagged for a tax-adviser check — NOT fixed blind

These are claims the review could not verify from ATO sources in this pass.
Do not present them as verified until someone qualified confirms them.

| Claim (where) | Why it needs checking |
|---|---|
| "Failure to keep records: up to $11,100 per offence" (record-keeping lesson) | $11,100 matches no current penalty-unit maths (30 units × $330 = $9,900; × $313 = $9,390). Confirm the offence, the unit count, and the current unit value. |
| GIC "~11% per annum (updated quarterly, base rate + 7%)" + worked examples ($15,000 → $16,650 after 1 year) (cost-of-debt lesson) | Directionally right — ATO GIC was 10.61% (Oct–Dec 2025), 10.65% (Jan–Mar 2026), 10.96% (Apr–Jun 2026), 11.51% (Oct–Dec 2026) — but the rate resets quarterly, so any fixed figure goes stale. Consider dating the rate or linking the ATO GIC rates page instead of stating a number. |
| DPN rules: 21 days to respond; lockdown vs non-lockdown escape routes (DPN lesson) | Substantively standard ATO material, but DPN law has detail (e.g. remission, defences) the lesson compresses. A tax lawyer/agent should read this lesson before it is relied on. |
| "Payment plans under $200,000 can be set up online, automatic approval" (payment-plans lesson) | Thresholds and eligibility for ATO online payment plans change; confirm the current limit and conditions. |
| "Voluntary disclosure can reduce penalties by up to 80%" (professional-help lesson) | Standard ATO remission guidance, but "up to 80%" needs the current ATO statement to be quotable. |
| Objection windows "2 years (individuals) / 4 years (most others)" (ATO-audits lesson) | Standard time limits, but confirm against current ATO objection guidance. |
| Shortfall penalties 25% / 50% / 75% (lack of reasonable care / recklessness / intentional disregard) | Standard ATO penalty percentages; spot-check against the current ATO penalty guide. |
| FBT gross-up rates 2.0802 / 1.8868 (FBT lesson) | Correct for a 47% FBT rate with 10% GST; re-check if either rate changes. |

## Help system gaps (not fixed in this PR)

- **No troubleshooting section.** The Help Centre explains each feature but
  has no "what to do when X goes wrong" (e.g. lodgement rejected, connector
  fails, BAS figures look wrong). The incident/alerts sections describe the
  features, not the recovery steps.
- **No onboarding progress.** Getting Started is a static 4-step list; there
  is no checklist tracking whether a new organisation has completed setup
  (period created, accounts mapped, first BAS prepared).
- **Footer version label.** The Help Centre footer says "ClearCompliance v1.0"
  while `package.json` is at 1.42.0. Either the footer is a stale marketing
  version or the versioning scheme differs — confirm before changing it.
- **No per-lesson review metadata.** There is no "last reviewed" date or ATO
  source link on lessons, so the next reviewer cannot tell what is fresh.
  Suggested follow-up: add `reviewedAt` / `sourceUrl` fields to `LearnLesson`
  (schema change) and a yearly content-review reminder.
- **Quiz coverage is thin.** 17 questions across 62 lessons; most lessons
  have no quiz. If quizzes are meant to evidence learning (certificates are
  issued on completion), coverage should be deliberate, not incidental.

## Suggested cadence

- Re-run this check every 1 July (new financial year) and whenever the ATO
  changes the penalty unit, SG rate, LCT thresholds or GIC methodology.
- `POST /learn/seed` now refreshes content, so a fix in code reaches
  already-seeded databases the next time an admin runs it — no migration
  needed for content fixes.
