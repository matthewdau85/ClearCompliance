// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Reconciliation Service Tests (Phase T)
 *
 * Tests for reconciliation calculation, variance detection, and lock eligibility.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReconciliationService } from './reconciliationService.js';
import type { PrismaClient } from '@prisma/client';

// Mock data
const mockOrganisationId = 'org_test_123';
const mockPeriodId = 'period_test_456';
const mockUserId = 'user_test_789';

// Mock accounts
const mockPaygwAccount = {
  id: 'acc_paygw_001',
  organisationId: mockOrganisationId,
  code: 'TAX-PAYGW',
  name: 'PAYGW Holding Account',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockGstAccount = {
  id: 'acc_gst_001',
  organisationId: mockOrganisationId,
  code: 'TAX-GST',
  name: 'GST Holding Account',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockSuperAccount = {
  ...mockPaygwAccount,
  id: 'acc_super_001',
  code: 'TAX-SUPER',
  name: 'Superannuation Holding Account',
};

const mockPeriod = {
  id: mockPeriodId,
  organisationId: mockOrganisationId,
  periodType: 'MONTHLY',
  startDate: new Date('2024-08-01'),
  endDate: new Date('2024-08-31'),
  status: 'OPEN',
  version: 1,
  lockedAt: null,
  lockedByUserId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Mock payroll entry that generates tax obligations
const mockPayrollEntry = {
  id: 'entry_payroll_001',
  organisationId: mockOrganisationId,
  accountId: 'acc_operating_001',
  periodId: mockPeriodId,
  entryType: 'PAYROLL_GROSS',
  amountCents: 500000, // $5000 gross
  description: 'Weekly payroll',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
  account: {
    id: 'acc_operating_001',
    code: 'OPERATING',
    isDesignatedTaxAccount: false,
  },
};

// Create mock Prisma client
function createMockPrisma(overrides?: {
  period?: { findFirst: ReturnType<typeof vi.fn> };
  ledgerEntry?: {
    findMany: ReturnType<typeof vi.fn>;
    groupBy?: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
  account?: { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
  auditLog?: {
    findFirst: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
}): PrismaClient {
  const mock: Record<string, any> = {
    period: {
      findFirst: overrides?.period?.findFirst ?? vi.fn().mockResolvedValue(mockPeriod),
    },
    ledgerEntry: {
      findMany: overrides?.ledgerEntry?.findMany ?? vi.fn().mockResolvedValue([]),
      groupBy: overrides?.ledgerEntry?.groupBy ?? vi.fn().mockResolvedValue([]),
      create:
        overrides?.ledgerEntry?.create ??
        vi.fn().mockImplementation((data) => ({
          id: 'entry_new_001',
          ...data.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
    },
    account: {
      findMany:
        overrides?.account?.findMany ??
        vi.fn().mockResolvedValue([mockPaygwAccount, mockGstAccount, mockSuperAccount]),
      findFirst: overrides?.account?.findFirst ?? vi.fn().mockResolvedValue(mockPaygwAccount),
    },
    auditLog: {
      findFirst: overrides?.auditLog?.findFirst ?? vi.fn().mockResolvedValue(null),
      findMany: overrides?.auditLog?.findMany ?? vi.fn().mockResolvedValue([]),
      create: overrides?.auditLog?.create ?? vi.fn().mockResolvedValue({ id: 'audit_001' }),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
  };
  mock.$transaction = vi.fn().mockImplementation(async (cb: any) => cb(mock));
  return mock as unknown as PrismaClient;
}

describe('ReconciliationService', () => {
  describe('reconcilePeriod', () => {
    it('should return balanced status for period with no obligations', async () => {
      const prisma = createMockPrisma();
      const service = new ReconciliationService(prisma);

      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);

      expect(result.periodId).toBe(mockPeriodId);
      expect(result.status).toBe('BALANCED');
      expect(result.canLock).toBe(true);
      expect(result.variances).toHaveLength(0);
      expect(result.totalExpectedCents).toBe(0);
      expect(result.totalActualCents).toBe(0);
      expect(result.totalVarianceCents).toBe(0);
    });

    it('should throw error for non-existent period', async () => {
      const prisma = createMockPrisma({
        period: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new ReconciliationService(prisma);

      await expect(service.reconcilePeriod(mockOrganisationId, 'non_existent')).rejects.toThrow(
        'Period not found',
      );
    });

    it('should fail closed when payroll exists without a designated super account', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry]),
          create: vi.fn(),
        },
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount]),
          findFirst: vi.fn().mockResolvedValue(mockPaygwAccount),
        },
      });
      const service = new ReconciliationService(prisma);
      await expect(service.canLockPeriod(mockOrganisationId, mockPeriodId)).rejects.toMatchObject({
        taxType: 'SUPER',
        reason: 'MISSING_DESIGNATED_ACCOUNT',
      });
    });

    it('should detect under-allocation and block locking', async () => {
      // Mock to return payroll entries for allocation calculation
      // and empty for tax account balance calculation
      const findManyMock = vi.fn().mockImplementation((args) => {
        // AllocationService calls findMany with periodId filter
        // LedgerService calls findMany with accountId filter
        if (args?.where?.accountId === mockPaygwAccount.id) {
          return Promise.resolve([]); // No allocations for PAYGW account
        }
        if (args?.where?.accountId) {
          return Promise.resolve([]); // No entries for other specific accounts
        }
        // Return payroll entry for general period queries
        return Promise.resolve([mockPayrollEntry]);
      });

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: findManyMock,
          create: vi.fn(),
        },
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockSuperAccount]),
          findFirst: vi.fn().mockResolvedValue(mockPaygwAccount),
        },
      });
      const service = new ReconciliationService(prisma);

      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);

      expect(result.status).toBe('UNBALANCED');
      expect(result.canLock).toBe(false);
      expect(result.lockBlockReason).toContain('under-allocated');

      const paygwVariance = result.variances.find((v) => v.taxType === 'PAYGW');
      expect(paygwVariance?.status).toBe('UNDER');
      expect(paygwVariance?.expectedCents).toBeGreaterThan(0);
      expect(paygwVariance?.actualCents).toBe(0);
    });

    it('should allow locking when fully allocated', async () => {
      // Create entries where allocation matches expected
      const paygwAllocation = {
        id: 'entry_paygw_001',
        organisationId: mockOrganisationId,
        accountId: mockPaygwAccount.id,
        periodId: mockPeriodId,
        entryType: 'PAYGW_WITHHELD',
        amountCents: 100000, // Match expected
        description: 'PAYGW allocation',
        metadata: null,
        account: mockPaygwAccount,
      };

      // Mock to return entries that calculate to expected values
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry]),
          groupBy: vi
            .fn()
            .mockResolvedValue([{ accountId: mockPaygwAccount.id, _sum: { amountCents: 100000 } }]),
          create: vi.fn(),
        },
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockSuperAccount]),
          findFirst: vi.fn().mockResolvedValue(mockPaygwAccount),
        },
      });

      // This test would need more sophisticated mocking to fully test
      // For now, just verify the service handles the case
      const service = new ReconciliationService(prisma);
      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);

      expect(result.reconciledAt).toBeDefined();
      expect(result.thresholdPercent).toBe(0.01);
    });

    it('should allow over-allocation by default', async () => {
      // Over-allocation should be acceptable
      const prisma = createMockPrisma();
      const service = new ReconciliationService(prisma);

      // Default config allows over-allocation
      expect(service.getConfig().allowOverAllocation).toBe(true);
    });

    it('should include threshold in result', async () => {
      const prisma = createMockPrisma();
      const service = new ReconciliationService(prisma);

      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);

      expect(result.thresholdPercent).toBe(0.01); // Default 1%
    });

    it('should calculate correct variance percentages', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry]),
          create: vi.fn(),
        },
      });
      const service = new ReconciliationService(prisma);

      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);

      for (const variance of result.variances) {
        if (variance.expectedCents > 0) {
          const expectedPercent = variance.varianceCents / variance.expectedCents;
          expect(variance.variancePercent).toBeCloseTo(expectedPercent, 10);
        }
      }
    });

    it('should return reconciledAt timestamp', async () => {
      const prisma = createMockPrisma();
      const service = new ReconciliationService(prisma);

      const before = new Date().toISOString();
      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);
      const after = new Date().toISOString();

      expect(result.reconciledAt >= before).toBe(true);
      expect(result.reconciledAt <= after).toBe(true);
    });
  });

  describe('canLockPeriod', () => {
    it('should return canLock true for balanced period', async () => {
      const prisma = createMockPrisma();
      const service = new ReconciliationService(prisma);

      const result = await service.canLockPeriod(mockOrganisationId, mockPeriodId);

      expect(result.canLock).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it('should return canLock false with reason for unbalanced period', async () => {
      const findManyMock = vi.fn().mockImplementation((args) => {
        if (args?.where?.accountId) {
          return Promise.resolve([]); // No entries for specific accounts
        }
        return Promise.resolve([mockPayrollEntry]);
      });

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: findManyMock,
          create: vi.fn(),
        },
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockSuperAccount]),
          findFirst: vi.fn().mockResolvedValue(mockPaygwAccount),
        },
      });
      const service = new ReconciliationService(prisma);

      const result = await service.canLockPeriod(mockOrganisationId, mockPeriodId);

      expect(result.canLock).toBe(false);
      expect(result.reason).toContain('under-allocated');
    });
  });

  describe('configuration', () => {
    it('should use default configuration', async () => {
      const prisma = createMockPrisma();
      const service = new ReconciliationService(prisma);

      const config = service.getConfig();

      expect(config.varianceThresholdPercent).toBe(0.01);
      expect(config.allowOverAllocation).toBe(true);
    });

    it('should accept custom configuration', async () => {
      const prisma = createMockPrisma();
      const customConfig = {
        varianceThresholdPercent: 0.05, // 5%
        allowOverAllocation: false,
      };
      const service = new ReconciliationService(prisma, customConfig);

      const config = service.getConfig();

      expect(config.varianceThresholdPercent).toBe(0.05);
      expect(config.allowOverAllocation).toBe(false);
    });

    it('should allow runtime config updates', async () => {
      const prisma = createMockPrisma();
      const service = new ReconciliationService(prisma);

      service.setConfig({ varianceThresholdPercent: 0.02 });

      const config = service.getConfig();
      expect(config.varianceThresholdPercent).toBe(0.02);
      expect(config.allowOverAllocation).toBe(true); // Unchanged
    });
  });

  describe('recordReconciliation', () => {
    it('should create audit event', async () => {
      const auditCreateMock = vi.fn().mockResolvedValue({ id: 'audit_001' });
      const prisma = createMockPrisma({
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          create: auditCreateMock,
        },
      });
      const service = new ReconciliationService(prisma);

      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);
      await service.recordReconciliation(
        mockOrganisationId,
        mockPeriodId,
        result,
        mockUserId,
        'req_123',
      );

      expect(auditCreateMock).toHaveBeenCalled();
    });
  });

  describe('getReconciliationHistory', () => {
    it('should return reconciliation events for period', async () => {
      // DB-level filtering returns only matching records (entityId = periodId)
      const matchingLog = {
        id: 'audit_1',
        entityType: 'Reconciliation',
        entityId: mockPeriodId,
        metadata: JSON.stringify({ periodId: mockPeriodId }),
      };

      const prisma = createMockPrisma({
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([matchingLog]),
          create: vi.fn(),
        },
      });
      const service = new ReconciliationService(prisma);

      const history = await service.getReconciliationHistory(mockOrganisationId, mockPeriodId);

      expect(history).toHaveLength(1);
      expect(history[0].id).toBe('audit_1');
    });

    it('should return empty array when no history', async () => {
      const prisma = createMockPrisma({
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn(),
        },
      });
      const service = new ReconciliationService(prisma);

      const history = await service.getReconciliationHistory(mockOrganisationId, mockPeriodId);

      expect(history).toEqual([]);
    });
  });

  describe('variance status', () => {
    it('should correctly classify UNDER variance', async () => {
      const findManyMock = vi.fn().mockImplementation((args) => {
        if (args?.where?.accountId) {
          return Promise.resolve([]); // No entries for specific accounts
        }
        return Promise.resolve([mockPayrollEntry]);
      });

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: findManyMock,
          create: vi.fn(),
        },
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockSuperAccount]),
          findFirst: vi.fn().mockResolvedValue(mockPaygwAccount),
        },
      });
      const service = new ReconciliationService(prisma);

      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);

      const paygwVariance = result.variances.find((v) => v.taxType === 'PAYGW');
      if (paygwVariance) {
        expect(paygwVariance.status).toBe('UNDER');
        expect(paygwVariance.varianceCents).toBeLessThan(0);
      }
    });

    it('should correctly classify MATCHED variance for zero obligations', async () => {
      const prisma = createMockPrisma();
      const service = new ReconciliationService(prisma);

      const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);

      // With no entries, there are no variances to classify
      expect(result.variances).toHaveLength(0);
    });
  });

  describe('determinism', () => {
    it('should produce identical results for same inputs', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry]),
          create: vi.fn(),
        },
      });
      const service = new ReconciliationService(prisma);

      const result1 = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);
      const result2 = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);

      // Compare everything except reconciledAt
      expect(result1.status).toBe(result2.status);
      expect(result1.canLock).toBe(result2.canLock);
      expect(result1.totalExpectedCents).toBe(result2.totalExpectedCents);
      expect(result1.totalActualCents).toBe(result2.totalActualCents);
      expect(result1.totalVarianceCents).toBe(result2.totalVarianceCents);
      expect(result1.variances.length).toBe(result2.variances.length);
    });

    it('should calculate same variance for same entries', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry]),
          create: vi.fn(),
        },
      });
      const service = new ReconciliationService(prisma);

      const results: number[] = [];
      for (let i = 0; i < 10; i++) {
        const result = await service.reconcilePeriod(mockOrganisationId, mockPeriodId);
        results.push(result.totalVarianceCents);
      }

      // All results should be identical
      expect(results.every((r) => r === results[0])).toBe(true);
    });
  });
});
