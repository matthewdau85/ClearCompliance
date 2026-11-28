# BAS Accuracy — Root Cause of Gap 1

**Date:** 29 November 2026
**Repo:** `matthewdau85/ClearCompliance`, main `a0c0d34` (22 Nov 2026)
**Status:** This document records why gap 1 existed, what the closing PR
changes, and what it deliberately does **not** close. It is the companion to
`docs/BAS_ACCURACY_TEST_GUIDE.md` and to the closing PR.

---

## 1. What gap 1 was

> "BAS accuracy is proven on 10 scenarios with given ledger inputs, not on
> 10 real returns against manual calculation."

Concretely: `basAccuracy.test.ts` (scenarios 1–10) asserted that the service
produced the values its author had hand-calculated — and the hand
calculations used the **same wrong label mapping as the service**. A wrong
formula passes every test when both sides of the assertion agree. The
proof is scenario 4: the test expected Label 9 = $76,500 and the service
produced $76,500, while the ATO's form gives $84,000 — a $7,500 error that
was green in CI-shaped tests for months.

## 2. Why it existed (root cause)

### 2.1 The expected values were the author's own hand calculations, not ATO-traced

Scenarios 1–10 carry comments such as "Manual calculation" and state
average rates ("avg 19%", "avg 20%"). No scenario cites an ATO document,
form, worked example or coefficient table. There was nothing in the repo
an independent reader could check the numbers against — the test's only
authority was the person who wrote the code under test.

**Evidence:** `apps/api-gateway/src/services/basAccuracy.test.ts` (main),
scenarios 1–10; `docs/BAS_ACCURACY_TEST_GUIDE.md` (main) scenario 1 table
("Oct PAYGW (avg 19% rate)").

### 2.2 The tests asserted the service's own formula, not the ATO's

Label 9 on main was:

```
Label 9 = GST payable (1A - 1B) + W4 + W5 + T9 + FBT + 1C + 7A
        - Label 4 - 5A - 5B - 6A - 6B - 7B - 7D
```

The ATO's summary (BAS V, NAT 14168-09.2025) is:

```
8A = 1A + 1C + 1E + 4 + 5A + 6A + 7C
8B = 1B + 1D + 1F + 5B + 6B + 7D
Label 9 = 8A - 8B
```

The differences are not cosmetic: W4 on the ATO form is "amounts withheld
where no ABN was quoted" (the service treated it as the PAYGW total);
5A is the instalment **owed** (the service subtracted it as a credit);
6A is the FBT instalment **owed** (likewise subtracted); LCT is at 1E/1F
(the service used 7A/7B); W5 is the **total** withheld (the service
treated it as voluntary-agreement withholding only); T4 is a variation
**reason code** (the service treated it as the calculated instalment —
the ATO's calculated instalment is T11 = T1 x T2). The test file encoded
the same mapping, so the error was invisible to the suite.

**Evidence:** scenario 4, main: repo Label 9 $76,500 vs ATO $84,000.
Difference $7,500 = Label 4 $5,000 + 5A $2,000 + 6A $500, all wrongly
subtracted. Also `basService.test.ts` (main) asserted `W4 = W2 + W3`
and the old Label 9 formula string.

### 2.3 PAYGW and GST in scenarios 1–10 are given ledger inputs, not derived

W2 (PAYGW withheld) and 1A/1B (GST) are fed to the service as ledger
entries with stated amounts. Nothing in the test derives withholding from
a payee through the ATO tables, or GST from gross sales/purchases. So no
ATO calculator — online or published — could ever verify those scenarios:
there is no payee, no gross pay, no rate table lookup to reproduce. The
only thing the tests could ever prove was aggregation arithmetic, and
(2.2) shows even that was checked against the wrong formula.

### 2.4 No ATO-traceable source existed in the repo

At the time scenarios 1–10 were written there was no golden fixture, no
cited ATO document, and no reference to the BAS form (NAT 14171 /
NAT 14168) anywhere in the BAS code. The first ATO-traceable artefact was
`bas-golden.json` (PR #120, scenarios 1/2/4), which is what exposed the
scenario 4 mismatch.

### 2.5 The unit tests encoded the same wrong mapping

`basService.test.ts` (main) asserted W4 = W2 + W3, the old Label 9
formula, and `PAYGW W4` as the payment description; `basService.overrides.test.ts`
(main) asserted Label 9 = 56,500 / 51,500 under the old formula with a
mock whose W4 = 40,500 / W5 = 0 (W4 as the total). Fixing the service
without fixing these tests would have left the suite red for the wrong
reasons — and the suite passing on main was itself evidence of the shared
error, not of correctness.

### 2.6 The Guide's Definition of Done was aspirational text, never enforced

`docs/BAS_ACCURACY_TEST_GUIDE.md` (main) lists "At least one scenario
matches ATO online calculator output exactly" as an unchecked box, with
no mechanism that could ever check it: no scenario had a payee, a gross
amount or a table lookup to feed a calculator. The box stayed unchecked
from the guide's first draft until this PR.

### 2.7 No BAS-agent review, no DSP/PVT, repo dormant

The repo was dormant from 16 June 2026 to 22 November 2026. There is no
DSP registration, no EVTE, no PVT and no whitelisting, so no live ATO
service has ever been used; no complete BAS has been verified against a
manual calculation by a BAS agent; and no real Xero data has ever flowed
through the pipeline. The demo uses mock data. Nothing outside the code
has ever pushed back on the numbers.

### 2.8 A related naming trap: 7C is litres in the repo, dollars on the ATO form

The repo column `label7CEligibleLitres` holds eligible fuel-tax litres.
The ATO's label 7C is "fuel tax credit over claim" — a **dollar** amount
you owe, which enters 8A; 7D is the fuel tax credit in dollars, which
enters 8B. The service correctly does **not** add the litres column to
8A, but the shared name invites exactly the mistake 2.2 describes, and
there is currently **no entry type for a genuine 7C over-claim**: if a
business over-claimed fuel tax credits, 8A would be understated by the
over-claim amount. Recorded as a follow-up, not fixed here.

## 3. What the closing PR changes

Branch `fix/bas-accuracy-gap1-closure` (draft, supersedes #121 and #127 —
their diffs are incorporated, not merged separately).

| File | Change |
|------|--------|
| `apps/api-gateway/src/services/basService.ts` | ATO-correct label mapping (from PR #121, plus a comment-only clarification that the repo's 7C column holds litres, not the ATO's 7C over-claim dollars). 8A = 1A+1C+1E+4+5A+6A+7C; 8B = 1B+1D+1F+5B+6B+7D; Label 9 = 8A−8B. W4 = no-ABN withholding only; W5 = W2+W4+W3, copied to summary label 4; T11 = T1×T2 (ATO T4 is the reason code); 5A = instalment owed (= T9); 6A = FBT owed (F3 if varied, else F1); legacy PAYG_CREDIT stored, not subtracted; LCT at 1E/1F with 7A/7B as deprecated aliases. |
| `apps/api-gateway/src/services/basAccuracy.test.ts` | 16 scenarios: S1–S10 corrected to the ATO mapping (totals: S4 $76,500 → $84,000; S7 −$9,500 → −$6,500; S3 $5,800, S5 $1,650, S6/S8/S9/S10 unchanged), S11 adapted (total unchanged $2,359), S12–S16 new and calculator-verifiable (see §4). |
| `apps/api-gateway/src/services/basService.test.ts` | Expectations corrected to the ATO mapping (mock W4 0 / W5 40,500; Label 9 formula string; ABN test retitled; payment description "PAYGW total withheld W5 / summary label 4"). |
| `apps/api-gateway/src/services/basService.overrides.test.ts` | Mock corrected (W4 0 / W5 40,500); two Label 9 tests retitled and re-derived under 8A−8B (legacy 5A/6A inputs now asserted as stored-only); T4→T11 naming. |
| `apps/api-gateway/src/routes/basAdjustments.test.ts` | Mock payload values corrected (W4 0 / W5 40,500). The route test mocks the service, so no formula is asserted there; the change keeps the stub honest. |
| `apps/api-gateway/src/services/instalmentVariationService.ts` | Comment-only: T4 → T11 in 8 comments (the calculated instalment is T11; ATO T4 is the variation reason code). No code changed; column name `t4EstimatedTaxCents` unchanged (rename is a follow-up). |
| `apps/api-gateway/src/services/__fixtures__/bas-golden.json` | From PR #120 (scenarios 1, 2, 4 with ATO sources). |
| `apps/api-gateway/src/services/__fixtures__/bas-golden-scale2-weekly.json` | v2: corrected mapping (W4 0 / W5 $1,859), total unchanged $2,359. |
| `apps/api-gateway/src/services/__fixtures__/bas-golden-scale2-1100-weekly.json` | New: scenario 12. |
| `apps/api-gateway/src/services/__fixtures__/bas-golden-scale1-weekly.json` | New: scenario 13. |
| `apps/api-gateway/src/services/__fixtures__/bas-golden-scale2-fortnightly.json` | New: scenario 14. |
| `apps/api-gateway/src/services/__fixtures__/bas-golden-instalment-option2.json` | New: scenario 15. |
| `apps/api-gateway/src/services/__fixtures__/bas-golden-gst-derived-refund.json` | New: scenario 16. |
| `docs/BAS_ACCURACY_TEST_GUIDE.md` | Mapping table, derived fields, Label 9 formula, scenario 1 expectations and DoD corrected; scenarios 6–16 summarised; 7C trap documented. |
| `docs/BAS_ACCURACY_ROOT_CAUSE_GAP1.md` | This file. |
| `apps/webapp/src/pages/bas/BasPage.tsx` | Display-only: PAYGW chart series, headline row, history table column and history detail now read the W5 total; W4 shown only as the no-ABN sub-amount when > 0; W3 label corrected to "Other Amounts Withheld"; Label 9 formula text replaced with the ATO summary 8A − 8B. No logic changed. |
| `apps/webapp/src/pages/bas/BasPrintExport.ts` | Display-only: same corrections in the print export (PAYGW section rows and Label 9 formula text). No logic changed. |

## 4. The new calculator-verifiable scenarios (S11–S16)

| # | Verifiable quantity | ATO source |
|---|---------------------|------------|
| 11 | $143/week, Scale 2, $1,000/week, 13 pays | NAT 1004 Schedule 1 (2025-26) coefficients; cross-checked vs NAT 1005 weekly tax table worked example ($563.60 → $39 Scale 2 / $114 Scale 1) and an annual tax + Medicare reconciliation ($52,000/yr → $7,428 → $142.85/wk) |
| 12 | $175/week, Scale 2, $1,100/week | NAT 1004; annual reconciliation $57,200/yr → $9,092 → $174.85/wk |
| 13 | $255/week, Scale 1, $1,000/week | NAT 1004 Scale 1 (band < $2,246, a=0.32, b=65.7202). Withholds more than the $142.85/wk annual liability — correct ATO behaviour for a no-threshold payee; the excess is refunded on assessment |
| 14 | $286/fortnight, Scale 2, $2,000/fortnight, 7 pays | NAT 1004 fortnightly rule: halve, apply weekly formula, double, round **after** doubling |
| 15 | T11 = T1 × T2 = $341.70 | The ATO's own PAYG instalments worked example (T1 $20,100 × 1.7%); 5A = T9 = $341.70 |
| 16 | GST-only refund −$1,500 | GST derived from gross amounts (/ 11, NAT 5107 worksheet); pure refund branch, no credits involved |

In S12–S16 the GST figures are also derived (gross sales/purchases ÷ 11),
not given ledger inputs. Each fixture records its ATO sources with URLs,
the full derivation, cross-checks and honest limits.

**What "verified" means here, stated plainly:** verification is against
the ATO's **published instructions, formulas and worked examples plus
hand arithmetic** (NAT 1004, NAT 1005, NAT 5107, the PAYG instalments
instructions, BAS V NAT 14168-09.2025). No interactive ATO online
calculator session was performed — no live browser was available to this
work — and none is claimed. A live calculator / EVTE / PVT session remains
an open external step (§5).

## 5. What this PR does NOT close (external steps still required)

1. **Real Xero data.** No real Xero data has flowed through the pipeline.
   The scenarios use constructed ledger entries, not a real business's
   books.
2. **Manual BAS verification by a BAS agent on real returns.** The
   Guide's "After the Test" step is still open: a BAS agent should
   provide historical BAS returns with source data, the same data entered
   into ClearCompliance, and the output compared field-by-field. Any
   discrepancy is a P0 bug.
3. **Live ATO calculator / EVTE / PVT session.** No live ATO service has
   been used (no DSP registration, EVTE, PVT or whitelisting). The
   S11–S15 figures are verified against published formulas, not against a
   live calculator run or a PVT lodgement.
4. **SBR payload label mapping.** `sbrSubmissionService.buildBasPayload`
   (main) reads non-existent camelCase column names for most labels, so
   the payload would transmit zeros for G3, 1A, 1B, W1–W5, T4, T9, F1,
   7D, 5A/5B, 6A/6B and 8A — a newer version of that file (not on main)
   fixes the column names, but it still maps W3/W5 from the wrong columns
   and 5A/6A from the legacy override columns instead of T9 / effective
   FBT, and its "8A" element carries T9 rather than the summary 8A. The
   SBR payload needs its own corrected-mapping pass plus confirmation
   against the ATO SBR taxonomy in EVTE/PVT. Deliberately **not** fixed
   in this PR: it is a different change, on a different file state, and
   it cannot be verified without the taxonomy.
5. **Working-paper label text.** `basWorkingPaperService.ts` is not on
   main yet; when it lands, its `LABEL_DEFS` table still describes the
   old mapping (W3 as ABN withholding, W4 as the total, 5A as a credit,
   7A/7B as LCT) and even carries a comment asking for the re-check when
   PR #121 merges. Follow-up, not this PR. (The webapp display strings
   *are* fixed in this PR — see the `BasPage.tsx` / `BasPrintExport.ts`
   rows in §3: the PAYGW headline now reads the W5 total, W4 is shown
   only as the no-ABN sub-amount, and the Label 9 formula text is the
   ATO summary 8A − 8B.)
6. **Prisma column rename.** The columns keep legacy names
   (`w5VoluntaryAgreementCents` now holds the W5 total,
   `t4EstimatedTaxCents` now holds T11, `label7ALCTPayableCents` now
   holds 1E). Renaming is a migration + a sweep of every reader; it is
   the right follow-up, but it is not required for correctness and it is
   not in this PR.
7. **7C over-claim input.** No entry type exists for a genuine fuel-tax
   over-claim (ATO 7C, dollars). See §2.8.
8. **2026–27 coefficients.** All fixtures are pinned to 2025-26 (NAT 1004
   schedule applying 1 Jul 2024 – 30 Jun 2026). The 2026-27 coefficients
   differ (bottom rate 15% from 1 July 2026); a 2026-27 pay must not be
   checked against these fixtures, and the plugin tables need the new
   schedule when 2026-27 pays are supported.

## 6. Known rounding notes (deliberately not fixed in code)

- **G20 (scenario 8):** the repo computes `round(G19 / 11)` = 1,227,273;
  the ATO worksheet rounds G20 **down** = 1,227,272. One cent, on an
  informational field that does not feed Label 9. Recorded in the test
  and the guide; the ATO rule should be adopted when the worksheet logic
  is next touched.
- **Instalment whole dollars (scenario 15):** the repo stores T11/T9 in
  cents ($341.70); the ATO paper BAS entry is $341 (whole dollars,
  rounded down). Label 9 in cents is $641.70 vs the paper $641 — a 70c
  difference owned by the SBR/whole-dollar conversion at lodgement, not
  by the calculation.

## 7. Verification log (29 Nov 2026)

- **Harness:** scratch vitest 4.0.18 harness with the real repo files
  (PR #121 service + union test + fixed unit/overrides tests), mocked
  Prisma. `node_modules` installed locally in the harness directory
  (the shared `work/node_modules` was deleted by a sibling agent
  mid-task; the harness no longer depends on it).
- **Results:** `basAccuracy.test.ts` 16/16; `basService.test.ts` 33/33;
  `basService.overrides.test.ts` 14/14; **63/63 total**. Baselines:
  main service + main tests = 33/33 (`basService.test.ts`) and 14/14
  (overrides); main service + union test fails on the corrected scenarios
  as expected (the old service cannot produce the ATO mapping).
- **Mutation checks (all reverted afterwards):** changing the S12
  expectation by $1 fails exactly S12; changing the S15 Label 9 by $1
  fails exactly S15; reverting the service W5 computation to
  voluntary-only fails 11/16 (the 5 passing are the scenarios with W5=0
  under both formulas).
- **Fixture cross-check:** a mechanical script compared every
  `expectedBas` field in the six golden fixtures against the test's
  assertions — 37/37 (S11, S12, S13, S14, S16), 25/25 (S15), zero
  mismatches.
- **ATO sources used:** NAT 1004 Schedule 1 (2025-26 coefficients,
  QC102416); NAT 1005 weekly tax table worked example ($563.60);
  NAT 5107 GST worksheet (/ 11); PAYG instalments instructions worked
  example (T1 $20,100 × 1.7%); BAS V NAT 14168-09.2025 summary
  (8A/8B/9, T11, 7C/7D); ATO individual tax rates 2025-26 + Medicare 2%.
- **Not run:** CI (must run before merge — do not claim it passed).
  The two webapp files were not run in the harness (no jsdom/React
  there); their changes are display strings and one field swap
  (W4 → W5) in read-only render code, and are a CI item (typecheck +
  webapp tests).
  `basService.overrides.test.ts` and `basAdjustments.test.ts` were run
  in the harness where runnable; the route test could not run locally
  (no Fastify in the scratch harness — its change is mock values only)
  and is a CI item. `basWorkingPaperService.test.ts` could not run
  locally (no `pdfkit` in the scratch harness) and its service is not on
  main.
- **GitHub 429:** the 29 Nov rate-limit episode from the earlier session
  did not recur; all fetches in this session were paced (45–90s apart)
  and succeeded.
