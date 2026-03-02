// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PAYGW Withholding Calculator
 *
 * Implements the ATO NAT 1004 formula: y = ax - b
 * where x = weekly earnings, y = weekly withholding.
 *
 * @module @clearcompliance/plugins
 */

import type { TaxCoefficient } from '../../types.js';

/**
 * Calculate weekly PAYGW withholding using the ATO coefficient formula.
 *
 * Finds the bracket where weeklyEarnings <= maxWeeklyDollars (or the last bracket
 * if no limit applies), then applies y = ax - b, rounded to nearest cent.
 */
export function calculateWeeklyWithholding(
  weeklyEarnings: number,
  coefficients: TaxCoefficient[],
): number {
  if (weeklyEarnings <= 0) return 0;

  const bracket = coefficients.find(
    (c) => c.maxWeeklyDollars === null || weeklyEarnings <= c.maxWeeklyDollars,
  );

  if (!bracket) return 0;

  const withholding = bracket.a * weeklyEarnings - bracket.b;
  return Math.round(Math.max(0, withholding) * 100) / 100;
}

/**
 * Convert weekly withholding to other pay periods.
 * ATO convention: multiply weekly amount by period factor, round to nearest dollar.
 */
export function convertPeriod(
  weeklyAmount: number,
  period: 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY',
): number {
  const factors = {
    WEEKLY: 1,
    FORTNIGHTLY: 2,
    MONTHLY: 52 / 12,
    QUARTERLY: 13,
  };
  return Math.round(weeklyAmount * factors[period]);
}

/**
 * Calculate GST amount from a GST-exclusive amount.
 */
export function calculateGst(exclusiveAmountCents: number, rate: number): number {
  return Math.round(exclusiveAmountCents * rate);
}

/**
 * Extract GST from a GST-inclusive amount.
 */
export function extractGstFromInclusive(inclusiveAmountCents: number, rate: number): number {
  return Math.round(inclusiveAmountCents - inclusiveAmountCents / (1 + rate));
}

/**
 * Calculate super guarantee contribution.
 */
export function calculateSuperGuarantee(
  ordinaryTimesEarningsCents: number,
  rate: number,
  maxContributionBaseCents: number,
): number {
  const cappedEarnings = Math.min(ordinaryTimesEarningsCents, maxContributionBaseCents);
  return Math.round(cappedEarnings * rate);
}

/**
 * Calculate Medicare Levy for an annual income.
 */
export function calculateMedicareLevy(
  annualIncomeCents: number,
  config: {
    standardRate: number;
    lowIncomeThresholdCents: number;
    upperShadeInThresholdCents: number;
    shadeInRate: number;
  },
): number {
  if (annualIncomeCents <= config.lowIncomeThresholdCents) {
    return 0;
  }

  if (annualIncomeCents <= config.upperShadeInThresholdCents) {
    // Shade-in: 10c per $1 above lower threshold
    const excessCents = annualIncomeCents - config.lowIncomeThresholdCents;
    return Math.round(excessCents * config.shadeInRate);
  }

  // Full levy
  return Math.round(annualIncomeCents * config.standardRate);
}
