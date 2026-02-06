# Section B: Gap Traceability Matrix

**Date:** 2026-02-07 | **Commit:** 1d117ce | **Branch:** dev

Exhaustive mapping from every numbered audit item to: existing mitigating control, new control required, code change, and tests.

---

## Part 1: Tax Law Coverage Gaps

| Audit ID | Rule | Status | Existing CC | New Control | Code Change Path | Tests Required |
|----------|------|--------|-------------|-------------|-----------------|----------------|
| PAYGW-1 | Scale 1 + Scale 2 coefficients | IMPLEMENTED | CC-001, CC-002 | — | — | Existing: `paygwCalculator.test.ts` |
| PAYGW-2 | HELP/SFSS/STSL Schedule 8 | IMPLEMENTED | CC-001, CC-002 | — | — | Existing: `paygwCalculator.test.ts` |
| PAYGW-3 | Medicare levy variations | NOT FOUND | — | **C2** | New: `packages/shared/src/tax/medicareLevyCalculator.ts`; Extend: `paygwCalculator.ts` PaygwInput/Result; Extend: `au-2024/index.ts` plugin | `medicareLevyCalculator.test.ts` (20 tests); extend `paygwCalculator.test.ts` (+12) |
| PAYGW-4 | TFN declaration states | NOT FOUND | — | **C1** | Extend: `paygwCalculator.ts` PaygwInput (add `tfnStatus?`); Modify: `PaygwCalculator.calculate()` line 150 | Extend `paygwCalculator.test.ts` (+8) |
| PAYGW-5 | Closely held payees Sch 13 | NOT FOUND | — | **C1** (extended) | Extend: `paygwCalculator.ts` PaygwInput (add `payeeType?`); Extend: plugin (add `schedule13Coefficients?`) | `paygwCalculator.test.ts` (+4 placeholder fixtures) |
| PAYGW-6 | No-TFN withholding 47% | PARTIAL | CC-001 (top rate exists) | **C1** | Covered by PAYGW-4 implementation (tfnStatus=NOT_PROVIDED -> 47% flat) | Covered by PAYGW-4 tests |
| PAYGW-7 | WHM/Seasonal Sch 15 | NOT FOUND | — | **C1** (extended) | Extend: plugin (add `schedule15Config?`); Extend: PaygwInput (add `visaCategory?`) | `paygwCalculator.test.ts` (+4 placeholder fixtures) |
| PAYGW-8 | Foreign resident Sch 3 | NOT FOUND | — | **C1** (extended) | Extend: plugin (add `schedule3Coefficients?`); Extend: PaygwInput (add `residencyStatus?`) | `paygwCalculator.test.ts` (+4 placeholder fixtures) |
| PAYGW-9 | Horticulture/shearing Sch 6 | NOT FOUND | — | **C1** (extended) | Extend: plugin (add `schedule6Config?`); Extend: PaygwInput (add `industrySchedule?`) | `paygwCalculator.test.ts` (+2 placeholder fixtures) |
| PAYGW-10 | Tax offsets | NOT FOUND | — | **C1** (extended) | Extend: PaygwInput (add `weeklyOffsetCents?`); Modify: calculator to subtract offset | `paygwCalculator.test.ts` (+4) |
| GST-1 | Standard 10% | IMPLEMENTED | CC-001, CC-002 | — | — | Existing: `gstCalculator.test.ts` |
| GST-2 | GST-free supplies | IMPLEMENTED | CC-001, CC-002 | — | — | Existing: `gstCalculator.test.ts` |
| GST-3 | Input taxed supplies | NOT FOUND | — | **C11** | Extend: `gstCalculator.ts` GstInput (add `supplyType?`), GstResult (add `itcDenied`), GstConfig (add `inputTaxedCategories`); Extend: plugin | `gstCalculator.test.ts` (+10) |
| GST-4 | Mixed supplies apportionment | NOT FOUND | — | **C11** | Extend: GstInput (add `taxablePercent?`); Modify: calculator to apply percentage | `gstCalculator.test.ts` (+6) |
| GST-5 | Adjustments (change of use) | NOT FOUND | — | **C12** | Add: `GST_ADJUSTMENT` to LedgerEntryType enum; BAS mapper aggregates separately | Schema migration + `basFieldMapper.test.ts` (+4) |
| GST-6 | Bad debt adjustments Div 21 | NOT FOUND | — | **C12** | Convention: GST_ADJUSTMENT entry with `metadata.adjustmentReason: 'BAD_DEBT'` | `basFieldMapper.test.ts` (+2) |
| GST-7 | BAS reporting fields | NOT FOUND | — | **C4** | New: `basFieldMapper.ts` service; New: `bas.ts` routes; New: `BasReturn` model | `basFieldMapper.test.ts` (15 golden fixtures); `bas.test.ts` (8) |
| GST-8 | Cash vs accrual | NOT FOUND | — | **C13** | Add: `Organisation.accountingMethod` (nullable); BAS mapper applies timing rules | `basFieldMapper.test.ts` (+2) |
| GST-9 | Simplified methods | NOT FOUND | — | Deferred | Out of scope for current phases | — |
| GST-10 | GST groups/branches | NOT FOUND | — | Deferred | Out of scope for current phases | — |
| PAYGI-1 | Instalment rate method | NOT FOUND | — | **C3** | New: `paygiCalculator.ts`; Extend: service switch; Extend: route schema | `paygiCalculator.test.ts` (20) |
| PAYGI-2 | Instalment amount method | NOT FOUND | — | **C3** | Same file as PAYGI-1 | Included in PAYGI-1 tests |
| PAYGI-3 | GDP-adjusted uplift | NOT FOUND | — | **C3** | Same file as PAYGI-1 | Included in PAYGI-1 tests |
| PAYGI-4 | Annual reconciliation | NOT FOUND | — | **C3** | Extension to PAYGI calculator (compare annual actual vs instalments) | `paygiCalculator.test.ts` (+4) |
| PAYGI-5 | Voluntary entry/exit | NOT FOUND | — | **C3** | Plugin config: thresholds; Calculator: validates against thresholds | `paygiCalculator.test.ts` (+2) |
| PAYGI-6 | Varied instalment rate | NOT FOUND | — | **C3** | Calculator: `isVaried` flag + `variedRate` input | `paygiCalculator.test.ts` (+2) |
| PAYGI-7 | Credit/offset | NOT FOUND | — | **C3** | Extension: annual reconciliation produces credit/debit | `paygiCalculator.test.ts` (+2) |
| SUPER-1 | SG rate | IMPLEMENTED | CC-001, CC-002 | — | — | Existing: `superCalculator.test.ts` |
| SUPER-2 | OTE definition/logic | PARTIAL | CC-001 | — | Plugin: add `oteClassificationRules` documentation object (informational) | `au-2024/index.test.ts` (+2) |
| SUPER-3 | Max contribution base | IMPLEMENTED | CC-001, CC-002 | — | — | Existing: `superCalculator.test.ts` |
| SUPER-4 | Due dates | IMPLEMENTED | CC-002 | — | — | Existing: `au-2024/index.test.ts` |
| SUPER-5 | Clearing house timing | NOT FOUND | — | — | Plugin: extend statutory dates with `clearingHouseSubmissionWindowDays` | `au-2024/index.test.ts` (+2) |
| SUPER-6 | SG charge calculation | NOT FOUND | — | **C14** | New function: `calculateSgCharge()` in `superCalculator.ts`; Plugin: `sgChargeConfig` | `superCalculator.test.ts` (+8) |
| SUPER-7 | Salary sacrifice impact | NOT FOUND | — | — | Extend: SuperInput (add `salarySacrificeCents?`); Modify: calculator | `superCalculator.test.ts` (+4) |
| SUPER-8 | Under-18/casual thresholds | NOT FOUND | — | Deferred | $450 threshold removed from 2023-24; document in plugin config | — |

---

## Part 2: FMEA Edge Case Gaps

| FMEA # | Edge Case | Detect | Block | Alert | Evidence | Existing CC | New Control | Code Change | Tests |
|--------|-----------|:------:|:-----:|:-----:|:--------:|-------------|-------------|-------------|-------|
| 1 | Zero gross pay | Yes | Yes | No | Yes | CC-030 | — | — | Existing |
| 2 | Negative cash flow | Partial | Partial | No | Yes | CC-030, CC-009 | **C7** (alert) | Alert engine: detect negative period balance | +2 |
| 3 | Late payroll runs | No | No | No | Partial | CC-032 (partial) | **C5** | `ledgerService.ts`: date guard after line 90 | +6 |
| 4 | Payroll reversals | Yes | Yes | No | Yes | CC-031 | — | — | Existing |
| 5 | Employee backpay | No | No | No | Partial | — | **C6** (scoped) | Add `BACKPAY` to LedgerEntryType; metadata convention | +4 |
| 6 | Termination payouts | No | No | No | Partial | — | **C6** | Add `paymentType?` to PaygwInput; ETP flat rate in plugin | +6 |
| 7 | Contractor reclass | No | No | No | Partial | — | **C9** | New `Payee` model; reclassification endpoint | +8 |
| 8 | BAS after lock | Yes | Yes | No | Yes | CC-032 | — | — | Existing |
| 9 | Bank feed outage | Partial | No | No | Yes | CC-023 | **C7** | Alert engine: scan ConnectorSyncLog for FAILED | +3 |
| 10 | Duplicate transactions | Yes | Yes | No | Yes | CC-015 | — | — | Existing |
| 11 | User overrides | No | Partial | No | Partial | CC-005, CC-004 | **C15** | Metadata convention: `isManualOverride`, `overrideReason` on entries; audit | +2 |
| 12 | Partial payments | No | No | Partial | Yes | CC-011 | **C7** | Alert engine: variance-triggered alerts after reconciliation | +3 |
| 13 | Insolvency | No | No | No | No | — | **C8** | `Organisation.businessStatus` field; block new periods when CEASED | +4 |
| 14 | Director change | No | No | No | No | — | — | Out of scope (manual audit event); documented | — |
| 15 | Business shutdown | No | No | No | No | — | **C8** | Covered by businessStatus=CEASED | +2 |
| 16 | Multi-period corrections | No | Partial | No | Yes | CC-003, CC-005 | **C10** | Metadata convention: `sourcePeriodId` on ADJUSTMENT entries | +4 |
| 17 | Rounding discrepancies | Partial | Partial | Partial | Yes | CC-001, CC-011 | — | Existing controls sufficient (Math.round + safety cap + variance threshold) | — |
| 18 | Concurrent modifications | Partial | Partial | No | Yes | CC-008, CC-015 | — | OCC already on reopen/archive; idempotency on posting | — |
| 19 | Tax year boundary | No | No | No | Yes | CC-001 (effectiveDate) | **C5** (warn) | Late-posting guard warns on cross-period; document split-entry pattern | +2 |
| 20 | Negative tax result | Yes | Yes | No | Yes | CC-001 | — | `Math.max(0, ax-b)` in calculator | Existing |

---

## Part 4: Education Module Gaps

| Item | Status | Existing CC | New Control | Code Change | Tests |
|------|--------|-------------|-------------|-------------|-------|
| Embedded video lessons | NOT FOUND | — | **C16** | New: Learning module models + routes + service | +22 |
| Downloadable tax guides | NOT FOUND | — | **C16** | Lesson contentType=GUIDE with contentUrl | Included |
| Contextual help tied to obligations | PARTIAL (HelpPanel) | — | **C16** | Extend: LearningLesson.obligationTag field | +2 |
| Progress tracking | NOT FOUND | — | **C16** | New: LearningProgress model + routes | Included |
| Completion certificates | NOT FOUND | — | **C16** | New: LearningCertificate model + routes; SHA-256 certificate hash | +4 |

---

## Gap Coverage Summary

| Source | Total Items | Fully Covered by Existing CC | Requires New Control | Deferred |
|--------|------------|------------------------------|---------------------|----------|
| Part 1: Tax Rules | 35 | 8 | 24 | 3 |
| Part 2: FMEA Cases | 20 | 8 | 10 | 2 |
| Part 4: Education | 5 | 0 | 5 | 0 |
| **Total** | **60** | **16 (27%)** | **39 (65%)** | **5 (8%)** |
