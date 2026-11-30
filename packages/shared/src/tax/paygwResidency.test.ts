// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for STP Phase 2 residency-aware PAYGW withholding.
 *
 * Sources:
 * - ATO NAT 1004 Schedule 1: Scale 1 (resident, no TFT), Scale 2
 *   (resident, TFT claimed), Scale 3 (foreign resident, TFN quoted),
 *   Scale 4 (no TFN: 47% resident, 45% foreign resident).
 * - ATO Schedule 15 (NAT 75331): working holiday makers — registered
 *   employer 15% to $45,000, then 30%/37%/45%; no TFN 45%.
 *
 * This PR wires residency to scales and fails loudly when the table is
 * missing. It ships NO Scale 3 / SCALE_WHM coefficient data — those
 * tables are the gap-2 workstream's. The SCALE3 table used in one test
 * below uses deliberately fake coefficients (a=0.5, b=10) purely to
 * prove the wiring selects the table; it is not ATO data.
 */
import { describe, expect, it } from 'vitest';
import {
  PaygwCalculator,
  PaygwScaleNotAvailableError,
  resolvePaygwScale,
  type PaygwPlugin,
} from './paygwCalculator.js';

// Minimal plugin with Scales 1/2 only (what au-2025 ships today).
const scales12Plugin: PaygwPlugin = {
  coefficientTables: [
    {
      tableId: 'SCALE1_2025',
      coefficients: [{ maxWeeklyDollars: null, a: 0.3, b: 0 }],
    },
    {
      tableId: 'SCALE2_2025',
      coefficients: [{ maxWeeklyDollars: null, a: 0.3, b: 0 }],
    },
  ],
  stslRatesTft: [{ maxWeeklyDollars: null, rate: 0 }],
  stslRatesNoTft: [{ maxWeeklyDollars: null, rate: 0 }],
};

// Same plugin plus a FAKE Scale 3 table (not ATO data — wiring proof only).
const withFakeScale3Plugin: PaygwPlugin = {
  ...scales12Plugin,
  coefficientTables: [
    ...scales12Plugin.coefficientTables,
    {
      tableId: 'SCALE3_FAKE',
      coefficients: [{ maxWeeklyDollars: null, a: 0.5, b: 10 }],
    },
  ],
};

describe('resolvePaygwScale', () => {
  it('should resolve RESIDENT to SCALE2 with TFT, SCALE1 without', () => {
    expect(resolvePaygwScale('RESIDENT', true)).toBe('SCALE2');
    expect(resolvePaygwScale('RESIDENT', false)).toBe('SCALE1');
  });

  it('should resolve FOREIGN_RESIDENT to SCALE3 regardless of TFT', () => {
    expect(resolvePaygwScale('FOREIGN_RESIDENT', true)).toBe('SCALE3');
    expect(resolvePaygwScale('FOREIGN_RESIDENT', false)).toBe('SCALE3');
  });

  it('should resolve WORKING_HOLIDAY to SCALE_WHM', () => {
    expect(resolvePaygwScale('WORKING_HOLIDAY', true)).toBe('SCALE_WHM');
    expect(resolvePaygwScale('WORKING_HOLIDAY', false)).toBe('SCALE_WHM');
  });

  it('should throw for an unknown residency status', () => {
    expect(() => resolvePaygwScale('MARTIAN' as never, true)).toThrow('Unknown residency status');
  });
});

describe('PaygwCalculator — residency wiring', () => {
  it('should still withhold residents on Scales 1/2 and report the scale', () => {
    const calculator = new PaygwCalculator(scales12Plugin);
    const result = calculator.calculate({
      grossCents: 100000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2025-08-15'),
    });
    expect(result.scaleId).toBe('SCALE2');
    expect(result.residencyStatus).toBe('RESIDENT');
    expect(result.tableId).toBe('SCALE2_2025');
  });

  it('should throw PaygwScaleNotAvailableError for a foreign resident (no SCALE3 table)', () => {
    const calculator = new PaygwCalculator(scales12Plugin);
    expect(() =>
      calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        residencyStatus: 'FOREIGN_RESIDENT',
        effectiveDate: new Date('2025-08-15'),
      }),
    ).toThrow(PaygwScaleNotAvailableError);
    try {
      calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        residencyStatus: 'FOREIGN_RESIDENT',
        effectiveDate: new Date('2025-08-15'),
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(PaygwScaleNotAvailableError);
      expect((error as PaygwScaleNotAvailableError).scaleId).toBe('SCALE3');
      expect((error as Error).message).toContain('SCALE3');
      expect((error as Error).message).toContain('No fallback');
    }
  });

  it('should throw PaygwScaleNotAvailableError for a working holiday maker (no SCALE_WHM table)', () => {
    const calculator = new PaygwCalculator(scales12Plugin);
    expect(() =>
      calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        residencyStatus: 'WORKING_HOLIDAY',
        effectiveDate: new Date('2025-08-15'),
      }),
    ).toThrow(PaygwScaleNotAvailableError);
  });

  it('should use a SCALE3 table when one is present (fake coefficients — wiring proof only)', () => {
    const calculator = new PaygwCalculator(withFakeScale3Plugin);
    const result = calculator.calculate({
      grossCents: 100000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: false,
      residencyStatus: 'FOREIGN_RESIDENT',
      effectiveDate: new Date('2025-08-15'),
    });
    // x = 1000.99; y = 0.5 * 1000.99 - 10 = 490.495 -> $490
    expect(result.scaleId).toBe('SCALE3');
    expect(result.tableId).toBe('SCALE3_FAKE');
    expect(result.taxCents).toBe(49000);
  });

  it('should honour an explicit scaleId override', () => {
    const calculator = new PaygwCalculator(withFakeScale3Plugin);
    const result = calculator.calculate({
      grossCents: 100000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      scaleId: 'SCALE3',
      effectiveDate: new Date('2025-08-15'),
    });
    expect(result.tableId).toBe('SCALE3_FAKE');
    expect(result.taxCents).toBe(49000);
  });

  it('should report the resolved scale for zero gross without needing the table', () => {
    const calculator = new PaygwCalculator(scales12Plugin);
    const result = calculator.calculate({
      grossCents: 0,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: false,
      residencyStatus: 'FOREIGN_RESIDENT',
      effectiveDate: new Date('2025-08-15'),
    });
    expect(result.taxCents).toBe(0);
    expect(result.scaleId).toBe('SCALE3');
    expect(result.residencyStatus).toBe('FOREIGN_RESIDENT');
  });
});
