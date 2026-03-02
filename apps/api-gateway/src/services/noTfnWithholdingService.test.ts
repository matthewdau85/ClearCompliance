// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  NoTfnWithholdingService,
  NO_TFN_WITHHOLDING_RATE,
  NO_TFN_METADATA_KEY,
} from './noTfnWithholdingService.js';

describe('NoTfnWithholdingService', () => {
  describe('calculateNoTfnWithholding', () => {
    const service = new NoTfnWithholdingService();

    it('should calculate 47% withholding', () => {
      // $1,000 gross → $470 withholding
      const result = service.calculateNoTfnWithholding(100000);
      expect(result).toBe(47000);
    });

    it('should handle zero gross payment', () => {
      expect(service.calculateNoTfnWithholding(0)).toBe(0);
    });

    it('should round to nearest cent', () => {
      // $100.01 → 10001 * 0.47 = 4700.47 → 4700
      const result = service.calculateNoTfnWithholding(10001);
      expect(result).toBe(4700);
    });

    it('should reject negative gross payment', () => {
      expect(() => service.calculateNoTfnWithholding(-100)).toThrow('cannot be negative');
    });

    it('should handle large amounts correctly', () => {
      // $1,000,000 → $470,000
      const result = service.calculateNoTfnWithholding(100000000);
      expect(result).toBe(47000000);
    });
  });

  describe('calculateWithBreakdown', () => {
    const service = new NoTfnWithholdingService();

    it('should return full breakdown with net payment', () => {
      const result = service.calculateWithBreakdown(100000);
      expect(result).toEqual({
        grossPaymentCents: 100000,
        withholdingCents: 47000,
        netPaymentCents: 53000,
        rateApplied: NO_TFN_WITHHOLDING_RATE,
        isNoTfnWithholding: true,
      });
    });

    it('should have correct net = gross - withholding', () => {
      const result = service.calculateWithBreakdown(123456);
      expect(result.netPaymentCents).toBe(result.grossPaymentCents - result.withholdingCents);
    });
  });

  describe('isNoTfnEntry', () => {
    const service = new NoTfnWithholdingService();

    it('should return true when noTfnWithholding flag is set', () => {
      const metadata = JSON.stringify({ [NO_TFN_METADATA_KEY]: true });
      expect(service.isNoTfnEntry(metadata)).toBe(true);
    });

    it('should return false when flag is absent', () => {
      const metadata = JSON.stringify({ someOtherKey: 'value' });
      expect(service.isNoTfnEntry(metadata)).toBe(false);
    });

    it('should return false when flag is false', () => {
      const metadata = JSON.stringify({ [NO_TFN_METADATA_KEY]: false });
      expect(service.isNoTfnEntry(metadata)).toBe(false);
    });

    it('should return false for null metadata', () => {
      expect(service.isNoTfnEntry(null)).toBe(false);
    });

    it('should return false for undefined metadata', () => {
      expect(service.isNoTfnEntry(undefined)).toBe(false);
    });

    it('should return false for invalid JSON', () => {
      expect(service.isNoTfnEntry('not-json')).toBe(false);
    });
  });

  describe('buildNoTfnMetadata', () => {
    const service = new NoTfnWithholdingService();

    it('should include noTfnWithholding flag and rate', () => {
      const metadata = JSON.parse(service.buildNoTfnMetadata());
      expect(metadata[NO_TFN_METADATA_KEY]).toBe(true);
      expect(metadata.noTfnRate).toBe(NO_TFN_WITHHOLDING_RATE);
    });

    it('should merge additional metadata', () => {
      const metadata = JSON.parse(
        service.buildNoTfnMetadata({ payeeName: 'John Doe', payeeId: 'emp-1' }),
      );
      expect(metadata[NO_TFN_METADATA_KEY]).toBe(true);
      expect(metadata.payeeName).toBe('John Doe');
      expect(metadata.payeeId).toBe('emp-1');
    });

    it('should produce valid JSON that isNoTfnEntry recognises', () => {
      const metadata = service.buildNoTfnMetadata();
      expect(service.isNoTfnEntry(metadata)).toBe(true);
    });
  });

  describe('scanPeriodForNoTfnEntries', () => {
    const mockPrisma = {
      ledgerEntry: { findMany: vi.fn() },
    } as any;
    let service: NoTfnWithholdingService;

    beforeEach(() => {
      vi.clearAllMocks();
      service = new NoTfnWithholdingService(mockPrisma);
    });

    it('should summarise no-TFN entries in a period', async () => {
      const noTfnMeta = JSON.stringify({ [NO_TFN_METADATA_KEY]: true, noTfnRate: 0.47 });
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([
        {
          id: 'e1',
          entryType: 'PAYROLL_GROSS',
          amountCents: -100000,
          metadata: noTfnMeta,
        },
        {
          id: 'e2',
          entryType: 'PAYGW_WITHHELD',
          amountCents: 47000,
          metadata: noTfnMeta,
        },
        {
          id: 'e3',
          entryType: 'PAYROLL_GROSS',
          amountCents: -50000,
          metadata: null, // not a no-TFN entry
        },
      ]);

      const summary = await service.scanPeriodForNoTfnEntries('org-1', 'period-1');

      expect(summary.entryCount).toBe(2);
      expect(summary.totalGrossCents).toBe(100000);
      expect(summary.totalWithheldCents).toBe(47000);
      expect(summary.entryIds).toEqual(['e1', 'e2']);
    });

    it('should return empty summary when no no-TFN entries', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([
        {
          id: 'e1',
          entryType: 'PAYROLL_GROSS',
          amountCents: -100000,
          metadata: null,
        },
      ]);

      const summary = await service.scanPeriodForNoTfnEntries('org-1', 'period-1');

      expect(summary.entryCount).toBe(0);
      expect(summary.totalGrossCents).toBe(0);
      expect(summary.totalWithheldCents).toBe(0);
      expect(summary.entryIds).toEqual([]);
    });

    it('should throw when prisma is not provided', async () => {
      const noPrismaService = new NoTfnWithholdingService();
      await expect(noPrismaService.scanPeriodForNoTfnEntries('org-1', 'period-1')).rejects.toThrow(
        'PrismaClient required',
      );
    });
  });

  describe('verifyNoTfnRates', () => {
    const mockPrisma = {
      ledgerEntry: { findMany: vi.fn() },
    } as any;
    let service: NoTfnWithholdingService;

    beforeEach(() => {
      vi.clearAllMocks();
      service = new NoTfnWithholdingService(mockPrisma);
    });

    it('should return empty array when all rates are correct', async () => {
      const noTfnMeta = JSON.stringify({ [NO_TFN_METADATA_KEY]: true });
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([
        {
          id: 'e1',
          entryType: 'PAYROLL_GROSS',
          amountCents: -100000,
          metadata: noTfnMeta,
          description: 'Pay: John',
          postedAt: new Date(),
        },
        {
          id: 'e2',
          entryType: 'PAYGW_WITHHELD',
          amountCents: 47000,
          metadata: noTfnMeta,
          description: 'Pay: John',
          postedAt: new Date(),
        },
      ]);

      const mismatches = await service.verifyNoTfnRates('org-1', 'period-1');
      expect(mismatches).toHaveLength(0);
    });

    it('should detect mismatched withholding rates (> $1 variance)', async () => {
      const noTfnMeta = JSON.stringify({ [NO_TFN_METADATA_KEY]: true });
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([
        {
          id: 'e1',
          entryType: 'PAYROLL_GROSS',
          amountCents: -100000,
          metadata: noTfnMeta,
          description: 'Pay: Jane',
          postedAt: new Date(),
        },
        {
          id: 'e2',
          entryType: 'PAYGW_WITHHELD',
          amountCents: 30000, // Should be 47000, difference = 17000 > 100
          metadata: noTfnMeta,
          description: 'Pay: Jane',
          postedAt: new Date(),
        },
      ]);

      const mismatches = await service.verifyNoTfnRates('org-1', 'period-1');
      expect(mismatches).toHaveLength(1);
      expect(mismatches[0].expectedWithheldCents).toBe(47000);
      expect(mismatches[0].actualWithheldCents).toBe(30000);
      expect(mismatches[0].varianceCents).toBe(17000);
    });

    it('should throw when prisma is not provided', async () => {
      const noPrismaService = new NoTfnWithholdingService();
      await expect(noPrismaService.verifyNoTfnRates('org-1', 'period-1')).rejects.toThrow(
        'PrismaClient required',
      );
    });
  });
});
