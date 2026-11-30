// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2025-26 tax-year data (data only — no logic).
 *
 * This file holds the per-year numbers that used to live as code in
 * `au-2025/index.ts`. The plugin object is built from this data by
 * `buildPlugin()` in `../engine.js`; the checksums in the manifest are
 * computed there, exactly as the old per-year modules computed them.
 *
 * To add a new tax year, copy this file, replace the numbers, and add
 * the entry to `data/index.ts` — no new engine code is needed. See
 * `docs/architecture/PLUGIN_SPECIFICATION.md`.
 */

import type { YearPluginData,
  CoefficientTable,
  StslComponentRate,
  DebtRepaymentBracket,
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

/**
 * Australia 2025-26 Tax Year Plugin
 *
 * Effective: 1 July 2025 - 30 June 2026
 *
 * ATO-published data sourced from:
 * - PAYGW coefficients: NAT 1004 Schedule 1 (Statement of Formulas) — UNCHANGED from 2024-25
 * - STSL component rates: Schedule 8 (2025-26) — NEW marginal y=ax-b formula
 * - HELP repayment thresholds: ATO Study and Training Support Loans 2025-26
 * - GST: A New Tax System (Goods and Services Tax) Act 1999
 * - Super: Superannuation Guarantee (Administration) Act 1992 — 12% from 1 July 2025
 * - Medicare Levy: Health Insurance Act 1973 — 2% standard rate
 * - PAYG Instalments: ITAA 1997 Div 45 — GDP uplift 4%
 *
 * @module @clearcompliance/plugins
 */

/**
 * Scale 1 — No tax-free threshold claimed (without STSL)
 *
 * Source: ATO NAT 1004, Schedule 1, Coefficients for weekly withholding
 * Confirmed unchanged for 2025-26 tax year
 */
const scale1Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE1_2025',
  description: 'No tax-free threshold claimed — ATO NAT 1004 Schedule 1 (2025-26)',
  effectiveFrom: '2025-07-01',
  effectiveTo: '2026-06-30',
  coefficients: [
    { maxWeeklyDollars: 150, a: 0.16, b: 0.16 },
    { maxWeeklyDollars: 371, a: 0.2117, b: 7.755 },
    { maxWeeklyDollars: 515, a: 0.189, b: -0.6702 },
    { maxWeeklyDollars: 932, a: 0.3227, b: 68.2367 },
    { maxWeeklyDollars: 2246, a: 0.32, b: 65.7202 },
    { maxWeeklyDollars: 3303, a: 0.39, b: 222.951 },
    { maxWeeklyDollars: null, a: 0.47, b: 487.2587 },
  ],
};

/**
 * Scale 2 — Tax-free threshold claimed (without STSL)
 *
 * Source: ATO NAT 1004, Schedule 1, Coefficients for weekly withholding
 * Confirmed unchanged for 2025-26 tax year
 */
const scale2Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE2_2025',
  description: 'Tax-free threshold claimed — ATO NAT 1004 Schedule 1 (2025-26)',
  effectiveFrom: '2025-07-01',
  effectiveTo: '2026-06-30',
  coefficients: [
    { maxWeeklyDollars: 361, a: 0, b: 0 },
    { maxWeeklyDollars: 500, a: 0.16, b: 57.8462 },
    { maxWeeklyDollars: 625, a: 0.26, b: 107.8462 },
    { maxWeeklyDollars: 721, a: 0.18, b: 57.8462 },
    { maxWeeklyDollars: 865, a: 0.189, b: 64.3365 },
    { maxWeeklyDollars: 1282, a: 0.3227, b: 180.0385 },
    { maxWeeklyDollars: 2596, a: 0.32, b: 176.5769 },
    { maxWeeklyDollars: 3653, a: 0.39, b: 358.3077 },
    { maxWeeklyDollars: null, a: 0.47, b: 650.6154 },
  ],
};

const coefficientTables: CoefficientTable[] = [scale1Coefficients, scale2Coefficients];

/**
 * STSL component rates — Tax-free threshold claimed (legacy flat-rate)
 *
 * Source: ATO Schedule 8, 2025-26
 * NOTE: From 1 September 2025, ATO switched to marginal y=ax-b formula.
 * These legacy rates are preserved for calculators that haven't upgraded.
 * New coefficient tables in stslCoefficientTables are the preferred format.
 */
const stslRatesTft: StslComponentRate[] = [
  { maxWeeklyDollars: 1046, rate: 0 },
  { maxWeeklyDollars: 1208, rate: 0.01 },
  { maxWeeklyDollars: 1281, rate: 0.02 },
  { maxWeeklyDollars: 1358, rate: 0.025 },
  { maxWeeklyDollars: 1439, rate: 0.03 },
  { maxWeeklyDollars: 1525, rate: 0.035 },
  { maxWeeklyDollars: 1616, rate: 0.04 },
  { maxWeeklyDollars: 1714, rate: 0.045 },
  { maxWeeklyDollars: 1817, rate: 0.05 },
  { maxWeeklyDollars: 1926, rate: 0.055 },
  { maxWeeklyDollars: 2042, rate: 0.06 },
  { maxWeeklyDollars: 2164, rate: 0.065 },
  { maxWeeklyDollars: 2294, rate: 0.07 },
  { maxWeeklyDollars: 2432, rate: 0.075 },
  { maxWeeklyDollars: 2578, rate: 0.08 },
  { maxWeeklyDollars: 2732, rate: 0.085 },
  { maxWeeklyDollars: 2896, rate: 0.09 },
  { maxWeeklyDollars: 3070, rate: 0.095 },
  { maxWeeklyDollars: null, rate: 0.1 },
];

/**
 * STSL component rates — No tax-free threshold claimed (legacy flat-rate)
 */
const stslRatesNoTft: StslComponentRate[] = [
  { maxWeeklyDollars: 696, rate: 0 },
  { maxWeeklyDollars: 858, rate: 0.01 },
  { maxWeeklyDollars: 931, rate: 0.02 },
  { maxWeeklyDollars: 1008, rate: 0.025 },
  { maxWeeklyDollars: 1089, rate: 0.03 },
  { maxWeeklyDollars: 1175, rate: 0.035 },
  { maxWeeklyDollars: 1267, rate: 0.04 },
  { maxWeeklyDollars: 1364, rate: 0.045 },
  { maxWeeklyDollars: 1467, rate: 0.05 },
  { maxWeeklyDollars: 1576, rate: 0.055 },
  { maxWeeklyDollars: 1692, rate: 0.06 },
  { maxWeeklyDollars: 1814, rate: 0.065 },
  { maxWeeklyDollars: 1944, rate: 0.07 },
  { maxWeeklyDollars: 2082, rate: 0.075 },
  { maxWeeklyDollars: 2228, rate: 0.08 },
  { maxWeeklyDollars: 2382, rate: 0.085 },
  { maxWeeklyDollars: 2546, rate: 0.09 },
  { maxWeeklyDollars: 2720, rate: 0.095 },
  { maxWeeklyDollars: null, rate: 0.1 },
];

/**
 * STSL marginal coefficient table — Tax-free threshold claimed
 *
 * Source: ATO Schedule 8, 2025-26 (from 1 September 2025)
 * Formula: stsl = ax - b (weekly earnings)
 */
const stslCoefficientsTft: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'STSL_TFT_2025',
  description: 'STSL marginal coefficients — TFT claimed (2025-26)',
  effectiveFrom: '2025-07-01',
  effectiveTo: '2026-06-30',
  coefficients: [
    { maxWeeklyDollars: 1046, a: 0, b: 0 },
    { maxWeeklyDollars: 1710, a: 0.04, b: 41.84 },
    { maxWeeklyDollars: 2578, a: 0.06, b: 76.02 },
    { maxWeeklyDollars: null, a: 0.08, b: 127.58 },
  ],
};

/**
 * STSL marginal coefficient table — No tax-free threshold claimed
 *
 * Source: ATO Schedule 8, 2025-26 (from 1 September 2025)
 * Formula: stsl = ax - b (weekly earnings)
 */
const stslCoefficientsNoTft: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'STSL_NOTFT_2025',
  description: 'STSL marginal coefficients — No TFT claimed (2025-26)',
  effectiveFrom: '2025-07-01',
  effectiveTo: '2026-06-30',
  coefficients: [
    { maxWeeklyDollars: 696, a: 0, b: 0 },
    { maxWeeklyDollars: 1360, a: 0.04, b: 27.84 },
    { maxWeeklyDollars: 2228, a: 0.06, b: 55.04 },
    { maxWeeklyDollars: null, a: 0.08, b: 99.6 },
  ],
};

/**
 * HELP/SFSS repayment rate brackets — ATO 2025-26.
 *
 * Rate applies to ENTIRE repayment income (not just excess over threshold).
 * Minimum repayment threshold: $54,435 (unchanged from 2024-25, CPI indexed).
 *
 * Source: ATO Study and Training Support Loans 2025-26
 */
const helpRepaymentBrackets: DebtRepaymentBracket[] = [
  { minAnnualCents: 5443500, rate: 0.01 },
  { minAnnualCents: 6285100, rate: 0.02 },
  { minAnnualCents: 6662100, rate: 0.025 },
  { minAnnualCents: 7061900, rate: 0.03 },
  { minAnnualCents: 7485600, rate: 0.035 },
  { minAnnualCents: 7934700, rate: 0.04 },
  { minAnnualCents: 8410800, rate: 0.045 },
  { minAnnualCents: 8915500, rate: 0.05 },
  { minAnnualCents: 9450400, rate: 0.055 },
  { minAnnualCents: 10017500, rate: 0.06 },
  { minAnnualCents: 10618600, rate: 0.065 },
  { minAnnualCents: 11255700, rate: 0.07 },
  { minAnnualCents: 11931000, rate: 0.075 },
  { minAnnualCents: 12646800, rate: 0.08 },
  { minAnnualCents: 13405700, rate: 0.085 },
  { minAnnualCents: 14210100, rate: 0.09 },
  { minAnnualCents: 15062700, rate: 0.095 },
  { minAnnualCents: 15966400, rate: 0.1 },
];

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

const superConfig: SuperConfig = {
  guaranteeRate: 0.12, // 12% from 1 July 2025
  maxContributionBaseCents: 6250000, // $62,500 per quarter
  effectiveFrom: '2025-07-01',
};

const statutoryDates = [
  {
    id: 'BAS_Q1_DUE',
    name: 'Q1 BAS Due Date',
    date: '2025-10-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for July-September quarter',
  },
  {
    id: 'BAS_Q2_DUE',
    name: 'Q2 BAS Due Date',
    date: '2026-02-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for October-December quarter',
  },
  {
    id: 'BAS_Q3_DUE',
    name: 'Q3 BAS Due Date',
    date: '2026-04-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for January-March quarter',
  },
  {
    id: 'BAS_Q4_DUE',
    name: 'Q4 BAS Due Date',
    date: '2026-07-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for April-June quarter',
  },
  {
    id: 'SUPER_Q1_DUE',
    name: 'Q1 Super Due Date',
    date: '2025-10-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for July-September quarter',
  },
  {
    id: 'SUPER_Q2_DUE',
    name: 'Q2 Super Due Date',
    date: '2026-01-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for October-December quarter',
  },
  {
    id: 'SUPER_Q3_DUE',
    name: 'Q3 Super Due Date',
    date: '2026-04-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for January-March quarter',
  },
  {
    id: 'SUPER_Q4_DUE',
    name: 'Q4 Super Due Date',
    date: '2026-07-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for April-June quarter',
  },
  {
    id: 'PAYGW_ANNUAL_DUE',
    name: 'PAYGW Annual Summary Due',
    date: '2026-08-14',
    taxType: 'PAYGW' as TaxType,
    description: 'Annual PAYGW summary statement due to ATO',
  },
  {
    id: 'PAYGI_Q1_DUE',
    name: 'Q1 PAYG Instalment Due',
    date: '2025-10-28',
    taxType: 'PAYGI' as TaxType,
    description: 'PAYG instalment for July-September quarter',
  },
  {
    id: 'PAYGI_Q2_DUE',
    name: 'Q2 PAYG Instalment Due',
    date: '2026-02-28',
    taxType: 'PAYGI' as TaxType,
    description: 'PAYG instalment for October-December quarter',
  },
  {
    id: 'PAYGI_Q3_DUE',
    name: 'Q3 PAYG Instalment Due',
    date: '2026-04-28',
    taxType: 'PAYGI' as TaxType,
    description: 'PAYG instalment for January-March quarter',
  },
  {
    id: 'PAYGI_Q4_DUE',
    name: 'Q4 PAYG Instalment Due',
    date: '2026-07-28',
    taxType: 'PAYGI' as TaxType,
    description: 'PAYG instalment for April-June quarter',
  },
];

const fbtConfig: FbtConfig = {
  rate: 0.47,
  type1GrossUpRate: 2.0802,
  type2GrossUpRate: 1.8868,
};

const medicareLevyConfig: MedicareLevyConfig = {
  standardRate: 0.02,
  halfRate: 0.01,
  lowIncomeThresholdCents: 2722200, // $27,222 (2025-26)
  upperShadeInThresholdCents: 3402700, // $34,027 (2025-26)
  shadeInRate: 0.1, // 10c per $1 above lower threshold
  surchargeThresholds: [
    { minAnnualCents: 9300100, rate: 0.01 }, // $93,001+ — Tier 1 (1%)
    { minAnnualCents: 10800100, rate: 0.0125 }, // $108,001+ — Tier 2 (1.25%)
    { minAnnualCents: 14400100, rate: 0.015 }, // $144,001+ — Tier 3 (1.5%)
  ],
  effectiveFrom: '2025-07-01',
};

const paygiConfig: PaygiConfig = {
  defaultGdpUpliftFactor: 1.04, // 4% GDP uplift for 2025-26
  voluntaryEntryThresholdCents: 400000, // $4,000 annual instalment income
  exitThresholdCents: 200000, // $2,000 annual instalment income
  effectiveFrom: '2025-07-01',
};

const penaltyConfig: PenaltyConfig = {
  gicAnnualRate: 0.1122,
  gicDailyRate: 0.1122 / 365,
  gicEffectiveFrom: '2026-01-01',
  ftlPenaltyUnitDollars: 330,
  ftlMaxPeriods: 5,
  sgcNominalInterestRate: 0.1,
  sgcAdminFeePerEmployeeCents: 2000,
  atoLinks: {
    gicRates: 'https://www.ato.gov.au/rates/general-interest-charge-(gic)-rates/',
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

const ftcConfig: FtcConfig = {
  rates: [
    { fuelType: 'DIESEL', useType: 'on-road', ratePerLitreCents: 20.8 },
    { fuelType: 'DIESEL', useType: 'off-road', ratePerLitreCents: 49.6 },
    { fuelType: 'PETROL', useType: 'off-road', ratePerLitreCents: 49.6 },
    { fuelType: 'LPG', useType: 'off-road', ratePerLitreCents: 14.2 },
  ],
  effectiveFrom: '2025-07-01',
};

const wetConfig: WetConfig = {
  rate: 0.29,
  producerRebateCapCents: 35000000, // $350,000 cap
  effectiveFrom: '2025-07-01',
};

const lctConfig: LctConfig = {
  rate: 0.33,
  standardThresholdCents: 8056700, // $80,567 for 2025-26 (unchanged from 2024-25, indexation factor <1)
  fuelEfficientThresholdCents: 9138700, // $91,387 for 2025-26 (unchanged from 2024-25)
  effectiveFrom: '2025-07-01',
};

export const au2025Data: YearPluginData = {
  manifest: {
    id: 'au-2025',
    name: 'Australia 2025-26 Tax Year',
    version: '1.0.0',
    jurisdiction: 'AU',
    effectiveFrom: '2025-07-01',
    effectiveTo: '2026-06-30',
    taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE', 'FTC', 'WET', 'LCT'],
  },
  coefficientTables,
  stslRatesTft,
  stslRatesNoTft,
  gstConfig,
  superConfig,
  fbtConfig,
  statutoryDates,
  helpRepaymentBrackets,
  penaltyConfig,
  medicareLevyConfig,
  paygiConfig,
  ftcConfig,
  wetConfig,
  lctConfig,
  stslCoefficientTables: { tft: stslCoefficientsTft, noTft: stslCoefficientsNoTft },
};
