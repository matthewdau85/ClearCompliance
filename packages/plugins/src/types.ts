// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { GicQuarterlyRate } from '@clearcompliance/shared';

/**
 * Plugin System Types
 *
 * Plugins provide versioned regulatory knowledge including:
 * - Tax coefficient tables (ATO NAT 1004)
 * - STSL component rates (Schedule 8)
 * - GST rules (rate, thresholds)
 * - Super guarantee rates
 * - Statutory dates and deadlines
 *
 * IMPORTANT: Plugin data must be deterministic - same plugin version
 * must always produce identical calculations.
 *
 * @module @clearcompliance/plugins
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
 * Pay period for tax table lookups
 */
export type PayPeriod = 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY';

/**
 * Plugin manifest containing metadata and checksums for integrity verification
 */
export interface PluginManifest {
  /** Unique plugin identifier, e.g., "au-2024" */
  id: string;
  /** Human-readable name, e.g., "Australia 2024-25" */
  name: string;
  /** Semantic version of the plugin */
  version: string;
  /** Jurisdiction code, e.g., "AU" */
  jurisdiction: string;
  /** ISO date when this plugin becomes effective */
  effectiveFrom: string;
  /** ISO date when this plugin expires, or null if current */
  effectiveTo: string | null;
  /** Tax types supported by this plugin */
  taxTypes: TaxType[];
  /** SHA-256 checksums of plugin data for integrity verification */
  checksums: {
    paygwTables: string;
    gstConfig: string;
    superConfig: string;
    fbtConfig?: string;
    stslTables?: string;
    medicareLevyConfig?: string;
    paygiConfig?: string;
    ftcConfig?: string;
    wetConfig?: string;
    lctConfig?: string;
  };
}

/**
 * ATO coefficient for PAYGW withholding (NAT 1004).
 * Formula: y = ax - b
 */
export interface TaxCoefficient {
  /** Weekly earnings upper bound in dollars (exclusive). null = no limit. */
  maxWeeklyDollars: number | null;
  /** Coefficient 'a' in y = ax - b */
  a: number;
  /** Coefficient 'b' in y = ax - b */
  b: number;
}

/**
 * Coefficient table for a specific scale (weekly earnings only).
 * Period conversion is handled by the calculator.
 */
export interface CoefficientTable {
  /** Tax type this table applies to */
  taxType: TaxType;
  /** Unique table identifier, e.g., "SCALE2_2024" */
  tableId: string;
  /** Human-readable description */
  description: string;
  /** ISO date when table becomes effective */
  effectiveFrom: string;
  /** ISO date when table expires, or null if current */
  effectiveTo: string | null;
  /** Coefficients ordered by maxWeeklyDollars ascending */
  coefficients: TaxCoefficient[];
}

/**
 * Schedule 8 STSL (Study and Training Support Loans) component rate.
 * Formula: stsl = rate × x (weekly earnings)
 */
export interface StslComponentRate {
  /** Weekly earnings upper bound in dollars (exclusive). null = no limit. */
  maxWeeklyDollars: number | null;
  /** Component rate as decimal (e.g. 0.01 = 1%) */
  rate: number;
}

/**
 * GST reduced rate configuration (not used in Australia standard GST)
 */
export interface GstReducedRate {
  /** Category identifier */
  category: string;
  /** Reduced rate as decimal */
  rate: number;
  /** Description of the category */
  description: string;
}

/**
 * GST configuration for a jurisdiction
 */
export interface GstConfig {
  /** Standard GST rate as decimal (0.10 = 10%) */
  standardRate: number;
  /** Any reduced rates (empty for Australia) */
  reducedRates: GstReducedRate[];
  /** GST-free categories (no GST charged, ITCs claimable on related inputs) */
  exemptions: string[];
  /** Input-taxed categories (no GST charged, NO ITCs claimable on related inputs) */
  inputTaxedCategories?: string[];
  /** GST registration threshold in cents */
  registrationThresholdCents: number;
}

/**
 * Superannuation Guarantee configuration
 */
export interface SuperConfig {
  /** SG rate as decimal (0.115 = 11.5%) */
  guaranteeRate: number;
  /**
   * Maximum contribution base per quarter in cents.
   * Retained for calculators that work quarterly. From 1 Jul 2026
   * (Payday Super) the ATO base is ANNUAL — see
   * `maxContributionBaseAnnualCents`; the quarterly figure is then
   * annual / 4 and is only an equivalent, not a published quarterly cap.
   */
  maxContributionBaseCents: number;
  /**
   * Maximum contribution base per income year in cents.
   * Set for tax years from 2026-27, when the base became annual
   * ($270,830 for 2026-27). Preferred over the quarterly figure when set.
   */
  maxContributionBaseAnnualCents?: number;
  /** ISO date when this rate becomes effective */
  effectiveFrom: string;
}

/**
 * Fringe Benefits Tax configuration
 */
export interface FbtConfig {
  /** FBT rate as decimal (0.47 = 47%) */
  rate: number;
  /** Type 1 gross-up rate (employer entitled to GST input tax credit) */
  type1GrossUpRate: number;
  /** Type 2 gross-up rate (employer NOT entitled to GST input tax credit) */
  type2GrossUpRate: number;
}

/**
 * Statutory date for compliance deadlines
 */
export interface StatutoryDate {
  /** Unique identifier */
  id: string;
  /** Human-readable name */
  name: string;
  /** ISO date */
  date: string;
  /** Tax type this deadline relates to */
  taxType: TaxType;
  /** Description of the deadline */
  description: string;
}

/**
 * HELP/SFSS debt repayment rate bracket (annual).
 * Rate applies to entire gross when annualised income exceeds threshold.
 * Since 2019, HELP and SFSS use the same thresholds.
 *
 * LEGACY FORMAT: from 2025-26 the ATO repayment system is MARGINAL
 * (a rate per $1 over a threshold, plus a base amount) — see
 * `HelpMarginalBand`. Flat brackets are kept for older plugins only
 * (au-2025 and earlier); new plugins must use `helpMarginalBands`
 * and leave this unset. Do not invent flat equivalents of the
 * marginal bands.
 */
export interface DebtRepaymentBracket {
  /** Annual income threshold in cents (inclusive) */
  minAnnualCents: number;
  /** Repayment rate as decimal (e.g. 0.01 = 1%) */
  rate: number;
}

/**
 * HELP/STSL marginal repayment band (annual), in force from 2025-26.
 *
 * Source: ATO "Study and training loan repayment thresholds and rates".
 * - Bands 1–2 charge a marginal rate on income ABOVE the band floor,
 *   plus `baseCents` accumulated from lower bands.
 * - The top band (10%) charges 10% of TOTAL repayment income, so
 *   `appliesToTotalIncome` is true and `baseCents` must be 0.
 *
 * Example (2026-27): income $150,000 → $9,028 + 17c per $1 over
 * $129,717 (band 2: min $129,718, base $9,028, rate 0.17).
 */
export interface HelpMarginalBand {
  /** Annual income floor in cents (inclusive) */
  minAnnualCents: number;
  /** Annual income ceiling in cents (exclusive); null = no ceiling */
  maxAnnualCents: number | null;
  /** Marginal rate per $1 of income above the floor (e.g. 0.15 = 15c) */
  marginalRate: number;
  /** Fixed amount in cents accumulated from lower bands (0 for band 1) */
  baseCents: number;
  /** When true, the rate applies to total repayment income, not the excess */
  appliesToTotalIncome?: boolean;
}

/**
 * A single annual income band for working holiday maker withholding
 * (ATO Schedule 15). Tax is the marginal rate on income within the band.
 * Mirrors the shared paygwCalculator type of the same name.
 */
export interface WhmTaxBand {
  /** Annual income ceiling in cents (exclusive); null = no ceiling */
  maxAnnualCents: number | null;
  /** Marginal rate as decimal (e.g. 0.15 = 15%) */
  rate: number;
}

/**
 * Medicare Levy configuration
 *
 * Standard rate: 2%
 * Low-income shade-in: 10c per $1 above lower threshold
 * Surcharge: additional 1-1.5% for high earners without PHI
 */
export interface MedicareLevyConfig {
  /** Standard Medicare Levy rate as decimal (0.02 = 2%) */
  standardRate: number;
  /** Half rate for specific categories (0.01 = 1%) */
  halfRate: number;
  /** Low-income threshold in cents (no levy below this) */
  lowIncomeThresholdCents: number;
  /** Upper shade-in threshold in cents (full levy above this) */
  upperShadeInThresholdCents: number;
  /** Shade-in rate (e.g. 0.10 = 10c per $1 above lower threshold) */
  shadeInRate: number;
  /** Surcharge tiers for high earners without private health insurance */
  surchargeThresholds: MedicareSurchargeThreshold[];
  /** ISO date when this config becomes effective */
  effectiveFrom: string;
}

/**
 * Medicare Levy Surcharge threshold tier
 */
export interface MedicareSurchargeThreshold {
  /** Annual income threshold in cents (inclusive) */
  minAnnualCents: number;
  /** Surcharge rate as decimal (e.g. 0.01 = 1%) */
  rate: number;
}

/**
 * PAYG Instalments configuration
 */
export interface PaygiConfig {
  /** Default GDP adjustment factor (e.g. 1.04 = 4% uplift) */
  defaultGdpUpliftFactor: number;
  /** Voluntary entry threshold in cents (annual income) */
  voluntaryEntryThresholdCents: number;
  /** Exit threshold in cents (annual income) */
  exitThresholdCents: number;
  /** ISO date when this config becomes effective */
  effectiveFrom: string;
}

/**
 * Fuel Tax Credits configuration
 */
export interface FtcConfig {
  /** Rates per fuel type and use */
  rates: Array<{
    /** Fuel type identifier */
    fuelType: string;
    /** Whether fuel is used on-road or off-road */
    useType: 'on-road' | 'off-road';
    /** Credit rate in cents per litre */
    ratePerLitreCents: number;
  }>;
  /** ISO date when these rates became effective */
  effectiveFrom: string;
}

/**
 * Wine Equalisation Tax configuration
 */
export interface WetConfig {
  /** WET rate as decimal (0.29 = 29%) */
  rate: number;
  /** Producer rebate cap in cents */
  producerRebateCapCents: number;
  /** ISO date when this rate became effective */
  effectiveFrom: string;
}

/**
 * Luxury Car Tax configuration
 */
export interface LctConfig {
  /** LCT rate as decimal (0.33 = 33%) */
  rate: number;
  /** Standard vehicle threshold in cents */
  standardThresholdCents: number;
  /** Fuel-efficient vehicle threshold in cents */
  fuelEfficientThresholdCents: number;
  /** ISO date when these thresholds became effective */
  effectiveFrom: string;
}

/**
 * Penalty and interest charge configuration
 *
 * Rates for General Interest Charge (GIC), Failure to Lodge (FTL) penalties,
 * Super Guarantee Charge (SGC), and links to official ATO penalty guidance.
 *
 * GIC: Compounded daily on unpaid tax debts. Rate = base interest rate + 7%.
 * FTL: Penalty unit applied per 28-day period (max 5 periods).
 * SGC: Nominal interest + admin fee per employee for late super.
 */
export interface PenaltyConfig {
  /**
   * Annual GIC rate as decimal (e.g. 0.1151 = 11.51%).
   * BACKWARD-COMPATIBILITY ONLY: this is the rate for the single quarter
   * containing `gicEffectiveFrom`. A single rate cannot represent GIC,
   * which the ATO resets every quarter — use `gicQuarterlyRates` for
   * any date-range calculation.
   */
  gicAnnualRate: number;
  /** Daily GIC rate (annualRate / 365) */
  gicDailyRate: number;
  /** ISO date when this GIC rate became effective */
  gicEffectiveFrom: string;
  /**
   * Quarterly GIC rates for the plugin's tax year, from the ATO-published
   * table (see `@clearcompliance/shared` gicRates). Preferred over
   * `gicAnnualRate` for any calculation spanning more than one quarter.
   * Quarters the ATO has not published yet must be ABSENT, never filled
   * with another quarter's rate.
   */
  gicQuarterlyRates?: GicQuarterlyRate[];
  /** FTL penalty unit in dollars (e.g. 330) */
  ftlPenaltyUnitDollars: number;
  /** Maximum number of 28-day FTL periods (typically 5) */
  ftlMaxPeriods: number;
  /** SGC nominal interest rate as decimal (e.g. 0.10 = 10%) */
  sgcNominalInterestRate: number;
  /** SGC administration fee per employee in cents (e.g. 2000 = $20) */
  sgcAdminFeePerEmployeeCents: number;
  /** Official ATO links for penalty and interest guidance */
  atoLinks: {
    gicRates: string;
    failureToLodge: string;
    administrativePenalties: string;
    sgCharge: string;
    penaltiesOverview: string;
    paymentPlans: string;
  };
}

/**
 * Complete plugin containing all regulatory knowledge for a tax year
 */
export interface Plugin {
  /** Plugin metadata with integrity checksums */
  manifest: PluginManifest;
  /** PAYGW coefficient tables for different scales (weekly earnings only) */
  coefficientTables: CoefficientTable[];
  /**
   * Schedule 8 STSL component rates — tax-free threshold claimed.
   * LEGACY flat-rate format. Schedule 8 publishes only the marginal
   * y=ax-b tables from 2025-26, so new plugins omit these and provide
   * `stslCoefficientTables` instead; the calculator throws a clear
   * error if a HELP-debt calculation needs STSL data a plugin lacks.
   */
  stslRatesTft?: StslComponentRate[];
  /** Schedule 8 STSL component rates — no tax-free threshold (legacy, see above) */
  stslRatesNoTft?: StslComponentRate[];
  /** GST configuration */
  gstConfig: GstConfig;
  /** Superannuation Guarantee configuration */
  superConfig: SuperConfig;
  /** Fringe Benefits Tax configuration (optional — not all jurisdictions have FBT) */
  fbtConfig?: FbtConfig;
  /** Statutory dates and deadlines */
  statutoryDates: StatutoryDate[];
  /** HELP/SFSS debt repayment rate brackets (for reference) */
  helpRepaymentBrackets?: DebtRepaymentBracket[];
  /** HELP/STSL marginal repayment bands (2025-26+) — preferred over flat brackets */
  helpMarginalBands?: HelpMarginalBand[];
  /**
   * Scale 4 (no TFN) flat rates. When absent, the statutory defaults
   * apply: resident 47%, foreign resident 45%.
   */
  noTfnRates?: { resident: number; foreignResident: number };
  /**
   * Working holiday maker annual bands (ATO Schedule 15). When absent,
   * the statutory defaults apply (see shared paygwCalculator defaults).
   */
  whmTaxBands?: {
    registered: WhmTaxBand[];
    unregistered: WhmTaxBand[];
  };
  /** STSL coefficient tables for marginal formula (2025-26+) — y = ax - b per bracket */
  stslCoefficientTables?: { tft: CoefficientTable; noTft: CoefficientTable };
  /** Medicare Levy configuration (optional) */
  medicareLevyConfig?: MedicareLevyConfig;
  /** PAYG Instalments configuration (optional) */
  paygiConfig?: PaygiConfig;
  /** Fuel Tax Credits configuration (optional) */
  ftcConfig?: FtcConfig;
  /** Wine Equalisation Tax configuration (optional) */
  wetConfig?: WetConfig;
  /** Luxury Car Tax configuration (optional) */
  lctConfig?: LctConfig;
  /** Penalty and interest charge configuration (optional) */
  penaltyConfig?: PenaltyConfig;
}
