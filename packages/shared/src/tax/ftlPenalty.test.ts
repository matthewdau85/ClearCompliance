// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Failure to Lodge (FTL) penalty tests.
 *
 * ATO figures: penalty unit $364 from 1 July 2026 (was $330); 1 unit
 * per 28-day period (or part), max 5 periods; small ×1, medium ×2,
 * large ×5. Small-entity maximum: 5 × $364 = $1,820.
 */

import { describe, it, expect } from 'vitest';
import {
  FtlPenaltyError,
  failureToLodgePenalty,
  failureToLodgePenaltyFromConfig,
  getFtlMaxPeriods,
  getFtlPenaltyUnit,
  type FtlPenaltyConfig,
} from './ftlPenalty.js';

const config2026: FtlPenaltyConfig = { ftlPenaltyUnitDollars: 364, ftlMaxPeriods: 5 };
const config2025: FtlPenaltyConfig = { ftlPenaltyUnitDollars: 330, ftlMaxPeriods: 5 };

describe('getFtlPenaltyUnit', () => {
  it('reads the unit from the year plugin config', () => {
    expect(getFtlPenaltyUnit(config2026)).toBe(364);
    expect(getFtlPenaltyUnit(config2025)).toBe(330);
  });

  it('fails closed when the plugin has no penalty config', () => {
    expect(() => getFtlPenaltyUnit(undefined)).toThrow(FtlPenaltyError);
    expect(() => getFtlPenaltyUnit(null)).toThrow(FtlPenaltyError);
    expect(() => getFtlPenaltyUnit({} as FtlPenaltyConfig)).toThrow(FtlPenaltyError);
    expect(() =>
      getFtlPenaltyUnit({ ftlPenaltyUnitDollars: 0, ftlMaxPeriods: 5 }),
    ).toThrow(FtlPenaltyError);
  });

  it('fails closed when the max-periods config is absent', () => {
    expect(() => getFtlMaxPeriods(undefined)).toThrow(FtlPenaltyError);
    expect(getFtlMaxPeriods(config2026)).toBe(5);
  });
});

describe('failureToLodgePenalty', () => {
  it('charges 1 unit per 28-day period for a small entity', () => {
    const result = failureToLodgePenalty({
      penaltyUnitDollars: 364,
      maxPeriods: 5,
      entitySize: 'SMALL',
      periodsLate: 1,
    });
    expect(result.periodsCharged).toBe(1);
    expect(result.multiplier).toBe(1);
    expect(result.penaltyDollars).toBe(364);
    expect(result.penaltyCents).toBe(36400);
  });

  it('caps at 5 periods: small-entity maximum is $1,820', () => {
    const result = failureToLodgePenalty({
      penaltyUnitDollars: 364,
      maxPeriods: 5,
      entitySize: 'SMALL',
      periodsLate: 9,
    });
    expect(result.periodsCharged).toBe(5);
    expect(result.penaltyDollars).toBe(1820);
  });

  it('applies the ×2 medium and ×5 large multipliers', () => {
    expect(
      failureToLodgePenalty({
        penaltyUnitDollars: 364,
        maxPeriods: 5,
        entitySize: 'MEDIUM',
        periodsLate: 5,
      }).penaltyDollars,
    ).toBe(3640);
    expect(
      failureToLodgePenalty({
        penaltyUnitDollars: 364,
        maxPeriods: 5,
        entitySize: 'LARGE',
        periodsLate: 5,
      }).penaltyDollars,
    ).toBe(9100);
  });

  it('rounds a part period up (2.2 periods → 3 units)', () => {
    const result = failureToLodgePenalty({
      penaltyUnitDollars: 364,
      maxPeriods: 5,
      entitySize: 'SMALL',
      periodsLate: 2.2,
    });
    expect(result.periodsCharged).toBe(3);
    expect(result.penaltyDollars).toBe(1092);
  });

  it('is $0 when lodged on time', () => {
    const result = failureToLodgePenalty({
      penaltyUnitDollars: 364,
      maxPeriods: 5,
      entitySize: 'SMALL',
      periodsLate: 0,
    });
    expect(result.penaltyDollars).toBe(0);
  });

  it('rejects negative periods and unknown entity sizes', () => {
    expect(() =>
      failureToLodgePenalty({
        penaltyUnitDollars: 364,
        maxPeriods: 5,
        entitySize: 'SMALL',
        periodsLate: -1,
      }),
    ).toThrow(FtlPenaltyError);
    expect(() =>
      failureToLodgePenalty({
        penaltyUnitDollars: 364,
        maxPeriods: 5,
        entitySize: 'HUGE' as never,
        periodsLate: 1,
      }),
    ).toThrow(FtlPenaltyError);
  });

  it('computes from a plugin config end to end', () => {
    const result = failureToLodgePenaltyFromConfig(config2026, 'SMALL', 5);
    expect(result.penaltyDollars).toBe(1820);
    expect(() => failureToLodgePenaltyFromConfig(undefined, 'SMALL', 1)).toThrow(
      FtlPenaltyError,
    );
  });
});
