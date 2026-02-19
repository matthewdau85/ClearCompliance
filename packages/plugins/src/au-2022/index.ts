/**
 * Australia 2022-23 Tax Year Plugin
 *
 * Effective: 1 July 2022 - 30 June 2023
 *
 * ATO-certified data sourced from:
 * - PAYGW coefficients: NAT 1004 Schedule 1 (Statement of Formulas) — Pre-Stage 3 brackets
 * - STSL component rates: Schedule 8 (2022-23)
 * - HELP repayment thresholds: ATO Study and Training Support Loans
 * - GST: A New Tax System (Goods and Services Tax) Act 1999
 * - Super: Superannuation Guarantee (Administration) Act 1992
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
  PayrollTaxConfig,
  TaxType,
} from '../types.js';

// =============================================================================
// PAYGW Coefficient Tables (ATO NAT 1004 Schedule 1)
// Formula: y = ax - b (weekly withholding)
// Pre-Stage 3 tax brackets (unchanged Oct 2020 - June 2024)
// =============================================================================

/**
 * Scale 1 — No tax-free threshold claimed (without STSL)
 *
 * Source: ATO NAT 1004, Schedule 1, Coefficients for weekly withholding
 * https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld/coefficients-to-use-in-formulas-for-withholding-from-weekly-payments
 */
const scale1Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE1_2022',
  description: 'No tax-free threshold claimed — ATO NAT 1004 Schedule 1 (2022-23)',
  effectiveFrom: '2022-07-01',
  effectiveTo: '2023-06-30',
  coefficients: [
    { maxWeeklyDollars: 88, a: 0.19, b: 0.19 },
    { maxWeeklyDollars: 371, a: 0.2348, b: 3.9639 },
    { maxWeeklyDollars: 515, a: 0.219, b: -1.9003 },
    { maxWeeklyDollars: 932, a: 0.3477, b: 64.4297 },
    { maxWeeklyDollars: 1957, a: 0.345, b: 61.9132 },
    { maxWeeklyDollars: 3111, a: 0.39, b: 150.0093 },
    { maxWeeklyDollars: null, a: 0.47, b: 398.9324 },
  ],
};

/**
 * Scale 2 — Tax-free threshold claimed (without STSL)
 *
 * Source: ATO NAT 1004, Schedule 1, Coefficients for weekly withholding
 * https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld/coefficients-to-use-in-formulas-for-withholding-from-weekly-payments
 */
const scale2Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE2_2022',
  description: 'Tax-free threshold claimed — ATO NAT 1004 Schedule 1 (2022-23)',
  effectiveFrom: '2022-07-01',
  effectiveTo: '2023-06-30',
  coefficients: [
    { maxWeeklyDollars: 359, a: 0, b: 0 },
    { maxWeeklyDollars: 438, a: 0.19, b: 68.3462 },
    { maxWeeklyDollars: 548, a: 0.29, b: 112.1942 },
    { maxWeeklyDollars: 721, a: 0.21, b: 68.3465 },
    { maxWeeklyDollars: 865, a: 0.219, b: 74.8369 },
    { maxWeeklyDollars: 1282, a: 0.3477, b: 186.2119 },
    { maxWeeklyDollars: 2307, a: 0.345, b: 182.7504 },
    { maxWeeklyDollars: 3461, a: 0.39, b: 286.5965 },
    { maxWeeklyDollars: null, a: 0.47, b: 563.5196 },
  ],
};

const coefficientTables: CoefficientTable[] = [scale1Coefficients, scale2Coefficients];

// =============================================================================
// Schedule 8 — STSL Component Rates (2022-23)
// Formula: stsl = rate × x (weekly earnings)
// =============================================================================

/**
 * STSL component rates — Tax-free threshold claimed
 *
 * Source: ATO Schedule 8, 2022-23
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
 * STSL component rates — No tax-free threshold claimed
 *
 * Source: ATO Schedule 8, 2022-23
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
// HELP/SFSS Annual Repayment Thresholds (2022-23)
// =============================================================================

/**
 * HELP/SFSS repayment rate brackets — official ATO 2022-23.
 *
 * Rate applies to ENTIRE repayment income (not just excess over threshold).
 * Minimum repayment threshold: $54,435.
 *
 * Source: https://www.ato.gov.au/tax-rates-and-codes/study-and-training-support-loans-rates-and-repayment-thresholds
 */
const helpRepaymentBrackets: DebtRepaymentBracket[] = [
  { minAnnualCents: 5443500, rate: 0.01 }, // $54,435 – 1%
  { minAnnualCents: 6285100, rate: 0.02 }, // $62,851 – 2%
  { minAnnualCents: 6662100, rate: 0.025 }, // $66,621 – 2.5%
  { minAnnualCents: 7061900, rate: 0.03 }, // $70,619 – 3%
  { minAnnualCents: 7485600, rate: 0.035 }, // $74,856 – 3.5%
  { minAnnualCents: 7934700, rate: 0.04 }, // $79,347 – 4%
  { minAnnualCents: 8410800, rate: 0.045 }, // $84,108 – 4.5%
  { minAnnualCents: 8915500, rate: 0.05 }, // $89,155 – 5%
  { minAnnualCents: 9450400, rate: 0.055 }, // $94,504 – 5.5%
  { minAnnualCents: 10017500, rate: 0.06 }, // $100,175 – 6%
  { minAnnualCents: 10618600, rate: 0.065 }, // $106,186 – 6.5%
  { minAnnualCents: 11255700, rate: 0.07 }, // $112,557 – 7%
  { minAnnualCents: 11931000, rate: 0.075 }, // $119,310 – 7.5%
  { minAnnualCents: 12646800, rate: 0.08 }, // $126,468 – 8%
  { minAnnualCents: 13405700, rate: 0.085 }, // $134,057 – 8.5%
  { minAnnualCents: 14210100, rate: 0.09 }, // $142,101 – 9%
  { minAnnualCents: 15062700, rate: 0.095 }, // $150,627 – 9.5%
  { minAnnualCents: 15966400, rate: 0.1 }, // $159,664+ – 10%
];

// =============================================================================
// GST Configuration
// =============================================================================

/**
 * Australian GST configuration
 *
 * Standard rate: 10%
 * No reduced rates (unlike EU VAT)
 * Various exemptions for specific categories
 */
const gstConfig: GstConfig = {
  standardRate: 0.1, // 10%
  reducedRates: [], // Australia has no reduced rates
  exemptions: [
    'HEALTH_SERVICES',
    'EDUCATION',
    'CHILDCARE',
    'FINANCIAL_SERVICES',
    'RESIDENTIAL_RENT',
    'FRESH_FOOD',
    'WATER_SEWERAGE',
    'EXPORTS',
  ],
  registrationThresholdCents: 7500000, // $75,000
};

// =============================================================================
// Superannuation Guarantee Configuration
// =============================================================================

/**
 * Superannuation Guarantee configuration for 2022-23
 *
 * Rate increased to 10.5% from 1 July 2022
 * Maximum contribution base: $60,220 per quarter
 * Source: https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/super-guarantee
 */
const superConfig: SuperConfig = {
  guaranteeRate: 0.105, // 10.5% from 1 July 2022
  maxContributionBaseCents: 6022000, // $60,220 per quarter
  effectiveFrom: '2022-07-01',
};

// =============================================================================
// Statutory Dates
// =============================================================================

/**
 * Key statutory dates for 2022-23 tax year
 */
const statutoryDates = [
  {
    id: 'BAS_Q1_DUE',
    name: 'Q1 BAS Due Date',
    date: '2022-10-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for July-September quarter',
  },
  {
    id: 'BAS_Q2_DUE',
    name: 'Q2 BAS Due Date',
    date: '2023-02-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for October-December quarter',
  },
  {
    id: 'BAS_Q3_DUE',
    name: 'Q3 BAS Due Date',
    date: '2023-04-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for January-March quarter',
  },
  {
    id: 'BAS_Q4_DUE',
    name: 'Q4 BAS Due Date',
    date: '2023-07-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for April-June quarter',
  },
  {
    id: 'SUPER_Q1_DUE',
    name: 'Q1 Super Due Date',
    date: '2022-10-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for July-September quarter',
  },
  {
    id: 'SUPER_Q2_DUE',
    name: 'Q2 Super Due Date',
    date: '2023-01-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for October-December quarter',
  },
  {
    id: 'SUPER_Q3_DUE',
    name: 'Q3 Super Due Date',
    date: '2023-04-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for January-March quarter',
  },
  {
    id: 'SUPER_Q4_DUE',
    name: 'Q4 Super Due Date',
    date: '2023-07-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for April-June quarter',
  },
  {
    id: 'PAYGW_ANNUAL_DUE',
    name: 'PAYGW Annual Summary Due',
    date: '2023-08-14',
    taxType: 'PAYGW' as TaxType,
    description: 'Annual PAYGW summary statement due to ATO',
  },
];

// =============================================================================
// Fringe Benefits Tax Configuration (2022-23)
// FBT year: 1 April 2022 - 31 March 2023
// =============================================================================

/**
 * Australian FBT configuration for 2022-23
 *
 * FBT rate: 47% (since 1 April 2017)
 * Type 1 gross-up: 2.0802 (employer entitled to GST input tax credit)
 * Type 2 gross-up: 1.8868 (employer NOT entitled to GST input tax credit)
 *
 * Source: https://www.ato.gov.au/tax-rates-and-codes/fringe-benefits-tax-rates-and-thresholds
 */
const fbtConfig: FbtConfig = {
  rate: 0.47,
  type1GrossUpRate: 2.0802,
  type2GrossUpRate: 1.8868,
};

// =============================================================================
// Medicare Levy Configuration (2022-23)
// =============================================================================

const medicareLevyConfig: MedicareLevyConfig = {
  standardRate: 0.02,
  halfRate: 0.01,
  lowIncomeThresholdCents: 2427600, // $24,276 (2022-23)
  upperShadeInThresholdCents: 3034500, // $30,345 (2022-23)
  shadeInRate: 0.1, // 10c per $1 above lower threshold
  surchargeThresholds: [
    { minAnnualCents: 9300100, rate: 0.01 }, // $93,001+ — Tier 1 (1%)
    { minAnnualCents: 10800100, rate: 0.0125 }, // $108,001+ — Tier 2 (1.25%)
    { minAnnualCents: 14400100, rate: 0.015 }, // $144,001+ — Tier 3 (1.5%)
  ],
  effectiveFrom: '2022-07-01',
};

// =============================================================================
// PAYG Instalments Configuration (2022-23)
// =============================================================================

const paygiConfig: PaygiConfig = {
  defaultGdpUpliftFactor: 1.02, // 2% GDP uplift for 2022-23
  voluntaryEntryThresholdCents: 400000, // $4,000 annual instalment income
  exitThresholdCents: 200000, // $2,000 annual instalment income
  effectiveFrom: '2022-07-01',
};

// =============================================================================
// Fuel Tax Credits Configuration (2022-23)
// Rates as at 29 Sep 2022 (post temporary excise reduction period)
// =============================================================================

const ftcConfig: FtcConfig = {
  rates: [
    { fuelType: 'DIESEL', useType: 'on-road', ratePerLitreCents: 18.8 },
    { fuelType: 'DIESEL', useType: 'off-road', ratePerLitreCents: 46.0 },
    { fuelType: 'PETROL', useType: 'off-road', ratePerLitreCents: 46.0 },
    { fuelType: 'LPG', useType: 'off-road', ratePerLitreCents: 13.4 },
  ],
  effectiveFrom: '2022-07-01',
};

// =============================================================================
// Wine Equalisation Tax Configuration (2022-23)
// =============================================================================

const wetConfig: WetConfig = {
  rate: 0.29,
  producerRebateCapCents: 35000000, // $350,000 cap
  effectiveFrom: '2022-07-01',
};

// =============================================================================
// Luxury Car Tax Configuration (2022-23)
// =============================================================================

const lctConfig: LctConfig = {
  rate: 0.33,
  standardThresholdCents: 7184900, // $71,849 for 2022-23
  fuelEfficientThresholdCents: 8491600, // $84,916 for 2022-23
  effectiveFrom: '2022-07-01',
};

// =============================================================================
// Payroll Tax Configuration (2022-23) — All State/Territory Jurisdictions
// =============================================================================

const payrollTaxConfig: PayrollTaxConfig = {
  jurisdictions: [
    { jurisdiction: 'NSW', rate: 0.0545, thresholdCents: 120000000, effectiveFrom: '2022-07-01' },
    {
      jurisdiction: 'VIC',
      rate: 0.0485,
      thresholdCents: 90000000,
      mentalHealthSurcharge: [
        { minPayrollCents: 1000000000, rate: 0.005 },
        { minPayrollCents: 10000000000, rate: 0.01 },
      ],
      effectiveFrom: '2022-07-01',
    },
    { jurisdiction: 'QLD', rate: 0.0475, thresholdCents: 130000000, effectiveFrom: '2022-07-01' },
    { jurisdiction: 'WA', rate: 0.055, thresholdCents: 100000000, effectiveFrom: '2022-07-01' },
    { jurisdiction: 'SA', rate: 0.0495, thresholdCents: 150000000, effectiveFrom: '2022-07-01' },
    { jurisdiction: 'TAS', rate: 0.04, thresholdCents: 125000000, effectiveFrom: '2022-07-01' },
    { jurisdiction: 'ACT', rate: 0.0685, thresholdCents: 200000000, effectiveFrom: '2022-07-01' },
    { jurisdiction: 'NT', rate: 0.055, thresholdCents: 150000000, effectiveFrom: '2022-07-01' },
  ],
};

// =============================================================================
// Build Plugin with Checksums
// =============================================================================

/**
 * Compute checksums for plugin data integrity verification
 */
function computeChecksums() {
  return {
    paygwTables: sha256(canonicalJson(coefficientTables)),
    gstConfig: sha256(canonicalJson(gstConfig)),
    superConfig: sha256(canonicalJson(superConfig)),
    fbtConfig: sha256(canonicalJson(fbtConfig)),
    medicareLevyConfig: sha256(canonicalJson(medicareLevyConfig)),
    paygiConfig: sha256(canonicalJson(paygiConfig)),
    ftcConfig: sha256(canonicalJson(ftcConfig)),
    wetConfig: sha256(canonicalJson(wetConfig)),
    lctConfig: sha256(canonicalJson(lctConfig)),
    payrollTaxConfig: sha256(canonicalJson(payrollTaxConfig)),
  };
}

const checksums = computeChecksums();

/**
 * Australia 2022-23 Tax Year Plugin
 *
 * Complete regulatory knowledge for Australian tax compliance
 * from 1 July 2022 to 30 June 2023.
 *
 * PAYGW: ATO NAT 1004 coefficient formula (y = ax - b) — Pre-Stage 3 brackets
 * STSL: ATO Schedule 8 component rates
 * HELP: Official 2022-23 repayment thresholds
 * GST: 10% standard rate
 * Super: 10.5% guarantee rate
 * FBT: 47% rate with Type 1/Type 2 gross-up
 * Medicare Levy: 2% standard rate with shade-in and surcharge tiers
 * PAYG Instalments: 2% GDP uplift factor
 * FTC: Fuel Tax Credits — per-litre rates by fuel type and use
 * WET: Wine Equalisation Tax — 29% with $350K producer rebate cap
 * LCT: Luxury Car Tax — 33% above thresholds ($71,849 / $84,916)
 * Payroll Tax: All 8 state/territory jurisdictions with surcharges
 */
// =============================================================================
// Penalty and Interest Charge Configuration (2022-23)
// GIC rate: Q3 2022-23 (1 Jan – 31 Mar 2023) = 7.52%
// FTL penalty unit: $275 (indexed 1 July 2022)
// =============================================================================

const penaltyConfig: PenaltyConfig = {
  gicAnnualRate: 0.0752,
  gicDailyRate: 0.0752 / 365,
  gicEffectiveFrom: '2023-01-01',
  ftlPenaltyUnitDollars: 275,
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

export const au2022Plugin: Plugin = {
  manifest: {
    id: 'au-2022',
    name: 'Australia 2022-23 Tax Year',
    version: '2.0.0',
    jurisdiction: 'AU',
    effectiveFrom: '2022-07-01',
    effectiveTo: '2023-06-30',
    taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'FTC', 'WET', 'LCT', 'PAYROLL_TAX'],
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
  penaltyConfig,
  medicareLevyConfig,
  paygiConfig,
  ftcConfig,
  wetConfig,
  lctConfig,
  payrollTaxConfig,
};

// Export individual components for testing
export {
  coefficientTables,
  stslRatesTft,
  stslRatesNoTft,
  gstConfig,
  superConfig,
  fbtConfig,
  medicareLevyConfig,
  paygiConfig,
  ftcConfig,
  wetConfig,
  lctConfig,
  payrollTaxConfig,
  statutoryDates,
  checksums,
  helpRepaymentBrackets,
};
