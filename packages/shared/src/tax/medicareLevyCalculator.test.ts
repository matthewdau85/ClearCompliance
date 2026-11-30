// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Medicare Levy Calculator Tests — singles, families, SAPTO, surcharge.
 *
 * Config mirrors the au-2025 plugin (enacted 2025-26 figures):
 *   single $28,011 / $35,013; family $47,238 / $59,047 (+$4,338 / +$5,423
 *   per child); SAPTO single $44,268 / $55,335, family $61,623 / $77,028;
 *   MLS single tiers $101,001 / $118,001 / $158,001, family $202,001 /
 *   $236,001 / $316,001 (+$1,500 per child after the first).
 *
 * Hand-verified figures are in the comments. Family levy mechanics
 * (Medicare Levy Act 1986 s 8): the shade-in is tested on COMBINED family
 * income, then apportioned by income share.
 */

import { describe, it, expect } from 'vitest';
import {
  MedicareLevyCalculator,
  MedicareLevyCalculationError,
  type MedicareLevyConfig,
} from './medicareLevyCalculator.js';

const CONFIG: MedicareLevyConfig = {
  standardRate: 0.02,
  halfRate: 0.01,
  lowIncomeThresholdCents: 2801100,
  upperShadeInThresholdCents: 3501300,
  shadeInRate: 0.1,
  surchargeThresholds: [
    { minAnnualCents: 10100100, rate: 0.01 },
    { minAnnualCents: 11800100, rate: 0.0125 },
    { minAnnualCents: 15800100, rate: 0.015 },
  ],
  familyLowIncomeThresholdCents: 4723800,
  familyUpperShadeInThresholdCents: 5904700,
  familyLowIncomePerChildCents: 433800,
  familyUpperPerChildCents: 542300,
  saptoSingleLowIncomeThresholdCents: 4426800,
  saptoSingleUpperThresholdCents: 5533500,
  saptoFamilyLowIncomeThresholdCents: 6162300,
  saptoFamilyUpperThresholdCents: 7702800,
  surchargeThresholdsFamily: [
    { minAnnualCents: 20200100, rate: 0.01 },
    { minAnnualCents: 23600100, rate: 0.0125 },
    { minAnnualCents: 31600100, rate: 0.015 },
  ],
  surchargeFamilyPerChildAfterFirstCents: 150000,
  effectiveFrom: '2025-07-01',
};

const calc = new MedicareLevyCalculator(CONFIG);

describe('MedicareLevyCalculator — singles (regression)', () => {
  it('$28,011 → $0 levy (at threshold)', () => {
    expect(calc.calculate({ annualIncomeCents: 2801100, category: 'full' }).levyCents).toBe(0);
  });

  it('$30,000 → shade-in $198.90', () => {
    // Excess $30,000 - $28,011 = $1,989 x 10% = $198.90
    const r = calc.calculate({ annualIncomeCents: 3000000, category: 'full' });
    expect(r.levyCents).toBe(19890);
    expect(r.shadeInApplied).toBe(true);
  });

  it('$35,013 → shade-in $700.20 at upper boundary', () => {
    const r = calc.calculate({ annualIncomeCents: 3501300, category: 'full' });
    expect(r.levyCents).toBe(70020);
  });

  it('$50,000 → full 2% = $1,000', () => {
    expect(calc.calculate({ annualIncomeCents: 5000000, category: 'full' }).levyCents).toBe(100000);
  });

  it('half rate halves the thresholds ($16,000 → $199.45)', () => {
    // Lower $14,005.50, upper $17,506.50; excess $1,994.50 x 10% = $199.45
    const r = calc.calculate({ annualIncomeCents: 1600000, category: 'half' });
    expect(r.levyCents).toBe(19945);
    expect(r.lowerThresholdCents).toBe(1400550);
  });

  it('exempt category → $0', () => {
    expect(calc.calculate({ annualIncomeCents: 5000000, category: 'exempt' }).totalCents).toBe(0);
  });
});

describe('MedicareLevyCalculator — families', () => {
  it('family income $47,238 (no children) → $0 levy', () => {
    const r = calc.calculate({
      annualIncomeCents: 3000000,
      category: 'full',
      household: 'family',
      familyIncomeCents: 4723800,
    });
    expect(r.levyCents).toBe(0);
    expect(r.lowerThresholdCents).toBe(4723800);
  });

  it('family income $50,000, individual $30,000 → $165.72 (apportioned shade-in)', () => {
    // Family levy = 10% x ($50,000 - $47,238) = $276.20; share 30/50 = $165.72
    const r = calc.calculate({
      annualIncomeCents: 3000000,
      category: 'full',
      household: 'family',
      familyIncomeCents: 5000000,
    });
    expect(r.levyCents).toBe(16572);
    expect(r.shadeInApplied).toBe(true);
  });

  it('family with 2 children: lower threshold $55,914 → $0 at that income', () => {
    // Lower = $47,238 + 2 x $4,338 = $55,914
    const r = calc.calculate({
      annualIncomeCents: 5591400,
      category: 'full',
      household: 'family',
      dependants: 2,
      familyIncomeCents: 5591400,
    });
    expect(r.levyCents).toBe(0);
    expect(r.lowerThresholdCents).toBe(5591400);
    expect(r.upperThresholdCents).toBe(6989300); // $59,047 + 2 x $5,423
  });

  it('single parent, 2 children, family income $60,000 → $408.60', () => {
    // Excess $60,000 - $55,914 = $4,086 x 10% = $408.60; share is 100%
    const r = calc.calculate({
      annualIncomeCents: 6000000,
      category: 'full',
      household: 'family',
      dependants: 2,
      familyIncomeCents: 6000000,
    });
    expect(r.levyCents).toBe(40860);
  });

  it('family income $100,000, individual $60,000 → $1,200 (full 2% apportioned)', () => {
    // Family levy 2% x $100,000 = $2,000; share 60% = $1,200
    const r = calc.calculate({
      annualIncomeCents: 6000000,
      category: 'full',
      household: 'family',
      familyIncomeCents: 10000000,
    });
    expect(r.levyCents).toBe(120000);
  });

  it('defaults family income to the individual income when omitted', () => {
    const r = calc.calculate({
      annualIncomeCents: 4000000,
      category: 'full',
      household: 'family',
    });
    expect(r.familyIncomeCents).toBe(4000000);
    expect(r.levyCents).toBe(0); // $40,000 < $47,238 family lower threshold
  });
});

describe('MedicareLevyCalculator — SAPTO', () => {
  it('SAPTO single $44,268 → $0', () => {
    const r = calc.calculate({
      annualIncomeCents: 4426800,
      category: 'full',
      saptoEligible: true,
    });
    expect(r.levyCents).toBe(0);
    expect(r.lowerThresholdCents).toBe(4426800);
  });

  it('SAPTO single $50,000 → shade-in $573.20', () => {
    // Excess $50,000 - $44,268 = $5,732 x 10% = $573.20
    const r = calc.calculate({
      annualIncomeCents: 5000000,
      category: 'full',
      saptoEligible: true,
    });
    expect(r.levyCents).toBe(57320);
  });

  it('SAPTO family $61,623 → $0', () => {
    const r = calc.calculate({
      annualIncomeCents: 3000000,
      category: 'full',
      household: 'family',
      saptoEligible: true,
      familyIncomeCents: 6162300,
    });
    expect(r.levyCents).toBe(0);
    expect(r.lowerThresholdCents).toBe(6162300);
  });
});

describe('MedicareLevyCalculator — surcharge', () => {
  it('single $110,000 without PHI → 1% = $1,100', () => {
    const r = calc.calculate({
      annualIncomeCents: 11000000,
      category: 'full',
      hasPrivateHealthInsurance: false,
    });
    expect(r.surchargeRate).toBe(0.01);
    expect(r.surchargeCents).toBe(110000);
  });

  it('single $100,000 without PHI → no surcharge (below $101,001 tier)', () => {
    const r = calc.calculate({
      annualIncomeCents: 10000000,
      category: 'full',
      hasPrivateHealthInsurance: false,
    });
    expect(r.surchargeRate).toBe(0);
    expect(r.surchargeCents).toBe(0);
  });

  it('single $110,000 with PHI → no surcharge', () => {
    const r = calc.calculate({
      annualIncomeCents: 11000000,
      category: 'full',
      hasPrivateHealthInsurance: true,
    });
    expect(r.surchargeCents).toBe(0);
  });

  it('family $210,000 combined, individual $120,000 → Tier 1, 1% of own income', () => {
    const r = calc.calculate({
      annualIncomeCents: 12000000,
      category: 'full',
      household: 'family',
      familyIncomeCents: 21000000,
      hasPrivateHealthInsurance: false,
    });
    expect(r.surchargeRate).toBe(0.01);
    expect(r.surchargeCents).toBe(120000);
  });

  it('family $240,000 combined, individual $150,000 → Tier 2, 1.25%', () => {
    const r = calc.calculate({
      annualIncomeCents: 15000000,
      category: 'full',
      household: 'family',
      familyIncomeCents: 24000000,
      hasPrivateHealthInsurance: false,
    });
    expect(r.surchargeRate).toBe(0.0125);
    expect(r.surchargeCents).toBe(187500);
  });

  it('family $205,000 with 3 dependants → no surcharge (tiers lifted $3,000)', () => {
    // Tier 1 starts at $202,001 + 2 x $1,500 = $205,001 > $205,000
    const r = calc.calculate({
      annualIncomeCents: 12000000,
      category: 'full',
      household: 'family',
      dependants: 3,
      familyIncomeCents: 20500000,
      hasPrivateHealthInsurance: false,
    });
    expect(r.surchargeRate).toBe(0);
    expect(r.surchargeCents).toBe(0);
  });
});

describe('MedicareLevyCalculator — validation', () => {
  it('rejects negative income', () => {
    expect(() => calc.calculate({ annualIncomeCents: -1, category: 'full' })).toThrow(
      MedicareLevyCalculationError,
    );
  });

  it('rejects negative or fractional dependants', () => {
    expect(() =>
      calc.calculate({ annualIncomeCents: 100, category: 'full', household: 'family', dependants: -1 }),
    ).toThrow(MedicareLevyCalculationError);
  });

  it('rejects individual income above combined family income', () => {
    expect(() =>
      calc.calculate({
        annualIncomeCents: 6000000,
        category: 'full',
        household: 'family',
        familyIncomeCents: 5000000,
      }),
    ).toThrow(MedicareLevyCalculationError);
  });
});
