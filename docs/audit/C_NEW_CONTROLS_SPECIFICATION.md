# Section C: New/Extended Controls Specification

**Date:** 2026-02-07 | **Commit:** 1d117ce | **Branch:** dev

---

## C1: TFN-Status Withholding Router

**Objective:** Route PAYGW calculation to the correct schedule/rate based on TFN declaration state.

**Description:** Employees without a TFN must have 47% flat-rate withholding applied. Exempt employees receive zero withholding. The router intercepts before coefficient table lookup and diverts to the appropriate rate.

**Trigger:** `PaygwCalculator.calculate()` at `packages/shared/src/tax/paygwCalculator.ts:150`

**Inputs (extend PaygwInput):**
```
tfnStatus?: 'PROVIDED' | 'NOT_PROVIDED' | 'EXEMPT'  // default: PROVIDED
residencyStatus?: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WHM'  // default: RESIDENT
payeeType?: 'STANDARD' | 'CLOSELY_HELD'  // default: STANDARD
visaCategory?: 'RESIDENT' | 'WHM' | 'SEASONAL'  // default: RESIDENT
industrySchedule?: 'STANDARD' | 'HORTICULTURE_SHEARING'  // default: STANDARD
weeklyOffsetCents?: number  // default: 0
```

**Outputs (extend PaygwResult):**
```
tfnStatus: string
scheduleUsed: string  // 'SCALE_1' | 'SCALE_2' | 'NO_TFN' | 'EXEMPT' | 'SCHEDULE_3' | ...
```

**Determinism:** Same inputs produce identical output. TFN status is an explicit input, not derived.

**Evidence Artifacts:** Test suite with golden fixtures; `scheduleUsed` field in calculation result for audit trail; field included in evidence pack ledger snapshot.

**Failure Modes:**
- `NOT_PROVIDED` -> Block: 47% flat rate applied (no coefficient lookup)
- `EXEMPT` -> Return zero withholding
- Unknown tfnStatus -> Throw `PaygwCalculationError`

---

## C2: Medicare Levy Calculator

**Objective:** Calculate Medicare levy as a separate additive withholding component without modifying existing `taxCents`.

**Description:** Applies 2% standard levy (with 1% half-rate and surcharge options) using weekly annualisation. Low-income shade-in applies near the threshold. This is an explicit-input approximation: the employer provides the levy category based on the employee's Medicare Levy Variation Declaration. The system does not derive eligibility.

**Trigger:** Called from `PaygwCalculator.calculate()` after existing tax calculation completes.

**Inputs:**
```
interface MedicareLevyInput {
  weeklyEquivalentDollars: number;  // from PAYGW annualisation
  category: 'FULL' | 'HALF' | 'EXEMPT';
  hasSurcharge: boolean;
}
```

**Outputs:**
```
interface MedicareLevyResult {
  levyCents: number;
  surchargeApplied: boolean;
  category: string;
  effectiveRate: number;
}
```

**Plugin Config:**
```
medicareLevyConfig: {
  standardRate: 0.02,
  halfRate: 0.01,
  surchargeRate: 0.01,
  lowIncomeThresholdCents: 2722200,  // $27,222 — verified ATO 2024-25 & 2025-26 (au-2024/index.ts, au-2025/index.ts)
  shadeInRate: 0.1  // 10c per $1 above threshold — verified (medicareLevyCalculator.ts)
}
```

**Determinism:** Pure function. Same weekly dollars + category + surcharge flag = identical levy. All amounts in integer cents.

**Evidence Artifacts:** `medicareLevyCents` field on PaygwResult; `totalWithholdingCents` = taxCents + medicareLevyCents + studyLoanRepaymentCents; included in evidence pack calculations.

**Failure Modes:**
- `EXEMPT` -> Return 0 levy
- Negative weeklyEquivalentDollars -> Throw error
- Missing plugin config -> Throw error with reason code

**Explicit-Input Approximation Note:** The Medicare Levy Variation Declaration (NAT 0929) determines an employee's category. The employer inputs this classification. The system does not assess family income, dependents, or private health insurance status. This is documented as an approximation suitable for withholding purposes; final assessment occurs at tax return time.

---

## C3: PAYGI Calculator

**Objective:** Calculate PAYG Instalment amounts using rate method, amount method, or GDP-adjusted uplift.

**Trigger:** `TaxCalculationService.calculate()` at `apps/api-gateway/src/services/taxCalculationService.ts:108` (new `case 'PAYGI'`)

**Inputs:**
```
interface PaygiInput {
  instalmentIncomeCents: number;
  method: 'RATE' | 'AMOUNT';
  instalmentRate?: number;       // required for RATE method (0-1)
  instalmentAmountCents?: number; // required for AMOUNT method
  gdpUpliftFactor?: number;      // optional, e.g., 1.06
  isVaried?: boolean;            // if true, uses provided rate as varied rate
}
```

**Outputs:**
```
interface PaygiResult {
  instalmentAmountCents: number;
  method: string;
  effectiveRate: number;
  gdpUpliftApplied: boolean;
  isVaried: boolean;
  instalmentIncomeCents: number;
}
```

**Plugin Config:**
```
paygiConfig: {
  defaultGdpUpliftFactor: 1.04,   // 4% GDP uplift — verified ATO 2025-26 (au-2025/index.ts); was 1.06 for 2024-25
  voluntaryEntryThresholdCents: 400000,
  exitThresholdCents: 200000
}
```

**Determinism:** Pure function. Rate method: `amount = income * rate * uplift`. Amount method: return fixed amount.

**Evidence Artifacts:** PaygiResult in tax calculation response; BAS field mapper maps to T1/T2/T7/T9 fields.

**Failure Modes:**
- RATE method without rate -> Throw PaygiCalculationError
- AMOUNT method without amount -> Throw PaygiCalculationError
- Negative instalment income -> Throw error

---

## C4: BAS Field Mapper

**Objective:** Map period ledger entries to ATO BAS reporting fields and produce a finalise-able BAS return.

**Trigger:** `POST /v1/bas/prepare` route; also callable from evidence pack generation.

**Inputs:**
```
interface BasPrepareInput {
  organisationId: string;
  periodId: string;
}
```

**Outputs:**
```
interface BasReturnData {
  gst: { g1, g2, g3, g10, g11, label1A, label1B };
  paygw: { w1, w2, w3, w4 };
  paygi?: { t1, t2, t7, t8, t9 };
  calculated: { label8A, label8B, label9 };
  totalPayableCents: number;
}
```

**Entry Type Mapping:**
- `PAYROLL_GROSS` -> w1 (total salary/wages)
- `PAYGW_WITHHELD` -> w2 (amount withheld)
- `GST_COLLECTED` -> label1A (GST on sales)
- `GST_PAID` -> label1B (GST on purchases)
- `GST_ADJUSTMENT` -> label1A adjustment
- `BAS_PAYMENT` -> not mapped (this is the payment)

**Determinism:** Same ledger entries in same period produce identical BAS fields. Uses `canonicalJson()` for hashing BAS return.

**Evidence Artifacts:** `BasReturn` database record; JSON fields stored as canonical JSON; included in evidence pack as `bas_return.json` (future enhancement to evidence service).

**Failure Modes:**
- Period not found -> 404
- Period not LOCKED for finalise -> Block (DRAFT prepare is allowed for OPEN periods)
- No entries in period -> Return zero-filled BAS fields (valid: nil return)

---

## C5: Late-Posting Date Guard

**Objective:** Detect and optionally block ledger entries posted outside the period's date range.

**Trigger:** `ledgerService.postEntry()` at `apps/api-gateway/src/services/ledgerService.ts:80-90` (after period status check, before account validation)

**Inputs:** `postedAt` (or `now()`) vs `period.startDate` / `period.endDate`

**Outputs:**
- WARN mode: Entry created with `metadata.latePosting: true` + audit event with WARNING severity
- BLOCK mode: 422 response with error code `LATE_POSTING`

**Feature Flag:** `LATE_POSTING_GUARD` with values `'WARN'` (default) then `'BLOCK'` after 1 release cycle.

**Evidence Artifacts:** Audit event for late postings; `latePosting` flag in entry metadata; evidence pack includes entries with flag.

**Failure Modes:**
- WARN: Non-blocking; entry created with flag
- BLOCK: Entry rejected; 422 returned

---

## C6: Termination/ETP Handler

**Objective:** Apply correct withholding for termination payments (Employment Termination Payments).

**Trigger:** `PaygwCalculator.calculate()` when `paymentType === 'ETP'` or `paymentType === 'BACKPAY'`

**Inputs (extend PaygwInput):**
```
paymentType?: 'REGULAR' | 'ETP' | 'BACKPAY'  // default: REGULAR
```

**Plugin Config (placeholder):**
```
etpConfig: {
  wholeOfIncomeCap: 0.32,       // 32% flat rate — ATO Schedule 11 whole-of-income cap
  lifeBenefitCapCents: 23500000, // $235,000 — ATO 2024-25 ETP life benefit cap
  deathBenefitCapCents: 47000000 // $470,000 — ATO 2024-25 ETP death benefit cap
}
```

**Scoped MVP:** Flat-rate ETP withholding only (`wholeOfIncomeCap`). Full Schedule 11 (age-based thresholds, life/death benefit distinction, preservation age) deferred. Clearly documented as MVP scope with fixture tests pinning current behavior. Rate values verified against ATO published schedules.

**Evidence Artifacts:** `paymentType` and `scheduleUsed` fields in PaygwResult; audit trail.

---

## C7: Automated Alert Generator

**Objective:** Programmatically create alerts from reconciliation variances, approaching obligation due dates, and connector sync failures.

**Trigger:** Three trigger paths:
1. After `reconciliationService.reconcilePeriod()` completes (non-blocking)
2. On `POST /v1/alerts/evaluate` (scheduled evaluation)
3. On connector sync completion (if FAILED)

**Inputs:** Reconciliation result, obligation records, ConnectorSyncLog records.

**Outputs:** Alert records created in database with appropriate alertType and severity.

**Alert Generation Rules:**
- Variance UNDER > threshold -> `RECONCILIATION_VARIANCE`, severity based on gap magnitude (>5% = CRITICAL, >2% = ERROR, >1% = WARNING)
- Obligation dueDate within 7 days and status=PENDING -> `OVERDUE_OBLIGATION`, severity WARNING
- Obligation dueDate passed and status=PENDING -> `OVERDUE_OBLIGATION`, severity ERROR
- ConnectorSyncLog.status=FAILED (consecutive 3+) -> custom alert, severity ERROR

**Deduplication:** Check existing unacknowledged alerts with same alertType + periodId/entityId before creating.

**Evidence Artifacts:** Alert records with audit trail; alert evaluation audit event.

---

## C8: Business Status Tracker

**Objective:** Track organisation business status (active, administration, ceased) and enforce downstream guards.

**Trigger:** `PATCH /v1/organisation/status` (OWNER only); guards checked in period creation.

**Inputs:** `{ businessStatus: 'ACTIVE' | 'ADMINISTRATION' | 'CEASED' }`

**Schema Change:** `Organisation.businessStatus String? @default("ACTIVE")`

**Guards:**
- `CEASED`: Block new period creation in `periodService`
- `ADMINISTRATION`: Add `X-Business-Status: ADMINISTRATION` response header; create alert

**Evidence Artifacts:** Audit event on status change; business status included in evidence pack metadata.

---

## C9: Worker Classification Engine

**Objective:** Track employee vs contractor classification per payee, with reclassification audit trail.

**Trigger:** Payee CRUD operations; reclassification endpoint.

**Schema:** New `Payee` model (see Section E).

**Inputs:**
```
interface PayeeCreateInput {
  displayName: string;
  classification: 'EMPLOYEE' | 'CONTRACTOR';
  tfnStatus: 'PROVIDED' | 'NOT_PROVIDED' | 'EXEMPT';
  residencyStatus: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WHM';
  hasHelpDebt?: boolean;
  hasSfssDebt?: boolean;
  medicareLevyCategory?: 'FULL' | 'HALF' | 'EXEMPT';
}
```

**Loose Coupling:** No FK from LedgerEntry to Payee. Entries reference `metadata.payeeId` by convention. This preserves ledger immutability and avoids schema coupling.

**Evidence Artifacts:** Reclassification audit event with old/new classification; payee data available for evidence pack enrichment.

---

## C10: Multi-Period Correction Framework

**Objective:** Enable corrections that reference locked periods without violating immutability.

**Trigger:** ADJUSTMENT entry creation with `metadata.sourcePeriodId` referencing a locked period.

**Mechanism:** Current open period receives the adjustment entry. The `sourcePeriodId` metadata field provides traceability back to the locked period where the error originated. No modification to the locked period occurs.

**BAS Integration:** BAS field mapper aggregates adjustments with `sourcePeriodId` for correct reporting attribution.

**Evidence Artifacts:** ADJUSTMENT entries with sourcePeriodId in metadata; BAS return shows adjustment items; audit trail.

---

## C11: GST Supply Type Classification (NEW)

**Objective:** Enforce three-way GST supply classification (TAXABLE, GST_FREE, INPUT_TAXED) with ITC denial for input-taxed supplies.

**Trigger:** `GstCalculator.calculate()` at `packages/shared/src/tax/gstCalculator.ts:78`

**Inputs (extend GstInput):**
```
supplyType?: 'TAXABLE' | 'GST_FREE' | 'INPUT_TAXED'  // default: auto-detect
taxablePercent?: number  // 0-100, for mixed supplies; default: 100
```

**Outputs (extend GstResult):**
```
supplyType: string;
itcDenied: boolean;
taxablePercent: number;
```

**Auto-Detection Logic:**
1. If `supplyType` explicitly provided -> use it
2. Else if `category` in `config.inputTaxedCategories` -> INPUT_TAXED
3. Else if `category` in `config.exemptions` -> GST_FREE
4. Else -> TAXABLE

**ITC Denial:** When `supplyType === 'INPUT_TAXED'`: `gstAmountCents = 0`, `itcDenied = true`. The business cannot claim input tax credits on this supply.

**Mixed Supply:** When `taxablePercent < 100`: `gstAmountCents = Math.round(fullGst * taxablePercent / 100)`.

**Determinism:** Same inputs produce identical output. Supply type auto-detection is deterministic (ordered rule evaluation).

**Evidence Artifacts:** `supplyType` and `itcDenied` fields in GstResult; BAS field mapper uses supplyType for correct field allocation.

---

## C12: GST Adjustment Entry Type (NEW)

**Objective:** Provide a distinct ledger entry type for GST adjustments (change of use, bad debt relief) that the BAS field mapper can aggregate separately.

**Trigger:** Ledger posting with `entryType: 'GST_ADJUSTMENT'`

**Schema Change:** Add `GST_ADJUSTMENT` to `LedgerEntryType` enum.

**Metadata Convention:**
```
metadata: {
  adjustmentReason: 'CHANGE_OF_USE' | 'BAD_DEBT' | 'ERROR_CORRECTION' | 'OTHER',
  originalEntryId?: string,  // reference to original GST entry
  description: string
}
```

**BAS Mapping:** GST_ADJUSTMENT entries are aggregated by the BAS field mapper and reported in the appropriate adjustment fields.

**Evidence Artifacts:** Entry with type GST_ADJUSTMENT in ledger; metadata preserves reason; included in evidence pack.

---

## C13: Accounting Method Configuration (NEW)

**Objective:** Track whether an organisation uses cash or accrual accounting for GST purposes.

**Schema Change:** `Organisation.accountingMethod String? @default("ACCRUAL")`

**Impact:** BAS field mapper applies timing rules based on accounting method:
- ACCRUAL: GST reported when invoice issued
- CASH: GST reported when payment received

**MVP Scope:** Field added; BAS mapper defaults to ACCRUAL. Cash-basis timing logic deferred.

---

## C14: SG Charge Calculator (NEW)

**Objective:** Calculate Superannuation Guarantee Charge for late or unpaid super contributions.

**Trigger:** Standalone function callable from API.

**Inputs:**
```
interface SgChargeInput {
  unpaidSuperCents: number;
  daysLate: number;
  nominalInterestRate?: number;  // default from plugin: 0.10
  adminChargeCents?: number;     // default from plugin: 2000
}
```

**Outputs:**
```
interface SgChargeResult {
  totalChargeCents: number;
  interestCents: number;
  adminChargeCents: number;
  unpaidSuperCents: number;
}
```

**Formula:** `interest = unpaidSuper * (rate * daysLate / 365)`, rounded to cents. `total = unpaidSuper + interest + admin`.

---

## C15: Manual Override Governance (NEW)

**Objective:** Track and audit manual overrides of calculated tax amounts.

**Mechanism:** Metadata convention on ledger entries:
```
metadata: {
  isManualOverride: true,
  overrideReason: string,       // required when isManualOverride
  calculatedAmountCents: number, // what the system calculated
  overrideAmountCents: number    // what the user entered
}
```

**Audit:** Override entries emit a specific audit event with `metadata.isManualOverride: true`.

**Evidence Artifacts:** Override flag in ledger metadata; audit event; reconciliation shows variance from calculated amounts.

---

## C16: Tenant-Toggleable Education Module (NEW)

**Objective:** Provide optional embedded learning content (video lessons, guides) tied to compliance obligations, with progress tracking and completion certificates.

**Schema:** New models: TenantFeatureFlag, LearningModule, LearningLesson, LearningProgress, LearningCertificate (see Section E).

**Feature Gating:** `TenantFeatureFlag` with `featureKey = 'LEARN_MODULE'` and tier (FREE/STANDARD/PREMIUM).

**Certificate Integrity:** `LearningCertificate.certificateHash = sha256(canonicalJson({ userId, moduleId, issuedAt, organisationId }))`. Public verification endpoint checks hash.

**Evidence Artifacts:** Progress records; certificate records with hash; feature flag state.
