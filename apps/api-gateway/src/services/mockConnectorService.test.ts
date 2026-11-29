// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { MockConnectorService } from './mockConnectorService.js';
import { writeFile, mkdir, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

describe('MockConnectorService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: MockConnectorService;
  let tempDir: string;

  beforeEach(async () => {
    prisma = mockDeep<PrismaClient>();
    service = new MockConnectorService(prisma as any);

    // Create temp directory
    tempDir = join(tmpdir(), `mock-connector-test-${Date.now()}`);
    await mkdir(join(tempDir, 'scenarios'), { recursive: true });

    // Mock audit log
    prisma.auditLog.findFirst.mockResolvedValue(null);
    prisma.auditLog.create.mockResolvedValue({
      id: 'audit-1',
      organisationId: 'org-1',
      entityType: 'Scenario',
      entityId: 'scenario-1',
      action: 'CREATE',
      actorUserId: 'user-1',
      requestId: null,
      previousHash: null,
      currentHash: 'hash',
      changes: null,
      metadata: null,
      createdAt: new Date(),
    });
  });

  afterEach(async () => {
    try {
      await rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  describe('processScenario', () => {
    it('should process payroll scenario and create ledger entries', async () => {
      // Write test scenario
      const scenario = {
        id: 'test_scenario',
        name: 'Test Payroll',
        description: 'Test',
        periodId: 'period-1',
        events: [
          {
            id: 'event-1',
            connectorType: 'PAYROLL_SYSTEM',
            eventType: 'PAYROLL_RUN',
            effectiveDate: '2026-01-15T00:00:00.000Z',
            data: {
              payRunId: 'PR-001',
              grossPayCents: 100000,
              paygwWithheldCents: 25000,
              netPayCents: 75000,
            },
          },
        ],
      };

      await writeFile(join(tempDir, 'scenarios', 'test.json'), JSON.stringify(scenario));

      // Mock period
      prisma.period.findFirst.mockResolvedValue({
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-03-31'),
        status: 'OPEN',
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Mock accounts
      prisma.account.findMany.mockResolvedValue([
        {
          id: 'acc-operating',
          organisationId: 'org-1',
          code: 'OPERATING-001',
          name: 'Operating',
          accountType: 'OPERATING',
          isDesignatedTaxAccount: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'acc-paygw',
          organisationId: 'org-1',
          code: 'TAX-PAYGW-001',
          name: 'PAYGW',
          accountType: 'TAX_OBLIGATION',
          isDesignatedTaxAccount: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      // Mock no existing entries
      prisma.ledgerEntry.findFirst.mockResolvedValue(null);

      // Mock create
      prisma.ledgerEntry.create.mockResolvedValue({
        id: 'entry-1',
        organisationId: 'org-1',
        accountId: 'acc-1',
        periodId: 'period-1',
        entryType: 'PAYROLL_GROSS',
        amountCents: -100000,
        description: 'Test',
        idempotencyKey: 'key',
        metadata: null,
        postedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.processScenario(
        'org-1',
        join(tempDir, 'scenarios', 'test.json'),
        'user-1',
      );

      expect(result.eventsProcessed).toBe(1);
      expect(result.entriesCreated).toBe(2); // gross + paygw
      expect(result.errors).toHaveLength(0);
    });

    it('should skip duplicate events via idempotency', async () => {
      const scenario = {
        id: 'test_scenario',
        name: 'Test',
        description: 'Test',
        periodId: 'period-1',
        events: [
          {
            id: 'event-1',
            connectorType: 'PAYROLL_SYSTEM',
            eventType: 'PAYROLL_RUN',
            effectiveDate: '2026-01-15T00:00:00.000Z',
            data: {
              payRunId: 'PR-001',
              grossPayCents: 100000,
              paygwWithheldCents: 25000,
              netPayCents: 75000,
            },
          },
        ],
      };

      await writeFile(join(tempDir, 'scenarios', 'test.json'), JSON.stringify(scenario));

      prisma.period.findFirst.mockResolvedValue({
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-03-31'),
        status: 'OPEN',
        version: 1,
        lockedAt: null,
        lockedByUserId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.account.findMany.mockResolvedValue([
        {
          id: 'acc-operating',
          organisationId: 'org-1',
          code: 'OPERATING-001',
          name: 'Operating',
          accountType: 'OPERATING',
          isDesignatedTaxAccount: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      // Mock EXISTING entry - should skip
      prisma.ledgerEntry.findFirst.mockResolvedValue({
        id: 'existing-entry',
        organisationId: 'org-1',
        accountId: 'acc-1',
        periodId: 'period-1',
        entryType: 'PAYROLL_GROSS',
        amountCents: -100000,
        description: 'Test',
        idempotencyKey: 'event-1_gross',
        metadata: null,
        postedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.processScenario(
        'org-1',
        join(tempDir, 'scenarios', 'test.json'),
        'user-1',
      );

      expect(result.eventsProcessed).toBe(1);
      expect(result.entriesCreated).toBe(0); // Skipped due to idempotency
    });

    it('should return error for locked period', async () => {
      const scenario = {
        id: 'test_scenario',
        name: 'Test',
        description: 'Test',
        periodId: 'period-1',
        events: [],
      };

      await writeFile(join(tempDir, 'scenarios', 'test.json'), JSON.stringify(scenario));

      prisma.period.findFirst.mockResolvedValue({
        id: 'period-1',
        organisationId: 'org-1',
        periodType: 'QUARTERLY',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-03-31'),
        status: 'LOCKED', // Period is locked
        version: 1,
        lockedAt: new Date(),
        lockedByUserId: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.processScenario(
        'org-1',
        join(tempDir, 'scenarios', 'test.json'),
        'user-1',
      );

      expect(result.errors).toContain('Period period-1 is not open');
    });
  });

  describe('listScenarios', () => {
    it('should list scenario files', async () => {
      await writeFile(join(tempDir, 'scenarios', 'a.json'), '{}');
      await writeFile(join(tempDir, 'scenarios', 'b.json'), '{}');

      const scenarios = await service.listScenarios(tempDir);

      expect(scenarios).toHaveLength(2);
      expect(scenarios[0]).toContain('a.json');
    });

    it('should return empty array for missing directory', async () => {
      const scenarios = await service.listScenarios('/nonexistent');
      expect(scenarios).toEqual([]);
    });
  });
});

describe('MockConnectorService held-money import guard (PR5)', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: MockConnectorService;
  let tempDir: string;

  beforeEach(async () => {
    prisma = mockDeep<PrismaClient>();
    service = new MockConnectorService(prisma as any);
    tempDir = join(tmpdir(), `mock-connector-guard-${Date.now()}`);
    await mkdir(join(tempDir, 'scenarios'), { recursive: true });
    prisma.auditLog.findFirst.mockResolvedValue(null);
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-1' } as any);
  });

  afterEach(async () => {
    try {
      await rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  it('refuses an import entry that would withdraw from a designated tax account', async () => {
    const scenario = {
      id: 'test_scenario',
      name: 'Test Payroll',
      description: 'Test',
      periodId: 'period-1',
      events: [
        {
          id: 'event-1',
          connectorType: 'PAYROLL_SYSTEM',
          eventType: 'PAYROLL_RUN',
          effectiveDate: '2026-01-15T00:00:00.000Z',
          data: {
            payRunId: 'PR-001',
            grossPayCents: 100000,
            paygwWithheldCents: 25000,
            netPayCents: 75000,
          },
        },
      ],
    };
    await writeFile(join(tempDir, 'scenarios', 'test.json'), JSON.stringify(scenario));

    prisma.period.findFirst.mockResolvedValue({
      id: 'period-1',
      organisationId: 'org-1',
      periodType: 'QUARTERLY',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-03-31'),
      status: 'OPEN',
      version: 1,
      lockedAt: null,
      lockedByUserId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    prisma.account.findMany.mockResolvedValue([
      {
        id: 'acc-operating',
        organisationId: 'org-1',
        code: 'OPERATING-001',
        name: 'Operating',
        accountType: 'OPERATING',
        isDesignatedTaxAccount: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'acc-paygw',
        organisationId: 'org-1',
        code: 'TAX-PAYGW-001',
        name: 'PAYGW',
        accountType: 'TAX_OBLIGATION',
        isDesignatedTaxAccount: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ] as any);

    // The operating account is (mis)reported as a designated tax account
    // by the account lookup — so the negative PAYROLL_GROSS entry mapped
    // onto it must be refused, while the positive PAYGW_WITHHELD entry
    // (a deposit) still goes through.
    prisma.account.findFirst.mockResolvedValue({
      id: 'acc-operating',
      organisationId: 'org-1',
      code: 'OPERATING-001',
      isDesignatedTaxAccount: true,
    } as any);
    prisma.ledgerEntry.findFirst.mockResolvedValue(null);
    prisma.ledgerEntry.create.mockResolvedValue({ id: 'entry-1' } as any);

    const result = await service.processScenario('org-1', join(tempDir, 'scenarios', 'test.json'), 'user-1');

    expect(result.eventsProcessed).toBe(1);
    expect(result.entriesCreated).toBe(1); // only the PAYGW deposit
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatch(/refused/);
    expect(result.errors[0]).toMatch(/Only BAS payments or system reversals/);
    expect(prisma.ledgerEntry.create).toHaveBeenCalledTimes(1);
    expect(prisma.ledgerEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ entryType: 'PAYGW_WITHHELD' }) }),
    );
  });
});
