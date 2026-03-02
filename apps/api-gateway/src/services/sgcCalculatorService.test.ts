// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { SgcCalculatorService } from './sgcCalculatorService.js';

describe('SgcCalculatorService', () => {
  const service = new SgcCalculatorService();

  // Explicit rates to avoid plugin dependency
  const NOMINAL_RATE = 0.1; // 10% p.a.
  const ADMIN_FEE_CENTS = 2000; // $20 per employee

  describe('calculateSgc', () => {
    it('should calculate SGC with all three components', () => {
      const result = service.calculateSgc({
        shortfallCents: 500000, // $5,000
        employeeCount: 3,
        dueDate: new Date('2025-10-28'),
        paymentDate: new Date('2025-12-28'),
        nominalInterestRate: NOMINAL_RATE,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.shortfallCents).toBe(500000);
      expect(result.employeeCount).toBe(3);
      expect(result.adminFeeCents).toBe(6000); // 3 * $20
      expect(result.interestCents).toBeGreaterThan(0);
      expect(result.totalSgcCents).toBe(
        result.shortfallCents + result.interestCents + result.adminFeeCents,
      );
    });

    it('should calculate interest based on days late', () => {
      // 61 days * $5,000 * 10%/365
      const result = service.calculateSgc({
        shortfallCents: 500000,
        employeeCount: 1,
        dueDate: new Date('2025-10-28'),
        paymentDate: new Date('2025-12-28'),
        nominalInterestRate: NOMINAL_RATE,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.interestDays).toBe(61);
      const expectedInterest = Math.round(500000 * (0.1 / 365) * 61);
      expect(result.interestCents).toBe(expectedInterest);
    });

    it('should return zero interest when paid on or before due date', () => {
      const result = service.calculateSgc({
        shortfallCents: 500000,
        employeeCount: 1,
        dueDate: new Date('2025-10-28'),
        paymentDate: new Date('2025-10-28'),
        nominalInterestRate: NOMINAL_RATE,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.interestCents).toBe(0);
      expect(result.interestDays).toBe(0);
      // Still has shortfall + admin fee
      expect(result.totalSgcCents).toBe(500000 + 2000);
    });

    it('should calculate admin fee per employee', () => {
      const result = service.calculateSgc({
        shortfallCents: 100000,
        employeeCount: 10,
        dueDate: new Date('2025-10-28'),
        paymentDate: new Date('2025-10-28'),
        nominalInterestRate: NOMINAL_RATE,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.adminFeeCents).toBe(20000); // 10 * $20
    });

    it('should handle zero employees', () => {
      const result = service.calculateSgc({
        shortfallCents: 100000,
        employeeCount: 0,
        dueDate: new Date('2025-10-28'),
        paymentDate: new Date('2025-11-28'),
        nominalInterestRate: NOMINAL_RATE,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.adminFeeCents).toBe(0);
      expect(result.totalSgcCents).toBe(result.shortfallCents + result.interestCents);
    });

    it('should handle zero shortfall (late payment only)', () => {
      const result = service.calculateSgc({
        shortfallCents: 0,
        employeeCount: 5,
        dueDate: new Date('2025-10-28'),
        paymentDate: new Date('2025-11-28'),
        nominalInterestRate: NOMINAL_RATE,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.interestCents).toBe(0); // No interest on zero shortfall
      expect(result.adminFeeCents).toBe(10000);
      expect(result.totalSgcCents).toBe(10000);
    });

    it('should throw for negative shortfall', () => {
      expect(() =>
        service.calculateSgc({
          shortfallCents: -100,
          employeeCount: 1,
          dueDate: new Date('2025-10-28'),
          paymentDate: new Date('2025-11-28'),
          nominalInterestRate: NOMINAL_RATE,
          adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
        }),
      ).toThrow('Shortfall amount must be non-negative');
    });

    it('should throw for negative employee count', () => {
      expect(() =>
        service.calculateSgc({
          shortfallCents: 100000,
          employeeCount: -1,
          dueDate: new Date('2025-10-28'),
          paymentDate: new Date('2025-11-28'),
          nominalInterestRate: NOMINAL_RATE,
          adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
        }),
      ).toThrow('Employee count must be a non-negative integer');
    });

    it('should throw for non-integer employee count', () => {
      expect(() =>
        service.calculateSgc({
          shortfallCents: 100000,
          employeeCount: 2.5,
          dueDate: new Date('2025-10-28'),
          paymentDate: new Date('2025-11-28'),
          nominalInterestRate: NOMINAL_RATE,
          adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
        }),
      ).toThrow('Employee count must be a non-negative integer');
    });

    it('should use correct nominal interest rate', () => {
      const result = service.calculateSgc({
        shortfallCents: 1000000,
        employeeCount: 1,
        dueDate: new Date('2025-10-28'),
        paymentDate: new Date('2025-11-28'),
        nominalInterestRate: 0.12,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.nominalInterestRate).toBe(0.12);
    });

    it('should format dates as ISO date strings', () => {
      const result = service.calculateSgc({
        shortfallCents: 100000,
        employeeCount: 1,
        dueDate: new Date('2025-10-28'),
        paymentDate: new Date('2025-11-28'),
        nominalInterestRate: NOMINAL_RATE,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.dueDate).toBe('2025-10-28');
      expect(result.paymentDate).toBe('2025-11-28');
    });

    it('should handle large shortfall amounts', () => {
      const result = service.calculateSgc({
        shortfallCents: 100000000, // $1,000,000
        employeeCount: 50,
        dueDate: new Date('2025-01-28'),
        paymentDate: new Date('2025-07-28'),
        nominalInterestRate: NOMINAL_RATE,
        adminFeePerEmployeeCents: ADMIN_FEE_CENTS,
      });

      expect(result.totalSgcCents).toBeGreaterThan(100000000);
      expect(result.interestDays).toBe(181);
    });
  });
});
