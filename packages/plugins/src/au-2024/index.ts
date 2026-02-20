/**
 * Australia 2024-25 Tax Year Plugin
 *
 * Effective: 1 July 2024 - 30 June 2025
 *
 * ATO-certified data sourced from:
 * - PAYGW coefficients: NAT 1004 Schedule 1 (Statement of Formulas)
 * - STSL component rates: Schedule 8 (2024-25)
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
// =============================================================================

/**
 * Scale 1 — No tax-free threshold claimed (without STSL)
 *
 * Source: ATO NAT 1004, Schedule 1, Coefficients for weekly withholding
 * https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld/coefficients-to-use-in-formulas-for-withholding-from-weekly-payments
 */
const scale1Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE1_2024',
  description: 'No tax-free threshold claimed — ATO NAT 1004 Schedule 1 (2024-25)',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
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
 * https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld/coefficients-to-use-in-formulas-for-withholding-from-weekly-payments
 */
const scale2Coefficients: CoefficientTable = {
  taxType: 'PAYGW',
  tableId: 'SCALE2_2024',
  description: 'Tax-free threshold claimed — ATO NAT 1004 Schedule 1 (2024-25)',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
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
// Schedule 8 — STSL Component Rates (2024-25)
// Formula: stsl = rate × x (weekly earnings)
// =============================================================================

/**
 * STSL component rates — Tax-free threshold claimed
 *
 * Source: ATO Schedule 8, 2024-25
 * https://www.ato.gov.au/tax-rates-and-codes/schedule-8-calculating-help-ssl-tsl-and-sfss-components-01-july-2024-to-30-june-2025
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
 * Source: ATO Schedule 8, 2024-25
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
// HELP/SFSS Annual Repayment Thresholds (2024-25)
// Since 2019, all study and training support loans use the same thresholds.
// =============================================================================

/**
 * HELP/SFSS repayment rate brackets — official ATO 2024-25.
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
  registrationThresholdCents: 7500000, // $75,000
};

// =============================================================================
// Superannuation Guarantee Configuration
// =============================================================================

/**
 * Superannuation Guarantee configuration for 2024-25
 *
 * Rate increased to 11.5% from 1 July 2024
 * Maximum contribution base: $65,070 per quarter
 * Source: https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/super-guarantee
 */
const superConfig: SuperConfig = {
  guaranteeRate: 0.115, // 11.5% from 1 July 2024
  maxContributionBaseCents: 6507000, // $65,070 per quarter
  effectiveFrom: '2024-07-01',
};

// =============================================================================
// Statutory Dates
// =============================================================================

/**
 * Key statutory dates for 2024-25 tax year
 */
const statutoryDates = [
  {
    id: 'BAS_Q1_DUE',
    name: 'Q1 BAS Due Date',
    date: '2024-10-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for July-September quarter',
  },
  {
    id: 'BAS_Q2_DUE',
    name: 'Q2 BAS Due Date',
    date: '2025-02-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for October-December quarter',
  },
  {
    id: 'BAS_Q3_DUE',
    name: 'Q3 BAS Due Date',
    date: '2025-04-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for January-March quarter',
  },
  {
    id: 'BAS_Q4_DUE',
    name: 'Q4 BAS Due Date',
    date: '2025-07-28',
    taxType: 'GST' as TaxType,
    description: 'Business Activity Statement for April-June quarter',
  },
  {
    id: 'SUPER_Q1_DUE',
    name: 'Q1 Super Due Date',
    date: '2024-10-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for July-September quarter',
  },
  {
    id: 'SUPER_Q2_DUE',
    name: 'Q2 Super Due Date',
    date: '2025-01-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for October-December quarter',
  },
  {
    id: 'SUPER_Q3_DUE',
    name: 'Q3 Super Due Date',
    date: '2025-04-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for January-March quarter',
  },
  {
    id: 'SUPER_Q4_DUE',
    name: 'Q4 Super Due Date',
    date: '2025-07-28',
    taxType: 'SUPER' as TaxType,
    description: 'Super guarantee contributions for April-June quarter',
  },
  {
    id: 'PAYGW_ANNUAL_DUE',
    name: 'PAYGW Annual Summary Due',
    date: '2025-08-14',
    taxType: 'PAYGW' as TaxType,
    description: 'Annual PAYGW summary statement due to ATO',
  },
];

// =============================================================================
// Fringe Benefits Tax Configuration (2024-25)
// FBT year: 1 April 2024 - 31 March 2025
// =============================================================================

/**
 * Australian FBT configuration for 2024-25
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
// Medicare Levy Configuration (2024-25)
// =============================================================================

const medicareLevyConfig: MedicareLevyConfig = {
  standardRate: 0.02,
  halfRate: 0.01,
  lowIncomeThresholdCents: 2722200, // $27,222 (2024-25)
  upperShadeInThresholdCents: 3402700, // $34,027 (2024-25)
  shadeInRate: 0.1, // 10c per $1 above lower threshold
  surchargeThresholds: [
    { minAnnualCents: 9300100, rate: 0.01 }, // $93,001+ — Tier 1 (1%)
    { minAnnualCents: 10800100, rate: 0.0125 }, // $108,001+ — Tier 2 (1.25%)
    { minAnnualCents: 14400100, rate: 0.015 }, // $144,001+ — Tier 3 (1.5%)
  ],
  effectiveFrom: '2024-07-01',
};

// =============================================================================
// PAYG Instalments Configuration (2024-25)
// =============================================================================

const paygiConfig: PaygiConfig = {
  defaultGdpUpliftFactor: 1.06, // 6% GDP uplift for 2024-25
  voluntaryEntryThresholdCents: 400000, // $4,000 annual instalment income
  exitThresholdCents: 200000, // $2,000 annual instalment income
  effectiveFrom: '2024-07-01',
};

// =============================================================================
// Fuel Tax Credits Configuration (2024-25)
// Rates as at 5 Aug 2024 (most common period within FY)
// =============================================================================

const ftcConfig: FtcConfig = {
  rates: [
    { fuelType: 'DIESEL', useType: 'on-road', ratePerLitreCents: 20.1 },
    { fuelType: 'DIESEL', useType: 'off-road', ratePerLitreCents: 50.6 },
    { fuelType: 'PETROL', useType: 'off-road', ratePerLitreCents: 50.6 },
    { fuelType: 'LPG', useType: 'off-road', ratePerLitreCents: 14.2 },
  ],
  effectiveFrom: '2024-07-01',
};

// =============================================================================
// Wine Equalisation Tax Configuration (2024-25)
// =============================================================================

const wetConfig: WetConfig = {
  rate: 0.29,
  producerRebateCapCents: 35000000, // $350,000 cap
  effectiveFrom: '2024-07-01',
};

// =============================================================================
// Luxury Car Tax Configuration (2024-25)
// =============================================================================

const lctConfig: LctConfig = {
  rate: 0.33,
  standardThresholdCents: 8056700, // $80,567 for 2024-25
  fuelEfficientThresholdCents: 9138700, // $91,387 for 2024-25
  effectiveFrom: '2024-07-01',
};

// =============================================================================
// Payroll Tax Configuration (2024-25) — All State/Territory Jurisdictions
// =============================================================================

const payrollTaxConfig: PayrollTaxConfig = {
  jurisdictions: [
    { jurisdiction: 'NSW', rate: 0.0545, thresholdCents: 120000000, effectiveFrom: '2024-07-01' },
    {
      jurisdiction: 'VIC',
      rate: 0.0485,
      thresholdCents: 90000000,
      mentalHealthSurcharge: [
        { minPayrollCents: 1000000000, rate: 0.005 },
        { minPayrollCents: 10000000000, rate: 0.01 },
      ],
      effectiveFrom: '2024-07-01',
    },
    { jurisdiction: 'QLD', rate: 0.0475, thresholdCents: 130000000, effectiveFrom: '2024-07-01' },
    {
      jurisdiction: 'WA',
      rate: 0.055,
      thresholdCents: 100000000,
      diminishingCeilingCents: 750000000,
      effectiveFrom: '2024-07-01',
    },
    { jurisdiction: 'SA', rate: 0.0495, thresholdCents: 150000000, effectiveFrom: '2024-07-01' },
    { jurisdiction: 'TAS', rate: 0.04, thresholdCents: 125000000, effectiveFrom: '2024-07-01' },
    { jurisdiction: 'ACT', rate: 0.0685, thresholdCents: 200000000, effectiveFrom: '2024-07-01' },
    { jurisdiction: 'NT', rate: 0.055, thresholdCents: 150000000, effectiveFrom: '2024-07-01' },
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
 * Australia 2024-25 Tax Year Plugin
 *
 * Complete regulatory knowledge for Australian tax compliance
 * from 1 July 2024 to 30 June 2025.
 *
 * PAYGW: ATO NAT 1004 coefficient formula (y = ax - b)
 * STSL: ATO Schedule 8 component rates
 * HELP: Official 2024-25 repayment thresholds
 * GST: 10% standard rate
 * Super: 11.5% guarantee rate
 * FBT: 47% rate with Type 1/Type 2 gross-up
 * Medicare Levy: 2% standard rate with shade-in and surcharge tiers
 * PAYG Instalments: 6% GDP uplift factor
 * FTC: Fuel Tax Credits — per-litre rates by fuel type and use
 * WET: Wine Equalisation Tax — 29% with $350K producer rebate cap
 * LCT: Luxury Car Tax — 33% above thresholds ($80,567 / $91,387)
 * Payroll Tax: All 8 state/territory jurisdictions with surcharges
 */
// =============================================================================
// Penalty and Interest Charge Configuration (2024-25)
// GIC rate: Q3 2024-25 (1 Jan – 31 Mar 2025) = 11.36%
// FTL penalty unit: $313 (indexed 1 July 2024)
// =============================================================================

const penaltyConfig: PenaltyConfig = {
  gicAnnualRate: 0.1136,
  gicDailyRate: 0.1136 / 365,
  gicEffectiveFrom: '2025-01-01',
  ftlPenaltyUnitDollars: 313,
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

export const au2024Plugin: Plugin = {
  manifest: {
    id: 'au-2024',
    name: 'Australia 2024-25 Tax Year',
    version: '2.0.0',
    jurisdiction: 'AU',
    effectiveFrom: '2024-07-01',
    effectiveTo: '2025-06-30',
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
