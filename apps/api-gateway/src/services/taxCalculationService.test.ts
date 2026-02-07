/**
 * Tax Calculation Service Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TaxCalculationService } from './taxCalculationService.js';

describe('TaxCalculationService', () => {
  let service: TaxCalculationService;

  beforeEach(() => {
    service = new TaxCalculationService();
  });

  describe('calculate PAYGW', () => {
    it('should calculate PAYGW for weekly pay', async () => {
      const result = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000, // $1000
        effectiveDate: new Date('2024-08-15'),
        options: {
          payPeriod: 'WEEKLY',
          claimsTaxFreeThreshold: true,
        },
      });

      expect(result.taxType).toBe('PAYGW');
      expect(result.inputAmountCents).toBe(100000);
      expect(result.taxAmountCents).toBeGreaterThan(0);
      expect(result.resultAmountCents).toBe(result.inputAmountCents - result.taxAmountCents);
      expect(result.pluginId).toBe('au-2024');
      expect(result.details.tableId).toBe('SCALE2_2024');
    });

    it('should calculate PAYGW for fortnightly pay', async () => {
      const result = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 200000, // $2000
        effectiveDate: new Date('2024-08-15'),
        options: {
          payPeriod: 'FORTNIGHTLY',
          claimsTaxFreeThreshold: true,
        },
      });

      expect(result.taxType).toBe('PAYGW');
      expect(result.details.tableId).toBe('SCALE2_2024');
    });

    it('should calculate PAYGW for monthly pay', async () => {
      const result = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 500000, // $5000
        effectiveDate: new Date('2024-08-15'),
        options: {
          payPeriod: 'MONTHLY',
          claimsTaxFreeThreshold: true,
        },
      });

      expect(result.taxType).toBe('PAYGW');
      expect(result.details.tableId).toBe('SCALE2_2024');
    });

    it('should default to weekly and tax-free threshold', async () => {
      const result = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.details.tableId).toBe('SCALE2_2024');
    });
  });

  describe('calculate GST', () => {
    it('should calculate GST exclusive', async () => {
      const result = await service.calculate({
        taxType: 'GST',
        amountCents: 10000, // $100
        effectiveDate: new Date('2024-08-15'),
        options: {
          isGstInclusive: false,
        },
      });

      expect(result.taxType).toBe('GST');
      expect(result.inputAmountCents).toBe(10000);
      expect(result.taxAmountCents).toBe(1000); // 10%
      expect(result.resultAmountCents).toBe(11000);
      expect(result.effectiveRate).toBe(0.1);
      expect(result.details.isExempt).toBe(false);
    });

    it('should calculate GST inclusive', async () => {
      const result = await service.calculate({
        taxType: 'GST',
        amountCents: 11000, // $110 inclusive
        effectiveDate: new Date('2024-08-15'),
        options: {
          isGstInclusive: true,
        },
      });

      expect(result.taxType).toBe('GST');
      expect(result.taxAmountCents).toBe(1000);
      expect(result.details.gstExclusiveAmountCents).toBe(10000);
    });

    it('should handle GST exemptions', async () => {
      const result = await service.calculate({
        taxType: 'GST',
        amountCents: 10000,
        effectiveDate: new Date('2024-08-15'),
        options: {
          isGstInclusive: false,
          gstCategory: 'FRESH_FOOD',
        },
      });

      expect(result.taxAmountCents).toBe(0);
      expect(result.details.isExempt).toBe(true);
    });

    it('should default to GST exclusive', async () => {
      const result = await service.calculate({
        taxType: 'GST',
        amountCents: 10000,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxAmountCents).toBe(1000);
    });
  });

  describe('calculate SUPER', () => {
    it('should calculate super for $50,000 OTE', async () => {
      const result = await service.calculate({
        taxType: 'SUPER',
        amountCents: 5000000, // $50,000
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxType).toBe('SUPER');
      expect(result.inputAmountCents).toBe(5000000);
      expect(result.taxAmountCents).toBe(575000); // 11.5%
      expect(result.effectiveRate).toBe(0.115);
      expect(result.details.wasCapped).toBe(false);
    });

    it('should cap super at max contribution base', async () => {
      const result = await service.calculate({
        taxType: 'SUPER',
        amountCents: 10000000, // $100,000
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.details.wasCapped).toBe(true);
      expect(result.details.cappedOteCents).toBe(6209000);
      expect(result.taxAmountCents).toBe(714035); // 11.5% of $62,090
    });
  });

  describe('plugin management', () => {
    it('should list available plugins', () => {
      const plugins = service.listPlugins();

      expect(plugins.length).toBeGreaterThanOrEqual(1);
      expect(plugins.map((p: { id: string }) => p.id)).toContain('au-2024');
    });

    it('should get effective plugin for date', () => {
      const plugin = service.getEffectivePlugin('AU', new Date('2024-08-15'));

      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return undefined for invalid date', () => {
      const plugin = service.getEffectivePlugin('AU', new Date('2020-01-01'));

      expect(plugin).toBeUndefined();
    });

    it('should return undefined for invalid jurisdiction', () => {
      const plugin = service.getEffectivePlugin('NZ', new Date('2024-08-15'));

      expect(plugin).toBeUndefined();
    });
  });

  describe('calculate FBT', () => {
    it('should calculate FBT Type 1 (GST credits)', async () => {
      const result = await service.calculate({
        taxType: 'FBT',
        amountCents: 1000000, // $10,000
        effectiveDate: new Date('2024-08-15'),
        options: { grossUpType: 1 },
      });

      expect(result.taxType).toBe('FBT');
      expect(result.inputAmountCents).toBe(1000000);
      // grossedUp = 1000000 * 2.0802 = 2080200
      expect(result.resultAmountCents).toBe(2080200);
      // fbt = 2080200 * 0.47 = 977694
      expect(result.taxAmountCents).toBe(977694);
      expect(result.pluginId).toBe('au-2024');
      expect(result.details.grossUpType).toBe(1);
      expect(result.details.grossUpRate).toBe(2.0802);
    });

    it('should calculate FBT Type 2 (no GST credits)', async () => {
      const result = await service.calculate({
        taxType: 'FBT',
        amountCents: 1000000,
        effectiveDate: new Date('2024-08-15'),
        options: { grossUpType: 2 },
      });

      expect(result.taxType).toBe('FBT');
      // grossedUp = 1000000 * 1.8868 = 1886800
      expect(result.resultAmountCents).toBe(1886800);
      // fbt = 1886800 * 0.47 = 886796
      expect(result.taxAmountCents).toBe(886796);
      expect(result.details.grossUpType).toBe(2);
      expect(result.details.grossUpRate).toBe(1.8868);
    });

    it('should default to Type 2 gross-up when not specified', async () => {
      const result = await service.calculate({
        taxType: 'FBT',
        amountCents: 500000,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxType).toBe('FBT');
      expect(result.details.grossUpType).toBe(2);
      expect(result.details.grossUpRate).toBe(1.8868);
    });
  });

  describe('error handling', () => {
    it('should throw for unsupported tax type', async () => {
      await expect(
        service.calculate({
          taxType: 'INVALID' as any,
          amountCents: 10000,
          effectiveDate: new Date('2024-08-15'),
        }),
      ).rejects.toThrow('Unsupported tax type');
    });

    it('should throw for date with no plugin', async () => {
      await expect(
        service.calculate({
          taxType: 'PAYGW',
          amountCents: 10000,
          effectiveDate: new Date('2020-01-01'),
        }),
      ).rejects.toThrow('No plugin found');
    });
  });

  describe('determinism', () => {
    it('should produce identical PAYGW results', async () => {
      const input = {
        taxType: 'PAYGW' as const,
        amountCents: 87654,
        effectiveDate: new Date('2024-08-15'),
        options: {
          payPeriod: 'WEEKLY' as const,
          claimsTaxFreeThreshold: true,
        },
      };

      const result1 = await service.calculate(input);
      const result2 = await service.calculate(input);

      expect(result1.taxAmountCents).toBe(result2.taxAmountCents);
      expect(result1.resultAmountCents).toBe(result2.resultAmountCents);
    });

    it('should produce identical GST results', async () => {
      const input = {
        taxType: 'GST' as const,
        amountCents: 12345,
        effectiveDate: new Date('2024-08-15'),
      };

      const result1 = await service.calculate(input);
      const result2 = await service.calculate(input);

      expect(result1.taxAmountCents).toBe(result2.taxAmountCents);
    });

    it('should produce identical SUPER results', async () => {
      const input = {
        taxType: 'SUPER' as const,
        amountCents: 4567890,
        effectiveDate: new Date('2024-08-15'),
      };

      const result1 = await service.calculate(input);
      const result2 = await service.calculate(input);

      expect(result1.taxAmountCents).toBe(result2.taxAmountCents);
    });

    it('should produce identical FBT results', async () => {
      const input = {
        taxType: 'FBT' as const,
        amountCents: 750000,
        effectiveDate: new Date('2024-08-15'),
        options: { grossUpType: 1 as const },
      };

      const result1 = await service.calculate(input);
      const result2 = await service.calculate(input);

      expect(result1.taxAmountCents).toBe(result2.taxAmountCents);
      expect(result1.resultAmountCents).toBe(result2.resultAmountCents);
    });
  });
});
