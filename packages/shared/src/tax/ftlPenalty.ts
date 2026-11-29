// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Failure to Lodge (FTL) penalty — single source of truth.
 *
 * The ATO penalty unit is $364 from 1 July 2026 (was $330). FTL is
 * 1 penalty unit per 28-day period (or part thereof) that a return is
 * late, up to a maximum of 5 periods. The unit is multiplied by the
 * entity size: small entities ×1, medium entities ×2, large entities ×5
 * (TAA 1953 s 4AA / Sch 1). Small-entity maximum: 5 × $364 = $1,820.
 *
 * The penalty unit lives in the year plugin's `penaltyConfig`
 * (`ftlPenaltyUnitDollars`). This module is the ONLY place that reads
 * it for a computed penalty — UI and ClearLearn content must not carry
 * their own copy of the figure. The seed lessons in
 * `clearLearnService.ts` quote the current unit in prose and are
 * guarded by a test in `clearLearnService.test.ts`; they are static
 * content, not computed, so they are updated by hand when the unit
 * changes and the test fails if they drift.
 *
 * Nothing in this file is tax advice. The ATO may remit penalties;
 * this module computes the maximum that may apply, not what will apply.
 */

/** ATO penalty unit in dollars, as published for the tax year. */
export interface FtlPenaltyConfig {
  /** Penalty unit in dollars (e.g. 364 from 1 July 2026). */
  ftlPenaltyUnitDollars: number;
  /** Maximum number of 28-day FTL periods (5). */
  ftlMaxPeriods: number;
}

/** Entity size for the FTL multiplier (TAA 1953 s 4AA / Sch 1). */
export type FtlEntitySize = 'SMALL' | 'MEDIUM' | 'LARGE';

/** Multiplier applied to the penalty unit by entity size. */
export const FTL_SIZE_MULTIPLIERS: Record<FtlEntitySize, number> = {
  SMALL: 1,
  MEDIUM: 2,
  LARGE: 5,
};

/** Error thrown when an FTL penalty cannot be computed. */
export class FtlPenaltyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FtlPenaltyError';
  }
}

/**
 * Read the FTL penalty unit from a year plugin's penalty config.
 * Fail-closed: a plugin without a penalty unit (or with a non-positive
 * one) cannot be used to compute a penalty — guessing the unit would
 * understate or overstate what a client owes.
 */
export function getFtlPenaltyUnit(
  penaltyConfig: FtlPenaltyConfig | undefined | null,
): number {
  if (!penaltyConfig) {
    throw new FtlPenaltyError(
      'No penalty config for this tax year — cannot determine the failure-to-lodge penalty unit.',
    );
  }
  const unit = penaltyConfig.ftlPenaltyUnitDollars;
  if (typeof unit !== 'number' || !Number.isFinite(unit) || unit <= 0) {
    throw new FtlPenaltyError(
      'Penalty config has no valid ftlPenaltyUnitDollars — cannot determine the failure-to-lodge penalty unit.',
    );
  }
  return unit;
}

/**
 * Maximum number of 28-day FTL periods from a year plugin's penalty
 * config. Fail-closed when absent (the ATO maximum is 5).
 */
export function getFtlMaxPeriods(
  penaltyConfig: FtlPenaltyConfig | undefined | null,
): number {
  if (!penaltyConfig) {
    throw new FtlPenaltyError(
      'No penalty config for this tax year — cannot determine the failure-to-lodge maximum periods.',
    );
  }
  const max = penaltyConfig.ftlMaxPeriods;
  if (typeof max !== 'number' || !Number.isFinite(max) || max <= 0) {
    throw new FtlPenaltyError(
      'Penalty config has no valid ftlMaxPeriods — cannot determine the failure-to-lodge maximum periods.',
    );
  }
  return Math.floor(max);
}

export interface FailureToLodgePenaltyInput {
  /** Penalty unit in dollars (from getFtlPenaltyUnit — never hardcoded). */
  penaltyUnitDollars: number;
  /** Maximum number of 28-day periods (from getFtlMaxPeriods). */
  maxPeriods: number;
  /** Entity size — drives the ×1 / ×2 / ×5 multiplier. */
  entitySize: FtlEntitySize;
  /** Number of 28-day periods (or part periods) the lodgment is late. */
  periodsLate: number;
}

export interface FailureToLodgePenaltyResult {
  /** Penalty units charged (periodsLate capped at maxPeriods). */
  periodsCharged: number;
  /** Multiplier for the entity size. */
  multiplier: number;
  /** Penalty in dollars. */
  penaltyDollars: number;
  /** Penalty in cents. */
  penaltyCents: number;
}

/**
 * Compute a failure-to-lodge penalty.
 *
 * 1 penalty unit per 28-day period (or part) late, capped at
 * `maxPeriods` (5), multiplied by the entity-size multiplier.
 * `periodsLate` of 0 (lodged on time) is a $0 penalty.
 */
export function failureToLodgePenalty(
  input: FailureToLodgePenaltyInput,
): FailureToLodgePenaltyResult {
  const { penaltyUnitDollars, maxPeriods, entitySize, periodsLate } = input;
  if (typeof penaltyUnitDollars !== 'number' || penaltyUnitDollars <= 0) {
    throw new FtlPenaltyError('penaltyUnitDollars must be a positive number.');
  }
  if (typeof maxPeriods !== 'number' || maxPeriods <= 0) {
    throw new FtlPenaltyError('maxPeriods must be a positive number.');
  }
  if (periodsLate < 0) {
    throw new FtlPenaltyError('periodsLate cannot be negative.');
  }
  const multiplier = FTL_SIZE_MULTIPLIERS[entitySize];
  if (multiplier === undefined) {
    throw new FtlPenaltyError(`Unknown entity size: ${String(entitySize)}.`);
  }
  const periodsCharged = Math.min(Math.ceil(periodsLate), Math.floor(maxPeriods));
  const penaltyDollars = periodsCharged * penaltyUnitDollars * multiplier;
  return {
    periodsCharged,
    multiplier,
    penaltyDollars,
    penaltyCents: Math.round(penaltyDollars * 100),
  };
}

/**
 * Convenience wrapper: compute an FTL penalty straight from a year
 * plugin's penalty config.
 */
export function failureToLodgePenaltyFromConfig(
  penaltyConfig: FtlPenaltyConfig | undefined | null,
  entitySize: FtlEntitySize,
  periodsLate: number,
): FailureToLodgePenaltyResult {
  return failureToLodgePenalty({
    penaltyUnitDollars: getFtlPenaltyUnit(penaltyConfig),
    maxPeriods: getFtlMaxPeriods(penaltyConfig),
    entitySize,
    periodsLate,
  });
}
