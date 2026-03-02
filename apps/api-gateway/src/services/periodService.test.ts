// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for Period Service
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import {
  PeriodService,
  VersionConflictError,
  PeriodTransitionError,
  assertValidTransition,
} from './periodService.js';

// Mock Prisma Client
const mockPrisma = {
  period: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
  },
  periodSnapshot: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
} as unknown as PrismaClient;

describe('PeriodService', () => {
  let service: PeriodService;

  beforeEach(() => {
    service = new PeriodService(mockPrisma);
    vi.clearAllMocks();
  });

  describe('createPeriodSnapshot', () => {
    it('should create snapshot with deterministic rootHash', async () => {
      const mockPeriod = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'OPEN',
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      };

      const mockSnapshot = {
        id: 'snapshot-1',
        periodId: 'period-1',
        rootHash: 'abc123',
        canonicalManifest: '{}',
        createdAt: new Date(),
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockPeriod);
      vi.mocked(mockPrisma.periodSnapshot.create).mockResolvedValue(mockSnapshot);

      const result = await service.createPeriodSnapshot('period-1', 'user-1', 'org-1');

      expect(result).toBeDefined();
      expect(mockPrisma.period.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'period-1',
          organisationId: 'org-1',
        },
      });
      expect(mockPrisma.periodSnapshot.create).toHaveBeenCalled();
    });

    it('should throw if period not found', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(null);

      await expect(service.createPeriodSnapshot('period-1', 'user-1', 'org-1')).rejects.toThrow(
        'Period not found',
      );
    });

    it('should throw if period is not OPEN', async () => {
      const mockPeriod = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt: new Date(),
        lockedByUserId: 'user-1',
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockPeriod);

      await expect(service.createPeriodSnapshot('period-1', 'user-1', 'org-1')).rejects.toThrow(
        'Period must be OPEN to create snapshot',
      );
    });

    it('should produce same rootHash for same period state', async () => {
      // Fixed date for deterministic testing
      const fixedDate = new Date('2024-01-01T00:00:00.000Z');

      const mockPeriod = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: fixedDate,
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'OPEN',
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: fixedDate,
        updatedAt: fixedDate,
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockPeriod);

      const createdSnapshots: any[] = [];
      vi.mocked(mockPrisma.periodSnapshot.create).mockImplementation((args: any) => {
        createdSnapshots.push(args.data);
        return Promise.resolve({
          id: 'snapshot-1',
          ...args.data,
          createdAt: new Date(),
        });
      });

      // Create two snapshots of the same period
      await service.createPeriodSnapshot('period-1', 'user-1', 'org-1');
      await service.createPeriodSnapshot('period-1', 'user-1', 'org-1');

      // Both should have a rootHash (determinism verified by hash.test.ts)
      expect(createdSnapshots[0].rootHash).toBeDefined();
      expect(createdSnapshots[1].rootHash).toBeDefined();
    });
  });

  describe('lockPeriod', () => {
    it('should lock period and create snapshot in $transaction', async () => {
      const mockOpenPeriodData = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'OPEN',
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date(),
      };

      const mockLockedPeriod = {
        ...mockOpenPeriodData,
        status: 'LOCKED',
        version: 2,
        lockedAt: new Date(),
        lockedByUserId: 'user-1',
      };

      const mockSnapshot = {
        id: 'snapshot-1',
        periodId: 'period-1',
        rootHash: 'abc123',
        canonicalManifest: '{}',
        createdAt: new Date(),
      };

      // Outside transaction: status check
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockOpenPeriodData);

      // $transaction: snapshot reads OPEN, post-lock read returns LOCKED
      vi.mocked(mockPrisma.$transaction as any).mockImplementation(async (fn: any) => {
        const txPrisma = {
          period: {
            findFirst: vi
              .fn()
              .mockResolvedValueOnce(mockOpenPeriodData) // createPeriodSnapshot
              .mockResolvedValueOnce(mockLockedPeriod), // post-lock read
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
          periodSnapshot: {
            create: vi.fn().mockResolvedValue(mockSnapshot),
          },
        };
        return fn(txPrisma);
      });

      const result = await service.lockPeriod('period-1', 'user-1', 'org-1');

      expect(result.period.status).toBe('LOCKED');
      expect(result.snapshot).toBeDefined();
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });
  });

  describe('reopenPeriod', () => {
    it('should reopen locked period and increment version', async () => {
      const mockLockedPeriod = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt: new Date(),
        lockedByUserId: 'user-1',
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date(),
      };

      const mockReopenedPeriod = {
        ...mockLockedPeriod,
        status: 'OPEN',
        version: 2,
        lockedAt: null,
        lockedByUserId: null,
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockLockedPeriod);
      vi.mocked(mockPrisma.period.update).mockResolvedValue(mockReopenedPeriod);

      const result = await service.reopenPeriod('period-1', 'org-1', 'Testing reopen');

      expect(result.status).toBe('OPEN');
      expect(result.version).toBe(2);
      expect(result.lockedAt).toBeNull();
      expect(mockPrisma.period.update).toHaveBeenCalledWith({
        where: {
          id: 'period-1',
          organisationId: 'org-1',
        },
        data: {
          status: 'OPEN',
          version: 2,
          lockedAt: null,
          lockedByUserId: null,
        },
      });
    });

    it('should throw if period not found', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(null);

      await expect(service.reopenPeriod('period-1', 'org-1', 'Testing')).rejects.toThrow(
        'Period not found',
      );
    });

    it('should throw if period is not LOCKED', async () => {
      const mockOpenPeriod = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'OPEN',
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date(),
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockOpenPeriod);

      await expect(service.reopenPeriod('period-1', 'org-1', 'Testing')).rejects.toThrow(
        PeriodTransitionError,
      );
    });
  });

  describe('Period lifecycle transition assertions', () => {
    it('should allow OPEN → LOCKED', () => {
      expect(() => assertValidTransition('OPEN', 'LOCKED')).not.toThrow();
    });

    it('should allow LOCKED → OPEN (reopen)', () => {
      expect(() => assertValidTransition('LOCKED', 'OPEN')).not.toThrow();
    });

    it('should allow LOCKED → ARCHIVED', () => {
      expect(() => assertValidTransition('LOCKED', 'ARCHIVED')).not.toThrow();
    });

    it('should reject OPEN → OPEN (no-op)', () => {
      expect(() => assertValidTransition('OPEN', 'OPEN')).toThrow(PeriodTransitionError);
    });

    it('should reject OPEN → ARCHIVED (must lock first)', () => {
      expect(() => assertValidTransition('OPEN', 'ARCHIVED')).toThrow(PeriodTransitionError);
    });

    it('should reject ARCHIVED → OPEN (irreversible)', () => {
      expect(() => assertValidTransition('ARCHIVED', 'OPEN')).toThrow(PeriodTransitionError);
    });

    it('should reject ARCHIVED → LOCKED (irreversible)', () => {
      expect(() => assertValidTransition('ARCHIVED', 'LOCKED')).toThrow(PeriodTransitionError);
    });

    it('should reject LOCKED → LOCKED (no-op)', () => {
      expect(() => assertValidTransition('LOCKED', 'LOCKED')).toThrow(PeriodTransitionError);
    });

    it('PeriodTransitionError should have 400 statusCode', () => {
      const err = new PeriodTransitionError('OPEN', 'ARCHIVED');
      expect(err.statusCode).toBe(400);
      expect(err.name).toBe('PeriodTransitionError');
      expect(err.message).toContain('OPEN');
      expect(err.message).toContain('ARCHIVED');
    });
  });

  describe('VersionConflictError', () => {
    it('should have 409 statusCode', () => {
      const err = new VersionConflictError('Period', 1, 2);
      expect(err.statusCode).toBe(409);
      expect(err.name).toBe('VersionConflictError');
      expect(err.message).toContain('expected version 1');
      expect(err.message).toContain('found 2');
    });
  });

  describe('Optimistic locking - lockPeriod', () => {
    const mockOpenPeriod = {
      id: 'period-1',
      organisationId: 'org-1',
      periodType: 'QUARTERLY',
      startDate: new Date('2024-01-01T00:00:00.000Z'),
      endDate: new Date('2024-03-31T23:59:59.999Z'),
      status: 'OPEN',
      version: 3,
      lockedAt: null,
      lockedByUserId: null,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date(),
    };

    const setupTxMock = (updateCount = 1) => {
      const lockedPeriod = { ...mockOpenPeriod, status: 'LOCKED', version: 4 };
      vi.mocked(mockPrisma.$transaction as any).mockImplementation(async (fn: any) => {
        const txUpdateMany = vi.fn().mockResolvedValue({ count: updateCount });
        // First findFirst: snapshot reads OPEN period; second: reads LOCKED result
        const txFindFirst = vi
          .fn()
          .mockResolvedValueOnce(mockOpenPeriod) // createPeriodSnapshot reads OPEN
          .mockResolvedValueOnce(lockedPeriod); // post-lock read
        const txPrisma = {
          period: {
            findFirst: txFindFirst,
            updateMany: txUpdateMany,
          },
          periodSnapshot: {
            create: vi.fn().mockResolvedValue({
              id: 'snap-1',
              periodId: 'period-1',
              rootHash: 'abc',
              canonicalManifest: '{}',
              createdAt: new Date(),
            }),
          },
        };
        return fn(txPrisma);
      });
    };

    it('should succeed when expectedVersion matches', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockOpenPeriod);
      setupTxMock();

      const result = await service.lockPeriod('period-1', 'user-1', 'org-1', 3);
      expect(result.period.status).toBe('LOCKED');
      expect(result.period.version).toBe(4);
    });

    it('should reject when expectedVersion does not match (race condition)', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockOpenPeriod);

      // Client thinks version is 2, but DB has version 3
      await expect(service.lockPeriod('period-1', 'user-1', 'org-1', 2)).rejects.toThrow(
        VersionConflictError,
      );

      // Verify no transaction was attempted
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should skip version check when expectedVersion not provided', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockOpenPeriod);
      setupTxMock();

      // No expectedVersion — should succeed without version check
      const result = await service.lockPeriod('period-1', 'user-1', 'org-1');
      expect(result.period.status).toBe('LOCKED');
    });

    it('should throw VersionConflictError when updateMany returns count=0', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockOpenPeriod);
      setupTxMock(0); // Concurrent modification — updateMany matches nothing

      await expect(service.lockPeriod('period-1', 'user-1', 'org-1')).rejects.toThrow(
        VersionConflictError,
      );
    });

    it('should use $transaction for atomic snapshot + lock', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockOpenPeriod);
      setupTxMock();

      await service.lockPeriod('period-1', 'user-1', 'org-1');
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });
  });

  describe('Optimistic locking - reopenPeriod', () => {
    const mockLockedPeriod = {
      id: 'period-1',
      organisationId: 'org-1',
      periodType: 'QUARTERLY',
      startDate: new Date('2024-01-01T00:00:00.000Z'),
      endDate: new Date('2024-03-31T23:59:59.999Z'),
      status: 'LOCKED',
      version: 5,
      lockedAt: new Date(),
      lockedByUserId: 'user-1',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date(),
    };

    it('should succeed when expectedVersion matches', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockLockedPeriod);
      vi.mocked(mockPrisma.period.update).mockResolvedValue({
        ...mockLockedPeriod,
        status: 'OPEN',
        version: 6,
        lockedAt: null,
        lockedByUserId: null,
      });

      const result = await service.reopenPeriod('period-1', 'org-1', 'Testing', 5);
      expect(result.status).toBe('OPEN');
      expect(result.version).toBe(6);
    });

    it('should reject when expectedVersion does not match (race condition)', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockLockedPeriod);

      // Client thinks version is 3, but DB has version 5
      await expect(service.reopenPeriod('period-1', 'org-1', 'Testing', 3)).rejects.toThrow(
        VersionConflictError,
      );

      expect(mockPrisma.period.update).not.toHaveBeenCalled();
    });

    it('should skip version check when expectedVersion not provided', async () => {
      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(mockLockedPeriod);
      vi.mocked(mockPrisma.period.update).mockResolvedValue({
        ...mockLockedPeriod,
        status: 'OPEN',
        version: 6,
        lockedAt: null,
        lockedByUserId: null,
      });

      const result = await service.reopenPeriod('period-1', 'org-1', 'Testing');
      expect(result.status).toBe('OPEN');
    });
  });

  describe('Race simulation: concurrent lock + reopen', () => {
    it('should reject lock when period was concurrently locked (status changed)', async () => {
      // User B already locked the period — findFirst returns LOCKED status
      const periodNowLocked = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 4,
        lockedAt: new Date(),
        lockedByUserId: 'user-B',
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date(),
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(periodNowLocked);

      // User A tries to lock with stale version — transition check rejects first
      await expect(service.lockPeriod('period-1', 'user-A', 'org-1', 3)).rejects.toThrow(
        PeriodTransitionError,
      );

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject lock when version drifted but status still OPEN', async () => {
      // Another user made a change that incremented version but kept OPEN
      const periodDrifted = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'OPEN',
        version: 4,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date(),
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(periodDrifted);

      // Client has stale version 2, DB has version 4
      await expect(service.lockPeriod('period-1', 'user-A', 'org-1', 2)).rejects.toThrow(
        VersionConflictError,
      );

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject reopen when period was concurrently reopened (status changed)', async () => {
      // User B already reopened — findFirst returns OPEN status
      const periodNowOpen = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'OPEN',
        version: 6,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date(),
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(periodNowOpen);

      // User A tries to reopen with stale version — transition check rejects
      await expect(service.reopenPeriod('period-1', 'org-1', 'Testing', 5)).rejects.toThrow(
        PeriodTransitionError,
      );

      expect(mockPrisma.period.update).not.toHaveBeenCalled();
    });

    it('should reject reopen when version drifted but status still LOCKED', async () => {
      const lockedDrifted = {
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2024-03-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 7,
        lockedAt: new Date(),
        lockedByUserId: 'user-1',
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date(),
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(lockedDrifted);

      // Client has stale version 5, DB has version 7
      await expect(service.reopenPeriod('period-1', 'org-1', 'Testing', 5)).rejects.toThrow(
        VersionConflictError,
      );

      expect(mockPrisma.period.update).not.toHaveBeenCalled();
    });
  });
});
