/**
 * Plugin System Types
 *
 * Plugins provide versioned regulatory knowledge including:
 * - Tax tables (PAYGW brackets, rates)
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
export type TaxType = 'PAYGW' | 'GST' | 'SUPER' | 'FBT' | 'PAYGI';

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
  };
}

/**
 * Tax bracket for PAYGW withholding calculation
 *
 * Formula: tax = fixedCents + ((grossCents - minCents) * rate)
 */
export interface TaxBracket {
  /** Minimum gross amount in cents (inclusive) */
  minCents: number;
  /** Maximum gross amount in cents (exclusive), or null for no upper limit */
  maxCents: number | null;
  /** Tax rate as decimal (0.19 = 19%) */
  rate: number;
  /** Fixed tax amount in cents to add */
  fixedCents: number;
  /** Optional formula description for documentation */
  formula?: string;
}

/**
 * Tax table containing brackets for a specific pay period and scale
 */
export interface TaxTable {
  /** Tax type this table applies to */
  taxType: TaxType;
  /** Unique table identifier, e.g., "PAYGW_WEEKLY_SCALE2_2024" */
  tableId: string;
  /** Human-readable description */
  description: string;
  /** ISO date when table becomes effective */
  effectiveFrom: string;
  /** ISO date when table expires, or null if current */
  effectiveTo: string | null;
  /** Pay period this table applies to */
  payPeriod?: PayPeriod;
  /** Tax brackets ordered by minCents ascending */
  brackets: TaxBracket[];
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
  /** Categories exempt from GST */
  exemptions: string[];
  /** GST registration threshold in cents */
  registrationThresholdCents: number;
}

/**
 * Superannuation Guarantee configuration
 */
export interface SuperConfig {
  /** SG rate as decimal (0.115 = 11.5%) */
  guaranteeRate: number;
  /** Maximum contribution base per quarter in cents */
  maxContributionBaseCents: number;
  /** ISO date when this rate becomes effective */
  effectiveFrom: string;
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
 * Complete plugin containing all regulatory knowledge for a tax year
 */
/**
 * HELP/SFSS debt repayment rate bracket.
 * Rate applies to entire gross when annualised income exceeds threshold.
 */
export interface DebtRepaymentBracket {
  /** Annual income threshold in cents (inclusive) */
  minAnnualCents: number;
  /** Repayment rate as decimal (e.g. 0.01 = 1%) */
  rate: number;
}

export interface Plugin {
  /** Plugin metadata with integrity checksums */
  manifest: PluginManifest;
  /** PAYGW tax tables for different pay periods and scales */
  paygwTables: TaxTable[];
  /** GST configuration */
  gstConfig: GstConfig;
  /** Superannuation Guarantee configuration */
  superConfig: SuperConfig;
  /** Statutory dates and deadlines */
  statutoryDates: StatutoryDate[];
  /** HELP/HECS-HELP debt repayment rate brackets (optional) */
  helpRepaymentBrackets?: DebtRepaymentBracket[];
  /** SFSS debt repayment rate brackets (optional) */
  sfssRepaymentBrackets?: DebtRepaymentBracket[];
}
