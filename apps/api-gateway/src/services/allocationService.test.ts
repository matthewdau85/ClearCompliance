// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Allocation Service Tests (Phase S)
 *
 * Tests for allocation calculation, execution, and one-way rule enforcement.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AllocationService } from './allocationService.js';
import { TaxCalculationService } from './taxCalculationService.js';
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
  id: 'acc_super_001',
  organisationId: mockOrganisationId,
  code: 'TAX-SUPER',
  name: 'Super Holding Account',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockOperatingAccount = {
  id: 'acc_operating_001',
  organisationId: mockOrganisationId,
  code: 'OPERATING',
  name: 'Operating Account',
  accountType: 'OPERATING',
  isDesignatedTaxAccount: false,
  createdAt: new Date(),
  updatedAt: new Date(),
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

// Mock ledger entries
const mockPayrollEntry = {
  id: 'entry_payroll_001',
  organisationId: mockOrganisationId,
  accountId: mockOperatingAccount.id,
  periodId: mockPeriodId,
  entryType: 'PAYROLL_GROSS',
  amountCents: 500000, // $5000 gross
  description: 'Weekly payroll',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
  account: mockOperatingAccount,
};

const mockGstEntry = {
  id: 'entry_gst_001',
  organisationId: mockOrganisationId,
  accountId: mockGstAccount.id,
  periodId: mockPeriodId,
  entryType: 'GST_COLLECTED',
  amountCents: 10000, // $100 GST
  description: 'GST on sales',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
  account: mockGstAccount,
};

// Create mock Prisma client
function createMockPrisma(
  overrides?: Partial<{
    period: { findFirst: ReturnType<typeof vi.fn> };
    ledgerEntry: {
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      groupBy: ReturnType<typeof vi.fn>;
    };
    account: { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
    auditLog: {
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
  }>,
): PrismaClient {
  const mock: Record<string, any> = {
    period: {
      findFirst: overrides?.period?.findFirst ?? vi.fn().mockResolvedValue(mockPeriod),
    },
    ledgerEntry: {
      findMany: overrides?.ledgerEntry?.findMany ?? vi.fn().mockResolvedValue([]),
      findFirst: overrides?.ledgerEntry?.findFirst ?? vi.fn().mockResolvedValue(null),
      create:
        overrides?.ledgerEntry?.create ??
        vi.fn().mockImplementation((data) => ({
          id: 'entry_new_001',
          ...data.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      groupBy: overrides?.ledgerEntry?.groupBy ?? vi.fn().mockResolvedValue([]),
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

describe('AllocationService', () => {
  describe('calculateAllocations', () => {
    it.each(['PAYGW', 'SUPER'] as const)(
      'rejects incomplete %s when one of two payroll calculations fails',
      async (taxType) => {
        const second = { ...mockPayrollEntry, id: 'entry_payroll_002', amountCents: 600000 };
        const prisma = createMockPrisma({
          ledgerEntry: {
            findMany: vi.fn().mockResolvedValue([mockPayrollEntry, second]),
            findFirst: vi.fn(),
            create: vi.fn(),
            groupBy: vi.fn(),
          },
        });
        const original = TaxCalculationService.prototype.calculate;
        const spy = vi
          .spyOn(TaxCalculationService.prototype, 'calculate')
          .mockImplementation(function (this: TaxCalculationService, input) {
            if (input.taxType === taxType && input.amountCents === second.amountCents) {
              return Promise.reject(new Error('Synthetic calculation failure'));
            }
            return original.call(this, input);
          });
        try {
          await expect(
            new AllocationService(prisma).calculateAllocations(mockOrganisationId, mockPeriodId),
          ).rejects.toThrow(`${taxType} calculation incomplete`);
        } finally {
          spy.mockRestore();
        }
      },
    );

    it('rejects a known GST liability with no designated GST account', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([
            {
              ...mockGstEntry,
              accountId: mockOperatingAccount.id,
              account: mockOperatingAccount,
            },
          ]),
          findFirst: vi.fn(),
          create: vi.fn(),
          groupBy: vi.fn(),
        },
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockSuperAccount]),
          findFirst: vi.fn(),
        },
      });
      await expect(
        new AllocationService(prisma).calculateAllocations(mockOrganisationId, mockPeriodId),
      ).rejects.toThrow('GST designated account missing');
    });

    it.each([
      ['PAYGW', 'PAYROLL_GROSS'],
      ['SUPER', 'PAYROLL_GROSS'],
      ['FBT', 'FBT_INSTALMENT'],
      ['PAYGI', 'PAYG_INSTALMENT'],
      ['FTC', 'FUEL_TAX_CREDIT'],
      ['WET', 'WET_PAYABLE'],
      ['LCT', 'LCT_PAYABLE'],
    ] as const)(
      'rejects a known %s amount without its designated account',
      async (taxType, entryType) => {
        const accounts = [mockPaygwAccount, mockGstAccount, mockSuperAccount].filter(
          (account) => account.code !== 'TAX-' + taxType,
        );
        const prisma = createMockPrisma({
          ledgerEntry: {
            findMany: vi.fn().mockResolvedValue([{ ...mockPayrollEntry, entryType }]),
            findFirst: vi.fn(),
            create: vi.fn(),
            groupBy: vi.fn(),
          },
          account: { findMany: vi.fn().mockResolvedValue(accounts), findFirst: vi.fn() },
        });
        await expect(
          new AllocationService(prisma).calculateAllocations(mockOrganisationId, mockPeriodId),
        ).rejects.toMatchObject({ taxType, reason: 'MISSING_DESIGNATED_ACCOUNT' });
      },
    );

    it.each([
      'no audit',
      'wrong amount',
      'duplicate audit',
      'wrong reversal',
      'missing source',
    ] as const)('fails closed on reserve provenance ambiguity: %s', async (scenario) => {
      const entry = {
        ...mockGstEntry,
        id: 'reserve-history',
        description: 'Tax allocation for GST',
        amountCents: 10000,
      };
      const audit = {
        entityId: entry.id,
        metadata: {
          taxType: 'GST',
          periodId: mockPeriodId,
          targetAccountId: entry.accountId,
          amountCents: scenario === 'wrong amount' ? 5000 : entry.amountCents,
        },
      };
      const entries =
        scenario === 'wrong reversal'
          ? [
              entry,
              {
                ...entry,
                id: 'reversal',
                entryType: 'REVERSAL',
                reversedEntryId: entry.id,
                amountCents: -1,
              },
            ]
          : [entry];
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue(entries),
          findFirst: vi.fn(),
          create: vi.fn(),
          groupBy: vi.fn(),
        },
        auditLog: {
          findMany: vi
            .fn()
            .mockResolvedValue(
              scenario === 'no audit'
                ? []
                : scenario === 'duplicate audit'
                  ? [audit, audit]
                  : [audit],
            ),
          findFirst: vi.fn(),
          create: vi.fn(),
        },
      });
      await expect(
        new AllocationService(prisma).calculateAllocations(mockOrganisationId, mockPeriodId),
      ).rejects.toMatchObject({ taxType: 'GST', reason: 'AMBIGUOUS_RESERVE_PROVENANCE' });
      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organisationId: mockOrganisationId,
            entityType: 'Allocation',
            action: 'CREATE',
            entityId: { in: [entry.id] },
          }),
        }),
      );
    });

    it('does not net an overfunded category against a different tax shortfall', async () => {
      const gst = {
        ...mockGstEntry,
        accountId: mockOperatingAccount.id,
        account: mockOperatingAccount,
      };
      const paygw = {
        ...mockPayrollEntry,
        id: 'paygw-funded',
        entryType: 'PAYGW_WITHHELD',
        account: mockPaygwAccount,
        accountId: mockPaygwAccount.id,
        amountCents: 5000000,
      };
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([gst, mockPayrollEntry, paygw]),
          findFirst: vi.fn(),
          create: vi.fn(),
          groupBy: vi.fn(),
        },
      });
      const calculated = await new AllocationService(prisma).calculateAllocations(
        mockOrganisationId,
        mockPeriodId,
      );
      expect(calculated.totalGapCents).toBe(
        calculated.recommendations.reduce((sum, r) => sum + r.recommendedAllocationCents, 0),
      );
      expect(calculated.totalGapCents).toBeGreaterThanOrEqual(10000);
    });

    it('should return empty recommendations for period with no entries', async () => {
      const prisma = createMockPrisma();
      const service = new AllocationService(prisma);

      const result = await service.calculateAllocations(mockOrganisationId, mockPeriodId);

      expect(result.periodId).toBe(mockPeriodId);
      expect(result.recommendations).toHaveLength(0);
      expect(result.totalExpectedCents).toBe(0);
      expect(result.totalAllocatedCents).toBe(0);
      expect(result.totalGapCents).toBe(0);
    });

    it('should throw error for non-existent period', async () => {
      const prisma = createMockPrisma({
        period: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new AllocationService(prisma);

      await expect(
        service.calculateAllocations(mockOrganisationId, 'non_existent_period'),
      ).rejects.toThrow('Period not found');
    });

    it('should calculate PAYGW recommendations from payroll entries', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry]),
          create: vi.fn(),
        },
      });
      const service = new AllocationService(prisma);

      const result = await service.calculateAllocations(mockOrganisationId, mockPeriodId);

      // Should have a PAYGW recommendation
      const paygwRec = result.recommendations.find((r) => r.taxType === 'PAYGW');
      expect(paygwRec).toBeDefined();
      expect(paygwRec?.sourceEntryIds).toContain(mockPayrollEntry.id);
      expect(paygwRec?.expectedAmountCents).toBeGreaterThan(0);
      expect(paygwRec?.targetAccountId).toBe(mockPaygwAccount.id);
    });

    it('should calculate GST recommendations from GST collected entries', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockGstEntry]),
          create: vi.fn(),
        },
      });
      const service = new AllocationService(prisma);

      const result = await service.calculateAllocations(mockOrganisationId, mockPeriodId);

      // Should have a GST recommendation
      const gstRec = result.recommendations.find((r) => r.taxType === 'GST');
      expect(gstRec).toBeDefined();
      expect(gstRec?.expectedAmountCents).toBe(10000);
      expect(gstRec?.targetAccountId).toBe(mockGstAccount.id);
    });

    it('should calculate Super recommendations from payroll entries', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry]),
          create: vi.fn(),
        },
      });
      const service = new AllocationService(prisma);

      const result = await service.calculateAllocations(mockOrganisationId, mockPeriodId);

      // Should have a SUPER recommendation
      const superRec = result.recommendations.find((r) => r.taxType === 'SUPER');
      expect(superRec).toBeDefined();
      expect(superRec?.expectedAmountCents).toBeGreaterThan(0);
      expect(superRec?.targetAccountId).toBe(mockSuperAccount.id);
    });

    it('should include plugin ID in result', async () => {
      const prisma = createMockPrisma();
      const service = new AllocationService(prisma);

      const result = await service.calculateAllocations(mockOrganisationId, mockPeriodId);

      expect(result.pluginId).toBe('au-2024');
    });

    it('should calculate gap between expected and allocated', async () => {
      const paygwAllocatedEntry = {
        ...mockPayrollEntry,
        id: 'entry_paygw_allocated',
        entryType: 'PAYGW_WITHHELD',
        amountCents: 50000, // $500 already allocated
        account: mockPaygwAccount,
      };

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry, paygwAllocatedEntry]),
          create: vi.fn(),
        },
      });
      const service = new AllocationService(prisma);

      const result = await service.calculateAllocations(mockOrganisationId, mockPeriodId);

      const paygwRec = result.recommendations.find((r) => r.taxType === 'PAYGW');
      expect(paygwRec?.currentAllocatedCents).toBe(50000);
      expect(paygwRec?.recommendedAllocationCents).toBe(
        Math.max(0, (paygwRec?.expectedAmountCents ?? 0) - 50000),
      );
    });

    it('should return calculatedAt timestamp', async () => {
      const prisma = createMockPrisma();
      const service = new AllocationService(prisma);

      const before = new Date().toISOString();
      const result = await service.calculateAllocations(mockOrganisationId, mockPeriodId);
      const after = new Date().toISOString();

      expect(result.calculatedAt).toBeDefined();
      expect(result.calculatedAt >= before).toBe(true);
      expect(result.calculatedAt <= after).toBe(true);
    });
  });

  describe('executeAllocations', () => {
    const validPaygw = { taxType: 'PAYGW', amountCents: 100, targetAccountId: mockPaygwAccount.id };
    const operatingGst = {
      ...mockGstEntry,
      accountId: mockOperatingAccount.id,
      account: mockOperatingAccount,
      amountCents: 50000,
    };

    it.each([
      ['no liability', [], 'OPEN', [validPaygw]],
      ['archived period', [mockPayrollEntry], 'ARCHIVED', [validPaygw]],
      [
        'wrong tax account',
        [mockPayrollEntry],
        'OPEN',
        [{ ...validPaygw, targetAccountId: mockGstAccount.id }],
      ],
      ['excess amount', [mockPayrollEntry], 'OPEN', [{ ...validPaygw, amountCents: 2000000000 }]],
      ['duplicate tax type', [mockPayrollEntry], 'OPEN', [validPaygw, validPaygw]],
      ['incomplete calculation', [mockPayrollEntry], 'OPEN', [validPaygw]],
    ] as const)(
      'rejects %s before any ledger or audit writes',
      async (label, entries, status, allocations) => {
        const accounts =
          label === 'incomplete calculation'
            ? [mockPaygwAccount, mockGstAccount]
            : [mockPaygwAccount, mockGstAccount, mockSuperAccount];
        const prisma = createMockPrisma({
          period: { findFirst: vi.fn().mockResolvedValue({ ...mockPeriod, status }) },
          account: {
            findMany: vi.fn().mockResolvedValue(accounts),
            findFirst: vi
              .fn()
              .mockImplementation(({ where }) => accounts.find((a) => a.id === where.id) ?? null),
          },
          ledgerEntry: {
            findMany: vi.fn().mockResolvedValue(entries),
            findFirst: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockResolvedValue({ id: 'unexpected-write' }),
            groupBy: vi.fn(),
          },
        });
        await expect(
          new AllocationService(prisma).executeAllocations(mockOrganisationId, {
            periodId: mockPeriodId,
            allocations: [...allocations],
            actorUserId: mockUserId,
          }),
        ).rejects.toThrow();
        expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
        expect(prisma.auditLog.create).not.toHaveBeenCalled();
      },
    );

    it('rejects an entire mixed batch before writing when one target is not in the tenant', async () => {
      const prisma = createMockPrisma({
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockGstAccount, mockSuperAccount]),
          findFirst: vi
            .fn()
            .mockImplementation(({ where }) =>
              where.organisationId === mockOrganisationId && where.id === mockPaygwAccount.id
                ? mockPaygwAccount
                : null,
            ),
        },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry, operatingGst]),
          findFirst: vi.fn(),
          create: vi.fn(),
          groupBy: vi.fn(),
        },
      });
      await expect(
        new AllocationService(prisma).executeAllocations(mockOrganisationId, {
          periodId: mockPeriodId,
          allocations: [
            validPaygw,
            { taxType: 'GST', amountCents: 100, targetAccountId: 'foreign-account' },
          ],
          actorUserId: mockUserId,
        }),
      ).rejects.toMatchObject({ reason: 'INVALID_REQUEST' });
      expect(prisma.account.findFirst).toHaveBeenCalledWith({
        where: { organisationId: mockOrganisationId, id: 'foreign-account' },
      });
      expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
      expect(prisma.auditLog.create).not.toHaveBeenCalled();
    });

    it('serializes fresh checks, returns an exact replay, and refuses a new run after PAYGW is covered', async () => {
      const entries: any[] = [mockPayrollEntry];
      const audits: any[] = [];
      const prisma = createMockPrisma({
        auditLog: {
          findMany: vi.fn().mockImplementation(async () => audits),
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockImplementation(async ({ data }) => {
            audits.push(data);
            return data;
          }),
        },
        ledgerEntry: {
          findMany: vi.fn().mockImplementation(async () => entries),
          findFirst: vi
            .fn()
            .mockImplementation(
              async ({ where }) =>
                entries.find((e) => e.idempotencyKey === where.idempotencyKey) ?? null,
            ),
          create: vi.fn().mockImplementation(async ({ data }) => {
            const entry = { ...data, id: 'new-paygw', account: mockPaygwAccount };
            entries.push(entry);
            return entry;
          }),
          groupBy: vi.fn(),
        },
      });
      const service = new AllocationService(prisma);
      const calculated = await service.calculateAllocations(mockOrganisationId, mockPeriodId);
      const cents = calculated.recommendations.find(
        (r) => r.taxType === 'PAYGW',
      )!.recommendedAllocationCents;
      expect(cents).toBeGreaterThan(0);
      vi.mocked(prisma.ledgerEntry.findMany).mockClear();
      const input = {
        periodId: mockPeriodId,
        allocations: [{ ...validPaygw, amountCents: cents }],
        actorUserId: mockUserId,
        runId: 'synthetic-run-1',
      };
      expect(await service.executeAllocations(mockOrganisationId, input)).toEqual({
        entriesCreated: 1,
        entryIds: ['new-paygw'],
      });
      expect(vi.mocked(prisma.$executeRaw).mock.invocationCallOrder[0]).toBeLessThan(
        vi.mocked(prisma.ledgerEntry.findMany).mock.invocationCallOrder[0],
      );
      expect(await service.executeAllocations(mockOrganisationId, input)).toEqual({
        entriesCreated: 0,
        entryIds: ['new-paygw'],
      });
      await expect(
        service.executeAllocations(mockOrganisationId, { ...input, runId: 'synthetic-run-2' }),
      ).rejects.toMatchObject({ reason: 'STALE_RECOMMENDATION' });
      expect(prisma.ledgerEntry.create).toHaveBeenCalledTimes(1);
      expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['GST', 'GST_COLLECTED'],
      ['FBT', 'FBT_INSTALMENT'],
      ['PAYGI', 'PAYG_INSTALMENT'],
      ['FTC', 'FUEL_TAX_CREDIT'],
      ['WET', 'WET_PAYABLE'],
      ['LCT', 'LCT_PAYABLE'],
    ])(
      'does not count %s reserve postings as new liability sources',
      async (taxType, entryType) => {
        const account = {
          ...mockGstAccount,
          id: 'tax-' + taxType,
          code: 'TAX-' + taxType,
          name: taxType,
        };
        const source = {
          ...mockGstEntry,
          id: 'source',
          account: mockOperatingAccount,
          accountId: mockOperatingAccount.id,
          entryType,
          amountCents: 10000,
        };
        const entries: any[] = [source];
        if (taxType === 'GST')
          entries.push({ ...source, id: 'credit', entryType: 'GST_PAID', amountCents: 2000 });
        const audits: any[] = [];
        const prisma = createMockPrisma({
          account: {
            findMany: vi.fn().mockResolvedValue([account]),
            findFirst: vi.fn().mockResolvedValue(account),
          },
          ledgerEntry: {
            findMany: vi.fn().mockImplementation(async () => entries),
            findFirst: vi
              .fn()
              .mockImplementation(
                async ({ where }) =>
                  entries.find((e) => e.idempotencyKey === where.idempotencyKey) ?? null,
              ),
            create: vi.fn().mockImplementation(async ({ data }) => {
              const e = { ...data, id: 'reserve-' + entries.length, account };
              entries.push(e);
              return e;
            }),
            groupBy: vi.fn(),
          },
          auditLog: {
            findMany: vi.fn().mockImplementation(async () => audits),
            findFirst: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockImplementation(async ({ data }) => {
              audits.push(data);
              return data;
            }),
          },
        });
        const service = new AllocationService(prisma);
        const get = async () =>
          (
            await service.calculateAllocations(mockOrganisationId, mockPeriodId)
          ).recommendations.find((r) => r.taxType === taxType)!;
        const initial = await get();
        const expected = taxType === 'GST' ? 8000 : 10000;
        expect(initial.expectedAmountCents).toBe(expected);
        const allocate = (amountCents: number, runId: string) =>
          service.executeAllocations(mockOrganisationId, {
            periodId: mockPeriodId,
            allocations: [{ taxType, amountCents, targetAccountId: account.id }],
            actorUserId: mockUserId,
            runId,
          });
        const half = expected / 2;
        const first = await allocate(half, 'first');
        expect(first.entriesCreated).toBe(1);
        expect(await get()).toMatchObject({
          expectedAmountCents: expected,
          currentAllocatedCents: half,
          recommendedAllocationCents: half,
        });
        expect((await get()).sourceEntryIds).not.toContain(first.entryIds[0]);
        const second = await allocate(half, 'second');
        expect(second.entriesCreated).toBe(1);
        expect(await get()).toMatchObject({
          expectedAmountCents: expected,
          currentAllocatedCents: expected,
          recommendedAllocationCents: 0,
        });
        await expect(allocate(half, 'third')).rejects.toMatchObject({
          reason: 'STALE_RECOMMENDATION',
        });
        entries.push({
          ...source,
          id: 'reverse',
          account,
          accountId: account.id,
          entryType: 'REVERSAL',
          amountCents: -half,
          reversedEntryId: first.entryIds[0],
        });
        expect(await get()).toMatchObject({
          expectedAmountCents: expected,
          currentAllocatedCents: half,
          recommendedAllocationCents: half,
        });
      },
    );

    it('should create ledger entries for allocations', async () => {
      const createMock = vi.fn().mockImplementation((data) => ({
        id: 'entry_new_001',
        ...data.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry, operatingGst]),
          create: createMock,
        },
      });
      const service = new AllocationService(prisma);

      const result = await service.executeAllocations(mockOrganisationId, {
        periodId: mockPeriodId,
        allocations: [
          {
            taxType: 'PAYGW',
            amountCents: 100000,
            targetAccountId: mockPaygwAccount.id,
          },
        ],
        actorUserId: mockUserId,
      });

      expect(result.entriesCreated).toBe(1);
      expect(result.entryIds).toHaveLength(1);
      expect(createMock).toHaveBeenCalledTimes(1);
    });

    it('should throw error for non-existent period', async () => {
      const prisma = createMockPrisma({
        period: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new AllocationService(prisma);

      await expect(
        service.executeAllocations(mockOrganisationId, {
          periodId: 'non_existent',
          allocations: [
            {
              taxType: 'PAYGW',
              amountCents: 100000,
              targetAccountId: mockPaygwAccount.id,
            },
          ],
          actorUserId: mockUserId,
        }),
      ).rejects.toThrow('Period not found');
    });

    it('should throw error for locked period', async () => {
      const prisma = createMockPrisma({
        period: {
          findFirst: vi.fn().mockResolvedValue({ ...mockPeriod, status: 'LOCKED' }),
        },
      });
      const service = new AllocationService(prisma);

      await expect(
        service.executeAllocations(mockOrganisationId, {
          periodId: mockPeriodId,
          allocations: [
            {
              taxType: 'PAYGW',
              amountCents: 100000,
              targetAccountId: mockPaygwAccount.id,
            },
          ],
          actorUserId: mockUserId,
        }),
      ).rejects.toThrow('Cannot allocate to locked period');
    });

    it('should throw error for non-tax account target', async () => {
      const prisma = createMockPrisma({
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockGstAccount, mockSuperAccount]),
          findFirst: vi.fn().mockResolvedValue(mockOperatingAccount),
        },
      });
      const service = new AllocationService(prisma);

      await expect(
        service.executeAllocations(mockOrganisationId, {
          periodId: mockPeriodId,
          allocations: [
            {
              taxType: 'PAYGW',
              amountCents: 100000,
              targetAccountId: mockOperatingAccount.id,
            },
          ],
          actorUserId: mockUserId,
        }),
      ).rejects.toThrow('is not a designated tax account');
    });

    it('should throw error for zero or negative amount', async () => {
      const prisma = createMockPrisma();
      const service = new AllocationService(prisma);

      await expect(
        service.executeAllocations(mockOrganisationId, {
          periodId: mockPeriodId,
          allocations: [
            {
              taxType: 'PAYGW',
              amountCents: 0,
              targetAccountId: mockPaygwAccount.id,
            },
          ],
          actorUserId: mockUserId,
        }),
      ).rejects.toThrow('Allocation amount must be positive');

      await expect(
        service.executeAllocations(mockOrganisationId, {
          periodId: mockPeriodId,
          allocations: [
            {
              taxType: 'PAYGW',
              amountCents: -100,
              targetAccountId: mockPaygwAccount.id,
            },
          ],
          actorUserId: mockUserId,
        }),
      ).rejects.toThrow('Allocation amount must be positive');
    });

    it('should create audit event for each allocation', async () => {
      const auditCreateMock = vi.fn().mockResolvedValue({ id: 'audit_001' });

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry, operatingGst]),
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: 'entry_new_001' }),
          groupBy: vi.fn(),
        },
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockGstAccount, mockSuperAccount]),
          findFirst: vi
            .fn()
            .mockImplementation(
              ({ where }) =>
                [mockPaygwAccount, mockGstAccount, mockSuperAccount].find(
                  (a) => a.id === where.id,
                ) ?? null,
            ),
        },
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          create: auditCreateMock,
        },
      });
      const service = new AllocationService(prisma);

      await service.executeAllocations(mockOrganisationId, {
        periodId: mockPeriodId,
        allocations: [
          { taxType: 'PAYGW', amountCents: 100000, targetAccountId: mockPaygwAccount.id },
          { taxType: 'GST', amountCents: 50000, targetAccountId: mockGstAccount.id },
        ],
        actorUserId: mockUserId,
        requestId: 'req_test_123',
      });

      // Each allocation should create an audit event
      expect(auditCreateMock).toHaveBeenCalledTimes(2);
    });

    it('should execute multiple allocations', async () => {
      const createMock = vi.fn().mockImplementation((data) => ({
        id: `entry_${Date.now()}_${Math.random()}`,
        ...data.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        account: {
          findMany: vi.fn().mockResolvedValue([mockPaygwAccount, mockGstAccount, mockSuperAccount]),
          findFirst: vi.fn().mockImplementation(({ where }) => {
            if (where.id === mockPaygwAccount.id) return mockPaygwAccount;
            if (where.id === mockGstAccount.id) return mockGstAccount;
            return null;
          }),
        },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry, operatingGst]),
          create: createMock,
        },
      });
      const service = new AllocationService(prisma);

      const result = await service.executeAllocations(mockOrganisationId, {
        periodId: mockPeriodId,
        allocations: [
          { taxType: 'PAYGW', amountCents: 100000, targetAccountId: mockPaygwAccount.id },
          { taxType: 'GST', amountCents: 50000, targetAccountId: mockGstAccount.id },
        ],
        actorUserId: mockUserId,
      });

      expect(result.entriesCreated).toBe(2);
      expect(result.entryIds).toHaveLength(2);
    });
  });

  describe('validateTaxAccountWithdrawal', () => {
    it('rejects a missing or inaccessible account', async () => {
      const prisma = createMockPrisma();
      vi.mocked(prisma.account.findFirst).mockResolvedValueOnce(null);
      expect(
        await new AllocationService(prisma).validateTaxAccountWithdrawal(
          mockOrganisationId,
          'missing',
          -100,
          'ADJUSTMENT',
        ),
      ).toMatchObject({ allowed: false });
    });

    it('should allow deposits to tax accounts', async () => {
      const prisma = createMockPrisma();
      const service = new AllocationService(prisma);

      const result = await service.validateTaxAccountWithdrawal(
        mockOrganisationId,
        mockPaygwAccount.id,
        100000, // positive = deposit
        'PAYGW_WITHHELD',
      );

      expect(result.allowed).toBe(true);
    });

    it('should block withdrawals from tax accounts for non-BAS entries', async () => {
      const prisma = createMockPrisma();
      const service = new AllocationService(prisma);

      const result = await service.validateTaxAccountWithdrawal(
        mockOrganisationId,
        mockPaygwAccount.id,
        -100000, // negative = withdrawal
        'ADJUSTMENT',
      );

      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('BAS payments');
    });

    it('should allow BAS_PAYMENT withdrawals from tax accounts', async () => {
      const prisma = createMockPrisma();
      const service = new AllocationService(prisma);

      const result = await service.validateTaxAccountWithdrawal(
        mockOrganisationId,
        mockPaygwAccount.id,
        -100000, // negative = withdrawal
        'BAS_PAYMENT',
      );

      expect(result.allowed).toBe(true);
    });

    it('should allow any operation on non-tax accounts', async () => {
      const prisma = createMockPrisma({
        account: {
          findMany: vi.fn().mockResolvedValue([]),
          findFirst: vi.fn().mockResolvedValue(mockOperatingAccount),
        },
      });
      const service = new AllocationService(prisma);

      // Withdrawal on operating account
      const result = await service.validateTaxAccountWithdrawal(
        mockOrganisationId,
        mockOperatingAccount.id,
        -100000,
        'ADJUSTMENT',
      );

      expect(result.allowed).toBe(true);
    });

    it('should allow zero amounts', async () => {
      const prisma = createMockPrisma();
      const service = new AllocationService(prisma);

      const result = await service.validateTaxAccountWithdrawal(
        mockOrganisationId,
        mockPaygwAccount.id,
        0,
        'ADJUSTMENT',
      );

      expect(result.allowed).toBe(true);
    });
  });

  describe('getTaxAccountBalances', () => {
    it('should return balances for all tax accounts', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          groupBy: vi
            .fn()
            .mockResolvedValue([{ accountId: mockGstAccount.id, _sum: { amountCents: 80000 } }]),
        },
      });
      const service = new AllocationService(prisma);

      const balances = await service.getTaxAccountBalances(mockOrganisationId);

      expect(balances.length).toBeGreaterThan(0);
      expect(balances.every((b) => typeof b.balanceCents === 'number')).toBe(true);
      expect(balances.every((b) => b.accountId)).toBe(true);
      expect(balances.every((b) => b.accountCode)).toBe(true);
    });

    it('should return empty array when no tax accounts', async () => {
      const prisma = createMockPrisma({
        account: {
          findMany: vi.fn().mockResolvedValue([]),
          findFirst: vi.fn().mockResolvedValue(null),
        },
      });
      const service = new AllocationService(prisma);

      const balances = await service.getTaxAccountBalances(mockOrganisationId);

      expect(balances).toEqual([]);
    });

    it('should sum all entries for each account', async () => {
      const prisma = createMockPrisma({
        account: {
          findMany: vi.fn().mockResolvedValue([mockGstAccount]),
          findFirst: vi.fn().mockResolvedValue(mockGstAccount),
        },
        ledgerEntry: {
          groupBy: vi
            .fn()
            .mockResolvedValue([{ accountId: mockGstAccount.id, _sum: { amountCents: 60000 } }]),
        },
      });
      const service = new AllocationService(prisma);

      const balances = await service.getTaxAccountBalances(mockOrganisationId);

      const gstBalance = balances.find((b) => b.accountCode === mockGstAccount.code);
      expect(gstBalance?.balanceCents).toBe(60000);
    });
  });

  describe('getAllocationHistory', () => {
    it('should return allocation audit events for period', async () => {
      // The implementation now uses Prisma's `metadata: { contains: periodId }`
      // filter, so findMany only returns matching records (server-side filtering).
      const matchingAuditLogs = [
        {
          id: 'audit_1',
          entityType: 'Allocation',
          metadata: JSON.stringify({ periodId: mockPeriodId }),
        },
      ];

      const prisma = createMockPrisma({
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue(matchingAuditLogs),
          create: vi.fn(),
        },
      });
      const service = new AllocationService(prisma);

      const history = await service.getAllocationHistory(mockOrganisationId, mockPeriodId);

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
      const service = new AllocationService(prisma);

      const history = await service.getAllocationHistory(mockOrganisationId, mockPeriodId);

      expect(history).toEqual([]);
    });
  });

  describe('determinism', () => {
    it('should produce identical results for same inputs', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry, mockGstEntry]),
          create: vi.fn(),
        },
      });
      const service = new AllocationService(prisma);

      const result1 = await service.calculateAllocations(mockOrganisationId, mockPeriodId);
      const result2 = await service.calculateAllocations(mockOrganisationId, mockPeriodId);

      // Compare recommendations (excluding calculatedAt which will differ)
      expect(result1.recommendations.length).toBe(result2.recommendations.length);
      expect(result1.totalExpectedCents).toBe(result2.totalExpectedCents);
      expect(result1.totalAllocatedCents).toBe(result2.totalAllocatedCents);
      expect(result1.totalGapCents).toBe(result2.totalGapCents);
      expect(result1.pluginId).toBe(result2.pluginId);
    });

    it('should calculate same tax amounts for same source entries', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([mockPayrollEntry]),
          create: vi.fn(),
        },
      });
      const service = new AllocationService(prisma);

      const results: number[] = [];
      for (let i = 0; i < 10; i++) {
        const result = await service.calculateAllocations(mockOrganisationId, mockPeriodId);
        const paygw = result.recommendations.find((r) => r.taxType === 'PAYGW');
        if (paygw) results.push(paygw.expectedAmountCents);
      }

      // All results should be identical
      expect(results.every((r) => r === results[0])).toBe(true);
    });
  });
});
