// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Superannuation Guarantee Calculator
 *
 * Calculates employer super contributions based on OTE (Ordinary Time Earnings).
 *
 * 2024-25 rate: 11.5%
 * Maximum contribution base: $62,090 per quarter
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * Super configuration interface
 * (Duplicated from plugins to avoid circular dependency)
 */
export interface SuperConfig {
  guaranteeRate: number;
  maxContributionBaseCents: number;
  /**
   * Maximum contribution base per income year in cents.
   * Set for tax years from 2026-27, when the base became ANNUAL under
   * Payday Super ($270,830 for 2026-27). Preferred over the quarterly
   * figure when set; the quarterly figure is then annual / 4 and is
   * only an equivalent, not a published quarterly cap.
   */
  maxContributionBaseAnnualCents?: number;
}

/**
 * Input for Super calculation
 */
export interface SuperInput {
  /** Ordinary Time Earnings in cents */
  oteCents: number;
  /** Pay period — max contribution base is pro-rated for non-quarterly periods */
  payPeriod: 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
  /**
   * Year-to-date qualifying earnings BEFORE this pay, in cents.
   * REQUIRED when `maxContributionBaseAnnualCents` is set (2026-27+):
   * the annual cap can only be applied against a year-to-date total.
   * Callers that do not track YTD must not use an annual-cap config —
   * `calculate` throws instead of silently capping per quarter.
   */
  ytdQualifyingEarningsBeforeCents?: number;
}

/**
 * Result of Super calculation
 */
export interface SuperResult {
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

/**
 * Input for SG Charge calculation (Phase 8 / C14)
 *
 * Per SGA 1992 Part 7, the SG charge = unpaid SG shortfall + nominal interest + admin fee.
 */
export interface SgChargeInput {
  /** Unpaid SG shortfall in cents */
  shortfallCents: number;
  /** Number of days since the due date (for nominal interest) */
  daysOverdue: number;
  /** Salary sacrifice amount in cents (subtracted from OTE before SG calc) */
  salarySacrificeCents?: number;
}

/**
 * Result of SG Charge calculation
 */
export interface SgChargeResult {
  /** Original shortfall in cents */
  shortfallCents: number;
  /** Nominal interest component in cents (10% p.a., daily accrual) */
  nominalInterestCents: number;
  /** Administration fee per employee per quarter ($20) in cents */
  adminFeeCents: number;
  /** Total SG charge = shortfall + interest + admin fee */
  totalChargeCents: number;
  /** OTE after salary sacrifice deduction */
  adjustedOteCents?: number;
}

/**
 * Error thrown when Super calculation fails
 */
export class SuperCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SuperCalculationError';
  }
}

/**
 * Superannuation Guarantee Calculator
 *
 * Calculates employer super contributions.
 */
export class SuperCalculator {
  constructor(private config: SuperConfig) {}

  /**
   * Calculate super guarantee contribution
   *
   * @param input - Calculation input
   * @returns Calculation result with super amount
   */
  calculate(input: SuperInput): SuperResult {
    // Validate input
    if (input.oteCents < 0) {
      throw new SuperCalculationError('OTE cannot be negative');
    }

    // Handle zero OTE
    if (input.oteCents === 0) {
      return {
        oteCents: 0,
        superAmountCents: 0,
        rate: this.config.guaranteeRate,
        wasCapped: false,
      };
    }

    let applicableOte = input.oteCents;
    let wasCapped = false;

    // Annual maximum contribution base (Payday Super, 2026-27+):
    // the cap applies to YEAR-TO-DATE qualifying earnings, not to this
    // pay period. A caller that supplies an annual-cap config without
    // the YTD total gets an error, not a silent per-quarter cap — a
    // per-quarter cap of annual/4 would understate SG for employees
    // whose earnings are lumpy within the year.
    if (this.config.maxContributionBaseAnnualCents !== undefined) {
      if (input.ytdQualifyingEarningsBeforeCents === undefined) {
        throw new SuperCalculationError(
          'Annual maximum contribution base is set but no year-to-date qualifying earnings ' +
            'were supplied. Pass ytdQualifyingEarningsBeforeCents — the annual cap cannot be ' +
            'applied to a single pay period.',
        );
      }
      const headroomCents = Math.max(
        0,
        this.config.maxContributionBaseAnnualCents - input.ytdQualifyingEarningsBeforeCents,
      );
      if (input.oteCents > headroomCents) {
        applicableOte = headroomCents;
        wasCapped = true;
      }
    } else {
      // Pro-rate quarterly max contribution base for the actual pay period
      const periodCapCents = this.getMaxContributionBaseForPeriod(input.payPeriod);

      // Apply maximum contribution base (pro-rated)
      if (input.oteCents > periodCapCents) {
        applicableOte = periodCapCents;
        wasCapped = true;
      }
    }

    // Calculate super amount
    const superAmountCents = Math.round(applicableOte * this.config.guaranteeRate);

    return {
      oteCents: input.oteCents,
      superAmountCents,
      rate: this.config.guaranteeRate,
      wasCapped,
      cappedOteCents: wasCapped ? applicableOte : undefined,
    };
  }

  /**
   * Get the quarterly maximum contribution base
   */
  getMaxContributionBase(): number {
    return this.config.maxContributionBaseCents;
  }

  /**
   * Get the maximum contribution base pro-rated for a specific pay period.
   *
   * The ATO publishes quarterly max contribution base. For non-quarterly
   * pay periods, the cap must be pro-rated:
   * - WEEKLY: quarterly × 3/13 (13 weeks per quarter)
   * - FORTNIGHTLY: quarterly × 6/13
   * - MONTHLY: quarterly / 3
   * - QUARTERLY: unchanged
   * - ANNUAL: quarterly × 4
   */
  getMaxContributionBaseForPeriod(payPeriod: SuperInput['payPeriod']): number {
    const quarterly = this.config.maxContributionBaseCents;
    switch (payPeriod) {
      case 'WEEKLY':
        return Math.round((quarterly * 3) / 13);
      case 'FORTNIGHTLY':
        return Math.round((quarterly * 6) / 13);
      case 'MONTHLY':
        return Math.round(quarterly / 3);
      case 'QUARTERLY':
        return quarterly;
      case 'ANNUAL':
        return quarterly * 4;
      default:
        return quarterly;
    }
  }

  /**
   * Get the current SG rate
   */
  getRate(): number {
    return this.config.guaranteeRate;
  }

  /**
   * Calculate SG Charge for unpaid superannuation guarantee.
   *
   * OLD REGIME ONLY (quarters ending on or before 30 June 2026).
   * Per SGA 1992 Part 7 (old regime):
   * - SG charge = shortfall + nominal interest + admin fee
   * - Nominal interest = 10% p.a. accrued daily on the shortfall
   * - Admin fee = $20 per employee per quarter
   * - Salary sacrifice is subtracted from OTE before SG calculation
   *
   * Note: old-regime SG charge is NOT tax-deductible (unlike voluntary super).
   *
   * From 1 July 2026 (Payday Super) the new SGC is shortfall +
   * notional earnings at the GIC rate (daily compounding) +
   * administrative uplift, and IS deductible — see `calculateNewSgc`
   * in `./paydaySuper.js`. Pass `quarterStartDate` to have this
   * method refuse post-30-June-2026 quarters instead of silently
   * applying the old formula.
   *
   * @param input - SG charge calculation input
   * @returns SG charge breakdown
   */
  calculateSgCharge(input: SgChargeInput & { quarterStartDate?: Date }): SgChargeResult {
    if (
      input.quarterStartDate &&
      input.quarterStartDate.getTime() >= new Date('2026-07-01T00:00:00Z').getTime()
    ) {
      throw new SuperCalculationError(
        'Old-regime SG charge applies only to quarters starting before 1 July 2026. ' +
          'Use calculateNewSgc from ./paydaySuper.js for post-1-July-2026 shortfalls.',
      );
    }
    const { shortfallCents, daysOverdue, salarySacrificeCents = 0 } = input;

    if (shortfallCents < 0) {
      throw new SuperCalculationError('Shortfall cannot be negative');
    }
    if (daysOverdue < 0) {
      throw new SuperCalculationError('Days overdue cannot be negative');
    }
    if (salarySacrificeCents < 0) {
      throw new SuperCalculationError('Salary sacrifice cannot be negative');
    }

    // Nominal interest: 10% p.a., daily accrual
    const annualRate = 0.1;
    const nominalInterestCents = Math.round((shortfallCents * annualRate * daysOverdue) / 365);

    // Admin fee: $20 per employee per quarter (2000 cents)
    const adminFeeCents = 2000;

    const totalChargeCents = shortfallCents + nominalInterestCents + adminFeeCents;

    return {
      shortfallCents,
      nominalInterestCents,
      adminFeeCents,
      totalChargeCents,
      ...(salarySacrificeCents > 0 && {
        adjustedOteCents: salarySacrificeCents,
      }),
    };
  }

  /**
   * Calculate super guarantee with salary sacrifice adjustment.
   *
   * Salary sacrifice is subtracted from OTE before applying the SG rate,
   * as the sacrifice amount is already a super contribution.
   *
   * @param input - Standard super input
   * @param salarySacrificeCents - Amount sacrificed into super (cents)
   * @returns Super result with adjusted OTE
   */
  calculateWithSalarySacrifice(input: SuperInput, salarySacrificeCents: number): SuperResult {
    if (salarySacrificeCents < 0) {
      throw new SuperCalculationError('Salary sacrifice cannot be negative');
    }

    // Subtract salary sacrifice from OTE
    const adjustedOte = Math.max(0, input.oteCents - salarySacrificeCents);

    return this.calculate({
      ...input,
      oteCents: adjustedOte,
    });
  }
}
