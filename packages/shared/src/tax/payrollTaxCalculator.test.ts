import { describe, it, expect } from 'vitest';
import {
  PayrollTaxCalculator,
  PayrollTaxCalculationError,
  type PayrollTaxConfig,
  type PayrollTaxJurisdiction,
} from './payrollTaxCalculator.js';

const testConfig: PayrollTaxConfig = {
  jurisdictions: [
    { jurisdiction: 'NSW', rate: 0.0545, thresholdCents: 120_000_000, effectiveFrom: '2025-07-01' }, // flat threshold
    {
      jurisdiction: 'VIC',
      rate: 0.0485,
      thresholdCents: 90_000_000,
      mentalHealthSurcharge: [
        { minPayrollCents: 1_000_000_000, rate: 0.005 },
        { minPayrollCents: 10_000_000_000, rate: 0.01 },
      ],
      effectiveFrom: '2025-07-01',
    },
    { jurisdiction: 'QLD', rate: 0.0475, thresholdCents: 130_000_000, effectiveFrom: '2025-07-01' },
    {
      jurisdiction: 'WA',
      rate: 0.055,
      thresholdCents: 100_000_000,
      diminishingCeilingCents: 750_000_000,
      effectiveFrom: '2025-07-01',
    },
    { jurisdiction: 'SA', rate: 0.0495, thresholdCents: 150_000_000, effectiveFrom: '2025-07-01' },
    { jurisdiction: 'TAS', rate: 0.04, thresholdCents: 125_000_000, effectiveFrom: '2025-07-01' },
    { jurisdiction: 'ACT', rate: 0.0685, thresholdCents: 200_000_000, effectiveFrom: '2025-07-01' },
    { jurisdiction: 'NT', rate: 0.055, thresholdCents: 150_000_000, effectiveFrom: '2025-07-01' },
  ],
};

describe('PayrollTaxCalculator', () => {
  const calc = new PayrollTaxCalculator(testConfig);

  // ---------------------------------------------------------------------------
  // NSW: $2M payroll
  // ---------------------------------------------------------------------------
  describe('NSW calculation', () => {
    it('calculates payroll tax for $2M payroll in NSW', () => {
      // $2,000,000 = 200_000_000 cents, threshold = 120_000_000 cents
      // taxable = 200_000_000 - 120_000_000 = 80_000_000
      // tax = round(80_000_000 * 0.0545) = round(4_360_000) = 4_360_000
      const result = calc.calculate({
        annualPayrollCents: 200_000_000,
        jurisdiction: 'NSW',
      });

      expect(result.annualPayrollCents).toBe(200_000_000);
      expect(result.jurisdiction).toBe('NSW');
      expect(result.thresholdCents).toBe(120_000_000);
      expect(result.taxablePayrollCents).toBe(80_000_000);
      expect(result.payrollTaxCents).toBe(Math.round(80_000_000 * 0.0545));
      expect(result.mentalHealthSurchargeCents).toBe(0);
      expect(result.totalPayrollTaxCents).toBe(result.payrollTaxCents);
      expect(result.rate).toBe(0.0545);
    });
  });

  // ---------------------------------------------------------------------------
  // VIC: $1.5M payroll (base tax only, below surcharge threshold)
  // ---------------------------------------------------------------------------
  describe('VIC base calculation', () => {
    it('calculates payroll tax for $1.5M payroll in VIC (no surcharge)', () => {
      // $1,500,000 = 150_000_000 cents, threshold = 90_000_000 cents
      // taxable = 150_000_000 - 90_000_000 = 60_000_000
      // tax = round(60_000_000 * 0.0485) = round(2_910_000) = 2_910_000
      // surcharge = 0 (payroll < 1B cents)
      const result = calc.calculate({
        annualPayrollCents: 150_000_000,
        jurisdiction: 'VIC',
      });

      expect(result.annualPayrollCents).toBe(150_000_000);
      expect(result.jurisdiction).toBe('VIC');
      expect(result.thresholdCents).toBe(90_000_000);
      expect(result.taxablePayrollCents).toBe(60_000_000);
      expect(result.payrollTaxCents).toBe(Math.round(60_000_000 * 0.0485));
      expect(result.mentalHealthSurchargeCents).toBe(0);
      expect(result.totalPayrollTaxCents).toBe(result.payrollTaxCents);
      expect(result.rate).toBe(0.0485);
    });
  });

  // ---------------------------------------------------------------------------
  // VIC mental health surcharge tier 1: $10M payroll
  // ---------------------------------------------------------------------------
  describe('VIC mental health surcharge tier 1', () => {
    it('applies 0.5% surcharge for $10M payroll in VIC', () => {
      // $10,000,000 = 1_000_000_000 cents (hits tier 1: minPayrollCents 1B)
      // taxable = 1_000_000_000 - 90_000_000 = 910_000_000
      // base tax = round(910_000_000 * 0.0485) = round(44_135_000) = 44_135_000
      // surcharge = round(1_000_000_000 * 0.005) = 5_000_000
      // total = 44_135_000 + 5_000_000 = 49_135_000
      const result = calc.calculate({
        annualPayrollCents: 1_000_000_000,
        jurisdiction: 'VIC',
      });

      expect(result.taxablePayrollCents).toBe(910_000_000);
      expect(result.payrollTaxCents).toBe(Math.round(910_000_000 * 0.0485));
      expect(result.mentalHealthSurchargeCents).toBe(Math.round(1_000_000_000 * 0.005));
      expect(result.totalPayrollTaxCents).toBe(
        result.payrollTaxCents + result.mentalHealthSurchargeCents,
      );
    });
  });

  // ---------------------------------------------------------------------------
  // VIC mental health surcharge tier 2: $100B payroll
  // ---------------------------------------------------------------------------
  describe('VIC mental health surcharge tier 2', () => {
    it('applies 1% surcharge for $100B payroll in VIC', () => {
      // $100,000,000,000 = 10_000_000_000_000 cents
      // This exceeds both tier thresholds; highest applicable = tier 2 (10B cents min, rate 0.01)
      const payrollCents = 10_000_000_000_000;
      const result = calc.calculate({
        annualPayrollCents: payrollCents,
        jurisdiction: 'VIC',
      });

      const expectedTaxable = payrollCents - 90_000_000;
      const expectedBase = Math.round(expectedTaxable * 0.0485);
      const expectedSurcharge = Math.round(payrollCents * 0.01);

      expect(result.taxablePayrollCents).toBe(expectedTaxable);
      expect(result.payrollTaxCents).toBe(expectedBase);
      expect(result.mentalHealthSurchargeCents).toBe(expectedSurcharge);
      expect(result.totalPayrollTaxCents).toBe(expectedBase + expectedSurcharge);
    });
  });

  // ---------------------------------------------------------------------------
  // Below threshold = zero tax
  // ---------------------------------------------------------------------------
  describe('below threshold', () => {
    it('returns zero tax when payroll is below NSW threshold', () => {
      const result = calc.calculate({
        annualPayrollCents: 100_000_000, // $1M, threshold $1.2M
        jurisdiction: 'NSW',
      });

      expect(result.taxablePayrollCents).toBe(0);
      expect(result.payrollTaxCents).toBe(0);
      expect(result.mentalHealthSurchargeCents).toBe(0);
      expect(result.totalPayrollTaxCents).toBe(0);
    });

    it('returns zero tax when payroll is below VIC threshold', () => {
      const result = calc.calculate({
        annualPayrollCents: 50_000_000, // $500K, threshold $900K
        jurisdiction: 'VIC',
      });

      expect(result.taxablePayrollCents).toBe(0);
      expect(result.payrollTaxCents).toBe(0);
      expect(result.mentalHealthSurchargeCents).toBe(0);
      expect(result.totalPayrollTaxCents).toBe(0);
    });

    it('returns zero tax when payroll is at exact threshold', () => {
      const result = calc.calculate({
        annualPayrollCents: 120_000_000, // exactly at NSW threshold
        jurisdiction: 'NSW',
      });

      expect(result.taxablePayrollCents).toBe(0);
      expect(result.payrollTaxCents).toBe(0);
      expect(result.totalPayrollTaxCents).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // Zero payroll = zero tax
  // ---------------------------------------------------------------------------
  describe('zero payroll', () => {
    it('returns zero tax for zero payroll in NSW', () => {
      const result = calc.calculate({
        annualPayrollCents: 0,
        jurisdiction: 'NSW',
      });

      expect(result.annualPayrollCents).toBe(0);
      expect(result.thresholdCents).toBe(120_000_000);
      expect(result.taxablePayrollCents).toBe(0);
      expect(result.payrollTaxCents).toBe(0);
      expect(result.mentalHealthSurchargeCents).toBe(0);
      expect(result.totalPayrollTaxCents).toBe(0);
      expect(result.rate).toBe(0.0545);
    });

    it('returns zero tax for zero payroll in VIC', () => {
      const result = calc.calculate({
        annualPayrollCents: 0,
        jurisdiction: 'VIC',
      });

      expect(result.annualPayrollCents).toBe(0);
      expect(result.mentalHealthSurchargeCents).toBe(0);
      expect(result.totalPayrollTaxCents).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // Negative payroll throws
  // ---------------------------------------------------------------------------
  describe('negative payroll', () => {
    it('throws PayrollTaxCalculationError for negative payroll', () => {
      expect(() => calc.calculate({ annualPayrollCents: -1, jurisdiction: 'NSW' })).toThrow(
        PayrollTaxCalculationError,
      );
    });

    it('throws with descriptive message', () => {
      expect(() => calc.calculate({ annualPayrollCents: -500_000, jurisdiction: 'VIC' })).toThrow(
        'Annual payroll cannot be negative',
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Unknown jurisdiction throws
  // ---------------------------------------------------------------------------
  describe('unknown jurisdiction', () => {
    it('throws PayrollTaxCalculationError for unknown jurisdiction', () => {
      expect(() =>
        calc.calculate({
          annualPayrollCents: 100_000_000,
          jurisdiction: 'NZ' as PayrollTaxJurisdiction,
        }),
      ).toThrow(PayrollTaxCalculationError);
    });

    it('throws with message containing the unknown jurisdiction name', () => {
      expect(() =>
        calc.calculate({
          annualPayrollCents: 100_000_000,
          jurisdiction: 'XX' as PayrollTaxJurisdiction,
        }),
      ).toThrow('No configuration found for jurisdiction: XX');
    });
  });

  // ---------------------------------------------------------------------------
  // All 8 jurisdictions produce correct results
  // ---------------------------------------------------------------------------
  describe('all 8 jurisdictions (flat threshold)', () => {
    // Flat-threshold jurisdictions: deduction = full threshold
    const flatCases: Array<{
      jurisdiction: PayrollTaxJurisdiction;
      rate: number;
      thresholdCents: number;
    }> = [
      { jurisdiction: 'NSW', rate: 0.0545, thresholdCents: 120_000_000 },
      { jurisdiction: 'VIC', rate: 0.0485, thresholdCents: 90_000_000 },
      { jurisdiction: 'QLD', rate: 0.0475, thresholdCents: 130_000_000 },
      { jurisdiction: 'SA', rate: 0.0495, thresholdCents: 150_000_000 },
      { jurisdiction: 'TAS', rate: 0.04, thresholdCents: 125_000_000 },
      { jurisdiction: 'ACT', rate: 0.0685, thresholdCents: 200_000_000 },
      { jurisdiction: 'NT', rate: 0.055, thresholdCents: 150_000_000 },
    ];

    // Use a payroll of $3M (300_000_000 cents), above all thresholds
    const payrollCents = 300_000_000;

    it.each(flatCases)(
      'calculates correct base payroll tax for $jurisdiction',
      ({ jurisdiction, rate, thresholdCents }) => {
        const result = calc.calculate({
          annualPayrollCents: payrollCents,
          jurisdiction,
        });

        const expectedTaxable = payrollCents - thresholdCents;
        const expectedTax = Math.round(expectedTaxable * rate);

        expect(result.jurisdiction).toBe(jurisdiction);
        expect(result.thresholdCents).toBe(thresholdCents);
        expect(result.taxablePayrollCents).toBe(expectedTaxable);
        expect(result.payrollTaxCents).toBe(expectedTax);
        expect(result.rate).toBe(rate);
      },
    );

    it('calculates correct diminishing-threshold tax for WA at $3M', () => {
      const result = calc.calculate({
        annualPayrollCents: payrollCents,
        jurisdiction: 'WA',
      });

      // WA: threshold $1M, ceiling $7.5M, payroll $3M
      // range = 750M - 100M = 650M
      // excess = 300M - 100M = 200M
      // deduction = round(100M * (1 - 200M/650M))
      const range = 750_000_000 - 100_000_000;
      const excess = 300_000_000 - 100_000_000;
      const deduction = Math.round(100_000_000 * (1 - excess / range));
      const expectedTaxable = 300_000_000 - deduction;
      const expectedTax = Math.round(expectedTaxable * 0.055);

      expect(result.jurisdiction).toBe('WA');
      expect(result.thresholdCents).toBe(100_000_000);
      expect(result.taxablePayrollCents).toBe(expectedTaxable);
      expect(result.payrollTaxCents).toBe(expectedTax);
      expect(result.rate).toBe(0.055);
    });
  });

  // ---------------------------------------------------------------------------
  // getJurisdictions
  // ---------------------------------------------------------------------------
  describe('getJurisdictions', () => {
    it('returns all 8 jurisdictions', () => {
      const jurisdictions = calc.getJurisdictions();
      expect(jurisdictions).toHaveLength(8);
      expect(jurisdictions).toEqual(
        expect.arrayContaining(['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT']),
      );
    });
  });

  // ---------------------------------------------------------------------------
  // getRate
  // ---------------------------------------------------------------------------
  describe('getRate', () => {
    it('returns correct rate for NSW', () => {
      expect(calc.getRate('NSW')).toBe(0.0545);
    });

    it('returns correct rate for VIC', () => {
      expect(calc.getRate('VIC')).toBe(0.0485);
    });

    it('returns correct rate for QLD', () => {
      expect(calc.getRate('QLD')).toBe(0.0475);
    });

    it('returns correct rate for WA', () => {
      expect(calc.getRate('WA')).toBe(0.055);
    });

    it('returns correct rate for SA', () => {
      expect(calc.getRate('SA')).toBe(0.0495);
    });

    it('returns correct rate for TAS', () => {
      expect(calc.getRate('TAS')).toBe(0.04);
    });

    it('returns correct rate for ACT', () => {
      expect(calc.getRate('ACT')).toBe(0.0685);
    });

    it('returns correct rate for NT', () => {
      expect(calc.getRate('NT')).toBe(0.055);
    });

    it('returns undefined for unknown jurisdiction', () => {
      expect(calc.getRate('NZ')).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // getThreshold
  // ---------------------------------------------------------------------------
  describe('getThreshold', () => {
    it('returns correct threshold for NSW', () => {
      expect(calc.getThreshold('NSW')).toBe(120_000_000);
    });

    it('returns correct threshold for VIC', () => {
      expect(calc.getThreshold('VIC')).toBe(90_000_000);
    });

    it('returns correct threshold for QLD', () => {
      expect(calc.getThreshold('QLD')).toBe(130_000_000);
    });

    it('returns correct threshold for WA', () => {
      expect(calc.getThreshold('WA')).toBe(100_000_000);
    });

    it('returns correct threshold for SA', () => {
      expect(calc.getThreshold('SA')).toBe(150_000_000);
    });

    it('returns correct threshold for TAS', () => {
      expect(calc.getThreshold('TAS')).toBe(125_000_000);
    });

    it('returns correct threshold for ACT', () => {
      expect(calc.getThreshold('ACT')).toBe(200_000_000);
    });

    it('returns correct threshold for NT', () => {
      expect(calc.getThreshold('NT')).toBe(150_000_000);
    });

    it('returns undefined for unknown jurisdiction', () => {
      expect(calc.getThreshold('NZ')).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // VIC surcharge edge: payroll between tier 1 and tier 2
  // ---------------------------------------------------------------------------
  describe('VIC surcharge between tiers', () => {
    it('applies tier 1 surcharge when payroll is between tier 1 and tier 2', () => {
      // $50M = 5_000_000_000 cents (above 1B tier 1, below 10B tier 2)
      const payrollCents = 5_000_000_000;
      const result = calc.calculate({
        annualPayrollCents: payrollCents,
        jurisdiction: 'VIC',
      });

      const expectedTaxable = payrollCents - 90_000_000;
      const expectedBase = Math.round(expectedTaxable * 0.0485);
      const expectedSurcharge = Math.round(payrollCents * 0.005);

      expect(result.payrollTaxCents).toBe(expectedBase);
      expect(result.mentalHealthSurchargeCents).toBe(expectedSurcharge);
      expect(result.totalPayrollTaxCents).toBe(expectedBase + expectedSurcharge);
    });
  });

  // ---------------------------------------------------------------------------
  // VIC surcharge edge: payroll below surcharge tier 1
  // ---------------------------------------------------------------------------
  describe('VIC surcharge below all tiers', () => {
    it('applies no surcharge when payroll is above threshold but below surcharge tier', () => {
      // $5M = 500_000_000 cents (above 90M threshold, below 1B surcharge tier)
      const payrollCents = 500_000_000;
      const result = calc.calculate({
        annualPayrollCents: payrollCents,
        jurisdiction: 'VIC',
      });

      expect(result.mentalHealthSurchargeCents).toBe(0);
      expect(result.totalPayrollTaxCents).toBe(result.payrollTaxCents);
    });
  });

  // ---------------------------------------------------------------------------
  // Determinism
  // ---------------------------------------------------------------------------
  describe('determinism', () => {
    it('produces identical results for identical inputs across multiple calls', () => {
      const input = { annualPayrollCents: 250_000_000, jurisdiction: 'NSW' as const };
      const r1 = calc.calculate(input);
      const r2 = calc.calculate(input);
      expect(r1).toStrictEqual(r2);
    });
  });

  // ---------------------------------------------------------------------------
  // One cent above threshold
  // ---------------------------------------------------------------------------
  describe('edge case: one cent above threshold', () => {
    it('taxes one cent above NSW threshold', () => {
      const result = calc.calculate({
        annualPayrollCents: 120_000_001,
        jurisdiction: 'NSW',
      });

      expect(result.taxablePayrollCents).toBe(1);
      // round(1 * 0.0545) = round(0.0545) = 0
      expect(result.payrollTaxCents).toBe(Math.round(1 * 0.0545));
      expect(result.totalPayrollTaxCents).toBe(result.payrollTaxCents);
    });
  });

  // ---------------------------------------------------------------------------
  // WA diminishing threshold
  // ---------------------------------------------------------------------------
  describe('WA diminishing threshold', () => {
    it('applies full threshold deduction when payroll equals threshold', () => {
      const result = calc.calculate({
        annualPayrollCents: 100_000_000, // $1M = threshold
        jurisdiction: 'WA',
      });
      expect(result.taxablePayrollCents).toBe(0);
      expect(result.payrollTaxCents).toBe(0);
    });

    it('applies diminished deduction for payroll between threshold and ceiling', () => {
      // $4M payroll: between $1M threshold and $7.5M ceiling
      // range = 750M - 100M = 650M cents
      // excess = 400M - 100M = 300M cents
      // deduction = 100M * (1 - 300M/650M) = 100M * 0.538... = round(53846154)
      // taxable = 400M - 53846154 = 346_153_846
      // tax = round(346_153_846 * 0.055) = round(19038462) = 19038462
      const result = calc.calculate({
        annualPayrollCents: 400_000_000,
        jurisdiction: 'WA',
      });

      const range = 750_000_000 - 100_000_000;
      const excess = 400_000_000 - 100_000_000;
      const deduction = Math.round(100_000_000 * (1 - excess / range));
      const expectedTaxable = 400_000_000 - deduction;
      const expectedTax = Math.round(expectedTaxable * 0.055);

      expect(result.taxablePayrollCents).toBe(expectedTaxable);
      expect(result.payrollTaxCents).toBe(expectedTax);
    });

    it('applies zero deduction when payroll reaches ceiling', () => {
      // $7.5M = ceiling: no deduction, full payroll taxed
      const result = calc.calculate({
        annualPayrollCents: 750_000_000,
        jurisdiction: 'WA',
      });

      expect(result.taxablePayrollCents).toBe(750_000_000);
      expect(result.payrollTaxCents).toBe(Math.round(750_000_000 * 0.055));
    });

    it('applies zero deduction when payroll exceeds ceiling', () => {
      // $10M > $7.5M ceiling
      const result = calc.calculate({
        annualPayrollCents: 1_000_000_000,
        jurisdiction: 'WA',
      });

      expect(result.taxablePayrollCents).toBe(1_000_000_000);
      expect(result.payrollTaxCents).toBe(Math.round(1_000_000_000 * 0.055));
    });

    it('produces higher tax than flat-threshold model for mid-range payrolls', () => {
      // With diminishing threshold, a $3M payroll should pay more tax
      // than it would with a flat $1M deduction
      const result = calc.calculate({
        annualPayrollCents: 300_000_000,
        jurisdiction: 'WA',
      });

      // Flat model: taxable = 300M - 100M = 200M, tax = round(200M * 0.055) = 11,000,000
      const flatTax = Math.round(200_000_000 * 0.055);
      expect(result.payrollTaxCents).toBeGreaterThan(flatTax);
    });
  });

  // ---------------------------------------------------------------------------
  // Non-VIC jurisdictions have zero surcharge
  // ---------------------------------------------------------------------------
  describe('non-VIC jurisdictions have zero mental health surcharge', () => {
    const nonVicJurisdictions: PayrollTaxJurisdiction[] = [
      'NSW',
      'QLD',
      'WA',
      'SA',
      'TAS',
      'ACT',
      'NT',
    ];

    it.each(nonVicJurisdictions)(
      '%s has zero mental health surcharge even with large payroll',
      (jurisdiction) => {
        const result = calc.calculate({
          annualPayrollCents: 50_000_000_000, // $500M
          jurisdiction,
        });

        expect(result.mentalHealthSurchargeCents).toBe(0);
      },
    );
  });
});
