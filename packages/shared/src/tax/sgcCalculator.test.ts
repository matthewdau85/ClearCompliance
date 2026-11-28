// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * SGC Calculator Tests
 *
 * Covers the canonical SGC implementation (SgcCalculator), including the
 * single-shortfall path that the deprecated
 * `SuperCalculator.calculateSgCharge` now delegates to, and the equivalence
 * between the two.
 *
 * Hand-verified figures:
 * - $10,000 shortfall, 90 days overdue at 10% p.a.:
 *   interest = round(1,000,000 x 0.10 x 90 / 365) = 24,658c; admin $20;
 *   total 1,026,658c.
 * - Per-employee: $100,000 salary, 12% SG, $10,000 paid, quarter
 *   1 Jul 2025 -> lodgment 28 Oct 2025 (119 days): shortfall 200,000c,
 *   interest = round(200,000 x 0.10 x 119 / 365) = 6,521c; total 208,521c.
 */

import { describe, it, expect } from 'vitest';
import {
  SgcCalculator,
  SgcCalculationError,
  calculateSgcNominalInterestCents,
} from './sgcCalculator.js';
import { SuperCalculator } from './superCalculator.js';

const CONFIG = { nominalInterestRate: 0.1, adminFeePerEmployeeCents: 2000 };

describe('SgcCalculator (canonical)', () => {
  describe('calculateFromShortfall', () => {
    it('calculates shortfall + interest + one admin fee', () => {
      const calc = new SgcCalculator(CONFIG);
      const r = calc.calculateFromShortfall({ shortfallCents: 1_000_000, daysOverdue: 90 });
      expect(r.shortfallCents).toBe(1_000_000);
      expect(r.nominalInterestCents).toBe(24_658);
      expect(r.adminFeeCents).toBe(2000);
      expect(r.totalChargeCents).toBe(1_026_658);
    });

    it('returns zero total for a zero shortfall (no admin fee)', () => {
      const calc = new SgcCalculator(CONFIG);
      const r = calc.calculateFromShortfall({ shortfallCents: 0, daysOverdue: 90 });
      expect(r.totalChargeCents).toBe(0);
      expect(r.adminFeeCents).toBe(0);
      expect(r.nominalInterestCents).toBe(0);
    });

    it('charges no interest when 0 days overdue', () => {
      const calc = new SgcCalculator(CONFIG);
      const r = calc.calculateFromShortfall({ shortfallCents: 500_000, daysOverdue: 0 });
      expect(r.nominalInterestCents).toBe(0);
      expect(r.totalChargeCents).toBe(502_000);
    });

    it('rejects negative shortfall and negative days', () => {
      const calc = new SgcCalculator(CONFIG);
      expect(() => calc.calculateFromShortfall({ shortfallCents: -1, daysOverdue: 0 })).toThrow(
        SgcCalculationError,
      );
      expect(() => calc.calculateFromShortfall({ shortfallCents: 1, daysOverdue: -1 })).toThrow(
        SgcCalculationError,
      );
    });
  });

  describe('calculate (per-employee)', () => {
    it('calculates shortfall on salary & wages with per-employee interest', () => {
      const calc = new SgcCalculator(CONFIG);
      const r = calc.calculate({
        quarterStartDate: new Date('2025-07-01'),
        lodgmentDate: new Date('2025-10-28'),
        employees: [
          {
            employeeId: 'emp-1',
            salaryAndWagesCents: 10_000_000,
            sgRate: 0.12,
            actualContributedCents: 1_000_000,
          },
        ],
      });
      expect(r.interestDays).toBe(119);
      expect(r.totalShortfallCents).toBe(200_000);
      expect(r.totalNominalInterestCents).toBe(6_521);
      expect(r.adminFeeCents).toBe(2000);
      expect(r.totalSgcCents).toBe(208_521);
      expect(r.employeesWithShortfall).toBe(1);
    });

    it('charges the admin fee only for employees with a shortfall', () => {
      const calc = new SgcCalculator(CONFIG);
      const r = calc.calculate({
        quarterStartDate: new Date('2025-07-01'),
        lodgmentDate: new Date('2025-10-28'),
        employees: [
          {
            employeeId: 'emp-paid',
            salaryAndWagesCents: 10_000_000,
            sgRate: 0.12,
            actualContributedCents: 1_200_000,
          },
          {
            employeeId: 'emp-short',
            salaryAndWagesCents: 10_000_000,
            sgRate: 0.12,
            actualContributedCents: 0,
          },
        ],
      });
      expect(r.employeesWithShortfall).toBe(1);
      expect(r.adminFeeCents).toBe(2000);
      expect(r.totalShortfallCents).toBe(1_200_000);
    });

    it('returns zero totals for no employees', () => {
      const calc = new SgcCalculator(CONFIG);
      const r = calc.calculate({
        quarterStartDate: new Date('2025-07-01'),
        lodgmentDate: new Date('2025-10-28'),
        employees: [],
      });
      expect(r.totalSgcCents).toBe(0);
    });
  });

  describe('calculateSgcNominalInterestCents (shared helper)', () => {
    it('matches the per-employee and single-shortfall interest figures', () => {
      expect(calculateSgcNominalInterestCents(1_000_000, 0.1, 90)).toBe(24_658);
      expect(calculateSgcNominalInterestCents(200_000, 0.1, 119)).toBe(6_521);
      expect(calculateSgcNominalInterestCents(0, 0.1, 90)).toBe(0);
    });
  });
});

describe('SuperCalculator.calculateSgCharge delegates to SgcCalculator', () => {
  const superCalc = new SuperCalculator({ guaranteeRate: 0.12, maxContributionBaseCents: 6_250_000 });

  it('produces identical figures to calculateFromShortfall', () => {
    const viaSuper = superCalc.calculateSgCharge({ shortfallCents: 1_000_000, daysOverdue: 90 });
    const viaSgc = new SgcCalculator(CONFIG).calculateFromShortfall({
      shortfallCents: 1_000_000,
      daysOverdue: 90,
    });
    expect(viaSuper.shortfallCents).toBe(viaSgc.shortfallCents);
    expect(viaSuper.nominalInterestCents).toBe(viaSgc.nominalInterestCents);
    expect(viaSuper.adminFeeCents).toBe(viaSgc.adminFeeCents);
    expect(viaSuper.totalChargeCents).toBe(viaSgc.totalChargeCents);
    expect(viaSuper.totalChargeCents).toBe(1_026_658);
  });

  it('returns zero total for a zero shortfall', () => {
    const r = superCalc.calculateSgCharge({ shortfallCents: 0, daysOverdue: 90 });
    expect(r.totalChargeCents).toBe(0);
  });

  it('still rejects negative inputs', () => {
    expect(() => superCalc.calculateSgCharge({ shortfallCents: -1, daysOverdue: 0 })).toThrow();
    expect(() => superCalc.calculateSgCharge({ shortfallCents: 1, daysOverdue: -1 })).toThrow();
    expect(() =>
      superCalc.calculateSgCharge({ shortfallCents: 1, daysOverdue: 0, salarySacrificeCents: -1 }),
    ).toThrow();
  });
});
