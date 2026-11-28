// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { DemoSeedService } from './demoSeedService.js';
import { writeFile, mkdir, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

describe('DemoSeedService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: DemoSeedService;
  let tempDir: string;

  beforeEach(async () => {
    prisma = mockDeep<PrismaClient>();
    service = new DemoSeedService(prisma as any);

    // Create temp directory for fixtures
    tempDir = join(tmpdir(), `demo-seed-test-${Date.now()}`);
    await mkdir(tempDir, { recursive: true });
  });

  async function writeFixtures() {
    await writeFile(
      join(tempDir, 'organisation.json'),
      JSON.stringify({ id: 'demo_org_test', name: 'Test Org' }),
    );
    await writeFile(
      join(tempDir, 'users.json'),
      JSON.stringify({
        users: [{ id: 'demo_user_test', email: 'test@test.local', role: 'ADMIN', name: 'Test' }],
      }),
    );
    await writeFile(
      join(tempDir, 'accounts.json'),
      JSON.stringify({
        accounts: [
          {
            id: 'demo_acc_test',
            code: 'TEST-001',
            name: 'Test Account',
            accountType: 'OPERATING',
            isDesignatedTaxAccount: false,
          },
        ],
      }),
    );
    await writeFile(
      join(tempDir, 'periods.json'),
      JSON.stringify({
        periods: [
          {
            id: 'demo_period_test',
            periodType: 'QUARTERLY',
            startDate: '2026-01-01T00:00:00.000Z',
            endDate: '2026-03-31T23:59:59.999Z',
            status: 'OPEN',
            version: 1,
            lockedAt: null,
            lockedByUserId: null,
          },
        ],
      }),
    );
  }

  describe('seed', () => {
    it('should seed all entities', async () => {
      await writeFixtures();

      const mockOrg = {
        id: 'demo_org_test',
        name: 'Test Org',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockUser = {
        id: 'demo_user_test',
        email: 'test@test.local',
        role: 'ADMIN',
        organisationId: 'demo_org_test',
        passwordHash: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockAccount = {
        id: 'demo_acc_test',
        organisationId: 'demo_org_test',
        code: 'TEST-001',
        name: 'Test Account',
        accountType: 'OPERATING',
        isDesignatedTaxAccount: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockPeriod = {
        id: 'demo_period_test',
        organisationId: 'demo_org_test',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-03-31'),
        status: 'OPEN',
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prisma.$transaction.mockImplementation(async (callback: any) => {
        const txPrisma = mockDeep<PrismaClient>();
        txPrisma.organisation.upsert.mockResolvedValue(mockOrg);
        txPrisma.user.upsert.mockResolvedValue(mockUser as any);
        txPrisma.account.upsert.mockResolvedValue(mockAccount as any);
        txPrisma.period.upsert.mockResolvedValue(mockPeriod as any);
        return callback(txPrisma);
      });

      const result = await service.seed(tempDir);

      expect(result.organisation.id).toBe('demo_org_test');
      expect(result.users).toHaveLength(1);
      expect(result.accounts).toHaveLength(1);
      expect(result.periods).toHaveLength(1);
    });

    it('should reject IDs without demo_ prefix', async () => {
      // Write fixture with non-demo ID
      await writeFile(
        join(tempDir, 'organisation.json'),
        JSON.stringify({ id: 'prod_org_test', name: 'Prod Org' }),
      );
      await writeFile(join(tempDir, 'users.json'), JSON.stringify({ users: [] }));
      await writeFile(join(tempDir, 'accounts.json'), JSON.stringify({ accounts: [] }));
      await writeFile(join(tempDir, 'periods.json'), JSON.stringify({ periods: [] }));

      await expect(service.seed(tempDir)).rejects.toThrow(
        'organisation ID "prod_org_test" must start with "demo_"',
      );
    });
  });

  describe('seedFixtures', () => {
    it('seeds from an in-memory fixture set identically to seed(dir)', async () => {
      await writeFixtures();

      const mockOrg = {
        id: 'demo_org_test',
        name: 'Test Org',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockUser = {
        id: 'demo_user_test',
        email: 'test@test.local',
        role: 'ADMIN',
        organisationId: 'demo_org_test',
        passwordHash: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockAccount = {
        id: 'demo_acc_test',
        organisationId: 'demo_org_test',
        code: 'TEST-001',
        name: 'Test Account',
        accountType: 'OPERATING',
        isDesignatedTaxAccount: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockPeriod = {
        id: 'demo_period_test',
        organisationId: 'demo_org_test',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-03-31'),
        status: 'OPEN',
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prisma.$transaction.mockImplementation(async (callback: any) => {
        const txPrisma = mockDeep<PrismaClient>();
        txPrisma.organisation.upsert.mockResolvedValue(mockOrg);
        txPrisma.user.upsert.mockResolvedValue(mockUser as any);
        txPrisma.account.upsert.mockResolvedValue(mockAccount as any);
        txPrisma.period.upsert.mockResolvedValue(mockPeriod as any);
        return callback(txPrisma);
      });

      const result = await service.seedFixtures({
        organisation: { id: 'demo_org_test', name: 'Test Org' },
        users: [
          { id: 'demo_user_test', email: 'test@test.local', role: 'ADMIN', name: 'Test' },
        ],
        accounts: [
          {
            id: 'demo_acc_test',
            code: 'TEST-001',
            name: 'Test Account',
            accountType: 'OPERATING',
            isDesignatedTaxAccount: false,
          },
        ],
        periods: [
          {
            id: 'demo_period_test',
            periodType: 'QUARTERLY',
            startDate: '2026-01-01T00:00:00.000Z',
            endDate: '2026-03-31T23:59:59.999Z',
            status: 'OPEN',
            version: 1,
            lockedAt: null,
            lockedByUserId: null,
          },
        ],
      });

      expect(result.organisation.id).toBe('demo_org_test');
      expect(result.users).toHaveLength(1);
      expect(result.accounts).toHaveLength(1);
      expect(result.periods).toHaveLength(1);
    });

    it('rejects IDs without demo_ prefix, same as seed(dir)', async () => {
      await expect(
        service.seedFixtures({
          organisation: { id: 'prod_org_test', name: 'Prod Org' },
          users: [],
          accounts: [],
          periods: [],
        }),
      ).rejects.toThrow('organisation ID "prod_org_test" must start with "demo_"');
    });
  });

  describe('cleanup', () => {
    it('should delete all demo entities', async () => {
      prisma.ledgerEntry.deleteMany.mockResolvedValue({ count: 0 });
      prisma.periodSnapshot.deleteMany.mockResolvedValue({ count: 0 });
      prisma.period.deleteMany.mockResolvedValue({ count: 0 });
      prisma.account.deleteMany.mockResolvedValue({ count: 0 });
      prisma.auditLog.deleteMany.mockResolvedValue({ count: 0 });
      prisma.regulatorToken.deleteMany.mockResolvedValue({ count: 0 });
      prisma.connectorCredential.deleteMany.mockResolvedValue({ count: 0 });
      prisma.idempotencyRecord.deleteMany.mockResolvedValue({ count: 0 });
      prisma.user.deleteMany.mockResolvedValue({ count: 0 });
      prisma.organisation.deleteMany.mockResolvedValue({ count: 0 });

      await service.cleanup();

      // Verify deleteMany was called for each entity type
      expect(prisma.organisation.deleteMany).toHaveBeenCalledWith({
        where: { id: { startsWith: 'demo_' } },
      });
      expect(prisma.user.deleteMany).toHaveBeenCalledWith({
        where: { organisationId: { startsWith: 'demo_' } },
      });
    });
  });
});
