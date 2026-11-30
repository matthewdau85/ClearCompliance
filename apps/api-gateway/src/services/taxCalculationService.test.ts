// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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

    it('should report the scale and residency used for a resident', async () => {
      const result = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2024-08-15'),
        options: { payPeriod: 'WEEKLY', claimsTaxFreeThreshold: true },
      });
      expect(result.details.scaleId).toBe('SCALE2');
      expect(result.details.residencyStatus).toBe('RESIDENT');
    });

    it('should fail loudly for a foreign resident until the gap-2 SCALE3 table ships', async () => {
      await expect(
        service.calculate({
          taxType: 'PAYGW',
          amountCents: 100000,
          effectiveDate: new Date('2025-08-15'),
          options: {
            payPeriod: 'WEEKLY',
            claimsTaxFreeThreshold: false,
            residencyStatus: 'FOREIGN_RESIDENT',
          },
        }),
      ).rejects.toThrow('SCALE3');
    });

    it('should fail loudly for a working holiday maker until the gap-2 SCALE_WHM table ships', async () => {
      await expect(
        service.calculate({
          taxType: 'PAYGW',
          amountCents: 100000,
          effectiveDate: new Date('2025-08-15'),
          options: {
            payPeriod: 'WEEKLY',
            claimsTaxFreeThreshold: false,
            residencyStatus: 'WORKING_HOLIDAY',
          },
        }),
      ).rejects.toThrow('SCALE_WHM');
    });

    it('should withhold no-TFN at 47% for residents and 45% for foreign residents', async () => {
      const resident = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2025-08-15'),
        options: { noTfnProvided: true, residencyStatus: 'RESIDENT' },
      });
      expect(resident.taxAmountCents).toBe(47000);
      expect(resident.details.noTfnRate).toBe(0.47);

      const foreign = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2025-08-15'),
        options: { noTfnProvided: true, residencyStatus: 'FOREIGN_RESIDENT' },
      });
      expect(foreign.taxAmountCents).toBe(45000);
      expect(foreign.details.noTfnRate).toBe(0.45);
    });

    it('should use tax-free threshold when explicitly set', async () => {
      const result = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2024-08-15'),
        options: { claimsTaxFreeThreshold: true },
      });

      expect(result.details.tableId).toBe('SCALE2_2024');
    });

    it('should default to no tax-free threshold (Scale 1) when not specified', async () => {
      const result = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2024-08-15'),
      });

      // Safe default: no threshold claimed → Scale 1 (higher withholding)
      expect(result.details.tableId).toBe('SCALE1_2024');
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
      expect(result.details.cappedOteCents).toBe(6507000);
      expect(result.taxAmountCents).toBe(748305); // 11.5% of $65,070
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

    it('should default to Type 1 gross-up when not specified', async () => {
      const result = await service.calculate({
        taxType: 'FBT',
        amountCents: 500000,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxType).toBe('FBT');
      expect(result.details.grossUpType).toBe(1);
      expect(result.details.grossUpRate).toBe(2.0802);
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

  // ===========================================================================
  // 2025-26 Tax Year Integration Tests
  // ===========================================================================

  describe('2025-26 plugin selection', () => {
    it('should select au-2025 plugin for 2025-26 dates', () => {
      const plugin = service.getEffectivePlugin('AU', new Date('2025-08-15'));
      expect(plugin).toBeDefined();
      expect(plugin!.manifest.id).toBe('au-2025');
      expect(plugin!.manifest.effectiveFrom).toBe('2025-07-01');
      expect(plugin!.manifest.effectiveTo).toBe('2026-06-30');
    });

    it('should list au-2025 among registered plugins', () => {
      const plugins = service.listPlugins();
      const ids = plugins.map((p: { id: string }) => p.id);
      expect(ids).toContain('au-2025');
    });

    it('should support all 6 tax types in au-2025 plugin', () => {
      const plugin = service.getEffectivePlugin('AU', new Date('2025-08-15'));
      expect(plugin!.manifest.taxTypes).toContain('PAYGW');
      expect(plugin!.manifest.taxTypes).toContain('GST');
      expect(plugin!.manifest.taxTypes).toContain('SUPER');
      expect(plugin!.manifest.taxTypes).toContain('FBT');
      expect(plugin!.manifest.taxTypes).toContain('PAYGI');
      expect(plugin!.medicareLevyConfig).toBeDefined();
      expect(plugin!.paygiConfig).toBeDefined();
    });
  });

  describe('2025-26 PAYGW calculation', () => {
    it('should calculate PAYGW with au-2025 plugin (coefficients unchanged)', async () => {
      const result = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2025-08-15'),
        options: { payPeriod: 'WEEKLY', claimsTaxFreeThreshold: true },
      });

      expect(result.pluginId).toBe('au-2025');
      expect(result.taxAmountCents).toBe(14300); // Same as 2024-25
      expect(result.details.tableId).toBe('SCALE2_2025');
    });

    it('should produce same PAYGW as 2024-25 (coefficients unchanged)', async () => {
      const result2024 = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2024-08-15'),
        options: { payPeriod: 'WEEKLY', claimsTaxFreeThreshold: true },
      });

      const result2025 = await service.calculate({
        taxType: 'PAYGW',
        amountCents: 100000,
        effectiveDate: new Date('2025-08-15'),
        options: { payPeriod: 'WEEKLY', claimsTaxFreeThreshold: true },
      });

      expect(result2024.taxAmountCents).toBe(result2025.taxAmountCents);
      expect(result2024.pluginId).toBe('au-2024');
      expect(result2025.pluginId).toBe('au-2025');
    });
  });

  describe('2025-26 Super Guarantee at 12%', () => {
    it('should calculate super at 12% with au-2025 plugin', async () => {
      const result = await service.calculate({
        taxType: 'SUPER',
        amountCents: 5000000, // $50,000
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.pluginId).toBe('au-2025');
      expect(result.taxAmountCents).toBe(600000); // 12% of $50,000
      expect(result.effectiveRate).toBe(0.12);
      expect(result.details.wasCapped).toBe(false);
    });

    it('should cap super at $62,500 max contribution base (2025-26)', async () => {
      const result = await service.calculate({
        taxType: 'SUPER',
        amountCents: 10000000, // $100,000
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.pluginId).toBe('au-2025');
      expect(result.details.wasCapped).toBe(true);
      expect(result.details.cappedOteCents).toBe(6250000);
      expect(result.taxAmountCents).toBe(750000); // 12% of $62,500
    });

    it('should calculate higher super for 2025-26 than 2024-25', async () => {
      const result2024 = await service.calculate({
        taxType: 'SUPER',
        amountCents: 5000000,
        effectiveDate: new Date('2024-08-15'),
      });

      const result2025 = await service.calculate({
        taxType: 'SUPER',
        amountCents: 5000000,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result2024.taxAmountCents).toBe(575000); // 11.5%
      expect(result2025.taxAmountCents).toBe(600000); // 12%
      expect(result2025.taxAmountCents).toBeGreaterThan(result2024.taxAmountCents);
    });
  });

  describe('2025-26 Medicare Levy', () => {
    it('should calculate Medicare Levy at 2% for income above threshold', async () => {
      const result = await service.calculate({
        taxType: 'MEDICARE',
        amountCents: 8000000, // $80,000
        effectiveDate: new Date('2025-08-15'),
        options: { medicareCategory: 'full' },
      });

      expect(result.pluginId).toBe('au-2025');
      expect(result.taxAmountCents).toBe(160000); // 2% of $80,000
      expect(result.details.levyRate).toBe(0.02);
      expect(result.details.shadeInApplied).toBe(false);
    });

    it('should apply shade-in for income between $27,222 and $34,027', async () => {
      const result = await service.calculate({
        taxType: 'MEDICARE',
        amountCents: 3000000, // $30,000
        effectiveDate: new Date('2025-08-15'),
        options: { medicareCategory: 'full' },
      });

      expect(result.pluginId).toBe('au-2025');
      expect(result.details.shadeInApplied).toBe(true);
      expect(result.taxAmountCents).toBeGreaterThan(0);
      expect(result.taxAmountCents).toBeLessThan(60000); // Less than full 2%
    });

    it('should return zero levy below $27,222', async () => {
      const result = await service.calculate({
        taxType: 'MEDICARE',
        amountCents: 2500000, // $25,000
        effectiveDate: new Date('2025-08-15'),
        options: { medicareCategory: 'full' },
      });

      expect(result.taxAmountCents).toBe(0);
    });

    it('should apply surcharge for income above $93,001 without PHI', async () => {
      const result = await service.calculate({
        taxType: 'MEDICARE',
        amountCents: 10000000, // $100,000
        effectiveDate: new Date('2025-08-15'),
        options: { medicareCategory: 'full', hasPrivateHealthInsurance: false },
      });

      expect(result.details.surchargeCents).toBeGreaterThan(0);
      expect(result.details.surchargeRate).toBe(0.01); // Tier 1
    });
  });

  describe('2025-26 PAYG Instalments', () => {
    it('should calculate PAYGI with 4% GDP uplift', async () => {
      const result = await service.calculate({
        taxType: 'PAYGI',
        amountCents: 10000000, // $100,000
        effectiveDate: new Date('2025-08-15'),
        options: { paygiMethod: 'rate', instalmentRate: 0.2 },
      });

      expect(result.pluginId).toBe('au-2025');
      expect(result.details.gdpUpliftFactor).toBe(1.04);
      expect(result.taxAmountCents).toBeGreaterThan(0);
    });
  });

  describe('2025-26 FBT', () => {
    it('should calculate FBT at 47% with au-2025 plugin (unchanged)', async () => {
      const result = await service.calculate({
        taxType: 'FBT',
        amountCents: 1000000,
        effectiveDate: new Date('2025-08-15'),
        options: { grossUpType: 2 },
      });

      expect(result.pluginId).toBe('au-2025');
      expect(result.details.fbtRate).toBe(0.47);
      expect(result.details.grossUpRate).toBe(1.8868);
    });
  });

  describe('2025-26 GST', () => {
    it('should calculate GST at 10% with au-2025 plugin (unchanged)', async () => {
      const result = await service.calculate({
        taxType: 'GST',
        amountCents: 10000,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.pluginId).toBe('au-2025');
      expect(result.taxAmountCents).toBe(1000);
      expect(result.effectiveRate).toBe(0.1);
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
