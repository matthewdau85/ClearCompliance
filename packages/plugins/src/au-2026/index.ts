// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2026-27 Tax Year Plugin
 *
 * Effective: 1 July 2026 - 30 June 2027
 *
 * ATO-published data sourced from:
 * - PAYGW coefficients: NAT 1004 Schedule 1, coefficients for weekly
 *   payments (2026-27), published 17 Jun 2026. Scales 1 and 2 CHANGED
 *   from 2025-26 (the 16% bracket fell to 15%).
 *   https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld/coefficients-to-use-in-formulas-for-withholding-from-weekly-payments
 * - STSL component rates: Schedule 8 (NAT 3539), applies from 1 Jul 2026,
 *   published 17 Jun 2026. Marginal y=ax-b tables ONLY — Schedule 8
 *   publishes no flat-rate STSL table, so this plugin deliberately
 *   omits the legacy `stslRatesTft` / `stslRatesNoTft` arrays (they
 *   would have to be invented). The calculator uses
 *   `stslCoefficientTables` and throws a clear error if STSL data
 *   is missing.
 *   https://www.ato.gov.au/tax-rates-and-codes/schedule-8-statement-of-formulas-for-calculating-study-and-training-support-loans-components
 * - HELP repayment thresholds: ATO "Study and training loan repayment
 *   thresholds and rates" — marginal system (15c per $1 over $69,528;
 *   $9,028 + 17c per $1 over $129,717; 10% of total income above
 *   $186,050). Flat-rate brackets are NOT published for 2026-27, so
 *   `helpRepaymentBrackets` is left unset and `helpMarginalBands`
 *   is used instead.
 * - Working holiday makers: NOT in Schedule 1. ATO Schedule 1 says
 *   "Don't use this schedule for payments made to individuals employed
 *   under a working holiday makers visa. You must use Schedule 15."
 *   WHM withholding lives in the calculator (Schedule 15 bands),
 *   not in this plugin's coefficient tables.
 *   https://www.ato.gov.au/tax-rates-and-codes/schedule-15-tax-table-for-working-holiday-makers
 * - Scale 4 (no TFN): flat rate, no coefficients — 47% resident,
 *   45% foreign resident, ignoring cents, no STSL, no offsets
 *   (ATO "Payee declarations"). It has no coefficient table by
 *   design; the calculator applies the flat rate.
 * - GST: A New Tax System (Goods and Services Tax) Act 1999 — 10%, $75,000 threshold (unchanged)
 * - Super: Superannuation Guarantee (Administration) Act 1992 — 12%.
 *   From 1 Jul 2026 (Payday Super) the maximum contribution base is
 *   ANNUAL: $270,830 (was $62,500/quarter). SG is due within 7 business
 *   days of each payday; the quarterly due-date cycle ended 30 Jun 2026,
 *   so no quarterly super due dates are listed here.
 * - Medicare Levy: Health Insurance Act 1973 — 2% standard rate.
 *   NOTE: 2026-27 low-income thresholds were NOT yet published by the
 *   ATO as at 22 Nov 2026, so the 2025-26 figures ($28,011 / $35,013)
 *   are carried forward and flagged here — update when published.
 *   Medicare Levy Surcharge tiers are the ATO 2026-27 figures.
 * - PAYG Instalments: ITAA 1997 Div 45 — GDP uplift 5% for 2026-27
 *   (factor 1.05; was 4% in 2025-26).
 * - GIC: ATO "General interest charge (GIC) rates" (QC16145) —
 *   Oct–Dec 2026 11.51% p.a. (current quarter at time of writing).
 *   The quarterly table is in `gicQuarterlyRates`; the Jan–Mar 2027
 *   rate was not published at time of writing and is deliberately absent.
 * - Penalty unit: $364 from 1 Jul 2026.
 * - FTC: rates from 3 Aug 2026 (diesel on-road 21.3c, all other business
 *   uses 53.7c, LPG off-road 17.5c). Rates for 1 Jul–2 Aug 2026 differed
 *   and Feb 2027 indexation will change them — see the config note.
 * - LCT: $80,809 standard / $91,661 fuel-efficient for 2026-27.
 * - FBT year ending 31 Mar 2027: 47%, Type 1 gross-up 2.0802, Type 2 1.8868 (unchanged).
 *
 * @module @clearcompliance/plugins
 */

import { sha256, canonicalJson } from '@clearcompliance/shared';
import type {
  Plugin,
  CoefficientTable,
  HelpMarginalBand,
  GstConfig,
  SuperConfig,
  FbtConfig,
  MedicareLevyConfig,
  PaygiConfig,
  PenaltyConfig,
  FtcConfig,
  WetConfig,
  LctConfig,
  TaxType,
} from '../types.js';

// =============================================================================
// PAYGW Coefficient Tables (ATO NAT 1004 Schedule 1, 2026-27)
// Formula: y = ax - b (weekly withholding)
// Scales 1 and 2 CHANGED from 2025-26 (16% bracket -> 15%).
// Scale 3 (foreign residents), Scale 5 (full Medicare exemption) and
// Scale 6 (half Medicare exemption) are new in this plugin.
// Scale 4 (no TFN) has no coefficients: flat 47% / 45% — see header.
// =============================================================================

/**
 * Scale 1 — No tax-free threshold claimed (without STSL)
 *
 * Source: ATO NAT 1004, Schedule 1, coefficients for weekly payments (2026-27)
 */
const scale1Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE1_2026',
  description: 'No tax-free threshold claimed — ATO NAT 1004 Schedule 1 (2026-27)',
  effectiveFrom: '2026-07-01',
  effectiveTo: '2027-06-30',
  coefficients: [
    { maxWeeklyDollars: 188, a: 0.15, b: 0.15 },
    { maxWeeklyDollars: 371, a: 0.2084, b: 11.0185 },
    { maxWeeklyDollars: 515, a: 0.179, b: 0.1066 },
    { maxWeeklyDollars: 932, a: 0.3227, b: 74.1674 },
    { maxWeeklyDollars: 2246, a: 0.32, b: 71.6508 },
    { maxWeeklyDollars: 3303, a: 0.39, b: 228.8816 },
    { maxWeeklyDollars: null, a: 0.47, b: 493.1893 },
  ],
};

/**
 * Scale 2 — Tax-free threshold claimed (without STSL)
 *
 * Source: ATO NAT 1004, Schedule 1, coefficients for weekly payments (2026-27)
 */
const scale2Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE2_2026',
  description: 'Tax-free threshold claimed — ATO NAT 1004 Schedule 1 (2026-27)',
  effectiveFrom: '2026-07-01',
  effectiveTo: '2027-06-30',
  coefficients: [
    { maxWeeklyDollars: 362, a: 0, b: 0 },
    { maxWeeklyDollars: 538, a: 0.15, b: 54.3462 },
    { maxWeeklyDollars: 673, a: 0.25, b: 108.2135 },
    { maxWeeklyDollars: 721, a: 0.17, b: 54.3473 },
    { maxWeeklyDollars: 865, a: 0.179, b: 60.8377 },
    { maxWeeklyDollars: 1282, a: 0.3227, b: 185.1935 },
    { maxWeeklyDollars: 2596, a: 0.32, b: 181.7319 },
    { maxWeeklyDollars: 3653, a: 0.39, b: 363.4627 },
    { maxWeeklyDollars: null, a: 0.47, b: 655.7704 },
  ],
};

/**
 * Scale 3 — Foreign residents (without STSL)
 *
 * Source: ATO NAT 1004, Schedule 1, coefficients for weekly payments (2026-27)
 * Foreign residents have no tax-free threshold and no Medicare levy.
 * STSL (when a foreign resident has a HELP debt) uses the "tax-free
 * threshold claimed or foreign resident" Schedule 8 table.
 */
const scale3Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE3_2026',
  description: 'Foreign residents — ATO NAT 1004 Schedule 1 (2026-27)',
  effectiveFrom: '2026-07-01',
  effectiveTo: '2027-06-30',
  coefficients: [
    { maxWeeklyDollars: 2596, a: 0.3, b: 0.3 },
    { maxWeeklyDollars: 3653, a: 0.37, b: 181.7308 },
    { maxWeeklyDollars: null, a: 0.45, b: 474.0385 },
  ],
};

/**
 * Scale 5 — Full Medicare levy exemption (residents)
 *
 * Source: ATO NAT 1004, Schedule 1, coefficients for weekly payments (2026-27)
 */
const scale5Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE5_2026',
  description: 'Full Medicare levy exemption — ATO NAT 1004 Schedule 1 (2026-27)',
  effectiveFrom: '2026-07-01',
  effectiveTo: '2027-06-30',
  coefficients: [
    { maxWeeklyDollars: 362, a: 0, b: 0 },
    { maxWeeklyDollars: 721, a: 0.15, b: 54.3462 },
    { maxWeeklyDollars: 865, a: 0.159, b: 60.8365 },
    { maxWeeklyDollars: 1282, a: 0.3027, b: 185.1923 },
    { maxWeeklyDollars: 2596, a: 0.3, b: 181.7308 },
    { maxWeeklyDollars: 3653, a: 0.37, b: 363.4615 },
    { maxWeeklyDollars: null, a: 0.45, b: 655.7692 },
  ],
};

/**
 * Scale 6 — Half Medicare levy exemption (residents)
 *
 * Source: ATO NAT 1004, Schedule 1, coefficients for weekly payments (2026-27)
 */
const scale6Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE6_2026',
  description: 'Half Medicare levy exemption — ATO NAT 1004 Schedule 1 (2026-27)',
  effectiveFrom: '2026-07-01',
  effectiveTo: '2027-06-30',
  coefficients: [
    { maxWeeklyDollars: 362, a: 0, b: 0 },
    { maxWeeklyDollars: 721, a: 0.15, b: 54.3462 },
    { maxWeeklyDollars: 865, a: 0.159, b: 60.8365 },
    { maxWeeklyDollars: 908, a: 0.3027, b: 185.1923 },
    { maxWeeklyDollars: 1135, a: 0.3527, b: 230.6135 },
    { maxWeeklyDollars: 1282, a: 0.3127, b: 185.1923 },
    { maxWeeklyDollars: 2596, a: 0.31, b: 181.7308 },
    { maxWeeklyDollars: 3653, a: 0.38, b: 363.4615 },
    { maxWeeklyDollars: null, a: 0.46, b: 655.7692 },
  ],
};

const coefficientTables: CoefficientTable[] = [
  scale1Coefficients,
  scale2Coefficients,
  scale3Coefficients,
  scale5Coefficients,
  scale6Coefficients,
];

// =============================================================================
// Schedule 8 — STSL Marginal Coefficient Tables (2026-27)
// y = ax - b marginal formula. No flat-rate table is published by the ATO,
// so the legacy stslRatesTft / stslRatesNoTft arrays are deliberately omitted.
// =============================================================================

/**
 * STSL marginal coefficient table — Tax-free threshold claimed OR foreign resident
 *
 * Source: ATO Schedule 8 (NAT 3539), applies from 1 Jul 2026
 * Formula: stsl = ax - b (weekly earnings)
 */
const stslCoefficientsTft: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'STSL_TFT_2026',
  description: 'STSL marginal coefficients — TFT claimed or foreign resident (2026-27)',
  effectiveFrom: '2026-07-01',
  effectiveTo: '2027-06-30',
  coefficients: [
    { maxWeeklyDollars: 1337, a: 0, b: 0 },
    { maxWeeklyDollars: 2494, a: 0.15, b: 200.5615 },
    { maxWeeklyDollars: 3577, a: 0.17, b: 250.4527 },
    { maxWeeklyDollars: null, a: 0.1, b: 0 },
  ],
};

/**
 * STSL marginal coefficient table — No tax-free threshold claimed
 *
 * Source: ATO Schedule 8 (NAT 3539), applies from 1 Jul 2026
 * Formula: stsl = ax - b (weekly earnings)
 */
const stslCoefficientsNoTft: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'STSL_NOTFT_2026',
  description: 'STSL marginal coefficients — No TFT claimed (2026-27)',
  effectiveFrom: '2026-07-01',
  effectiveTo: '2027-06-30',
  coefficients: [
    { maxWeeklyDollars: 987, a: 0, b: 0 },
    { maxWeeklyDollars: 2144, a: 0.15, b: 148.0615 },
    { maxWeeklyDollars: 2727, a: 0.17, b: 190.9527 },
    { maxWeeklyDollars: null, a: 0.1, b: 0 },
  ],
};

// =============================================================================
// HELP/STSL Annual Repayment Thresholds (2026-27) — MARGINAL system
// Source: ATO "Study and training loan repayment thresholds and rates".
// $0–$69,528 nil; $69,529–$129,717: 15c per $1 over $69,528;
// $129,718–$186,050: $9,028 + 17c per $1 over $129,717;
// $186,051+: 10% of total repayment income.
// =============================================================================

const helpMarginalBands: HelpMarginalBand[] = [
  {
    minAnnualCents: 6952900, // $69,529
    maxAnnualCents: 12971800, // $129,718 (exclusive)
    marginalRate: 0.15,
    baseCents: 0,
  },
  {
    minAnnualCents: 12971800, // $129,718
    maxAnnualCents: 18605100, // $186,051 (exclusive)
    marginalRate: 0.17,
    baseCents: 902800, // $9,028 = 15% x ($129,717 - $69,528)
  },
  {
    minAnnualCents: 18605100, // $186,051
    maxAnnualCents: null,
    marginalRate: 0.1,
    baseCents: 0,
    appliesToTotalIncome: true,
  },
];

// =============================================================================
// Scale 4 (no TFN) flat rates and Working Holiday Maker bands (Schedule 15)
// Scale 4: resident 47%, foreign resident 45% — flat, ignoring cents,
// no STSL, no offsets (ATO Schedule 1, "Payee declarations").
// WHM (ATO Schedule 15, from 1 Jul 2026): registered employer 15% on the
// first $45,000 of the income year, 30% $45,001–$135,000, 37%
// $135,001–$190,000, 45% above; unregistered employer 30% up to
// $135,000, then 37% / 45%. No TFN: 45%.
// =============================================================================

const noTfnRates = { resident: 0.47, foreignResident: 0.45 };

const whmTaxBands = {
  registered: [
    { maxAnnualCents: 4500000, rate: 0.15 },
    { maxAnnualCents: 13500000, rate: 0.3 },
    { maxAnnualCents: 19000000, rate: 0.37 },
    { maxAnnualCents: null, rate: 0.45 },
  ],
  unregistered: [
    { maxAnnualCents: 13500000, rate: 0.3 },
    { maxAnnualCents: 19000000, rate: 0.37 },
    { maxAnnualCents: null, rate: 0.45 },
  ],
};

// =============================================================================
// GST Configuration (unchanged)
// =============================================================================

const gstConfig: GstConfig = {
  standardRate: 0.1,
  reducedRates: [],
  // GST-free: no GST charged, but supplier CAN claim ITCs on related inputs
  exemptions: [
    'HEALTH_SERVICES',
    'EDUCATION',
    'CHILDCARE',
    'FRESH_FOOD',
    'WATER_SEWERAGE',
    'EXPORTS',
  ],
  // Input-taxed: no GST charged, and supplier CANNOT claim ITCs on related inputs
  inputTaxedCategories: ['FINANCIAL_SERVICES', 'RESIDENTIAL_RENT'],
  registrationThresholdCents: 7500000,
};

// =============================================================================
// Superannuation Guarantee Configuration (2026-27)
// Rate 12% (unchanged). Maximum contribution base is now ANNUAL $270,830
// under Payday Super (from 1 Jul 2026); the quarterly figure below is
// annual / 4 and is only an equivalent for quarterly calculators.
// =============================================================================

const superConfig: SuperConfig = {
  guaranteeRate: 0.12, // 12% (unchanged)
  maxContributionBaseCents: 6770750, // $67,707.50 per quarter equivalent (annual / 4)
  maxContributionBaseAnnualCents: 27083000, // $270,830 per income year
  effectiveFrom: '2026-07-01',
};

// =============================================================================
// Statutory Dates (2026-27)
// Q2 BAS due 28 Feb 2027 falls on a Sunday, so the due date is Mon 1 Mar 2027.
// No quarterly super due dates: under Payday Super SG is due within
// 7 business days of each payday, not on a quarterly cycle.
// =============================================================================

const statutoryDates = [
  {
    id: 'BAS_Q1_DUE',
    name: 'Q1 BAS Due Date',
    date: '2026-10-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for July-September quarter',
  },
  {
    id: 'BAS_Q2_DUE',
    name: 'Q2 BAS Due Date',
    date: '2027-03-01',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for October-December quarter (28 Feb 2027 is a Sunday)',
  },
  {
    id: 'BAS_Q3_DUE',
    name: 'Q3 BAS Due Date',
    date: '2027-04-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for January-March quarter',
  },
  {
    id: 'BAS_Q4_DUE',
    name: 'Q4 BAS Due Date',
    date: '2027-07-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for April-June quarter',
  },
  {
    id: 'PAYGW_ANNUAL_DUE',
    name: 'PAYGW Annual Summary Due',
    date: '2027-08-14',
    taxType: 'PAYGW' as TaxType,
    description: 'Annual PAYGW summary statement due to ATO',
  },
  {
    id: 'PAYGI_Q1_DUE',
    name: 'Q1 PAYG Instalment Due',
    date: '2026-10-28',
    taxType: 'PAYGI' as TaxType,
    description: 'PAYG instalment for July-September quarter',
  },
  {
    id: 'PAYGI_Q2_DUE',
    name: 'Q2 PAYG Instalment Due',
    date: '2027-03-01',
    taxType: 'PAYGI' as TaxType,
    description: 'PAYG instalment for October-December quarter (28 Feb 2027 is a Sunday)',
  },
  {
    id: 'PAYGI_Q3_DUE',
    name: 'Q3 PAYG Instalment Due',
    date: '2027-04-28',
    taxType: 'PAYGI' as TaxType,
    description: 'PAYG instalment for January-March quarter',
  },
  {
    id: 'PAYGI_Q4_DUE',
    name: 'Q4 PAYG Instalment Due',
    date: '2027-07-28',
    taxType: 'PAYGI' as TaxType,
    description: 'PAYG instalment for April-June quarter',
  },
];

// =============================================================================
// Fringe Benefits Tax Configuration (2026-27) — Unchanged
// FBT year: 1 April 2026 - 31 March 2027
// =============================================================================

const fbtConfig: FbtConfig = {
  rate: 0.47,
  type1GrossUpRate: 2.0802,
  type2GrossUpRate: 1.8868,
};

// =============================================================================
// Medicare Levy Configuration (2026-27)
// NOTE: 2026-27 low-income thresholds were NOT yet published by the ATO
// as at 22 Nov 2026. The 2025-26 figures ($28,011 / $35,013) are carried
// forward below — update them when the ATO publishes 2026-27 thresholds.
// Surcharge tiers ARE the ATO 2026-27 figures (singles $105,001 /
// $123,001 / $164,001; families $210,001 / $246,001 / $328,001).
// =============================================================================

const medicareLevyConfig: MedicareLevyConfig = {
  standardRate: 0.02,
  halfRate: 0.01,
  lowIncomeThresholdCents: 2801100, // $28,011 — 2025-26 figure, carried forward (see note above)
  upperShadeInThresholdCents: 3501300, // $35,013 — 2025-26 figure, carried forward (see note above)
  shadeInRate: 0.1, // 10c per $1 above lower threshold
  surchargeThresholds: [
    { minAnnualCents: 10500100, rate: 0.01 }, // $105,001+ — Tier 1 (1%)
    { minAnnualCents: 12300100, rate: 0.0125 }, // $123,001+ — Tier 2 (1.25%)
    { minAnnualCents: 16400100, rate: 0.015 }, // $164,001+ — Tier 3 (1.5%)
  ],
  effectiveFrom: '2026-07-01',
};

// =============================================================================
// PAYG Instalments Configuration (2026-27)
// GDP uplift 5% for 2026-27 (factor 1.05; was 4% in 2025-26).
// Entry/exit thresholds carried forward from 2025-26 — the ATO has not
// published changed thresholds for 2026-27.
// =============================================================================

const paygiConfig: PaygiConfig = {
  defaultGdpUpliftFactor: 1.05, // 5% GDP uplift for 2026-27
  voluntaryEntryThresholdCents: 400000, // $4,000 annual instalment income
  exitThresholdCents: 200000, // $2,000 annual instalment income
  effectiveFrom: '2026-07-01',
};

// =============================================================================
// Penalty and Interest Charge Configuration (2026-27)
// GIC rate: Q2 2026-27 (1 Oct – 31 Dec 2026) = 11.51% — the current
// quarter at time of writing. The quarterly table below holds every
// 2026-27 quarter the ATO has published; the Jan–Mar 2027 rate was
// not published at time of writing and is deliberately ABSENT —
// callers must fail loudly rather than reuse 11.51%.
// FTL penalty unit: $364 from 1 July 2026 (was $330 in 2025-26).
// SGC: 10% nominal interest + $20/employee admin fee (unchanged).
// =============================================================================

const penaltyConfig: PenaltyConfig = {
  gicAnnualRate: 0.1151,
  gicDailyRate: 0.1151 / 365,
  gicEffectiveFrom: '2026-10-01',
  gicQuarterlyRates: [
    {
      effectiveFrom: '2026-07-01',
      effectiveTo: '2026-09-30',
      annualRate: 0.1143,
      dailyRate: 0.03131507 / 100,
    },
    {
      effectiveFrom: '2026-10-01',
      effectiveTo: '2026-12-31',
      annualRate: 0.1151,
      dailyRate: 0.03153425 / 100,
    },
  ],
  ftlPenaltyUnitDollars: 364,
  ftlMaxPeriods: 5,
  sgcNominalInterestRate: 0.1,
  sgcAdminFeePerEmployeeCents: 2000,
  atoLinks: {
    gicRates: 'https://www.ato.gov.au/tax-rates-and-codes/general-interest-charge-rates',
    failureToLodge:
      'https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties/penalties/failure-to-lodge-on-time-penalty',
    administrativePenalties:
      'https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties',
    sgCharge:
      'https://www.ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/the-super-guarantee-charge',
    penaltiesOverview:
      'https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties',
    paymentPlans:
      'https://www.ato.gov.au/individuals-and-families/paying-the-ato/help-with-paying/payment-plans',
  },
};

// =============================================================================
// Fuel Tax Credits Configuration (2026-27)
// Rates from 3 Aug 2026: diesel/petrol heavy vehicle on public roads
// 21.3c/L; all other business uses 53.7c/L; LPG off-road 17.5c/L.
// NOTE: rates for fuel acquired 1 Jul–2 Aug 2026 were lower (20.2c /
// 36.6c) and rates are indexed again in Feb 2027 — this config is
// only correct for fuel acquired on/after 3 Aug 2026 and before the
// Feb 2027 indexation. Do not use it for earlier acquisitions.
// =============================================================================

const ftcConfig: FtcConfig = {
  rates: [
    { fuelType: 'DIESEL', useType: 'on-road', ratePerLitreCents: 21.3 },
    { fuelType: 'DIESEL', useType: 'off-road', ratePerLitreCents: 53.7 },
    { fuelType: 'PETROL', useType: 'off-road', ratePerLitreCents: 53.7 },
    { fuelType: 'LPG', useType: 'off-road', ratePerLitreCents: 17.5 },
  ],
  effectiveFrom: '2026-08-03',
};

// =============================================================================
// Wine Equalisation Tax Configuration (2026-27)
// =============================================================================

const wetConfig: WetConfig = {
  rate: 0.29,
  producerRebateCapCents: 35000000, // $350,000 cap
  effectiveFrom: '2026-07-01',
};

// =============================================================================
// Luxury Car Tax Configuration (2026-27)
// =============================================================================

const lctConfig: LctConfig = {
  rate: 0.33,
  standardThresholdCents: 8080900, // $80,809 for 2026-27
  fuelEfficientThresholdCents: 9166100, // $91,661 for 2026-27
  effectiveFrom: '2026-07-01',
};

// =============================================================================
// Build Plugin with Checksums
// =============================================================================

function computeChecksums() {
  return {
    paygwTables: sha256(canonicalJson(coefficientTables)),
    gstConfig: sha256(canonicalJson(gstConfig)),
    superConfig: sha256(canonicalJson(superConfig)),
    fbtConfig: sha256(canonicalJson(fbtConfig)),
    stslTables: sha256(canonicalJson({ tft: stslCoefficientsTft, noTft: stslCoefficientsNoTft })),
    medicareLevyConfig: sha256(canonicalJson(medicareLevyConfig)),
    paygiConfig: sha256(canonicalJson(paygiConfig)),
    ftcConfig: sha256(canonicalJson(ftcConfig)),
    wetConfig: sha256(canonicalJson(wetConfig)),
    lctConfig: sha256(canonicalJson(lctConfig)),
  };
}

const checksums = computeChecksums();

/**
 * Australia 2026-27 Tax Year Plugin
 *
 * Complete regulatory knowledge for Australian tax compliance
 * from 1 July 2026 to 30 June 2027.
 *
 * PAYGW: ATO NAT 1004 coefficient formula (y = ax - b) — Scales 1, 2, 3, 5, 6
 *   (Scales 1/2 changed from 2025-26; Scale 4 is a flat rate, no table)
 * STSL: ATO Schedule 8 — marginal coefficient formula only (y = ax - b)
 * HELP: ATO 2026-27 marginal repayment bands (no flat brackets published)
 * GST: 10% standard rate (unchanged)
 * Super: 12% guarantee rate; maximum contribution base now ANNUAL $270,830
 * FBT: 47% rate with Type 1/Type 2 gross-up (unchanged)
 * Medicare Levy: 2% standard rate; low-income thresholds carried forward
 *   from 2025-26 pending ATO publication; surcharge tiers are 2026-27
 * PAYG Instalments: 5% GDP uplift factor
 * FTC: Fuel Tax Credits — rates from 3 Aug 2026
 * WET: Wine Equalisation Tax — 29% with $350K producer rebate cap
 * LCT: Luxury Car Tax — 33% above thresholds ($80,809 / $91,661)
 * GIC: 11.51% (Oct–Dec 2026); quarterly table in penaltyConfig
 */
export const au2026Plugin: Plugin = {
  manifest: {
    id: 'au-2026',
    name: 'Australia 2026-27 Tax Year',
    version: '1.0.0',
    jurisdiction: 'AU',
    effectiveFrom: '2026-07-01',
    effectiveTo: '2027-06-30',
    taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE', 'FTC', 'WET', 'LCT'],
    checksums,
  },
  coefficientTables,
  noTfnRates,
  whmTaxBands,
  gstConfig,
  superConfig,
  fbtConfig,
  statutoryDates,
  helpMarginalBands,
  stslCoefficientTables: { tft: stslCoefficientsTft, noTft: stslCoefficientsNoTft },
  medicareLevyConfig,
  paygiConfig,
  penaltyConfig,
  ftcConfig,
  wetConfig,
  lctConfig,
};

// Export individual components for testing
export {
  coefficientTables,
  noTfnRates,
  whmTaxBands,
  stslCoefficientsTft,
  stslCoefficientsNoTft,
  gstConfig,
  superConfig,
  fbtConfig,
  medicareLevyConfig,
  paygiConfig,
  penaltyConfig,
  ftcConfig,
  wetConfig,
  lctConfig,
  statutoryDates,
  checksums,
  helpMarginalBands,
};
