// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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

import { sha256, canonicalJson } from '@clearcompliance/shared';
import type {
  Plugin,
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

// =============================================================================
// PAYGW Coefficient Tables (ATO NAT 1004 Schedule 1)
// Formula: y = ax - b (weekly withholding)
// UNCHANGED for 2025-26 — same coefficients as 2024-25
// =============================================================================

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

// =============================================================================
// Schedule 8 — STSL Component Rates (2025-26)
// LEGACY flat-rate format preserved for backward compatibility
// New marginal coefficient tables (stslCoefficientTables) are preferred
// =============================================================================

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

// =============================================================================
// Schedule 8 — STSL Marginal Coefficient Tables (2025-26)
// NEW from 1 September 2025: y = ax - b marginal formula
// =============================================================================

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

// =============================================================================
// HELP/SFSS Annual Repayment Thresholds (2025-26)
// Updated thresholds with new marginal structure
// =============================================================================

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
// Superannuation Guarantee Configuration (2025-26)
// Rate increased to 12% from 1 July 2025
// =============================================================================

const superConfig: SuperConfig = {
  guaranteeRate: 0.12, // 12% from 1 July 2025
  maxContributionBaseCents: 6250000, // $62,500 per quarter
  effectiveFrom: '2025-07-01',
};

// =============================================================================
// Statutory Dates (2025-26)
// =============================================================================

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

// =============================================================================
// Fringe Benefits Tax Configuration (2025-26) — Unchanged
// FBT year: 1 April 2025 - 31 March 2026
// =============================================================================

const fbtConfig: FbtConfig = {
  rate: 0.47,
  type1GrossUpRate: 2.0802,
  type2GrossUpRate: 1.8868,
};

// =============================================================================
// Medicare Levy Configuration (2025-26)
//
// Figures are the ENACTED 2025-26 thresholds. The March 2025 Budget first
// set singles at $27,222 / $34,027 and families at $45,907 / $57,383, but
// the Treasury Laws Amendment (Tax Reform No. 1) Act 2026 (Royal Assent
// 26 June 2026) retrospectively increased all low-income thresholds by
// 2.9% for 2025-26. The pre-increase figures are WRONG for 2025-26 returns
// and were what this config carried until Nov 2026 — see ATO "Medicare
// levy" low-income thresholds and "Medicare levy surcharge income,
// thresholds and rates" (2025-26 table). Upper thresholds are the ATO's
// published whole-dollar figures (lower x 1.25, truncated), not computed.
// =============================================================================

const medicareLevyConfig: MedicareLevyConfig = {
  standardRate: 0.02,
  halfRate: 0.01,
  lowIncomeThresholdCents: 2801100, // $28,011 (2025-26, enacted)
  upperShadeInThresholdCents: 3501300, // $35,013 (2025-26, enacted)
  shadeInRate: 0.1, // 10c per $1 above lower threshold
  surchargeThresholds: [
    { minAnnualCents: 10100100, rate: 0.01 }, // $101,001+ — Tier 1 (1%), 2025-26
    { minAnnualCents: 11800100, rate: 0.0125 }, // $118,001+ — Tier 2 (1.25%)
    { minAnnualCents: 15800100, rate: 0.015 }, // $158,001+ — Tier 3 (1.5%)
  ],
  // Family thresholds (Medicare Levy Act 1986 s 8), no children; +$4,338
  // lower / +$5,423 upper per dependent child or student.
  familyLowIncomeThresholdCents: 4723800, // $47,238
  familyUpperShadeInThresholdCents: 5904700, // $59,047
  familyLowIncomePerChildCents: 433800, // $4,338
  familyUpperPerChildCents: 542300, // $5,423
  // Seniors and pensioners (SAPTO-eligible) thresholds.
  saptoSingleLowIncomeThresholdCents: 4426800, // $44,268
  saptoSingleUpperThresholdCents: 5533500, // $55,335
  saptoFamilyLowIncomeThresholdCents: 6162300, // $61,623
  saptoFamilyUpperThresholdCents: 7702800, // $77,028
  // Family surcharge tiers (combined family income for MLS purposes);
  // each tier threshold rises $1,500 per MLS dependent child after the first.
  surchargeThresholdsFamily: [
    { minAnnualCents: 20200100, rate: 0.01 }, // $202,001+ — Tier 1 (1%)
    { minAnnualCents: 23600100, rate: 0.0125 }, // $236,001+ — Tier 2 (1.25%)
    { minAnnualCents: 31600100, rate: 0.015 }, // $316,001+ — Tier 3 (1.5%)
  ],
  surchargeFamilyPerChildAfterFirstCents: 150000, // $1,500
  effectiveFrom: '2025-07-01',
};

// =============================================================================
// PAYG Instalments Configuration (2025-26)
// =============================================================================

const paygiConfig: PaygiConfig = {
  defaultGdpUpliftFactor: 1.04, // 4% GDP uplift for 2025-26
  voluntaryEntryThresholdCents: 400000, // $4,000 annual instalment income
  exitThresholdCents: 200000, // $2,000 annual instalment income
  effectiveFrom: '2025-07-01',
};

// =============================================================================
// Penalty and Interest Charge Configuration (2025-26)
// GIC rate: Q3 2025-26 (1 Jan – 31 Mar 2026) = 11.22%
// FTL penalty unit: $330 (indexed 1 July 2025)
// SGC: 10% nominal interest + $20/employee admin fee
// =============================================================================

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

// =============================================================================
// Fuel Tax Credits Configuration (2025-26)
// =============================================================================

const ftcConfig: FtcConfig = {
  rates: [
    { fuelType: 'DIESEL', useType: 'on-road', ratePerLitreCents: 20.8 },
    { fuelType: 'DIESEL', useType: 'off-road', ratePerLitreCents: 49.6 },
    { fuelType: 'PETROL', useType: 'off-road', ratePerLitreCents: 49.6 },
    { fuelType: 'LPG', useType: 'off-road', ratePerLitreCents: 14.2 },
  ],
  effectiveFrom: '2025-07-01',
};

// =============================================================================
// Wine Equalisation Tax Configuration (2025-26)
// =============================================================================

const wetConfig: WetConfig = {
  rate: 0.29,
  producerRebateCapCents: 35000000, // $350,000 cap
  effectiveFrom: '2025-07-01',
};

// =============================================================================
// Luxury Car Tax Configuration (2025-26)
// =============================================================================

const lctConfig: LctConfig = {
  rate: 0.33,
  standardThresholdCents: 8056700, // $80,567 for 2025-26 (unchanged from 2024-25, indexation factor <1)
  fuelEfficientThresholdCents: 9138700, // $91,387 for 2025-26 (unchanged from 2024-25)
  effectiveFrom: '2025-07-01',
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
 * Australia 2025-26 Tax Year Plugin
 *
 * Complete regulatory knowledge for Australian tax compliance
 * from 1 July 2025 to 30 June 2026.
 *
 * PAYGW: ATO NAT 1004 coefficient formula (y = ax - b) — UNCHANGED from 2024-25
 * STSL: ATO Schedule 8 — NEW marginal coefficient formula (y = ax - b)
 * HELP: Official 2025-26 repayment thresholds
 * GST: 10% standard rate (unchanged)
 * Super: 12% guarantee rate (up from 11.5%)
 * FBT: 47% rate with Type 1/Type 2 gross-up (unchanged)
 * Medicare Levy: 2% standard rate with shade-in and surcharge tiers
 * PAYG Instalments: 4% GDP uplift factor
 * FTC: Fuel Tax Credits — per-litre rates by fuel type and use
 * WET: Wine Equalisation Tax — 29% with $350K producer rebate cap
 * LCT: Luxury Car Tax — 33% above thresholds ($80,567 / $91,387)
 */
export const au2025Plugin: Plugin = {
  manifest: {
    id: 'au-2025',
    name: 'Australia 2025-26 Tax Year',
    version: '1.0.0',
    jurisdiction: 'AU',
    effectiveFrom: '2025-07-01',
    effectiveTo: '2026-06-30',
    taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE', 'FTC', 'WET', 'LCT'],
    checksums,
  },
  coefficientTables,
  stslRatesTft,
  stslRatesNoTft,
  gstConfig,
  superConfig,
  fbtConfig,
  statutoryDates,
  helpRepaymentBrackets,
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
  stslRatesTft,
  stslRatesNoTft,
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
  helpRepaymentBrackets,
};
