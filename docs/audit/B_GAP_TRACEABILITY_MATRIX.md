# Section B: Gap Traceability Matrix

**Date:** 2026-02-07 | **Commit:** 1d117ce | **Branch:** dev

Exhaustive mapping from every numbered audit item to: existing mitigating control, new control required, code change, and tests.

---

## Part 1: Tax Law Coverage Gaps

| Audit ID | Rule | Status | Control | Tests |
|----------|------|--------|---------|-------|
| PAYGW-1 | Scale 1 + Scale 2 coefficients | IMPLEMENTED | CC-001, CC-002 | Existing |
| PAYGW-2 | HELP/SFSS/STSL Schedule 8 | IMPLEMENTED | CC-001, CC-002 | Existing |
| PAYGW-3 | Medicare levy variations | NOT FOUND | **C2** | +32 |
| PAYGW-4 | TFN declaration states | NOT FOUND | **C1** | +8 |
| PAYGW-5 | Closely held payees Sch 13 | NOT FOUND | **C1** ext | +4 |
| PAYGW-6 | No-TFN withholding 47% | PARTIAL | **C1** | PAYGW-4 |
| PAYGW-7 | WHM/Seasonal Sch 15 | NOT FOUND | **C1** ext | +4 |
| PAYGW-8 | Foreign resident Sch 3 | NOT FOUND | **C1** ext | +4 |
| PAYGW-9 | Horticulture/shearing Sch 6 | NOT FOUND | **C1** ext | +2 |
| PAYGW-10 | Tax offsets | NOT FOUND | **C1** ext | +4 |
| GST-1 | Standard 10% | IMPLEMENTED | CC-001, CC-002 | Existing |
| GST-2 | GST-free supplies | IMPLEMENTED | CC-001, CC-002 | Existing |
| GST-3 | Input taxed supplies | NOT FOUND | **C11** | +10 |
| GST-4 | Mixed supplies apportionment | NOT FOUND | **C11** | +6 |
| GST-5 | Adjustments (change of use) | NOT FOUND | **C12** | +4 |
| GST-6 | Bad debt adjustments Div 21 | NOT FOUND | **C12** | +2 |
| GST-7 | BAS reporting fields | NOT FOUND | **C4** | +23 |
| GST-8 | Cash vs accrual | NOT FOUND | **C13** | +2 |
| GST-9 | Simplified methods | NOT FOUND | Deferred | -- |
| GST-10 | GST groups/branches | NOT FOUND | Deferred | -- |
| PAYGI-1 | Instalment rate method | NOT FOUND | **C3** | +20 |
| PAYGI-2 | Instalment amount method | NOT FOUND | **C3** | Incl. |
| PAYGI-3 | GDP-adjusted uplift | NOT FOUND | **C3** | Incl. |
| PAYGI-4 | Annual reconciliation | NOT FOUND | **C3** | +4 |
| PAYGI-5 | Voluntary entry/exit | NOT FOUND | **C3** | +2 |
| PAYGI-6 | Varied instalment rate | NOT FOUND | **C3** | +2 |
| PAYGI-7 | Credit/offset | NOT FOUND | **C3** | +2 |
| SUPER-1 | SG rate | IMPLEMENTED | CC-001, CC-002 | Existing |
| SUPER-2 | OTE definition/logic | PARTIAL | CC-001 | +2 |
| SUPER-3 | Max contribution base | IMPLEMENTED | CC-001, CC-002 | Existing |
| SUPER-4 | Due dates | IMPLEMENTED | CC-002 | Existing |
| SUPER-5 | Clearing house timing | NOT FOUND | -- | +2 |
| SUPER-6 | SG charge calculation | NOT FOUND | **C14** | +8 |
| SUPER-7 | Salary sacrifice impact | NOT FOUND | -- | +4 |
| SUPER-8 | Under-18/casual thresholds | NOT FOUND | Deferred | -- |

**Code change details:**

- **PAYGW-3:** New `medicareLevyCalculator.ts`; extend `paygwCalculator.ts` PaygwInput/Result; extend `au-2024/index.ts` plugin. Tests: `medicareLevyCalculator.test.ts` (20) + extend `paygwCalculator.test.ts` (+12).
- **PAYGW-4:** Extend `paygwCalculator.ts` PaygwInput (add `tfnStatus?`); modify `PaygwCalculator.calculate()` line 150.
- **PAYGW-5:** Extend PaygwInput (add `payeeType?`); extend plugin (add `schedule13Coefficients?`).
- **PAYGW-6:** Covered by PAYGW-4 implementation (`tfnStatus=NOT_PROVIDED` -> 47% flat).
- **PAYGW-7:** Extend plugin (add `schedule15Config?`); extend PaygwInput (add `visaCategory?`).
- **PAYGW-8:** Extend plugin (add `schedule3Coefficients?`); extend PaygwInput (add `residencyStatus?`).
- **PAYGW-9:** Extend plugin (add `schedule6Config?`); extend PaygwInput (add `industrySchedule?`).
- **PAYGW-10:** Extend PaygwInput (add `weeklyOffsetCents?`); modify calculator to subtract offset.
- **GST-3:** Extend `gstCalculator.ts` GstInput (add `supplyType?`), GstResult (add `itcDenied`), GstConfig (add `inputTaxedCategories`); extend plugin.
- **GST-4:** Extend GstInput (add `taxablePercent?`); modify calculator to apply percentage.
- **GST-5:** Add `GST_ADJUSTMENT` to LedgerEntryType enum; BAS mapper aggregates separately. Schema migration required.
- **GST-6:** Convention: GST_ADJUSTMENT entry with `metadata.adjustmentReason: 'BAD_DEBT'`.
- **GST-7:** New `basFieldMapper.ts` service; new `bas.ts` routes; new `BasReturn` model. Tests: 15 golden fixtures + 8 route tests.
- **GST-8:** Add `Organisation.accountingMethod` (nullable); BAS mapper applies timing rules.
- **GST-9/10:** Out of scope for current phases.
- **PAYGI-1 through PAYGI-7:** New `paygiCalculator.ts`; extend service switch; extend route schema. Rate method, amount method, GDP uplift, varied rate, annual reconciliation, thresholds, credit/offset.
- **SUPER-2:** Plugin: add `oteClassificationRules` documentation object (informational).
- **SUPER-5:** Plugin: extend statutory dates with `clearingHouseSubmissionWindowDays`.
- **SUPER-6:** New function `calculateSgCharge()` in `superCalculator.ts`; plugin: `sgChargeConfig`.
- **SUPER-7:** Extend SuperInput (add `salarySacrificeCents?`); modify calculator.
- **SUPER-8:** $450 threshold removed from 2023-24; document in plugin config.

---

## Part 2: FMEA Edge Case Gaps

| FMEA # | Edge Case | D | B | A | E | Control | Tests |
|--------|-----------|:-:|:-:|:-:|:-:|---------|-------|
| 1 | Zero gross pay | Y | Y | N | Y | Existing CC-030 | Existing |
| 2 | Negative cash flow | P | P | N | Y | **C7** (alert) | +2 |
| 3 | Late payroll runs | N | N | N | P | **C5** | +6 |
| 4 | Payroll reversals | Y | Y | N | Y | Existing CC-031 | Existing |
| 5 | Employee backpay | N | N | N | P | **C6** | +4 |
| 6 | Termination payouts | N | N | N | P | **C6** | +6 |
| 7 | Contractor reclass | N | N | N | P | **C9** | +8 |
| 8 | BAS after lock | Y | Y | N | Y | Existing CC-032 | Existing |
| 9 | Bank feed outage | P | N | N | Y | **C7** | +3 |
| 10 | Duplicate transactions | Y | Y | N | Y | Existing CC-015 | Existing |
| 11 | User overrides | N | P | N | P | **C15** | +2 |
| 12 | Partial payments | N | N | P | Y | **C7** | +3 |
| 13 | Insolvency | N | N | N | N | **C8** | +4 |
| 14 | Director change | N | N | N | N | Out of scope | -- |
| 15 | Business shutdown | N | N | N | N | **C8** | +2 |
| 16 | Multi-period corrections | N | P | N | Y | **C10** | +4 |
| 17 | Rounding discrepancies | P | P | P | Y | Existing | -- |
| 18 | Concurrent modifications | P | P | N | Y | Existing | -- |
| 19 | Tax year boundary | N | N | N | Y | **C5** (warn) | +2 |
| 20 | Negative tax result | Y | Y | N | Y | Existing CC-001 | Existing |

*Column key: D=Detect, B=Block, A=Alert, E=Evidence. Y=Yes, N=No, P=Partial.*

**FMEA code change details:**

- **#2 Negative cash flow:** Alert engine detects negative period balance. Existing CC-030, CC-009.
- **#3 Late payroll runs:** `ledgerService.ts` date guard after line 90. Existing CC-032 (partial).
- **#5 Employee backpay:** Add `BACKPAY` to LedgerEntryType; metadata convention.
- **#6 Termination payouts:** Add `paymentType?` to PaygwInput; ETP flat rate in plugin.
- **#7 Contractor reclass:** New `Payee` model; reclassification endpoint.
- **#9 Bank feed outage:** Alert engine scans ConnectorSyncLog for FAILED. Existing CC-023.
- **#11 User overrides:** Metadata convention: `isManualOverride`, `overrideReason` on entries; audit. Existing CC-005, CC-004.
- **#12 Partial payments:** Alert engine: variance-triggered alerts after reconciliation. Existing CC-011.
- **#13 Insolvency:** `Organisation.businessStatus` field; block new periods when CEASED.
- **#15 Business shutdown:** Covered by `businessStatus=CEASED`.
- **#16 Multi-period corrections:** Metadata convention: `sourcePeriodId` on ADJUSTMENT entries. Existing CC-003, CC-005.
- **#17 Rounding:** Existing controls sufficient (Math.round + safety cap + variance threshold).
- **#18 Concurrent mods:** OCC already on reopen/archive; idempotency on posting.
- **#19 Tax year boundary:** Late-posting guard warns on cross-period; document split-entry pattern.
- **#20 Negative tax:** `Math.max(0, ax-b)` in calculator.

---

## Part 4: Education Module Gaps

| Item | Status | Control | Code Change | Tests |
|------|--------|---------|-------------|-------|
| Embedded video lessons | NOT FOUND | **C16** | New module models + routes + service | +22 |
| Downloadable tax guides | NOT FOUND | **C16** | `contentType=GUIDE` with `contentUrl` | Incl. |
| Contextual help | PARTIAL | **C16** | Extend `LearningLesson.obligationTag` | +2 |
| Progress tracking | NOT FOUND | **C16** | New `LearningProgress` model + routes | Incl. |
| Completion certificates | NOT FOUND | **C16** | New model + SHA-256 hash | +4 |

---

## Gap Coverage Summary

| Source | Total Items | Fully Covered by Existing CC | Requires New Control | Deferred |
|--------|------------|------------------------------|---------------------|----------|
| Part 1: Tax Rules | 35 | 8 | 24 | 3 |
| Part 2: FMEA Cases | 20 | 8 | 10 | 2 |
| Part 4: Education | 5 | 0 | 5 | 0 |
| **Total** | **60** | **16 (27%)** | **39 (65%)** | **5 (8%)** |
