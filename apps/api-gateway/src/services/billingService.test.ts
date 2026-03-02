// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi } from 'vitest';
import { BillingService } from './billingService.js';
import type { PrismaClient } from '@prisma/client';

const MOCK_PLAN = {
  id: 'plan_pro',
  slug: 'professional',
  name: 'Professional',
  monthlyCents: 9900,
  annualCents: 99000,
  isActive: true,
  displayOrder: 2,
};

const MOCK_SUB = {
  id: 'sub_001',
  organisationId: 'org_001',
  planId: 'plan_pro',
  status: 'ACTIVE',
  billingCycle: 'MONTHLY',
  currentPeriodStart: new Date('2025-10-01'),
  currentPeriodEnd: new Date('2025-11-01'),
  trialEndsAt: null,
  cancelledAt: null,
  plan: MOCK_PLAN,
};

function createMockPrisma(overrides: Record<string, any> = {}) {
  return {
    plan: {
      findMany: overrides.planFindMany ?? vi.fn().mockResolvedValue([MOCK_PLAN]),
      findFirst: overrides.planFindFirst ?? vi.fn().mockResolvedValue(MOCK_PLAN),
      create: overrides.planCreate ?? vi.fn().mockResolvedValue(MOCK_PLAN),
    },
    subscription: {
      findFirst: overrides.subFindFirst ?? vi.fn().mockResolvedValue(MOCK_SUB),
      create: overrides.subCreate ?? vi.fn().mockResolvedValue({ ...MOCK_SUB, status: 'TRIALING' }),
      update:
        overrides.subUpdate ??
        vi.fn().mockImplementation((args) => ({
          ...MOCK_SUB,
          ...args.data,
          plan: MOCK_PLAN,
        })),
    },
    billingInvoice: {
      findMany: overrides.invoiceFindMany ?? vi.fn().mockResolvedValue([]),
    },
    user: {
      count: vi.fn().mockResolvedValue(3),
    },
    agentClientAccess: {
      count: vi.fn().mockResolvedValue(2),
    },
    period: {
      count: vi.fn().mockResolvedValue(1),
    },
    basReturn: {
      count: vi.fn().mockResolvedValue(4),
    },
    evidencePack: {
      count: vi.fn().mockResolvedValue(10),
    },
    ledgerEntry: {
      count: vi.fn().mockResolvedValue(500),
    },
  } as unknown as PrismaClient;
}

describe('BillingService', () => {
  describe('getPlans', () => {
    it('should return active plans ordered by displayOrder', async () => {
      const prisma = createMockPrisma();
      const service = new BillingService(prisma);

      const plans = await service.getPlans();
      expect(plans).toHaveLength(1);
      expect((prisma as any).plan.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        orderBy: { displayOrder: 'asc' },
      });
    });
  });

  describe('getOrCreateSubscription', () => {
    it('should return existing subscription', async () => {
      const prisma = createMockPrisma();
      const service = new BillingService(prisma);

      const sub = await service.getOrCreateSubscription('org_001');
      expect(sub.id).toBe('sub_001');
      expect(sub.status).toBe('ACTIVE');
    });

    it('should create trial subscription when none exists', async () => {
      const subCreate = vi.fn().mockResolvedValue({
        ...MOCK_SUB,
        status: 'TRIALING',
        plan: MOCK_PLAN,
      });
      const prisma = createMockPrisma({
        subFindFirst: vi.fn().mockResolvedValue(null),
        subCreate,
      });
      const service = new BillingService(prisma);

      const sub = await service.getOrCreateSubscription('org_001');
      expect(sub.status).toBe('TRIALING');
      expect(subCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'TRIALING',
            billingCycle: 'MONTHLY',
          }),
        }),
      );
    });

    it('should throw when professional plan not found', async () => {
      const prisma = createMockPrisma({
        subFindFirst: vi.fn().mockResolvedValue(null),
        planFindFirst: vi.fn().mockResolvedValue(null),
      });
      const service = new BillingService(prisma);

      await expect(service.getOrCreateSubscription('org_001')).rejects.toThrow(
        'Professional plan not found',
      );
    });
  });

  describe('changePlan', () => {
    it('should update subscription to new plan', async () => {
      const subUpdate = vi.fn().mockResolvedValue({ ...MOCK_SUB, planId: 'plan_starter' });
      const prisma = createMockPrisma({ subUpdate });
      const service = new BillingService(prisma);

      await service.changePlan('org_001', 'professional');
      expect(subUpdate).toHaveBeenCalled();
    });

    it('should throw when plan not found', async () => {
      const prisma = createMockPrisma({
        planFindFirst: vi.fn().mockResolvedValue(null),
      });
      const service = new BillingService(prisma);

      await expect(service.changePlan('org_001', 'nonexistent')).rejects.toThrow(
        'Plan "nonexistent" not found',
      );
    });

    it('should throw when no subscription exists', async () => {
      const prisma = createMockPrisma({
        subFindFirst: vi.fn().mockResolvedValue(null),
      });
      const service = new BillingService(prisma);

      await expect(service.changePlan('org_001', 'professional')).rejects.toThrow(
        'No subscription found',
      );
    });
  });

  describe('cancelSubscription', () => {
    it('should cancel an active subscription', async () => {
      const subUpdate = vi.fn().mockResolvedValue({
        ...MOCK_SUB,
        status: 'CANCELLED',
        cancelledAt: new Date(),
      });
      const prisma = createMockPrisma({ subUpdate });
      const service = new BillingService(prisma);

      const result = await service.cancelSubscription('org_001');
      expect(subUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'CANCELLED' }),
        }),
      );
    });

    it('should throw when no subscription exists', async () => {
      const prisma = createMockPrisma({
        subFindFirst: vi.fn().mockResolvedValue(null),
      });
      const service = new BillingService(prisma);

      await expect(service.cancelSubscription('org_001')).rejects.toThrow('No subscription found');
    });

    it('should throw when already cancelled', async () => {
      const prisma = createMockPrisma({
        subFindFirst: vi.fn().mockResolvedValue({ ...MOCK_SUB, status: 'CANCELLED' }),
      });
      const service = new BillingService(prisma);

      await expect(service.cancelSubscription('org_001')).rejects.toThrow('already cancelled');
    });
  });

  describe('reactivateSubscription', () => {
    it('should reactivate a cancelled subscription', async () => {
      const subUpdate = vi.fn().mockResolvedValue({ ...MOCK_SUB, status: 'ACTIVE' });
      const prisma = createMockPrisma({
        subFindFirst: vi.fn().mockResolvedValue({ ...MOCK_SUB, status: 'CANCELLED' }),
        subUpdate,
      });
      const service = new BillingService(prisma);

      await service.reactivateSubscription('org_001');
      expect(subUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'ACTIVE', cancelledAt: null }),
        }),
      );
    });

    it('should throw when subscription is not cancelled', async () => {
      const prisma = createMockPrisma();
      const service = new BillingService(prisma);

      await expect(service.reactivateSubscription('org_001')).rejects.toThrow('not cancelled');
    });
  });

  describe('getInvoices', () => {
    it('should return invoices ordered by issuedAt desc', async () => {
      const prisma = createMockPrisma();
      const service = new BillingService(prisma);

      await service.getInvoices('org_001');
      expect((prisma as any).billingInvoice.findMany).toHaveBeenCalledWith({
        where: { organisationId: 'org_001' },
        orderBy: { issuedAt: 'desc' },
      });
    });
  });

  describe('getUsage', () => {
    it('should aggregate usage metrics', async () => {
      const prisma = createMockPrisma();
      const service = new BillingService(prisma);

      const usage = await service.getUsage('org_001');
      expect(usage.users).toBe(3);
      expect(usage.clients).toBe(2);
      expect(usage.periodsThisMonth).toBe(1);
      expect(usage.basLodgmentsThisMonth).toBe(4);
      expect(usage.evidencePacksGenerated).toBe(10);
      expect(usage.storageEstimateBytes).toBe(10 * 51200 + 500 * 1024);
    });
  });

  describe('seedPlans', () => {
    it('should create plans that do not exist', async () => {
      const planCreate = vi.fn().mockResolvedValue(MOCK_PLAN);
      const prisma = createMockPrisma({
        planFindFirst: vi.fn().mockResolvedValue(null), // No existing plans
        planCreate,
      });
      const service = new BillingService(prisma);

      const result = await service.seedPlans();
      expect(result.total).toBe(4);
      expect(planCreate).toHaveBeenCalledTimes(4);
      expect(result.seeded).toBe(4);
    });

    it('should skip existing plans', async () => {
      const planCreate = vi.fn().mockResolvedValue(MOCK_PLAN);
      const prisma = createMockPrisma({
        planFindFirst: vi.fn().mockResolvedValue(MOCK_PLAN), // Already exists
        planCreate,
      });
      const service = new BillingService(prisma);

      const result = await service.seedPlans();
      expect(result.seeded).toBe(0);
      expect(planCreate).not.toHaveBeenCalled();
    });
  });
});
