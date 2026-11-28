// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Medicare Levy Calculator
 *
 * Calculates the Medicare Levy for Australian taxpayers.
 *
 * NOTE: Medicare levy is ALREADY INCLUDED in PAYGW NAT 1004 coefficients.
 * This calculator is for standalone/annual return purposes — it must NOT
 * be added on top of PAYGW withholding (that would double-count).
 *
 * Standard rate: 2%
 * Half rate: 1% (specific categories)
 * Low-income shade-in: 10c per $1 above lower threshold
 * Surcharge: 1-1.5% for high earners without private health insurance
 *
 * WHY HOUSEHOLD MATTERS: the low-income reduction is tested on different
 * income by household (Medicare Levy Act 1986 ss 7-8). Singles are tested
 * on their own taxable income; families (couple, or single parent) are
 * tested on COMBINED family income against higher thresholds that rise
 * per dependent child or student, and the resulting family levy is shared
 * between partners in proportion to their incomes. The surcharge tiers
 * likewise use combined family income for families. A calculator with
 * single thresholds only overcharges every family near the threshold.
 *
 * SCOPE: full-year residents. Part-year residency, Medicare levy exemption
 * categories (e.g. foreign residents, Norfolk Island) and the SAPTO
 * entitlement test itself are out of scope — `saptoEligible` is an input,
 * not something this calculator determines.
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * Medicare Levy configuration
 * (Mirrors plugin MedicareLevyConfig to avoid circular dependency)
 */
export interface MedicareLevyConfig {
  standardRate: number;
  halfRate: number;
  lowIncomeThresholdCents: number;
  upperShadeInThresholdCents: number;
  shadeInRate: number;
  surchargeThresholds: Array<{ minAnnualCents: number; rate: number }>;
  effectiveFrom: string;
  familyLowIncomeThresholdCents?: number;
  familyUpperShadeInThresholdCents?: number;
  familyLowIncomePerChildCents?: number;
  familyUpperPerChildCents?: number;
  saptoSingleLowIncomeThresholdCents?: number;
  saptoSingleUpperThresholdCents?: number;
  saptoFamilyLowIncomeThresholdCents?: number;
  saptoFamilyUpperThresholdCents?: number;
  surchargeThresholdsFamily?: Array<{ minAnnualCents: number; rate: number }>;
  surchargeFamilyPerChildAfterFirstCents?: number;
}

/**
 * Input for Medicare Levy calculation
 */
export interface MedicareLevyInput {
  /** Annual taxable income in cents (the individual's own income) */
  annualIncomeCents: number;
  /** Category: 'full' (standard 2%), 'half' (1%), or 'exempt' (0%) */
  category: 'full' | 'half' | 'exempt';
  /** Whether the taxpayer has private health insurance (affects surcharge) */
  hasPrivateHealthInsurance?: boolean;
  /** Household tested: 'single' (own income) or 'family' (combined family income) */
  household?: 'single' | 'family';
  /** Number of dependent children or students (family only; lifts family thresholds) */
  dependants?: number;
  /** Entitled to the seniors and pensioners tax offset (SAPTO) — uses SAPTO thresholds */
  saptoEligible?: boolean;
  /** Combined family taxable income in cents (family only; defaults to annualIncomeCents) */
  familyIncomeCents?: number;
}

/**
 * Result of Medicare Levy calculation
 */
export interface MedicareLevyResult {
  /** Annual taxable income in cents */
  annualIncomeCents: number;
  /** Medicare Levy amount in cents (base levy only) */
  levyCents: number;
  /** Medicare Levy Surcharge amount in cents (if applicable) */
  surchargeCents: number;
  /** Total Medicare Levy + Surcharge in cents */
  totalCents: number;
  /** Base levy rate applied */
  levyRate: number;
  /** Surcharge rate applied (0 if not applicable) */
  surchargeRate: number;
  /** Whether shade-in reduction was applied */
  shadeInApplied: boolean;
  /** Category used for calculation */
  category: 'full' | 'half' | 'exempt';
  /** Household tested */
  household: 'single' | 'family';
  /** Number of dependants applied to the family thresholds */
  dependants: number;
  /** Combined family income tested (family only; equals annualIncomeCents for singles) */
  familyIncomeCents: number;
  /** Lower threshold actually applied, in cents */
  lowerThresholdCents: number;
  /** Upper shade-in threshold actually applied, in cents */
  upperThresholdCents: number;
}

/**
 * Error thrown when Medicare Levy calculation fails
 */
export class MedicareLevyCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MedicareLevyCalculationError';
  }
}

/**
 * Medicare Levy Calculator
 *
 * Calculates the annual Medicare Levy for Australian taxpayers.
 */
export class MedicareLevyCalculator {
  constructor(private config: MedicareLevyConfig) {}

  /**
   * Calculate Medicare Levy
   *
   * Singles are tested on their own income; families are tested on combined
   * family income against the family thresholds, and the resulting family
   * levy is apportioned to the individual by their share of family income
   * (single parents: share is 100%, so the family levy is theirs in full).
   * The surcharge tier is likewise picked from combined family income for
   * families, but the rate applies to the individual's own income.
   *
   * @param input - Calculation input
   * @returns Calculation result with levy breakdown
   */
  calculate(input: MedicareLevyInput): MedicareLevyResult {
    if (input.annualIncomeCents < 0) {
      throw new MedicareLevyCalculationError('Annual income cannot be negative');
    }
    const dependants = input.dependants ?? 0;
    if (dependants < 0 || !Number.isInteger(dependants)) {
      throw new MedicareLevyCalculationError('Dependants must be a non-negative integer');
    }
    const household = input.household ?? 'single';
    const familyIncomeCents =
      household === 'family' ? (input.familyIncomeCents ?? input.annualIncomeCents) : input.annualIncomeCents;
    if (familyIncomeCents < 0) {
      throw new MedicareLevyCalculationError('Family income cannot be negative');
    }
    if (household === 'family' && input.annualIncomeCents > familyIncomeCents) {
      throw new MedicareLevyCalculationError(
        'Individual income cannot exceed combined family income',
      );
    }

    const thresholds = this.resolveThresholds(household, dependants, input);
    const lowerThreshold = thresholds.lower;
    const upperThreshold = thresholds.upper;

    if (input.annualIncomeCents === 0 || input.category === 'exempt') {
      return {
        annualIncomeCents: input.annualIncomeCents,
        levyCents: 0,
        surchargeCents: 0,
        totalCents: 0,
        levyRate: 0,
        surchargeRate: 0,
        shadeInApplied: false,
        category: input.category,
        household,
        dependants,
        familyIncomeCents,
        lowerThresholdCents: lowerThreshold,
        upperThresholdCents: upperThreshold,
      };
    }

    const rate = input.category === 'half' ? this.config.halfRate : this.config.standardRate;

    // The shade-in test uses the TESTED income: own income for singles,
    // combined family income for families.
    const testedIncomeCents = familyIncomeCents;

    let familyLevyCents: number;
    let shadeInApplied = false;

    if (testedIncomeCents <= lowerThreshold) {
      // Below low-income threshold: no levy
      familyLevyCents = 0;
    } else if (testedIncomeCents <= upperThreshold) {
      // Shade-in zone: 10c per $1 above lower threshold
      const excessCents = testedIncomeCents - lowerThreshold;
      familyLevyCents = Math.round(excessCents * this.config.shadeInRate);
      shadeInApplied = true;
    } else {
      // Above upper threshold: full levy rate on the tested income
      familyLevyCents = Math.round(testedIncomeCents * rate);
    }

    // Apportion the family levy to this individual by income share.
    // Singles: share is 1 (tested income IS their income).
    let levyCents = familyLevyCents;
    if (household === 'family' && familyIncomeCents > 0) {
      levyCents = Math.round((familyLevyCents * input.annualIncomeCents) / familyIncomeCents);
    }

    // Calculate surcharge (only applies to full-rate taxpayers without PHI).
    // Tier is picked from the tested (family) income; the rate applies to
    // the individual's own income.
    let surchargeCents = 0;
    let surchargeRate = 0;
    if (input.category === 'full' && !input.hasPrivateHealthInsurance) {
      surchargeRate = this.findSurchargeRate(testedIncomeCents, household, dependants);
      if (surchargeRate > 0) {
        surchargeCents = Math.round(input.annualIncomeCents * surchargeRate);
      }
    }

    return {
      annualIncomeCents: input.annualIncomeCents,
      levyCents,
      surchargeCents,
      totalCents: levyCents + surchargeCents,
      levyRate: rate,
      surchargeRate,
      shadeInApplied,
      category: input.category,
      household,
      dependants,
      familyIncomeCents,
      lowerThresholdCents: lowerThreshold,
      upperThresholdCents: upperThreshold,
    };
  }

  /**
   * Resolve the lower/upper thresholds for this household.
   *
   * Half-rate ('half' category) taxpayers use halved thresholds, as before
   * — applied to whichever household band is in play. Family bands without
   * configured family thresholds fall back to the single thresholds (with a
   * note in the result via the returned values) so older plugins keep
   * working, but the au-2025 plugin configures them.
   */
  private resolveThresholds(
    household: 'single' | 'family',
    dependants: number,
    input: MedicareLevyInput,
  ): { lower: number; upper: number } {
    const sapto = input.saptoEligible ?? false;
    let lower: number;
    let upper: number;

    if (household === 'family') {
      lower =
        (sapto
          ? this.config.saptoFamilyLowIncomeThresholdCents
          : this.config.familyLowIncomeThresholdCents) ?? this.config.lowIncomeThresholdCents;
      upper =
        (sapto
          ? this.config.saptoFamilyUpperThresholdCents
          : this.config.familyUpperShadeInThresholdCents) ??
        this.config.upperShadeInThresholdCents;
      // Per-dependent-child uplift (only when family thresholds are configured).
      if (this.config.familyLowIncomeThresholdCents !== undefined) {
        lower += dependants * (this.config.familyLowIncomePerChildCents ?? 0);
      }
      if (this.config.familyUpperShadeInThresholdCents !== undefined) {
        upper += dependants * (this.config.familyUpperPerChildCents ?? 0);
      }
    } else {
      lower =
        (sapto ? this.config.saptoSingleLowIncomeThresholdCents : undefined) ??
        this.config.lowIncomeThresholdCents;
      upper =
        (sapto ? this.config.saptoSingleUpperThresholdCents : undefined) ??
        this.config.upperShadeInThresholdCents;
    }

    if (input.category === 'half') {
      lower = Math.round(lower / 2);
      upper = Math.round(upper / 2);
    }

    return { lower, upper };
  }

  /**
   * Find applicable surcharge rate for the tested income.
   *
   * Families use the family tiers on combined family income, with each
   * tier threshold lifted by $1,500 per MLS dependent child after the
   * first. Singles use the single tiers.
   */
  private findSurchargeRate(
    testedIncomeCents: number,
    household: 'single' | 'family',
    dependants: number,
  ): number {
    const tiers =
      household === 'family' && this.config.surchargeThresholdsFamily
        ? this.config.surchargeThresholdsFamily
        : this.config.surchargeThresholds;
    const uplift =
      household === 'family'
        ? Math.max(0, dependants - 1) * (this.config.surchargeFamilyPerChildAfterFirstCents ?? 0)
        : 0;
    let applicableRate = 0;
    for (const tier of tiers) {
      if (testedIncomeCents >= tier.minAnnualCents + uplift) {
        applicableRate = tier.rate;
      }
    }
    return applicableRate;
  }
}
