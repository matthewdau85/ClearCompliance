// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for ATO Due Date Calculator
 *
 * Validates lodgment due dates per ATO lodgment program rules.
 */

import { describe, it, expect } from 'vitest';
import { calculateDueDate } from './dueDateCalculator.js';

/** Helper: create a UTC midnight Date for a given year/month/day. */
function utc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day));
}

/** Helper: assert the result is UTC midnight (00:00:00.000Z). */
function expectUTCMidnight(date: Date): void {
  expect(date.getUTCHours()).toBe(0);
  expect(date.getUTCMinutes()).toBe(0);
  expect(date.getUTCSeconds()).toBe(0);
  expect(date.getUTCMilliseconds()).toBe(0);
}

describe('calculateDueDate', () => {
  // ---------------------------------------------------------------
  // 1. Quarterly BAS
  // ---------------------------------------------------------------
  describe('quarterly BAS', () => {
    it('Q1 Jul-Sep (endMonth=8) returns Oct 28 same year', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2025, 8, 30), // Sep 30, 2025
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2025, 9, 28)); // Oct 28, 2025
    });

    it('Q2 Oct-Dec (endMonth=11) returns Feb 28 next year', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2025, 11, 31), // Dec 31, 2025
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 1, 28)); // Feb 28, 2026
    });

    it('Q3 Jan-Mar (endMonth=2) returns Apr 28 same year', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 2, 31), // Mar 31, 2026
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 3, 28)); // Apr 28, 2026
    });

    it('Q4 Apr-Jun (endMonth=5) returns Jul 28 same year', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 5, 30), // Jun 30, 2026
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 6, 28)); // Jul 28, 2026
    });

    it('Q2 year rollover works across different years', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2024, 11, 31), // Dec 31, 2024
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2025, 1, 28)); // Feb 28, 2025
    });
  });

  // ---------------------------------------------------------------
  // 2. Monthly BAS
  // ---------------------------------------------------------------
  describe('monthly BAS', () => {
    it('January period returns Feb 21 same year', () => {
      const result = calculateDueDate({
        periodType: 'MONTHLY',
        periodEnd: utc(2026, 0, 31), // Jan 31, 2026
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 1, 21)); // Feb 21, 2026
    });

    it('December period returns Jan 21 next year', () => {
      const result = calculateDueDate({
        periodType: 'MONTHLY',
        periodEnd: utc(2025, 11, 31), // Dec 31, 2025
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 0, 21)); // Jan 21, 2026
    });

    it('June period returns Jul 21 same year', () => {
      const result = calculateDueDate({
        periodType: 'MONTHLY',
        periodEnd: utc(2026, 5, 30), // Jun 30, 2026
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 6, 21)); // Jul 21, 2026
    });

    it('November period returns Dec 21 same year', () => {
      const result = calculateDueDate({
        periodType: 'MONTHLY',
        periodEnd: utc(2026, 10, 30), // Nov 30, 2026
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 11, 21)); // Dec 21, 2026
    });

    it('February period returns Mar 21 same year', () => {
      const result = calculateDueDate({
        periodType: 'MONTHLY',
        periodEnd: utc(2026, 1, 28), // Feb 28, 2026
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 2, 21)); // Mar 21, 2026
    });
  });

  // ---------------------------------------------------------------
  // 3. FBT Annual
  // ---------------------------------------------------------------
  describe('FBT annual', () => {
    it('default (self-lodged) returns May 21', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY', // period type is irrelevant for FBT
        periodEnd: utc(2026, 2, 31), // Mar 31, 2026 (FBT year end)
        obligationType: 'FBT_ANNUAL',
      });
      expect(result).toEqual(utc(2026, 4, 21)); // May 21, 2026
    });

    it('self-lodged with isAgentLodged=false returns May 21', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 2, 31),
        obligationType: 'FBT_ANNUAL',
        isAgentLodged: false,
      });
      expect(result).toEqual(utc(2026, 4, 21)); // May 21, 2026
    });

    it('agent-lodged returns Jun 25', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 2, 31),
        obligationType: 'FBT_ANNUAL',
        isAgentLodged: true,
      });
      expect(result).toEqual(utc(2026, 5, 25)); // Jun 25, 2026
    });

    it('uses periodEnd year for the due date', () => {
      const result2025 = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2025, 2, 31),
        obligationType: 'FBT_ANNUAL',
      });
      expect(result2025).toEqual(utc(2025, 4, 21)); // May 21, 2025

      const result2027 = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2027, 2, 31),
        obligationType: 'FBT_ANNUAL',
        isAgentLodged: true,
      });
      expect(result2027).toEqual(utc(2027, 5, 25)); // Jun 25, 2027
    });
  });

  // ---------------------------------------------------------------
  // 4. Super quarterly (same as BAS quarterly)
  // ---------------------------------------------------------------
  describe('super quarterly', () => {
    it('Q1 Jul-Sep returns Oct 28', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2025, 8, 30),
        obligationType: 'SUPER',
      });
      expect(result).toEqual(utc(2025, 9, 28)); // Oct 28, 2025
    });

    it('Q2 Oct-Dec returns Feb 28 next year', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2025, 11, 31),
        obligationType: 'SUPER',
      });
      expect(result).toEqual(utc(2026, 1, 28)); // Feb 28, 2026
    });

    it('Q3 Jan-Mar returns Apr 28', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 2, 31),
        obligationType: 'SUPER',
      });
      expect(result).toEqual(utc(2026, 3, 28)); // Apr 28, 2026
    });

    it('Q4 Apr-Jun returns Jul 28', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 5, 30),
        obligationType: 'SUPER',
      });
      expect(result).toEqual(utc(2026, 6, 28)); // Jul 28, 2026
    });
  });

  // ---------------------------------------------------------------
  // 5. UTC midnight validation
  // ---------------------------------------------------------------
  describe('UTC dates', () => {
    it('quarterly BAS returns UTC midnight', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2025, 8, 30),
        obligationType: 'BAS',
      });
      expectUTCMidnight(result);
    });

    it('monthly BAS returns UTC midnight', () => {
      const result = calculateDueDate({
        periodType: 'MONTHLY',
        periodEnd: utc(2026, 0, 31),
        obligationType: 'BAS',
      });
      expectUTCMidnight(result);
    });

    it('FBT annual self-lodged returns UTC midnight', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 2, 31),
        obligationType: 'FBT_ANNUAL',
      });
      expectUTCMidnight(result);
    });

    it('FBT annual agent-lodged returns UTC midnight', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 2, 31),
        obligationType: 'FBT_ANNUAL',
        isAgentLodged: true,
      });
      expectUTCMidnight(result);
    });

    it('super quarterly returns UTC midnight', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2025, 11, 31),
        obligationType: 'SUPER',
      });
      expectUTCMidnight(result);
    });

    it('monthly year rollover returns UTC midnight', () => {
      const result = calculateDueDate({
        periodType: 'MONTHLY',
        periodEnd: utc(2025, 11, 31),
        obligationType: 'BAS',
      });
      expectUTCMidnight(result);
    });
  });

  // ---------------------------------------------------------------
  // 6. Other quarterly obligation types (PAYGW, GST, PAYGI)
  // ---------------------------------------------------------------
  describe('other quarterly obligation types', () => {
    it('PAYGW quarterly follows same rules as BAS', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2025, 8, 30),
        obligationType: 'PAYGW',
      });
      expect(result).toEqual(utc(2025, 9, 28));
    });

    it('GST quarterly follows same rules as BAS', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 2, 31),
        obligationType: 'GST',
      });
      expect(result).toEqual(utc(2026, 3, 28));
    });

    it('PAYGI quarterly follows same rules as BAS', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 5, 30),
        obligationType: 'PAYGI',
      });
      expect(result).toEqual(utc(2026, 6, 28));
    });
  });

  // ---------------------------------------------------------------
  // 7. Quarterly fallback for non-standard end months
  // ---------------------------------------------------------------
  describe('quarterly fallback for non-standard end months', () => {
    it('mid-quarter month falls back to 28th of next month', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 3, 30), // April (not a standard quarter end)
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 4, 28)); // May 28, 2026
    });

    it('November fallback returns Dec 28', () => {
      const result = calculateDueDate({
        periodType: 'QUARTERLY',
        periodEnd: utc(2026, 10, 30), // November
        obligationType: 'BAS',
      });
      expect(result).toEqual(utc(2026, 11, 28)); // Dec 28, 2026
    });
  });
});
