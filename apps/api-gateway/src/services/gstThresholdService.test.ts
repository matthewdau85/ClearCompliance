// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GstThresholdService } from './gstThresholdService.js';
import type { PrismaClient } from '@prisma/client';

function createMockPrisma(overrides: Record<string, any> = {}) {
  return {
    account: {
      findMany:
        overrides.accountFindMany ??
        vi.fn().mockResolvedValue([{ id: 'acc_rev_001' }, { id: 'acc_rev_002' }]),
    },
    ledgerEntry: {
      aggregate:
        overrides.ledgerAggregate ?? vi.fn().mockResolvedValue({ _sum: { amountCents: 5000000 } }), // $50,000
    },
    alert: {
      findFirst: overrides.alertFindFirst ?? vi.fn().mockResolvedValue(null),
      create: overrides.alertCreate ?? vi.fn().mockResolvedValue({ id: 'alert_001' }),
    },
  } as unknown as PrismaClient;
}

describe('GstThresholdService', () => {
  const service = new GstThresholdService();

  describe('checkThreshold', () => {
    it('should calculate turnover from revenue ledger entries', async () => {
      const prisma = createMockPrisma();
      const result = await service.checkThreshold('org_001', prisma);

      expect(result.currentTurnoverCents).toBe(5000000);
      expect(result.thresholdCents).toBeGreaterThan(0);
      expect((prisma as any).account.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organisationId: 'org_001',
            accountType: 'REVENUE',
          }),
        }),
      );
    });

    it('should detect when registration is required (turnover >= threshold)', async () => {
      const prisma = createMockPrisma({
        ledgerAggregate: vi.fn().mockResolvedValue({
          _sum: { amountCents: 8000000 }, // $80,000 > $75,000 threshold
        }),
      });

      const result = await service.checkThreshold('org_001', prisma);

      expect(result.requiresRegistration).toBe(true);
      expect(result.isApproaching).toBe(false);
      expect(result.percentOfThreshold).toBeGreaterThanOrEqual(100);
    });

    it('should detect when approaching threshold (>=80%)', async () => {
      const prisma = createMockPrisma({
        ledgerAggregate: vi.fn().mockResolvedValue({
          _sum: { amountCents: 6500000 }, // $65,000 = ~87% of $75,000
        }),
      });

      const result = await service.checkThreshold('org_001', prisma);

      expect(result.isApproaching).toBe(true);
      expect(result.requiresRegistration).toBe(false);
      expect(result.percentOfThreshold).toBeGreaterThanOrEqual(80);
    });

    it('should not flag when well below threshold', async () => {
      const prisma = createMockPrisma({
        ledgerAggregate: vi.fn().mockResolvedValue({
          _sum: { amountCents: 2000000 }, // $20,000
        }),
      });

      const result = await service.checkThreshold('org_001', prisma);

      expect(result.requiresRegistration).toBe(false);
      expect(result.isApproaching).toBe(false);
    });

    it('should handle zero turnover', async () => {
      const prisma = createMockPrisma({
        accountFindMany: vi.fn().mockResolvedValue([]),
      });

      const result = await service.checkThreshold('org_001', prisma);

      expect(result.currentTurnoverCents).toBe(0);
      expect(result.requiresRegistration).toBe(false);
      expect(result.isApproaching).toBe(false);
    });

    it('should use absolute value of revenue amounts', async () => {
      const prisma = createMockPrisma({
        ledgerAggregate: vi.fn().mockResolvedValue({
          _sum: { amountCents: -6000000 }, // Negative (credit convention)
        }),
      });

      const result = await service.checkThreshold('org_001', prisma);

      expect(result.currentTurnoverCents).toBe(6000000);
    });

    it('should create alert when exceeding threshold', async () => {
      const alertCreate = vi.fn().mockResolvedValue({ id: 'alert_new' });
      const prisma = createMockPrisma({
        ledgerAggregate: vi.fn().mockResolvedValue({
          _sum: { amountCents: 8000000 },
        }),
        alertCreate,
      });

      const result = await service.checkThreshold('org_001', prisma);

      expect(alertCreate).toHaveBeenCalledTimes(1);
      expect(result.alertId).toBe('alert_new');
    });

    it('should create alert when approaching threshold', async () => {
      const alertCreate = vi.fn().mockResolvedValue({ id: 'alert_warn' });
      const prisma = createMockPrisma({
        ledgerAggregate: vi.fn().mockResolvedValue({
          _sum: { amountCents: 6500000 },
        }),
        alertCreate,
      });

      const result = await service.checkThreshold('org_001', prisma);

      expect(alertCreate).toHaveBeenCalledTimes(1);
      expect(result.alertId).toBe('alert_warn');
    });

    it('should not create duplicate alerts', async () => {
      const alertCreate = vi.fn().mockResolvedValue({ id: 'alert_new' });
      const prisma = createMockPrisma({
        ledgerAggregate: vi.fn().mockResolvedValue({
          _sum: { amountCents: 8000000 },
        }),
        alertFindFirst: vi.fn().mockResolvedValue({ id: 'alert_existing' }), // Already exists
        alertCreate,
      });

      const result = await service.checkThreshold('org_001', prisma);

      expect(alertCreate).not.toHaveBeenCalled();
      expect(result.alertId).toBeUndefined();
    });

    it('should include rolling window dates in result', async () => {
      const prisma = createMockPrisma();
      const result = await service.checkThreshold('org_001', prisma);

      expect(result.windowStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(result.windowEnd).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('should round percentOfThreshold to 2 decimal places', async () => {
      const prisma = createMockPrisma({
        ledgerAggregate: vi.fn().mockResolvedValue({
          _sum: { amountCents: 3333333 },
        }),
      });

      const result = await service.checkThreshold('org_001', prisma);

      const decimalPart = result.percentOfThreshold.toString().split('.')[1];
      expect(!decimalPart || decimalPart.length <= 2).toBe(true);
    });
  });
});
