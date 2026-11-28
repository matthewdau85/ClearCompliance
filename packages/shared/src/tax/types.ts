// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tax Calculation Types
 *
 * Shared types for tax calculation across the application.
 * These types are used by both the plugin system and the tax calculation engine.
 *
 * @module @clearcompliance/shared
 */

/**
 * Supported tax types in ClearCompliance
 */
export type TaxType =
  | 'PAYGW'
  | 'GST'
  | 'SUPER'
  | 'FBT'
  | 'PAYGI'
  | 'MEDICARE'
  | 'FTC'
  | 'WET'
  | 'LCT';

/**
 * Pay period for tax calculations and table lookups
 */
export type PayPeriod = 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';

/**
 * Input for tax calculation
 */
export interface TaxCalculationInput {
  /** Tax type to calculate */
  taxType: TaxType;
  /** Gross amount in cents */
  grossAmountCents: number;
  /** Pay period (required for PAYGW) */
  payPeriod?: PayPeriod;
  /** Effective date for plugin selection (ISO date string) */
  effectiveDate: string;
  /** Additional options */
  options?: TaxCalculationOptions;
}

/**
 * Additional options for tax calculation
 */
export interface TaxCalculationOptions {
  // PAYGW options
  /** Employee claims tax-free threshold */
  claimsTaxFreeThreshold?: boolean;
  /** Employee has HELP/HECS debt */
  hasHelpDebt?: boolean;
  /** Employee has SFSS debt */
  hasSfssDebt?: boolean;

  // GST options
  /** Input amount includes GST */
  isGstInclusive?: boolean;
  /** GST category for exemptions/reduced rates */
  gstCategory?: string;

  // Super options
  /** Use quarterly maximum contribution base */
  applyMaxContributionBase?: boolean;

  // Medicare Levy options
  /** Medicare category: full (2%), half (1%), or exempt */
  medicareCategory?: 'full' | 'half' | 'exempt';
  /** Whether taxpayer has private health insurance (affects surcharge) */
  hasPrivateHealthInsurance?: boolean;

  // PAYG Instalments options
  /** PAYGI calculation method */
  paygiMethod?: 'rate' | 'amount';
  /** Instalment rate as decimal (for rate method) */
  instalmentRate?: number;
  /** Fixed instalment amount in cents (for amount method) */
  instalmentAmountCents?: number;
  /** Whether this is a varied rate (no GDP uplift) */
  isVariedRate?: boolean;
}

/**
 * Result of a tax calculation
 */
export interface TaxCalculationResult {
  /** Tax type that was calculated */
  taxType: TaxType;
  /** Original gross amount in cents */
  grossAmountCents: number;
  /** Calculated tax amount in cents */
  taxAmountCents: number;
  /** Net amount after tax in cents (for PAYGW) */
  netAmountCents: number;
  /** Effective tax rate applied */
  effectiveRate: number;
  /** Plugin ID used for calculation */
  pluginId: string;
  /** Tax table ID used (if applicable) */
  tableId?: string;
  /** ISO timestamp when calculation was performed */
  calculatedAt: string;
  /** Determinism flag - always true for compliance */
  deterministic: true;
}

/**
 * GST-specific calculation result
 */
export interface GstCalculationResult extends Omit<
  TaxCalculationResult,
  'taxType' | 'netAmountCents'
> {
  taxType: 'GST';
  /** GST amount in cents */
  gstAmountCents: number;
  /** Amount excluding GST in cents */
  gstExclusiveAmountCents: number;
  /** Amount including GST in cents */
  gstInclusiveAmountCents: number;
  /** Whether the category is GST exempt */
  isExempt: boolean;
}

/**
 * Superannuation-specific calculation result
 */
export interface SuperCalculationResult {
  /** Ordinary Time Earnings in cents */
  grossOteCents: number;
  /** Calculated super contribution in cents */
  superAmountCents: number;
  /** Super guarantee rate applied */
  rate: number;
  /** Whether maximum contribution base was applied */
  wasCapped: boolean;
  /** Capped OTE amount if cap was applied */
  cappedOteCents?: number;
  /** Plugin ID used for calculation */
  pluginId: string;
  /** ISO timestamp when calculation was performed */
  calculatedAt: string;
}

/**
 * PAYGW-specific calculation input
 */
export interface PaygwCalculationInput {
  /** Gross pay amount in cents */
  grossCents: number;
  /** Pay period for table lookup */
  payPeriod: PayPeriod;
  /** Employee claims tax-free threshold (Scale 2) */
  claimsTaxFreeThreshold: boolean;
  /** Effective date for plugin selection */
  effectiveDate: Date;
  /** Explicit Schedule 1 scale (SCALE1/2/3/5/6) */
  scale?: 'SCALE1' | 'SCALE2' | 'SCALE3' | 'SCALE5' | 'SCALE6';
  /** Employee is a foreign resident (Scale 3) */
  isForeignResident?: boolean;
  /** Employee has not provided a TFN (Scale 4) */
  noTfnProvided?: boolean;
  /** Medicare levy exemption claimed: 'full' → Scale 5, 'half' → Scale 6 */
  medicareExemption?: 'none' | 'full' | 'half';
  /** Employee is a working holiday maker (ATO Schedule 15) */
  isWorkingHolidayMaker?: boolean;
  /** Year-to-date gross in cents (before this payment) for WHM cumulative withholding */
  whmYtdGrossCents?: number;
  /** Whether the employer is registered for WHM withholding (default true) */
  whmEmployerRegistered?: boolean;
}

/**
 * PAYGW-specific calculation result
 */
export interface PaygwCalculationResult {
  /** Gross pay amount in cents */
  grossCents: number;
  /** Tax withheld in cents */
  taxCents: number;
  /** Net pay (gross - tax) in cents */
  netCents: number;
  /** Effective tax rate (tax / gross) */
  effectiveRate: number;
  /** Tax table ID used */
  tableId: string;
  /** Coefficient index applied */
  coefficientIndex: number;
  /** Schedule 1 scale applied, or 'SCALE4' / 'WHM_REGISTERED' / 'WHM_UNREGISTERED' */
  scale?: string;
  /** True when Scale 4 (no TFN) flat withholding was applied */
  noTfnApplied?: boolean;
}

/**
 * GST-specific calculation input
 */
export interface GstCalculationInput {
  /** Amount in cents */
  amountCents: number;
  /** Whether input amount includes GST */
  isGstInclusive: boolean;
  /** Optional category for exemptions */
  category?: string;
}

/**
 * GST calculation breakdown
 */
export interface GstCalculationBreakdown {
  /** Original input amount in cents */
  inputAmountCents: number;
  /** GST amount in cents */
  gstAmountCents: number;
  /** Amount excluding GST in cents */
  gstExclusiveAmountCents: number;
  /** Amount including GST in cents */
  gstInclusiveAmountCents: number;
  /** GST rate applied */
  rate: number;
  /** Whether category is exempt */
  isExempt: boolean;
}

/**
 * Super-specific calculation input
 */
export interface SuperCalculationInput {
  /** Ordinary Time Earnings in cents */
  oteCents: number;
  /** Pay period (currently only QUARTERLY supported) */
  payPeriod: 'QUARTERLY';
}

/**
 * Super calculation breakdown
 */
export interface SuperCalculationBreakdown {
  /** Original OTE in cents */
  oteCents: number;
  /** Super contribution in cents */
  superAmountCents: number;
  /** SG rate applied */
  rate: number;
  /** Whether max contribution base was applied */
  wasCapped: boolean;
  /** Capped OTE if applicable */
  cappedOteCents?: number;
}
