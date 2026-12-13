// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { SgcCalculator, SgcCalculationError } from './sgcCalculator.js';

const config = {
  nominalInterestRate: 0.1, // 10% p.a.
  adminFeePerEmployeeCents: 2000, // $20
};

describe('SgcCalculator', () => {
  const calc = new SgcCalculator(config);

  it('should return zero for no employees', () => {
    const result = calc.calculate({
      quarterStartDate: new Date('2025-10-01'),
      lodgmentDate: new Date('2026-02-28'),
      employees: [],
    });
    expect(result.totalSgcCents).toBe(0);
    expect(result.employeesWithShortfall).toBe(0);
  });

  it('should return zero when all employees fully contributed', () => {
    const result = calc.calculate({
      quarterStartDate: new Date('2025-10-01'),
      lodgmentDate: new Date('2026-02-28'),
      employees: [
        {
          employeeId: 'emp-1',
          salaryAndWagesCents: 2000000, // $20,000
          sgRate: 0.115, // 11.5%
          actualContributedCents: 230000, // $2,300
        },
      ],
    });
    expect(result.totalShortfallCents).toBe(0);
    expect(result.totalSgcCents).toBe(0);
    expect(result.employeesWithShortfall).toBe(0);
  });

  it('should calculate SGC for shortfall employee', () => {
    // Employee paid $0 super on $20,000 salary @ 11.5%
    // Shortfall = $2,300
    // Days from 1 Oct to 28 Feb = 150 days
    // Nominal interest = 230,000 × (0.10/365) × 150 = 9,452 cents
    // Admin fee = $20
    // Total SGC = 230,000 + 9,521 + 2,000 = 241,521
    const result = calc.calculate({
      quarterStartDate: new Date('2025-10-01'),
      lodgmentDate: new Date('2026-02-28'),
      employees: [
        {
          employeeId: 'emp-1',
          salaryAndWagesCents: 2000000,
          sgRate: 0.115,
          actualContributedCents: 0,
        },
      ],
    });
    expect(result.totalShortfallCents).toBe(230000);
    expect(result.interestDays).toBe(150);
    expect(result.totalNominalInterestCents).toBeGreaterThan(9000);
    expect(result.totalNominalInterestCents).toBeLessThan(10000);
    expect(result.adminFeeCents).toBe(2000);
    expect(result.totalSgcCents).toBe(
      result.totalShortfallCents + result.totalNominalInterestCents + result.adminFeeCents,
    );
    expect(result.employeesWithShortfall).toBe(1);
  });

  it('should handle multiple employees with mixed shortfalls', () => {
    const result = calc.calculate({
      quarterStartDate: new Date('2025-10-01'),
      lodgmentDate: new Date('2026-01-28'),
      employees: [
        {
          employeeId: 'emp-1',
          salaryAndWagesCents: 2000000,
          sgRate: 0.115,
          actualContributedCents: 230000, // fully paid
        },
        {
          employeeId: 'emp-2',
          salaryAndWagesCents: 1500000,
          sgRate: 0.115,
          actualContributedCents: 0, // zero paid
        },
        {
          employeeId: 'emp-3',
          salaryAndWagesCents: 1000000,
          sgRate: 0.115,
          actualContributedCents: 50000, // partial
        },
      ],
    });
    // emp-1: no shortfall
    // emp-2: shortfall = 172,500
    // emp-3: required = 115,000, actual = 50,000, shortfall = 65,000
    expect(result.employeesWithShortfall).toBe(2);
    expect(result.totalShortfallCents).toBe(172500 + 65000);
    expect(result.adminFeeCents).toBe(4000); // 2 × $20
  });

  it('should handle partial shortfall correctly', () => {
    const result = calc.calculate({
      quarterStartDate: new Date('2026-01-01'),
      lodgmentDate: new Date('2026-02-28'),
      employees: [
        {
          employeeId: 'emp-1',
          salaryAndWagesCents: 1000000,
          sgRate: 0.12, // 12%
          actualContributedCents: 100000, // $1,000 vs required $1,200
        },
      ],
    });
    expect(result.totalShortfallCents).toBe(20000); // $200 shortfall
    expect(result.employeesWithShortfall).toBe(1);
    expect(result.interestDays).toBe(58); // Jan 1 to Feb 28
  });

  it('should throw for negative salary', () => {
    expect(() =>
      calc.calculate({
        quarterStartDate: new Date('2025-10-01'),
        lodgmentDate: new Date('2026-01-28'),
        employees: [
          {
            employeeId: 'emp-1',
            salaryAndWagesCents: -100,
            sgRate: 0.115,
            actualContributedCents: 0,
          },
        ],
      }),
    ).toThrow(SgcCalculationError);
  });

  it('should include per-employee breakdown', () => {
    const result = calc.calculate({
      quarterStartDate: new Date('2025-10-01'),
      lodgmentDate: new Date('2026-01-28'),
      employees: [
        {
          employeeId: 'emp-1',
          salaryAndWagesCents: 2000000,
          sgRate: 0.115,
          actualContributedCents: 100000,
        },
      ],
    });
    expect(result.employeeBreakdown).toHaveLength(1);
    expect(result.employeeBreakdown[0].employeeId).toBe('emp-1');
    expect(result.employeeBreakdown[0].requiredCents).toBe(230000);
    expect(result.employeeBreakdown[0].actualCents).toBe(100000);
    expect(result.employeeBreakdown[0].shortfallCents).toBe(130000);
    expect(result.employeeBreakdown[0].nominalInterestCents).toBeGreaterThan(0);
  });
});

describe('SgcCalculator old-regime guard (Payday Super)', () => {
  const guardCalc = new SgcCalculator({
    nominalInterestRate: 0.1,
    adminFeePerEmployeeCents: 2000,
  });

  it('refuses quarters starting on or after 1 July 2026', () => {
    expect(() =>
      guardCalc.calculate({
        quarterStartDate: new Date('2026-07-01'),
        lodgmentDate: new Date('2026-10-28'),
        employees: [
          {
            employeeId: 'emp-1',
            salaryAndWagesCents: 2000000,
            sgRate: 0.12,
            actualContributedCents: 0,
          },
        ],
      }),
    ).toThrow('Old-regime SGC applies only to quarters starting before 1 July 2026');
  });

  it('still calculates the last old-regime quarter (Q4 2025-26)', () => {
    const result = guardCalc.calculate({
      quarterStartDate: new Date('2026-04-01'),
      lodgmentDate: new Date('2026-07-28'),
      employees: [
        {
          employeeId: 'emp-1',
          salaryAndWagesCents: 2000000,
          sgRate: 0.12,
          actualContributedCents: 100000,
        },
      ],
    });
    expect(result.totalSgcCents).toBeGreaterThan(0);
  });
});
