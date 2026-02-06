/**
 * Australia 2024-25 Tax Year Plugin
 *
 * Effective: 1 July 2024 - 30 June 2025
 *
 * IMPORTANT: This is MOCK DATA for prototype demonstration.
 * Production systems must use ATO-published tables.
 *
 * Sources (for production):
 * - PAYGW: NAT 1004 Tax tables
 * - GST: A New Tax System (Goods and Services Tax) Act 1999
 * - Super: Superannuation Guarantee (Administration) Act 1992
 *
 * @module @clearcompliance/plugins
 */

import { sha256, canonicalJson } from '@clearcompliance/shared';
import type { Plugin, TaxTable, GstConfig, SuperConfig, TaxType } from '../types.js';

// =============================================================================
// PAYGW Tax Tables
// =============================================================================

/**
 * PAYGW Weekly Tax Table - Scale 2 (with tax-free threshold)
 *
 * Simplified brackets for prototype demonstration.
 * Production tables should be sourced from ATO NAT 1004.
 */
const paygwWeeklyScale2: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_WEEKLY_SCALE2_2024',
  description: 'Weekly tax table - employees claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'WEEKLY',
  brackets: [
    // $0 - $359 = no tax
    { minCents: 0, maxCents: 35900, rate: 0, fixedCents: 0, formula: 'Nil' },
    // $359 - $438 = 19% of excess over $359
    {
      minCents: 35900,
      maxCents: 43800,
      rate: 0.19,
      fixedCents: 0,
      formula: '0 + 19% of excess over $359',
    },
    // $438 - $548 = $15 + 29% of excess over $438
    {
      minCents: 43800,
      maxCents: 54800,
      rate: 0.29,
      fixedCents: 1500,
      formula: '$15 + 29% of excess over $438',
    },
    // $548 - $721 = $47 + 21% of excess over $548
    {
      minCents: 54800,
      maxCents: 72100,
      rate: 0.21,
      fixedCents: 4700,
      formula: '$47 + 21% of excess over $548',
    },
    // $721 - $865 = $83 + 29% of excess over $721
    {
      minCents: 72100,
      maxCents: 86500,
      rate: 0.29,
      fixedCents: 8300,
      formula: '$83 + 29% of excess over $721',
    },
    // $865 - $932 = $125 + 30% of excess over $865
    {
      minCents: 86500,
      maxCents: 93200,
      rate: 0.3,
      fixedCents: 12500,
      formula: '$125 + 30% of excess over $865',
    },
    // $932 - $1,200 = $145 + 32.5% of excess over $932
    {
      minCents: 93200,
      maxCents: 120000,
      rate: 0.325,
      fixedCents: 14500,
      formula: '$145 + 32.5% of excess over $932',
    },
    // $1,200 - $3,111 = $232 + 37% of excess over $1,200
    {
      minCents: 120000,
      maxCents: 311100,
      rate: 0.37,
      fixedCents: 23200,
      formula: '$232 + 37% of excess over $1,200',
    },
    // $3,111+ = $939 + 45% of excess over $3,111
    {
      minCents: 311100,
      maxCents: null,
      rate: 0.45,
      fixedCents: 93900,
      formula: '$939 + 45% of excess over $3,111',
    },
  ],
};

/**
 * PAYGW Fortnightly Tax Table - Scale 2 (with tax-free threshold)
 */
const paygwFortnightlyScale2: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_FORTNIGHTLY_SCALE2_2024',
  description: 'Fortnightly tax table - employees claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'FORTNIGHTLY',
  brackets: [
    { minCents: 0, maxCents: 71800, rate: 0, fixedCents: 0 },
    { minCents: 71800, maxCents: 87600, rate: 0.19, fixedCents: 0 },
    { minCents: 87600, maxCents: 109600, rate: 0.29, fixedCents: 3000 },
    { minCents: 109600, maxCents: 144200, rate: 0.21, fixedCents: 9400 },
    { minCents: 144200, maxCents: 173000, rate: 0.29, fixedCents: 16600 },
    { minCents: 173000, maxCents: 186400, rate: 0.3, fixedCents: 25000 },
    { minCents: 186400, maxCents: 240000, rate: 0.325, fixedCents: 29000 },
    { minCents: 240000, maxCents: 622200, rate: 0.37, fixedCents: 46400 },
    { minCents: 622200, maxCents: null, rate: 0.45, fixedCents: 187800 },
  ],
};

/**
 * PAYGW Monthly Tax Table - Scale 2 (with tax-free threshold)
 */
const paygwMonthlyScale2: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_MONTHLY_SCALE2_2024',
  description: 'Monthly tax table - employees claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'MONTHLY',
  brackets: [
    { minCents: 0, maxCents: 155583, rate: 0, fixedCents: 0 },
    { minCents: 155583, maxCents: 189800, rate: 0.19, fixedCents: 0 },
    { minCents: 189800, maxCents: 237467, rate: 0.29, fixedCents: 6500 },
    { minCents: 237467, maxCents: 312433, rate: 0.21, fixedCents: 20400 },
    { minCents: 312433, maxCents: 374833, rate: 0.29, fixedCents: 36000 },
    { minCents: 374833, maxCents: 403867, rate: 0.3, fixedCents: 54200 },
    { minCents: 403867, maxCents: 520000, rate: 0.325, fixedCents: 62900 },
    { minCents: 520000, maxCents: 1348100, rate: 0.37, fixedCents: 100600 },
    { minCents: 1348100, maxCents: null, rate: 0.45, fixedCents: 407000 },
  ],
};

// =============================================================================
// PAYGW Tax Tables — Scale 1 (no tax-free threshold)
// =============================================================================

/**
 * PAYGW Weekly Tax Table - Scale 1 (no tax-free threshold)
 *
 * Employees who have NOT claimed the tax-free threshold.
 * Tax applies from the first dollar of earnings.
 *
 * Simplified brackets for prototype demonstration.
 * Production tables should be sourced from ATO NAT 1004.
 */
const paygwWeeklyScale1: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_WEEKLY_SCALE1_2024',
  description: 'Weekly tax table - employees NOT claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'WEEKLY',
  brackets: [
    // $0 - $88 = 19% from first dollar
    { minCents: 0, maxCents: 8800, rate: 0.19, fixedCents: 0, formula: '19% of gross' },
    // $88 - $371 = $17 + 23% of excess over $88
    {
      minCents: 8800,
      maxCents: 37100,
      rate: 0.23,
      fixedCents: 1672,
      formula: '$17 + 23% of excess over $88',
    },
    // $371 - $515 = $82 + 29% of excess over $371
    {
      minCents: 37100,
      maxCents: 51500,
      rate: 0.29,
      fixedCents: 8178,
      formula: '$82 + 29% of excess over $371',
    },
    // $515 - $865 = $124 + 32.5% of excess over $515
    {
      minCents: 51500,
      maxCents: 86500,
      rate: 0.325,
      fixedCents: 12354,
      formula: '$124 + 32.5% of excess over $515',
    },
    // $865 - $1,200 = $237 + 37% of excess over $865
    {
      minCents: 86500,
      maxCents: 120000,
      rate: 0.37,
      fixedCents: 23729,
      formula: '$237 + 37% of excess over $865',
    },
    // $1,200 - $3,111 = $361 + 39% of excess over $1,200
    {
      minCents: 120000,
      maxCents: 311100,
      rate: 0.39,
      fixedCents: 36124,
      formula: '$361 + 39% of excess over $1,200',
    },
    // $3,111+ = $1,106 + 47% of excess over $3,111
    {
      minCents: 311100,
      maxCents: null,
      rate: 0.47,
      fixedCents: 110553,
      formula: '$1,106 + 47% of excess over $3,111',
    },
  ],
};

/**
 * PAYGW Fortnightly Tax Table - Scale 1 (no tax-free threshold)
 */
const paygwFortnightlyScale1: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_FORTNIGHTLY_SCALE1_2024',
  description: 'Fortnightly tax table - employees NOT claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'FORTNIGHTLY',
  brackets: [
    { minCents: 0, maxCents: 17600, rate: 0.19, fixedCents: 0 },
    { minCents: 17600, maxCents: 74200, rate: 0.23, fixedCents: 3344 },
    { minCents: 74200, maxCents: 103000, rate: 0.29, fixedCents: 16362 },
    { minCents: 103000, maxCents: 173000, rate: 0.325, fixedCents: 24714 },
    { minCents: 173000, maxCents: 240000, rate: 0.37, fixedCents: 47464 },
    { minCents: 240000, maxCents: 622200, rate: 0.39, fixedCents: 72254 },
    { minCents: 622200, maxCents: null, rate: 0.47, fixedCents: 221312 },
  ],
};

/**
 * PAYGW Monthly Tax Table - Scale 1 (no tax-free threshold)
 */
const paygwMonthlyScale1: TaxTable = {
  taxType: 'PAYGW',
  tableId: 'PAYGW_MONTHLY_SCALE1_2024',
  description: 'Monthly tax table - employees NOT claiming tax-free threshold',
  effectiveFrom: '2024-07-01',
  effectiveTo: '2025-06-30',
  payPeriod: 'MONTHLY',
  brackets: [
    { minCents: 0, maxCents: 38133, rate: 0.19, fixedCents: 0 },
    { minCents: 38133, maxCents: 160767, rate: 0.23, fixedCents: 7245 },
    { minCents: 160767, maxCents: 223167, rate: 0.29, fixedCents: 35451 },
    { minCents: 223167, maxCents: 374833, rate: 0.325, fixedCents: 53537 },
    { minCents: 374833, maxCents: 520000, rate: 0.37, fixedCents: 102829 },
    { minCents: 520000, maxCents: 1348100, rate: 0.39, fixedCents: 156541 },
    { minCents: 1348100, maxCents: null, rate: 0.47, fixedCents: 479501 },
  ],
};

// Aggregate all PAYGW tables
const paygwTables: TaxTable[] = [
  paygwWeeklyScale2,
  paygwFortnightlyScale2,
  paygwMonthlyScale2,
  paygwWeeklyScale1,
  paygwFortnightlyScale1,
  paygwMonthlyScale1,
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
 * Superannuation Guarantee configuration for 2024-25
 *
 * Rate increased to 11.5% from 1 July 2024
 * Maximum contribution base: $62,090 per quarter
 */
const superConfig: SuperConfig = {
  guaranteeRate: 0.115, // 11.5% from 1 July 2024
  maxContributionBaseCents: 6209000, // $62,090 per quarter
  effectiveFrom: '2024-07-01',
};

// =============================================================================
// HELP / SFSS Debt Repayment Rates
// =============================================================================

/**
 * HELP (Higher Education Loan Program) repayment rates 2024-25.
 *
 * Based on ATO repayment income thresholds.
 * Rate applies to ENTIRE gross (not just excess over threshold).
 *
 * IMPORTANT: MOCK DATA for prototype demonstration.
 */
const helpRepaymentBrackets = [
  { minAnnualCents: 5139900, rate: 0.01 }, // $51,550 – 1%
  { minAnnualCents: 5924600, rate: 0.02 }, // $59,518 – 2%
  { minAnnualCents: 6632200, rate: 0.025 }, // $66,738 – 2.5%
  { minAnnualCents: 7026800, rate: 0.03 }, // $70,909 – 3%
  { minAnnualCents: 7422800, rate: 0.035 }, // $75,076 – 3.5%
  { minAnnualCents: 7833100, rate: 0.04 }, // $79,346 – 4%
  { minAnnualCents: 8273700, rate: 0.045 }, // $84,000 – 4.5%
  { minAnnualCents: 8734600, rate: 0.05 }, // $88,487 – 5%
  { minAnnualCents: 9242800, rate: 0.055 }, // $93,730 – 5.5%
  { minAnnualCents: 9784200, rate: 0.06 }, // $99,998 – 6%
  { minAnnualCents: 10361600, rate: 0.065 }, // $105,996 – 6.5%
  { minAnnualCents: 10983200, rate: 0.07 }, // $112,327 – 7%
  { minAnnualCents: 11646600, rate: 0.075 }, // $119,070 – 7.5%
  { minAnnualCents: 12363000, rate: 0.08 }, // $126,215 – 8%
  { minAnnualCents: 13127400, rate: 0.085 }, // $134,518 – 8.5%
  { minAnnualCents: 13951400, rate: 0.09 }, // $143,260 – 9%
  { minAnnualCents: 14836600, rate: 0.095 }, // $151,200 – 9.5%
  { minAnnualCents: 15800000, rate: 0.1 }, // $158,000+ – 10%
];

/**
 * SFSS (Student Financial Supplement Scheme) repayment rates 2024-25.
 *
 * Simplified schedule — fewer thresholds than HELP.
 */
const sfssRepaymentBrackets = [
  { minAnnualCents: 5139900, rate: 0.01 }, // $51,550 – 1%
  { minAnnualCents: 6839600, rate: 0.015 }, // $68,396 – 1.5%
  { minAnnualCents: 9107400, rate: 0.02 }, // $91,074 – 2%
];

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
// Build Plugin with Checksums
// =============================================================================

/**
 * Compute checksums for plugin data integrity verification
 */
function computeChecksums() {
  return {
    paygwTables: sha256(canonicalJson(paygwTables)),
    gstConfig: sha256(canonicalJson(gstConfig)),
    superConfig: sha256(canonicalJson(superConfig)),
  };
}

const checksums = computeChecksums();

/**
 * Australia 2024-25 Tax Year Plugin
 *
 * Complete regulatory knowledge for Australian tax compliance
 * from 1 July 2024 to 30 June 2025.
 */
export const au2024Plugin: Plugin = {
  manifest: {
    id: 'au-2024',
    name: 'Australia 2024-25 Tax Year',
    version: '1.0.0',
    jurisdiction: 'AU',
    effectiveFrom: '2024-07-01',
    effectiveTo: '2025-06-30',
    taxTypes: ['PAYGW', 'GST', 'SUPER'],
    checksums,
  },
  paygwTables,
  gstConfig,
  superConfig,
  statutoryDates,
  helpRepaymentBrackets,
  sfssRepaymentBrackets,
};

// Export individual components for testing
export {
  paygwTables,
  gstConfig,
  superConfig,
  statutoryDates,
  checksums,
  helpRepaymentBrackets,
  sfssRepaymentBrackets,
};
