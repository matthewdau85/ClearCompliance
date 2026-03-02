// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { GicCalculatorService } from './gicCalculatorService.js';

describe('GicCalculatorService', () => {
  const service = new GicCalculatorService();

  // Use explicit rate to avoid plugin-dependent tests
  const RATE = 0.1122; // 11.22% annual

  describe('calculateGic', () => {
    it('should return zero GIC when end date equals start date', () => {
      const date = new Date('2025-10-29');
      const result = service.calculateGic(100000, date, date, RATE);
      expect(result.gicCents).toBe(0);
      expect(result.days).toBe(0);
      expect(result.compounded).toBe(false);
    });

    it('should return zero GIC when end date is before start date', () => {
      const result = service.calculateGic(
        100000,
        new Date('2025-11-01'),
        new Date('2025-10-01'),
        RATE,
      );
      expect(result.gicCents).toBe(0);
    });

    it('should calculate simple daily interest without compounding', () => {
      // 30 days within a quarter (no quarter boundary crossed)
      const result = service.calculateGic(
        10000000, // $100,000
        new Date('2025-10-01'),
        new Date('2025-10-31'),
        RATE,
      );
      // Daily rate = 0.1122 / 365 = 0.0003073...
      // GIC = 10,000,000 * 0.0003073... * 30 = ~92,219
      expect(result.days).toBe(30);
      expect(result.compounded).toBe(false);
      expect(result.dailyRate).toBeCloseTo(RATE / 365, 8);
      expect(result.gicCents).toBeGreaterThan(0);
      expect(result.gicCents).toBeCloseTo(10000000 * (RATE / 365) * 30, 0);
    });

    it('should compound at quarter-end boundaries', () => {
      // Cross 31 Dec 2025 boundary
      const result = service.calculateGic(
        10000000, // $100,000
        new Date('2025-12-01'),
        new Date('2026-01-31'),
        RATE,
      );
      expect(result.compounded).toBe(true);
      expect(result.periods).toBeDefined();
      expect(result.periods!.length).toBeGreaterThanOrEqual(2);
      // First period: Dec 1 to Dec 31
      expect(result.periods![0]!.periodEnd).toBe('2025-12-31');
      // Second period starts with compounded balance
      expect(result.periods![1]!.openingBalanceCents).toBeGreaterThan(10000000);
    });

    it('should handle multiple quarter boundaries', () => {
      // Cross 31 Mar and 30 Jun boundaries
      const result = service.calculateGic(
        5000000, // $50,000
        new Date('2025-02-01'),
        new Date('2025-08-01'),
        RATE,
      );
      expect(result.compounded).toBe(true);
      expect(result.periods!.length).toBeGreaterThanOrEqual(3);
      // Balance should grow each period due to compounding
      for (let i = 1; i < result.periods!.length; i++) {
        expect(result.periods![i]!.openingBalanceCents).toBeGreaterThanOrEqual(
          result.periods![i - 1]!.openingBalanceCents,
        );
      }
    });

    it('should throw for negative principal', () => {
      expect(() =>
        service.calculateGic(-100, new Date('2025-01-01'), new Date('2025-02-01'), RATE),
      ).toThrow('Principal amount must be non-negative');
    });

    it('should handle zero principal', () => {
      const result = service.calculateGic(0, new Date('2025-01-01'), new Date('2025-06-01'), RATE);
      expect(result.gicCents).toBe(0);
    });

    it('should use correct annual rate', () => {
      const result = service.calculateGic(
        1000000,
        new Date('2025-10-01'),
        new Date('2025-10-15'),
        0.1,
      );
      expect(result.annualRate).toBe(0.1);
      expect(result.dailyRate).toBeCloseTo(0.1 / 365, 8);
    });

    it('should calculate correct total days', () => {
      const result = service.calculateGic(
        1000000,
        new Date('2025-01-01'),
        new Date('2025-04-01'),
        RATE,
      );
      expect(result.days).toBe(90);
    });
  });

  describe('calculateLateBASGic', () => {
    it('should return zero GIC when paid on or before due date', () => {
      const result = service.calculateLateBASGic(
        5000000, // $50,000
        new Date('2025-10-28'),
        new Date('2025-10-28'),
        RATE,
      );
      expect(result.gicCents).toBe(0);
      expect(result.totalOwingCents).toBe(5000000);
      expect(result.basAmountCents).toBe(5000000);
    });

    it('should return zero GIC when paid before due date', () => {
      const result = service.calculateLateBASGic(
        5000000,
        new Date('2025-10-28'),
        new Date('2025-10-20'),
        RATE,
      );
      expect(result.gicCents).toBe(0);
      expect(result.days).toBe(0);
    });

    it('should calculate GIC starting day after due date', () => {
      // Due 28 Oct, paid 28 Nov → 31 days of GIC (29 Oct to 28 Nov)
      const result = service.calculateLateBASGic(
        5000000,
        new Date('2025-10-28'),
        new Date('2025-11-28'),
        RATE,
      );
      expect(result.days).toBe(30); // Oct 29 to Nov 28
      expect(result.gicCents).toBeGreaterThan(0);
      expect(result.totalOwingCents).toBe(5000000 + result.gicCents);
      expect(result.dueDate).toBe('2025-10-28');
      expect(result.paymentDate).toBe('2025-11-28');
    });

    it('should include BAS amount in result', () => {
      const result = service.calculateLateBASGic(
        12345678,
        new Date('2025-10-28'),
        new Date('2025-11-10'),
        RATE,
      );
      expect(result.basAmountCents).toBe(12345678);
    });

    it('should compound GIC across quarter boundaries', () => {
      // Due 28 Oct 2025, paid 28 Feb 2026 → crosses 31 Dec boundary
      const result = service.calculateLateBASGic(
        10000000,
        new Date('2025-10-28'),
        new Date('2026-02-28'),
        RATE,
      );
      expect(result.compounded).toBe(true);
      expect(result.totalOwingCents).toBeGreaterThan(10000000);
    });

    it('should format dates as ISO date strings', () => {
      const result = service.calculateLateBASGic(
        1000000,
        new Date('2025-10-28'),
        new Date('2025-11-05'),
        RATE,
      );
      expect(result.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(result.paymentDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});
