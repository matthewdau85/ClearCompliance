// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Transaction Import Service Tests
 *
 * Tests for transaction import and real-time tax set-aside:
 * - Import with deduplication
 * - Post-import sweep when autoSweepEnabled
 * - Sweep skipped when disabled or 0 imports
 * - enabledTaxTypes filtering
 * - Sweep failure doesn't break import
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TransactionImportService } from './transactionImportService.js';
import type { ImportResult } from './transactionImportService.js';

// ── Hoisted mock functions ──

const { mockCalculateAllocations, mockExecuteAllocations, mockEmitAuditEvent } = vi.hoisted(() => ({
  mockCalculateAllocations: vi.fn(),
  mockExecuteAllocations: vi.fn(),
  mockEmitAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('./allocationService.js', () => ({
  AllocationService: vi.fn().mockImplementation(function () {
    return {
      calculateAllocations: mockCalculateAllocations,
      executeAllocations: mockExecuteAllocations,
    };
  }),
}));

vi.mock('./auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      emitAuditEvent: mockEmitAuditEvent,
    };
  }),
}));

// ── Helpers ──

const ORG_ID = 'org_import_001';
const INTEGRATION_ID = 'int_001';
const ACCOUNT_ID = 'acc_operating';
const PERIOD_ID = 'period_q4_2025';
let entryCounter = 0;

function makeTransaction(overrides: Record<string, any> = {}) {
  return {
    externalId: `tx_${++entryCounter}`,
    externalAccountId: null,
    date: new Date('2025-11-15'),
    amountCents: 500000,
    description: 'Test payroll payment',
    category: 'payroll',
    metadata: null,
    ...overrides,
  };
}

function createMockPrisma(overrides: Record<string, any> = {}) {
  const created: any[] = [];
  const mock: Record<string, any> = {
    connectorIntegration: {
      findFirst: vi.fn().mockResolvedValue({
        id: INTEGRATION_ID,
        organisationId: ORG_ID,
      }),
    },
    connectorAccountMapping: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    account: {
      findFirst: vi.fn().mockResolvedValue({
        id: ACCOUNT_ID,
        accountType: 'OPERATING',
      }),
    },
    ledgerEntry: {
      findFirst: vi.fn().mockResolvedValue(null), // No duplicates
      create: vi.fn().mockImplementation((args: any) => {
        const entry = {
          id: `entry_${++entryCounter}`,
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        created.push(entry);
        return Promise.resolve(entry);
      }),
    },
    period: {
      findFirst: vi.fn().mockResolvedValue({
        id: PERIOD_ID,
        organisationId: ORG_ID,
        status: 'OPEN',
        startDate: new Date('2025-10-01'),
        endDate: new Date('2025-12-31'),
        periodType: 'QUARTERLY',
      }),
    },
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        autoSweepEnabled: true,
        enabledTaxTypes: [],
      }),
    },
    $transaction: vi.fn().mockImplementation(async (fn: (...args: unknown[]) => unknown) => {
      return fn(mock);
    }),
    _created: created,
    ...overrides,
  };
  return mock as any;
}

describe('TransactionImportService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    entryCounter = 0;
  });

  // ────────────────────────────────────────────
  // Basic import
  // ────────────────────────────────────────────

  describe('importTransactions', () => {
    it('should import transactions and return counts', async () => {
      const prisma = createMockPrisma();
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [],
        totalExpectedCents: 0,
        totalAllocatedCents: 0,
        totalGapCents: 0,
        pluginId: 'au-2025',
      });

      const service = new TransactionImportService(prisma);
      const result: ImportResult = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [
          makeTransaction({ category: 'payroll', amountCents: 500000 }),
          makeTransaction({ category: 'gst', amountCents: 45000 }),
        ],
      });

      expect(result.importedCount).toBe(2);
      expect(result.skippedCount).toBe(0);
      expect(result.failedCount).toBe(0);
      expect(result.fetchedCount).toBe(2);
    });

    it('should skip duplicate transactions via idempotency key', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findFirst: vi.fn().mockResolvedValue({ id: 'existing_entry' }), // Already exists
          create: vi.fn(),
        },
      });

      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [makeTransaction()],
      });

      expect(result.importedCount).toBe(0);
      expect(result.skippedCount).toBe(1);
      // No sweep should trigger (0 imports)
      expect(result.sweepResult).toBeUndefined();
    });

    it('should skip zero-amount transactions', async () => {
      const prisma = createMockPrisma();
      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [makeTransaction({ amountCents: 0 })],
      });

      expect(result.skippedCount).toBe(1);
      expect(result.importedCount).toBe(0);
    });
  });

  // ────────────────────────────────────────────
  // Post-import sweep
  // ────────────────────────────────────────────

  describe('post-import sweep', () => {
    it('should trigger sweep when autoSweepEnabled and entries imported', async () => {
      const prisma = createMockPrisma();
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [
          {
            taxType: 'PAYGW',
            sourceEntryIds: ['e1'],
            expectedAmountCents: 95000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 95000,
            targetAccountId: 'acc_paygw',
            targetAccountCode: 'TAX-PAYGW',
          },
        ],
        totalExpectedCents: 95000,
        totalAllocatedCents: 0,
        totalGapCents: 95000,
        pluginId: 'au-2025',
      });
      mockExecuteAllocations.mockResolvedValue({
        entriesCreated: 1,
        entryIds: ['alloc_001'],
      });

      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [makeTransaction({ category: 'payroll', amountCents: 500000 })],
      });

      expect(result.importedCount).toBe(1);
      expect(result.sweepResult).toBeDefined();
      expect(result.sweepResult!.allocationsCreated).toBe(1);
      expect(result.sweepResult!.totalSweptCents).toBe(95000);
      expect(result.sweepResult!.sweepDetails).toHaveLength(1);
      expect(result.sweepResult!.sweepDetails[0].taxType).toBe('PAYGW');
      expect(result.sweepResult!.sweepDetails[0].amountCents).toBe(95000);

      // Verify AllocationService was called with correct period
      expect(mockCalculateAllocations).toHaveBeenCalledWith(ORG_ID, PERIOD_ID);
      expect(mockExecuteAllocations).toHaveBeenCalledWith(
        ORG_ID,
        expect.objectContaining({
          periodId: PERIOD_ID,
          allocations: [expect.objectContaining({ taxType: 'PAYGW', amountCents: 95000 })],
          actorUserId: 'user_001',
        }),
      );
    });

    it('should skip sweep when autoSweepEnabled is false', async () => {
      const prisma = createMockPrisma({
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            autoSweepEnabled: false,
            enabledTaxTypes: [],
          }),
        },
      });

      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [makeTransaction()],
      });

      expect(result.importedCount).toBe(1);
      expect(result.sweepResult).toBeUndefined();
      expect(mockCalculateAllocations).not.toHaveBeenCalled();
    });

    it('should skip sweep when 0 entries imported', async () => {
      const prisma = createMockPrisma({
        ledgerEntry: {
          findFirst: vi.fn().mockResolvedValue({ id: 'existing' }),
          create: vi.fn(),
        },
      });

      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [makeTransaction()],
      });

      expect(result.importedCount).toBe(0);
      expect(result.sweepResult).toBeUndefined();
      expect(mockCalculateAllocations).not.toHaveBeenCalled();
    });

    it('should filter allocations by enabledTaxTypes', async () => {
      const prisma = createMockPrisma({
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            autoSweepEnabled: true,
            enabledTaxTypes: ['GST'], // Only GST enabled
          }),
        },
      });
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [
          {
            taxType: 'PAYGW',
            sourceEntryIds: [],
            expectedAmountCents: 95000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 95000,
            targetAccountId: 'acc_paygw',
            targetAccountCode: 'TAX-PAYGW',
          },
          {
            taxType: 'GST',
            sourceEntryIds: [],
            expectedAmountCents: 45000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 45000,
            targetAccountId: 'acc_gst',
            targetAccountCode: 'TAX-GST',
          },
        ],
        totalExpectedCents: 140000,
        totalAllocatedCents: 0,
        totalGapCents: 140000,
        pluginId: 'au-2025',
      });
      mockExecuteAllocations.mockResolvedValue({
        entriesCreated: 1,
        entryIds: ['alloc_gst'],
      });

      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [makeTransaction({ category: 'payroll', amountCents: 500000 })],
      });

      // Only GST should be allocated (PAYGW filtered out)
      expect(result.sweepResult).toBeDefined();
      expect(result.sweepResult!.sweepDetails).toHaveLength(1);
      expect(result.sweepResult!.sweepDetails[0].taxType).toBe('GST');
      expect(result.sweepResult!.totalSweptCents).toBe(45000);

      // executeAllocations should only receive GST
      expect(mockExecuteAllocations).toHaveBeenCalledWith(
        ORG_ID,
        expect.objectContaining({
          allocations: [expect.objectContaining({ taxType: 'GST', amountCents: 45000 })],
        }),
      );
    });

    it('should return undefined sweepResult when all obligations already allocated', async () => {
      const prisma = createMockPrisma();
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [
          {
            taxType: 'PAYGW',
            sourceEntryIds: [],
            expectedAmountCents: 95000,
            currentAllocatedCents: 95000,
            recommendedAllocationCents: 0, // Already allocated
            targetAccountId: 'acc_paygw',
            targetAccountCode: 'TAX-PAYGW',
          },
        ],
        totalExpectedCents: 95000,
        totalAllocatedCents: 95000,
        totalGapCents: 0,
        pluginId: 'au-2025',
      });

      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [makeTransaction()],
      });

      expect(result.importedCount).toBe(1);
      // No gap to allocate → sweepResult undefined
      expect(result.sweepResult).toBeUndefined();
      expect(mockExecuteAllocations).not.toHaveBeenCalled();
    });

    it('should not break import when sweep throws', async () => {
      const prisma = createMockPrisma();
      mockCalculateAllocations.mockRejectedValue(new Error('Allocation DB error'));

      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [makeTransaction()],
      });

      // Import succeeds despite sweep failure
      expect(result.importedCount).toBe(1);
      expect(result.sweepResult).toBeUndefined();
      expect(result.errors).toContain('Post-import sweep failed');
    });

    it('should sweep multiple tax types in one import', async () => {
      const prisma = createMockPrisma();
      mockCalculateAllocations.mockResolvedValue({
        periodId: PERIOD_ID,
        recommendations: [
          {
            taxType: 'PAYGW',
            sourceEntryIds: [],
            expectedAmountCents: 95000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 95000,
            targetAccountId: 'acc_paygw',
            targetAccountCode: 'TAX-PAYGW',
          },
          {
            taxType: 'GST',
            sourceEntryIds: [],
            expectedAmountCents: 45000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 45000,
            targetAccountId: 'acc_gst',
            targetAccountCode: 'TAX-GST',
          },
          {
            taxType: 'SUPER',
            sourceEntryIds: [],
            expectedAmountCents: 57500,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 57500,
            targetAccountId: 'acc_super',
            targetAccountCode: 'TAX-SUPER',
          },
        ],
        totalExpectedCents: 197500,
        totalAllocatedCents: 0,
        totalGapCents: 197500,
        pluginId: 'au-2025',
      });
      mockExecuteAllocations.mockResolvedValue({
        entriesCreated: 3,
        entryIds: ['a1', 'a2', 'a3'],
      });

      const service = new TransactionImportService(prisma);
      const result = await service.importTransactions(ORG_ID, 'user_001', {
        integrationId: INTEGRATION_ID,
        transactions: [
          makeTransaction({ category: 'payroll', amountCents: 500000 }),
          makeTransaction({ category: 'gst', amountCents: 45000 }),
        ],
      });

      expect(result.sweepResult).toBeDefined();
      expect(result.sweepResult!.allocationsCreated).toBe(3);
      expect(result.sweepResult!.totalSweptCents).toBe(197500);
      expect(result.sweepResult!.sweepDetails).toHaveLength(3);
      const types = result.sweepResult!.sweepDetails.map((d) => d.taxType).sort();
      expect(types).toEqual(['GST', 'PAYGW', 'SUPER']);
    });
  });
});
