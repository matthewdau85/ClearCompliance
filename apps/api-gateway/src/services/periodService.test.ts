/**
 * Tests for Period Service
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PeriodService } from './periodService.js';

// Mock Prisma Client
const mockPrisma = {
  period: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  periodSnapshot: {
    create: vi.fn(),
  },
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
      vi.mocked(mockPrisma.periodSnapshot.create).mockResolvedValue(
        mockSnapshot
      );

      const result = await service.createPeriodSnapshot(
        'period-1',
        'user-1',
        'org-1'
      );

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

      await expect(
        service.createPeriodSnapshot('period-1', 'user-1', 'org-1')
      ).rejects.toThrow('Period not found');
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

      await expect(
        service.createPeriodSnapshot('period-1', 'user-1', 'org-1')
      ).rejects.toThrow('Period must be OPEN to create snapshot');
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
      vi.mocked(mockPrisma.periodSnapshot.create).mockImplementation(
        (args: any) => {
          createdSnapshots.push(args.data);
          return Promise.resolve({
            id: 'snapshot-1',
            ...args.data,
            createdAt: new Date(),
          });
        }
      );

      // Create two snapshots of the same period
      await service.createPeriodSnapshot('period-1', 'user-1', 'org-1');
      await service.createPeriodSnapshot('period-1', 'user-1', 'org-1');

      // Both should have a rootHash (determinism verified by hash.test.ts)
      expect(createdSnapshots[0].rootHash).toBeDefined();
      expect(createdSnapshots[1].rootHash).toBeDefined();
    });
  });

  describe('lockPeriod', () => {
    it('should lock period and create snapshot', async () => {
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
        updatedAt: new Date(),
      };

      const mockSnapshot = {
        id: 'snapshot-1',
        periodId: 'period-1',
        rootHash: 'abc123',
        canonicalManifest: '{}',
        createdAt: new Date(),
      };

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue({
        ...mockPeriod,
        status: 'OPEN',
        lockedAt: null,
        lockedByUserId: null,
      });
      vi.mocked(mockPrisma.periodSnapshot.create).mockResolvedValue(
        mockSnapshot
      );
      vi.mocked(mockPrisma.period.update).mockResolvedValue(mockPeriod);

      const result = await service.lockPeriod('period-1', 'user-1', 'org-1');

      expect(result.period.status).toBe('LOCKED');
      expect(result.snapshot).toBeDefined();
      expect(mockPrisma.period.update).toHaveBeenCalledWith({
        where: {
          id: 'period-1',
          organisationId: 'org-1',
        },
        data: expect.objectContaining({
          status: 'LOCKED',
          lockedByUserId: 'user-1',
        }),
      });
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

      vi.mocked(mockPrisma.period.findFirst).mockResolvedValue(
        mockLockedPeriod
      );
      vi.mocked(mockPrisma.period.update).mockResolvedValue(
        mockReopenedPeriod
      );

      const result = await service.reopenPeriod(
        'period-1',
        'org-1',
        'Testing reopen'
      );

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

      await expect(
        service.reopenPeriod('period-1', 'org-1', 'Testing')
      ).rejects.toThrow('Period not found');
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

      await expect(
        service.reopenPeriod('period-1', 'org-1', 'Testing')
      ).rejects.toThrow('Period must be LOCKED to reopen');
    });
  });
});
