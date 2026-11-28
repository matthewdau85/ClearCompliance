// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Service Tests
 *
 * Tests for BAS preparation, lodgment, auto-payment, and field mapping.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import { BasService } from './basService.js';
import type { LodgementTransmitter } from './sbrSubmissionService.js';
import type { PrismaClient } from '@prisma/client';

// Mock data
const mockOrganisationId = 'org_test_bas';
const mockPeriodId = 'period_locked_001';
const mockUserId = 'user_owner_001';

const mockLockedPeriod = {
  id: mockPeriodId,
  organisationId: mockOrganisationId,
  periodType: 'QUARTERLY',
  startDate: new Date('2025-10-01T00:00:00.000Z'),
  endDate: new Date('2025-12-31T23:59:59.999Z'),
  status: 'LOCKED',
  version: 2,
  lockedAt: new Date('2026-01-05T00:00:00.000Z'),
  lockedByUserId: mockUserId,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockOpenPeriod = {
  ...mockLockedPeriod,
  id: 'period_open_001',
  status: 'OPEN',
  lockedAt: null,
  lockedByUserId: null,
};

const mockPaygwAccount = {
  id: 'acc_paygw_bas',
  organisationId: mockOrganisationId,
  code: 'TAX-PAYGW',
  name: 'PAYGW Holding',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockGstAccount = {
  id: 'acc_gst_bas',
  organisationId: mockOrganisationId,
  code: 'TAX-GST',
  name: 'GST Holding',
  accountType: 'TAX_OBLIGATION',
  isDesignatedTaxAccount: true,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockOperatingAccount = {
  id: 'acc_operating_bas',
  organisationId: mockOrganisationId,
  code: 'OPERATING-CASH',
  name: 'Operating',
  accountType: 'OPERATING',
  isDesignatedTaxAccount: false,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Mock ledger entries for a period
const mockPayrollEntry1 = {
  id: 'entry_payroll_001',
  organisationId: mockOrganisationId,
  accountId: mockOperatingAccount.id,
  periodId: mockPeriodId,
  entryType: 'PAYROLL_GROSS',
  amountCents: 270000, // $2,700
  description: 'Oct payroll',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-10-15'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPayrollEntry2 = {
  id: 'entry_payroll_002',
  organisationId: mockOrganisationId,
  accountId: mockOperatingAccount.id,
  periodId: mockPeriodId,
  entryType: 'PAYROLL_GROSS',
  amountCents: 270000, // $2,700
  description: 'Nov payroll',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-11-15'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPayrollEntry3 = {
  id: 'entry_payroll_003',
  organisationId: mockOrganisationId,
  accountId: mockOperatingAccount.id,
  periodId: mockPeriodId,
  entryType: 'PAYROLL_GROSS',
  amountCents: 270000, // $2,700
  description: 'Dec payroll',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-12-15'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPaygwEntry1 = {
  id: 'entry_paygw_001',
  organisationId: mockOrganisationId,
  accountId: mockPaygwAccount.id,
  periodId: mockPeriodId,
  entryType: 'PAYGW_WITHHELD',
  amountCents: 13500, // $135
  description: 'Oct PAYGW',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-10-15'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPaygwEntry2 = {
  id: 'entry_paygw_002',
  organisationId: mockOrganisationId,
  accountId: mockPaygwAccount.id,
  periodId: mockPeriodId,
  entryType: 'PAYGW_WITHHELD',
  amountCents: 13500,
  description: 'Nov PAYGW',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-11-15'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPaygwEntry3 = {
  id: 'entry_paygw_003',
  organisationId: mockOrganisationId,
  accountId: mockPaygwAccount.id,
  periodId: mockPeriodId,
  entryType: 'PAYGW_WITHHELD',
  amountCents: 13500,
  description: 'Dec PAYGW',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-12-15'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockGstCollectedEntry1 = {
  id: 'entry_gst_coll_001',
  organisationId: mockOrganisationId,
  accountId: mockGstAccount.id,
  periodId: mockPeriodId,
  entryType: 'GST_COLLECTED',
  amountCents: 13000, // $130
  description: 'GST on sales Oct',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-10-20'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockGstCollectedEntry2 = {
  id: 'entry_gst_coll_002',
  organisationId: mockOrganisationId,
  accountId: mockGstAccount.id,
  periodId: mockPeriodId,
  entryType: 'GST_COLLECTED',
  amountCents: 13000,
  description: 'GST on sales Nov',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-11-20'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockGstCollectedEntry3 = {
  id: 'entry_gst_coll_003',
  organisationId: mockOrganisationId,
  accountId: mockGstAccount.id,
  periodId: mockPeriodId,
  entryType: 'GST_COLLECTED',
  amountCents: 13000,
  description: 'GST on sales Dec',
  metadata: null,
  idempotencyKey: null,
  postedAt: new Date('2025-12-20'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const allMockEntries = [
  mockPayrollEntry1,
  mockPayrollEntry2,
  mockPayrollEntry3,
  mockPaygwEntry1,
  mockPaygwEntry2,
  mockPaygwEntry3,
  mockGstCollectedEntry1,
  mockGstCollectedEntry2,
  mockGstCollectedEntry3,
];

// Create mock Prisma client
function createMockPrisma(overrides?: {
  period?: { findFirst?: ReturnType<typeof vi.fn> };
  ledgerEntry?: {
    findMany?: ReturnType<typeof vi.fn>;
    create?: ReturnType<typeof vi.fn>;
  };
  account?: {
    findMany?: ReturnType<typeof vi.fn>;
    findFirst?: ReturnType<typeof vi.fn>;
  };
  auditLog?: {
    findFirst?: ReturnType<typeof vi.fn>;
    findMany?: ReturnType<typeof vi.fn>;
    create?: ReturnType<typeof vi.fn>;
  };
  organisation?: {
    findUnique?: ReturnType<typeof vi.fn>;
  };
  obligation?: {
    upsert?: ReturnType<typeof vi.fn>;
  };
  basReturn?: {
    create?: ReturnType<typeof vi.fn>;
    findFirst?: ReturnType<typeof vi.fn>;
    findMany?: ReturnType<typeof vi.fn>;
    update?: ReturnType<typeof vi.fn>;
    updateMany?: ReturnType<typeof vi.fn>;
  };
  $transaction?: ReturnType<typeof vi.fn>;
}): PrismaClient {
  const basReturnCreateMock =
    overrides?.basReturn?.create ??
    vi.fn().mockImplementation((args) => ({
      id: 'bas_return_001',
      ...args.data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

  const basReturnUpdateMock =
    overrides?.basReturn?.update ??
    vi.fn().mockImplementation((args) => ({
      id: args.where.id,
      organisationId: mockOrganisationId,
      periodId: mockPeriodId,
      ...args.data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

  let entryCounter = 0;
  const ledgerCreateMock =
    overrides?.ledgerEntry?.create ??
    vi.fn().mockImplementation((args) => ({
      id: `payment_entry_${++entryCounter}`,
      ...args.data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

  const prisma: Record<string, any> = {
    period: {
      findFirst: overrides?.period?.findFirst ?? vi.fn().mockResolvedValue(mockLockedPeriod),
    },
    organisation: {
      findUnique:
        overrides?.organisation?.findUnique ??
        vi
          .fn()
          .mockResolvedValue({ simplerBas: false, gstRegistered: true, basFrequency: 'QUARTERLY' }),
    },
    obligation: {
      upsert:
        overrides?.obligation?.upsert ??
        vi.fn().mockImplementation((args) => ({
          id: 'obligation_paygw_001',
          ...args.create,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
    },
    ledgerEntry: {
      findMany: overrides?.ledgerEntry?.findMany ?? vi.fn().mockResolvedValue(allMockEntries),
      create: ledgerCreateMock,
    },
    account: {
      findMany:
        overrides?.account?.findMany ??
        vi.fn().mockResolvedValue([mockPaygwAccount, mockGstAccount]),
      findFirst: overrides?.account?.findFirst ?? vi.fn().mockResolvedValue(null),
    },
    auditLog: {
      findFirst: overrides?.auditLog?.findFirst ?? vi.fn().mockResolvedValue(null),
      findMany: overrides?.auditLog?.findMany ?? vi.fn().mockResolvedValue([]),
      create: overrides?.auditLog?.create ?? vi.fn().mockResolvedValue({ id: 'audit_001' }),
    },
    basReturn: {
      create: basReturnCreateMock,
      findFirst:
        overrides?.basReturn?.findFirst ??
        vi.fn().mockResolvedValue({
          id: 'bas_return_001',
          organisationId: mockOrganisationId,
          periodId: mockPeriodId,
          status: 'DRAFT',
          w2AmountWithheldCents: 40500,
          w4TotalPAYGWCents: 40500,
          gstPayableCents: 39000,
          label5APayableCents: 0,
          f1AtoInstalmentCents: 0,
          label7DFuelTaxCreditCents: 0,
          totalPayableCents: 79500,
          autoPayOnLodge: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      findMany: overrides?.basReturn?.findMany ?? vi.fn().mockResolvedValue([]),
      update: basReturnUpdateMock,
      updateMany: overrides?.basReturn?.updateMany ?? vi.fn().mockResolvedValue({ count: 1 }),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
  };
  prisma.$transaction =
    overrides?.$transaction ??
    vi
      .fn()
      .mockImplementation(async (fn: (tx: PrismaClient) => Promise<unknown>) =>
        fn(prisma as unknown as PrismaClient),
      );

  return prisma;
}

// Fake SBR transmitter for lodgeAndPay: the real SbrSubmissionService is
// tested in sbrSubmissionService.test.ts. By default it reports a simulated
// acceptance, which is what lodgeAndPay sees with SIMULATION_MODE on.
function makeSbrStub(result: Record<string, unknown> = {}) {
  return {
    transmitBasLodgement: vi.fn().mockResolvedValue({
      submissionId: 'sbr-1',
      status: 'ACCEPTED',
      simulated: true,
      ...result,
    }),
  } as unknown as LodgementTransmitter;
}

describe('BasService', () => {
  describe('prepareBas', () => {
    it('should aggregate ledger entries into BAS fields correctly', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId);

      // W1 = sum of PAYROLL_GROSS (3 x $2,700 = $8,100)
      expect(result.w1TotalSalaryWagesCents).toBe(810000);
      // W2 = sum of PAYGW_WITHHELD (3 x $135 = $405)
      expect(result.w2AmountWithheldCents).toBe(40500);
      // W4 = W2
      expect(result.w4TotalPAYGWCents).toBe(40500);
      // 1A = sum of GST_COLLECTED (3 x $130 = $390)
      expect(result.label1AGSTOnSalesCents).toBe(39000);
      // 1B = sum of GST_PAID (none)
      expect(result.label1BGSTPurchasesCents).toBe(0);
      // GST payable = 1A - 1B = $390
      expect(result.gstPayableCents).toBe(39000);
      // Label 9 = GST payable + W4 = $390 + $405 = $795
      expect(result.totalPayableCents).toBe(79500);
    });

    it('should build fieldMapping with correct source entry IDs', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId);

      const mapping = result.fieldMapping as any;
      expect(mapping).toBeDefined();

      // W1 should reference payroll entries
      expect(mapping.w1.sourceEntryIds).toEqual([
        mockPayrollEntry1.id,
        mockPayrollEntry2.id,
        mockPayrollEntry3.id,
      ]);

      // W2 should reference PAYGW entries
      expect(mapping.w2.sourceEntryIds).toEqual([
        mockPaygwEntry1.id,
        mockPaygwEntry2.id,
        mockPaygwEntry3.id,
      ]);

      // 1A should reference GST_COLLECTED entries
      expect(mapping.label1A.sourceEntryIds).toEqual([
        mockGstCollectedEntry1.id,
        mockGstCollectedEntry2.id,
        mockGstCollectedEntry3.id,
      ]);

      // 1B should be empty (no GST_PAID entries)
      expect(mapping.label1B.sourceEntryIds).toEqual([]);

      // Calculated fields should have formulas
      expect(mapping.gstPayable.formula).toBe('1A - 1B');
      expect(mapping.label9.formula).toBe(
        'gstPayable + W4 + W5 + 5A + effectiveFBT + 1C + 7A - Label4 - label5AInstalmentCredit - 5B - 6A - 6B - 7B - 7D',
      );
    });

    it('should require LOCKED period', async () => {
      const prisma = createMockPrisma({
        period: { findFirst: vi.fn().mockResolvedValue(mockOpenPeriod) },
      });
      const service = new BasService(prisma);

      await expect(
        service.prepareBas(mockOrganisationId, 'period_open_001', mockUserId),
      ).rejects.toThrow('BAS can only be prepared from a LOCKED period');
    });

    it('should throw error for non-existent period', async () => {
      const prisma = createMockPrisma({
        period: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      await expect(
        service.prepareBas(mockOrganisationId, 'nonexistent', mockUserId),
      ).rejects.toThrow('Period not found');
    });

    it('should create record with DRAFT status', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: 'bas_return_draft',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: { create: createMock, findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId);

      expect(result.status).toBe('DRAFT');
      expect(createMock).toHaveBeenCalledTimes(1);
      expect(createMock.mock.calls[0][0].data.status).toBe('DRAFT');
    });

    it('should set autoPayOnLodge from parameter', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: 'bas_return_nopay',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: { create: createMock, findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      await service.prepareBas(
        mockOrganisationId,
        mockPeriodId,
        mockUserId,
        false, // autoPayOnLodge = false
      );

      expect(createMock.mock.calls[0][0].data.autoPayOnLodge).toBe(false);
    });

    it('should handle period with no entries (zero BAS)', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: { findMany: vi.fn().mockResolvedValue([]) },
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId);

      expect(result.w1TotalSalaryWagesCents).toBe(0);
      expect(result.w2AmountWithheldCents).toBe(0);
      expect(result.label1AGSTOnSalesCents).toBe(0);
      expect(result.totalPayableCents).toBe(0);
    });

    it('should emit audit event on preparation', async () => {
      const auditCreateMock = vi.fn().mockResolvedValue({ id: 'audit_bas_001' });
      const prisma = createMockPrisma({
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          create: auditCreateMock,
        },
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      await service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId);

      // 2 audit events: BasReturn creation + PAYGW obligation creation
      expect(auditCreateMock).toHaveBeenCalledTimes(2);
      const basAudit = auditCreateMock.mock.calls[0][0].data;
      expect(basAudit.entityType).toBe('BasReturn');
      expect(basAudit.action).toBe('CREATE');
      const obligationAudit = auditCreateMock.mock.calls[1][0].data;
      expect(obligationAudit.entityType).toBe('Obligation');
      expect(obligationAudit.action).toBe('CREATE');
    });

    it('should reject duplicate preparation when non-REJECTED BAS exists', async () => {
      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'bas_return_existing',
            organisationId: mockOrganisationId,
            status: 'DRAFT',
          }),
        },
      });
      const service = new BasService(prisma);

      await expect(
        service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId),
      ).rejects.toThrow(
        'A BAS return already exists for this period. Delete the existing draft first.',
      );
    });

    it('should include W3 ABN withholding in W4 total', async () => {
      const abnEntry = {
        id: 'entry_abn_001',
        organisationId: mockOrganisationId,
        accountId: mockPaygwAccount.id,
        periodId: mockPeriodId,
        entryType: 'ABN_WITHHOLDING',
        amountCents: 5000,
        description: 'ABN withholding',
        metadata: null,
        idempotencyKey: null,
        postedAt: new Date('2025-11-15'),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([...allMockEntries, abnEntry]),
        },
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId);

      // W3 should be the ABN withholding amount
      expect(result.w3AbnWithholdingCents).toBe(5000);
      // W4 = W2 + W3 = 40500 + 5000 = 45500
      expect(result.w4TotalPAYGWCents).toBe(45500);
      // Label 9 should include the updated W4
      expect(result.totalPayableCents).toBe(39000 + 45500); // gstPayable + W4
    });

    it('should set paymentDueDate based on period type and end date', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId);

      // Q2 (Oct-Dec) → due Feb 28 next year
      expect(result.paymentDueDate).toBeDefined();
      const dueDate = new Date(result.paymentDueDate);
      expect(dueDate.getUTCMonth()).toBe(1); // February (0-indexed)
      expect(dueDate.getUTCDate()).toBe(28);
      expect(dueDate.getUTCFullYear()).toBe(2026);
    });

    it('should populate T/F fields from overrides and calculate T11/5A', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: 'bas_return_tf',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: { create: createMock, findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(
        mockOrganisationId,
        mockPeriodId,
        mockUserId,
        true,
        undefined,
        {
          t1InstalmentIncomeCents: 5000000, // $50,000 income
          t2InstalmentRateBasisPts: 800, // 8.00%
          f2EstimatedTotalFBTCents: 120000, // $1,200
        },
      );

      // T11 = T1 × T2 / 10000 = 5000000 × 800 / 10000 = 400000 ($4,000)
      expect(result.t11CalculatedCents).toBe(400000);
      // 5A = T11 (rate method, no variation)
      expect(result.label5APayableCents).toBe(400000);
      // No variation recorded
      expect(result.t3VariedRateBasisPts).toBe(0);
      expect(result.t4ReasonCode).toBe('');
      expect(result.t7AtoAmountCents).toBe(0);
      expect(result.t8EstimatedTaxCents).toBe(0);
      expect(result.t9VariedAmountCents).toBe(0);
      // T1/T2 stored
      expect(result.t1InstalmentIncomeCents).toBe(5000000);
      expect(result.t2InstalmentRateBasisPts).toBe(800);
      // F2 stored
      expect(result.f2EstimatedTotalFBTCents).toBe(120000);
    });

    it('should use T9 varied amount (Option 1) over T11 when provided', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: 'bas_return_t9',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: { create: createMock, findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(
        mockOrganisationId,
        mockPeriodId,
        mockUserId,
        true,
        undefined,
        {
          t1InstalmentIncomeCents: 5000000,
          t2InstalmentRateBasisPts: 800,
          t9VariedAmountCents: 250000, // $2,500 varied — overrides T11
          t8EstimatedTaxCents: 1000000, // $10,000 estimated tax for the year
          t4ReasonCode: '1', // income changed
        },
      );

      // T11 still calculated from T1 x T2
      expect(result.t11CalculatedCents).toBe(400000);
      // 5A = T9 (varied amount overrides T11)
      expect(result.label5APayableCents).toBe(250000);
      expect(result.t9VariedAmountCents).toBe(250000);
      expect(result.t8EstimatedTaxCents).toBe(1000000);
      expect(result.t4ReasonCode).toBe('1');
    });

    it('should use T3 varied rate for T11 and 5A when the rate is varied', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: 'bas_return_t3',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: { create: createMock, findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(
        mockOrganisationId,
        mockPeriodId,
        mockUserId,
        true,
        undefined,
        {
          t1InstalmentIncomeCents: 5000000,
          t2InstalmentRateBasisPts: 800,
          t3VariedRateBasisPts: 500, // 5.00% varied rate
          t4ReasonCode: '1',
        },
      );

      // T11 = T1 x T3 / 10000 = 5000000 x 500 / 10000 = 250000
      expect(result.t11CalculatedCents).toBe(250000);
      expect(result.label5APayableCents).toBe(250000);
      expect(result.t3VariedRateBasisPts).toBe(500);
      expect(result.t4ReasonCode).toBe('1');
    });

    it('should use F3 varied FBT in Label 9 instead of F1', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({
        id: 'bas_return_f3',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      // Add an FBT ledger entry so F1 is non-zero
      const fbtEntry = {
        id: 'entry_fbt_001',
        organisationId: mockOrganisationId,
        accountId: mockGstAccount.id,
        periodId: mockPeriodId,
        entryType: 'FBT_INSTALMENT',
        amountCents: 80000, // F1 = $800 from ledger
        description: 'FBT instalment',
        metadata: null,
        idempotencyKey: null,
        postedAt: new Date('2025-11-20'),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([...allMockEntries, fbtEntry]),
        },
        basReturn: { create: createMock, findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(
        mockOrganisationId,
        mockPeriodId,
        mockUserId,
        true,
        undefined,
        {
          f3VariedAmountCents: 50000, // $500 varied — overrides F1 $800
        },
      );

      // F1 from ledger
      expect(result.f1AtoInstalmentCents).toBe(80000);
      // F3 varied
      expect(result.f3VariedAmountCents).toBe(50000);
      // Label 9 uses F3 (50000) instead of F1 (80000)
      // = gstPayable(39000) + W4(40500) + W5(0) + 5A(0) + effectiveFBT(50000) + ...
      // = 39000 + 40500 + 50000 = 129500
      expect(result.totalPayableCents).toBe(129500);
    });

    it('should calculate derived G fields from base values', async () => {
      const gstPaidEntry = {
        id: 'entry_gst_paid_001',
        organisationId: mockOrganisationId,
        accountId: mockGstAccount.id,
        periodId: mockPeriodId,
        entryType: 'GST_PAID',
        amountCents: 8000,
        description: 'GST on purchases',
        metadata: null,
        idempotencyKey: null,
        postedAt: new Date('2025-11-20'),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([...allMockEntries, gstPaidEntry]),
        },
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      const result = await service.prepareBas(mockOrganisationId, mockPeriodId, mockUserId);

      // 1B should include GST_PAID entries
      expect(result.label1BGSTPurchasesCents).toBe(8000);
      // GST payable = 1A - 1B = 39000 - 8000 = 31000
      expect(result.gstPayableCents).toBe(31000);
    });
  });

  describe('lodgeAndPay', () => {
    it('should create BAS_PAYMENT entries on correct tax accounts', async () => {
      const ledgerCreateMock = vi.fn().mockImplementation((args) => ({
        id: `payment_${args.data.accountId}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue(allMockEntries),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_001', mockUserId);

      // Should create 2 payment entries: PAYGW + GST
      expect(ledgerCreateMock).toHaveBeenCalledTimes(2);

      // First call: PAYGW payment
      const paygwCall = ledgerCreateMock.mock.calls[0][0].data;
      expect(paygwCall.accountId).toBe(mockPaygwAccount.id);
      expect(paygwCall.entryType).toBe('BAS_PAYMENT');
      expect(paygwCall.amountCents).toBe(-40500); // Negative = withdrawal

      // Second call: GST payment
      const gstCall = ledgerCreateMock.mock.calls[1][0].data;
      expect(gstCall.accountId).toBe(mockGstAccount.id);
      expect(gstCall.entryType).toBe('BAS_PAYMENT');
      expect(gstCall.amountCents).toBe(-39000); // Negative = withdrawal
    });

    it('should create correct negative amounts matching BAS fields', async () => {
      const ledgerCreateMock = vi.fn().mockImplementation((args) => ({
        id: `payment_${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'bas_return_custom',
            organisationId: mockOrganisationId,
            periodId: mockPeriodId,
            status: 'DRAFT',
            w2AmountWithheldCents: 12345,
            w4TotalPAYGWCents: 12345,
            gstPayableCents: 67890,
            label5APayableCents: 0,
            f1AtoInstalmentCents: 0,
            label7DFuelTaxCreditCents: 0,
            totalPayableCents: 80235,
            autoPayOnLodge: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_custom', mockUserId);

      const paygwPayment = ledgerCreateMock.mock.calls[0][0].data;
      expect(paygwPayment.amountCents).toBe(-12345);

      const gstPayment = ledgerCreateMock.mock.calls[1][0].data;
      expect(gstPayment.amountCents).toBe(-67890);
    });

    it('should store payment entry IDs on BasReturn', async () => {
      const updateMock = vi.fn().mockImplementation((args) => ({
        id: args.where.id,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: { update: updateMock },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_001', mockUserId);

      // Should have called update at least twice (LODGED, then PAID)
      expect(updateMock).toHaveBeenCalled();

      // Last update should contain paymentEntryIds
      const lastCall = updateMock.mock.calls[updateMock.mock.calls.length - 1][0];
      expect(lastCall.data.paymentEntryIds).toBeDefined();
      expect(lastCall.data.status).toBe('PAID');
      expect(lastCall.data.paidAt).toBeDefined();
    });

    it('should require DRAFT status', async () => {
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue({ status: 'LODGED' }),
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await expect(
        service.lodgeAndPay(mockOrganisationId, 'bas_return_lodged', mockUserId),
      ).rejects.toThrow('Only DRAFT BAS returns can be lodged');
    });

    it('should throw error for non-existent BAS return', async () => {
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue(null),
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await expect(
        service.lodgeAndPay(mockOrganisationId, 'nonexistent', mockUserId),
      ).rejects.toThrow('BAS return not found');
    });

    it('should set status to LODGED only when autoPayOnLodge is false', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });

      const findFirstMock = vi.fn().mockResolvedValue({
        id: 'bas_return_nopay',
        organisationId: mockOrganisationId,
        periodId: mockPeriodId,
        status: 'DRAFT',
        w2AmountWithheldCents: 40500,
        w4TotalPAYGWCents: 40500,
        gstPayableCents: 39000,
        label5APayableCents: 0,
        f1AtoInstalmentCents: 0,
        label7DFuelTaxCreditCents: 0,
        totalPayableCents: 79500,
        autoPayOnLodge: false, // Auto-pay disabled
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const ledgerCreateMock = vi.fn();

      const prisma = createMockPrisma({
        basReturn: { findFirst: findFirstMock, updateMany: updateManyMock },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_nopay', mockUserId);

      // Should atomically transition to LODGED via updateMany
      expect(updateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'DRAFT' }),
          data: expect.objectContaining({ status: 'LODGED' }),
        }),
      );
      // Should NOT create payment entries
      expect(ledgerCreateMock).not.toHaveBeenCalled();
    });

    it('should override autoPayOnLodge when parameter is provided', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });

      const findFirstMock = vi.fn().mockResolvedValue({
        id: 'bas_return_override',
        organisationId: mockOrganisationId,
        periodId: mockPeriodId,
        status: 'DRAFT',
        w2AmountWithheldCents: 40500,
        w4TotalPAYGWCents: 40500,
        gstPayableCents: 39000,
        label5APayableCents: 0,
        f1AtoInstalmentCents: 0,
        label7DFuelTaxCreditCents: 0,
        totalPayableCents: 79500,
        autoPayOnLodge: true, // Set to auto-pay
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const ledgerCreateMock = vi.fn();

      const prisma = createMockPrisma({
        basReturn: { findFirst: findFirstMock, updateMany: updateManyMock },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      // Override to false at lodge time
      await service.lodgeAndPay(
        mockOrganisationId,
        'bas_return_override',
        mockUserId,
        false, // override autoPayOnLodge
      );

      // Should atomically transition to LODGED via updateMany
      expect(updateManyMock).toHaveBeenCalled();
      // Should NOT create payment entries (overridden to false)
      expect(ledgerCreateMock).not.toHaveBeenCalled();
    });

    it('should include BAS reference in payment descriptions', async () => {
      const ledgerCreateMock = vi.fn().mockImplementation((args) => ({
        id: `payment_${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_001', mockUserId);

      const paygwDesc = ledgerCreateMock.mock.calls[0][0].data.description;
      expect(paygwDesc).toContain('BAS payment');
      expect(paygwDesc).toContain('PAYGW W4');
      expect(paygwDesc).toContain('Ref:');

      const gstDesc = ledgerCreateMock.mock.calls[1][0].data.description;
      expect(gstDesc).toContain('BAS payment');
      expect(gstDesc).toContain('GST');
    });

    it('should skip PAYGW payment when W2 is zero', async () => {
      const ledgerCreateMock = vi.fn().mockImplementation((args) => ({
        id: `payment_${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'bas_return_gst_only',
            organisationId: mockOrganisationId,
            periodId: mockPeriodId,
            status: 'DRAFT',
            w2AmountWithheldCents: 0, // No PAYGW
            w4TotalPAYGWCents: 0,
            gstPayableCents: 39000,
            label5APayableCents: 0,
            f1AtoInstalmentCents: 0,
            label7DFuelTaxCreditCents: 0,
            totalPayableCents: 39000,
            autoPayOnLodge: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_gst_only', mockUserId);

      // Only GST payment should be created
      expect(ledgerCreateMock).toHaveBeenCalledTimes(1);
      expect(ledgerCreateMock.mock.calls[0][0].data.accountId).toBe(mockGstAccount.id);
    });

    it('should skip GST payment when gstPayable is zero', async () => {
      const ledgerCreateMock = vi.fn().mockImplementation((args) => ({
        id: `payment_${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'bas_return_paygw_only',
            organisationId: mockOrganisationId,
            periodId: mockPeriodId,
            status: 'DRAFT',
            w2AmountWithheldCents: 40500,
            w4TotalPAYGWCents: 40500,
            gstPayableCents: 0, // No GST
            label5APayableCents: 0,
            f1AtoInstalmentCents: 0,
            label7DFuelTaxCreditCents: 0,
            totalPayableCents: 40500,
            autoPayOnLodge: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_paygw_only', mockUserId);

      // Only PAYGW payment should be created
      expect(ledgerCreateMock).toHaveBeenCalledTimes(1);
      expect(ledgerCreateMock.mock.calls[0][0].data.accountId).toBe(mockPaygwAccount.id);
    });

    it('should record lodgement proof on the LODGED flip (simulated acceptance)', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });
      const findFirstMock = vi.fn().mockResolvedValue({
        id: 'bas_return_proof',
        organisationId: mockOrganisationId,
        periodId: mockPeriodId,
        status: 'DRAFT',
        w2AmountWithheldCents: 40500,
        w4TotalPAYGWCents: 40500,
        gstPayableCents: 39000,
        label5APayableCents: 0,
        f1AtoInstalmentCents: 0,
        label7DFuelTaxCreditCents: 0,
        totalPayableCents: 79500,
        autoPayOnLodge: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const prisma = createMockPrisma({
        basReturn: { findFirst: findFirstMock, updateMany: updateManyMock },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn(),
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_proof', mockUserId);

      expect(updateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'DRAFT' }),
          data: expect.objectContaining({
            status: 'LODGED',
            lodgementSimulated: true,
            lodgementSubmissionId: 'sbr-1',
            lodgementSource: 'SBR',
          }),
        }),
      );
      // A simulated acceptance must not put a reference number on the return.
      const lodgedData = updateManyMock.mock.calls[0][0].data;
      expect(lodgedData.atoReferenceNumber).toBeUndefined();
    });

    it('should record a real ATO reference on the LODGED flip for a live acceptance', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });
      const prisma = createMockPrisma({
        basReturn: { updateMany: updateManyMock },
      });
      const service = new BasService(prisma, {
        sbrSubmissionService: makeSbrStub({
          simulated: false,
          receiptId: 'ATO-RCV-123',
          referenceNumber: 'ATO-REF-123',
        }),
      });

      await service.lodgeAndPay(mockOrganisationId, 'bas_return_001', mockUserId);

      const lodgedData = updateManyMock.mock.calls[0][0].data;
      expect(lodgedData.status).toBe('LODGED');
      expect(lodgedData.lodgementSimulated).toBe(false);
      expect(lodgedData.atoReferenceNumber).toBe('ATO-REF-123');
    });

    it('should leave the BAS DRAFT and create no payment entries when transmission fails', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });
      const ledgerCreateMock = vi.fn();
      const prisma = createMockPrisma({
        basReturn: { updateMany: updateManyMock },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, {
        sbrSubmissionService: makeSbrStub({
          status: 'REJECTED',
          simulated: false,
          errors: ['Live SBR lodgment is not available: ATO DSP production onboarding is not complete.'],
        }),
      });

      await expect(
        service.lodgeAndPay(mockOrganisationId, 'bas_return_001', mockUserId),
      ).rejects.toThrow(/not transmitted to the ATO.*sbr-1.*REJECTED/);

      // No local-only LODGED flip, no payment entries.
      expect(updateManyMock).not.toHaveBeenCalled();
      expect(ledgerCreateMock).not.toHaveBeenCalled();
    });

    it('should return the lodged record instead of double-paying when a concurrent lodge wins', async () => {
      const ledgerCreateMock = vi.fn();
      const lodgedRecord = {
        id: 'bas_return_001',
        organisationId: mockOrganisationId,
        periodId: mockPeriodId,
        status: 'LODGED',
        lodgementSubmissionId: 'sbr-1',
        lodgementSimulated: true,
        totalPayableCents: 79500,
        autoPayOnLodge: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const findFirstMock = vi
        .fn()
        .mockResolvedValueOnce({
          id: 'bas_return_001',
          organisationId: mockOrganisationId,
          periodId: mockPeriodId,
          status: 'DRAFT',
          totalPayableCents: 79500,
          autoPayOnLodge: true,
        })
        .mockResolvedValue(lodgedRecord);

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: findFirstMock,
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma, { sbrSubmissionService: makeSbrStub() });

      const result = await service.lodgeAndPay(
        mockOrganisationId,
        'bas_return_001',
        mockUserId,
      );

      expect(result.status).toBe('LODGED');
      expect(result.lodgementSubmissionId).toBe('sbr-1');
      // The winning caller owns auto-pay; a replay must never double-pay.
      expect(ledgerCreateMock).not.toHaveBeenCalled();
    });
  });

  describe('recordManualLodgement', () => {
    it('should move a DRAFT return to LODGED with the portal reference number', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });
      const prisma = createMockPrisma({
        basReturn: { updateMany: updateManyMock },
      });
      const service = new BasService(prisma);

      await service.recordManualLodgement(
        mockOrganisationId,
        'bas_return_001',
        'ATO-REF-PORTAL-1',
        mockUserId,
      );

      expect(updateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'DRAFT' }),
          data: expect.objectContaining({
            status: 'LODGED',
            atoReferenceNumber: 'ATO-REF-PORTAL-1',
            lodgementSimulated: false,
            lodgementSubmissionId: null,
            lodgementSource: 'MANUAL_PORTAL',
          }),
        }),
      );
    });

    it('should refuse a simulated reference number', async () => {
      const prisma = createMockPrisma();
      const service = new BasService(prisma);

      await expect(
        service.recordManualLodgement(
          mockOrganisationId,
          'bas_return_001',
          'SIMULATED-SBR-REF-123',
          mockUserId,
        ),
      ).rejects.toThrow(/simulated reference number/);
    });

    it('should require a reference number', async () => {
      const prisma = createMockPrisma();
      const service = new BasService(prisma);

      await expect(
        service.recordManualLodgement(mockOrganisationId, 'bas_return_001', '  ', mockUserId),
      ).rejects.toThrow(/ATO reference number is required/);
    });

    it('should reject non-DRAFT returns', async () => {
      const prisma = createMockPrisma({
        basReturn: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findFirst: vi.fn().mockResolvedValue({ status: 'LODGED' }),
        },
      });
      const service = new BasService(prisma);

      await expect(
        service.recordManualLodgement(
          mockOrganisationId,
          'bas_return_lodged',
          'ATO-REF-1',
          mockUserId,
        ),
      ).rejects.toThrow('Only DRAFT BAS returns can be recorded as manually lodged');
    });
  });

  describe('getBasReturn', () => {
    it('should return BAS return by ID', async () => {
      const prisma = createMockPrisma();
      const service = new BasService(prisma);

      const result = await service.getBasReturn(mockOrganisationId, 'bas_return_001');

      expect(result).toBeDefined();
      expect(result.id).toBe('bas_return_001');
    });

    it('should throw for non-existent BAS return', async () => {
      const prisma = createMockPrisma({
        basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new BasService(prisma);

      await expect(service.getBasReturn(mockOrganisationId, 'nonexistent')).rejects.toThrow(
        'BAS return not found',
      );
    });
  });

  describe('confirmAtoLodgment', () => {
    const mockLodgedBas = {
      id: 'bas_return_lodged',
      organisationId: mockOrganisationId,
      periodId: mockPeriodId,
      status: 'LODGED',
      w2AmountWithheldCents: 40500,
      w3AbnWithholdingCents: 0,
      w4TotalPAYGWCents: 40500,
      gstPayableCents: 39000,
      label5APayableCents: 0,
      f1AtoInstalmentCents: 0,
      label7DFuelTaxCreditCents: 0,
      label1CNetWETPayableCents: 0,
      label7ALCTPayableCents: 0,
      label7BLCTRefundableCents: 0,
      totalPayableCents: 79500,
      atoReferenceNumber: null,
      autoPayOnLodge: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should atomically transition from LODGED to PAID and create payment entries', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });
      const ledgerCreateMock = vi.fn().mockImplementation((args) => ({
        id: `payment_${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue(mockLodgedBas),
          updateMany: updateManyMock,
        },
        ledgerEntry: {
          findMany: vi.fn().mockResolvedValue([]),
          create: ledgerCreateMock,
        },
      });
      const service = new BasService(prisma);

      const result = await service.confirmAtoLodgment(
        mockOrganisationId,
        'bas_return_lodged',
        'ATO-REF-001',
        mockUserId,
      );

      // CAS should target LODGED status with null atoReferenceNumber
      expect(updateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'LODGED',
            atoReferenceNumber: null,
          }),
        }),
      );
      expect(result).toBeDefined();
      expect(ledgerCreateMock).toHaveBeenCalled(); // Payment entries created
    });

    it('should handle already-PAID gracefully (just add ATO reference)', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 0 }); // CAS failed
      const updateMock = vi.fn().mockImplementation((args) => ({
        id: args.where.id,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue({
            status: 'PAID',
            atoReferenceNumber: null,
          }),
          updateMany: updateManyMock,
          update: updateMock,
        },
      });
      const service = new BasService(prisma);

      const result = await service.confirmAtoLodgment(
        mockOrganisationId,
        'bas_return_paid',
        'ATO-REF-002',
        mockUserId,
      );

      expect(result).toBeDefined();
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ atoReferenceNumber: 'ATO-REF-002' }),
        }),
      );
    });

    it('should reject when ATO reference already recorded', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 0 });

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue({
            status: 'PAID',
            atoReferenceNumber: 'EXISTING-REF',
          }),
          updateMany: updateManyMock,
        },
      });
      const service = new BasService(prisma);

      await expect(
        service.confirmAtoLodgment(
          mockOrganisationId,
          'bas_return_paid',
          'ATO-REF-DUP',
          mockUserId,
        ),
      ).rejects.toThrow('ATO reference number has already been recorded');
    });

    it('should refuse a simulated reference number', async () => {
      const prisma = createMockPrisma();
      const service = new BasService(prisma);

      await expect(
        service.confirmAtoLodgment(
          mockOrganisationId,
          'bas_return_lodged',
          'SIMULATED-SBR-REF-123',
          mockUserId,
        ),
      ).rejects.toThrow(/simulated reference number/);
    });

    it('should reject non-LODGED/PAID status', async () => {
      const updateManyMock = vi.fn().mockResolvedValue({ count: 0 });

      const prisma = createMockPrisma({
        basReturn: {
          findFirst: vi.fn().mockResolvedValue({
            status: 'DRAFT',
            atoReferenceNumber: null,
          }),
          updateMany: updateManyMock,
        },
      });
      const service = new BasService(prisma);

      await expect(
        service.confirmAtoLodgment(
          mockOrganisationId,
          'bas_return_draft',
          'ATO-REF-003',
          mockUserId,
        ),
      ).rejects.toThrow('Only LODGED or PAID BAS returns can have ATO lodgment confirmed');
    });
  });

  describe('listBasReturns', () => {
    it('should list BAS returns for organisation', async () => {
      const mockReturns = [
        { id: 'bas_1', status: 'DRAFT' },
        { id: 'bas_2', status: 'PAID' },
      ];
      const prisma = createMockPrisma({
        basReturn: { findMany: vi.fn().mockResolvedValue(mockReturns) },
      });
      const service = new BasService(prisma);

      const result = await service.listBasReturns(mockOrganisationId);

      expect(result).toHaveLength(2);
    });

    it('should filter by periodId when provided', async () => {
      const findManyMock = vi.fn().mockResolvedValue([]);
      const prisma = createMockPrisma({
        basReturn: { findMany: findManyMock },
      });
      const service = new BasService(prisma);

      await service.listBasReturns(mockOrganisationId, mockPeriodId);

      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organisationId: mockOrganisationId, periodId: mockPeriodId },
        }),
      );
    });
  });
});
