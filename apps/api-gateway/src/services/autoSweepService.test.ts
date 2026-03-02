// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AutoSweepService } from './autoSweepService.js';

// Mock the AllocationService
vi.mock('./allocationService.js', () => ({
  AllocationService: vi.fn().mockImplementation(function () {
    return {
      calculateAllocations: vi.fn(),
      executeAllocations: vi.fn(),
    };
  }),
}));

// Mock the AuditLogService
vi.mock('./auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      emitAuditEvent: vi.fn().mockResolvedValue(undefined),
    };
  }),
}));

function createMockPrisma(orgOverrides: Record<string, unknown> = {}) {
  return {
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        autoSweepEnabled: true,
        ...orgOverrides,
      }),
    },
    account: { findFirst: vi.fn() },
    ledgerEntry: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
    period: { findFirst: vi.fn() },
    auditLog: { findFirst: vi.fn().mockResolvedValue(null) },
  } as any;
}

describe('AutoSweepService', () => {
  let mockPrisma: any;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should skip sweep when autoSweepEnabled is false', async () => {
    mockPrisma = createMockPrisma({ autoSweepEnabled: false });
    const service = new AutoSweepService(mockPrisma);

    const result = await service.sweep('org-1', 'period-1', 'user-1');

    expect(result.swept).toBe(false);
    expect(result.skippedReason).toContain('disabled');
    expect(result.entriesCreated).toBe(0);
    expect(result.entryIds).toEqual([]);
  });

  it('should skip sweep when org not found', async () => {
    mockPrisma = createMockPrisma();
    mockPrisma.organisation.findUnique.mockResolvedValue(null);
    const service = new AutoSweepService(mockPrisma);

    const result = await service.sweep('org-1', 'period-1', 'user-1');

    expect(result.swept).toBe(false);
    expect(result.entriesCreated).toBe(0);
  });

  it('should return no entries when all obligations are already allocated', async () => {
    mockPrisma = createMockPrisma();
    const service = new AutoSweepService(mockPrisma);

    // Access the mocked allocation service via the module
    const { AllocationService } = await import('./allocationService.js');
    const mockCalc = vi.fn().mockResolvedValue({
      periodId: 'period-1',
      recommendations: [
        {
          taxType: 'PAYGW',
          expectedAmountCents: 1000,
          currentAllocatedCents: 1000,
          recommendedAllocationCents: 0,
          targetAccountId: 'acc-1',
          targetAccountCode: 'PAYGW-001',
          sourceEntryIds: ['e-1'],
        },
      ],
      totalExpectedCents: 1000,
      totalAllocatedCents: 1000,
      totalGapCents: 0,
    });

    // Replace the inner service's method
    (AllocationService as any).mockImplementation(function () {
      return {
        calculateAllocations: mockCalc,
        executeAllocations: vi.fn(),
      };
    });

    const service2 = new AutoSweepService(mockPrisma);
    const result = await service2.sweep('org-1', 'period-1', 'user-1');

    expect(result.swept).toBe(true);
    expect(result.entriesCreated).toBe(0);
    expect(result.sweepDetails[0].wasAlreadyAllocated).toBe(true);
  });

  it('should execute allocations for recommendations with positive amounts', async () => {
    mockPrisma = createMockPrisma();

    const { AllocationService } = await import('./allocationService.js');
    const mockCalc = vi.fn().mockResolvedValue({
      periodId: 'period-1',
      recommendations: [
        {
          taxType: 'PAYGW',
          expectedAmountCents: 5000,
          currentAllocatedCents: 0,
          recommendedAllocationCents: 5000,
          targetAccountId: 'acc-paygw',
          targetAccountCode: 'PAYGW-001',
          sourceEntryIds: ['e-1'],
        },
        {
          taxType: 'GST',
          expectedAmountCents: 2000,
          currentAllocatedCents: 0,
          recommendedAllocationCents: 2000,
          targetAccountId: 'acc-gst',
          targetAccountCode: 'GST-001',
          sourceEntryIds: ['e-2'],
        },
      ],
      totalExpectedCents: 7000,
      totalAllocatedCents: 0,
      totalGapCents: 7000,
    });

    const mockExec = vi.fn().mockResolvedValue({
      entriesCreated: 2,
      entryIds: ['entry-1', 'entry-2'],
    });

    (AllocationService as any).mockImplementation(function () {
      return {
        calculateAllocations: mockCalc,
        executeAllocations: mockExec,
      };
    });

    const service = new AutoSweepService(mockPrisma);
    const result = await service.sweep('org-1', 'period-1', 'user-1', 'req-1');

    expect(result.swept).toBe(true);
    expect(result.entriesCreated).toBe(2);
    expect(result.entryIds).toEqual(['entry-1', 'entry-2']);
    expect(result.sweepDetails).toHaveLength(2);
    expect(result.sweepDetails[0].taxType).toBe('PAYGW');
    expect(result.sweepDetails[0].amountCents).toBe(5000);
    expect(result.sweepDetails[1].taxType).toBe('GST');
    expect(result.sweepDetails[1].amountCents).toBe(2000);

    // Verify executeAllocations was called with correct input
    expect(mockExec).toHaveBeenCalledWith('org-1', {
      periodId: 'period-1',
      allocations: [
        { taxType: 'PAYGW', amountCents: 5000, targetAccountId: 'acc-paygw' },
        { taxType: 'GST', amountCents: 2000, targetAccountId: 'acc-gst' },
      ],
      actorUserId: 'user-1',
      requestId: 'req-1',
    });
  });

  it('should only allocate types with positive recommended amounts (partial)', async () => {
    mockPrisma = createMockPrisma();

    const { AllocationService } = await import('./allocationService.js');
    const mockCalc = vi.fn().mockResolvedValue({
      periodId: 'period-1',
      recommendations: [
        {
          taxType: 'PAYGW',
          expectedAmountCents: 3000,
          currentAllocatedCents: 3000,
          recommendedAllocationCents: 0,
          targetAccountId: 'acc-paygw',
          targetAccountCode: 'PAYGW-001',
          sourceEntryIds: ['e-1'],
        },
        {
          taxType: 'GST',
          expectedAmountCents: 1500,
          currentAllocatedCents: 0,
          recommendedAllocationCents: 1500,
          targetAccountId: 'acc-gst',
          targetAccountCode: 'GST-001',
          sourceEntryIds: ['e-2'],
        },
      ],
      totalExpectedCents: 4500,
      totalAllocatedCents: 3000,
      totalGapCents: 1500,
    });

    const mockExec = vi.fn().mockResolvedValue({
      entriesCreated: 1,
      entryIds: ['entry-gst'],
    });

    (AllocationService as any).mockImplementation(function () {
      return {
        calculateAllocations: mockCalc,
        executeAllocations: mockExec,
      };
    });

    const service = new AutoSweepService(mockPrisma);
    const result = await service.sweep('org-1', 'period-1', 'user-1');

    expect(result.swept).toBe(true);
    expect(result.entriesCreated).toBe(1);

    // Only GST should have been allocated
    expect(mockExec).toHaveBeenCalledWith('org-1', {
      periodId: 'period-1',
      allocations: [{ taxType: 'GST', amountCents: 1500, targetAccountId: 'acc-gst' }],
      actorUserId: 'user-1',
      requestId: undefined,
    });
  });
});
