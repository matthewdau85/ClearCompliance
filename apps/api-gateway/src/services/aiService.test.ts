// ClearCompliance project source. Legal IP owner and operating entity require confirmation.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AI Service Tests
 *
 * Tests for anomaly detection, forecasting, NL search, categorization, and chatbot.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AiService } from './aiService.js';
import type { PrismaClient } from '@prisma/client';

const mockOrg = 'org_ai_test';

// Mock period data — 6 periods so z-score analysis has enough data (need >=3 normal to detect outlier > 2σ)
const mockPeriods = [
  {
    id: 'p1',
    organisationId: mockOrg,
    periodType: 'QUARTERLY',
    startDate: new Date('2024-01-01'),
    endDate: new Date('2024-03-31'),
    status: 'LOCKED',
    version: 1,
    lockedAt: new Date(),
    lockedByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'p2',
    organisationId: mockOrg,
    periodType: 'QUARTERLY',
    startDate: new Date('2024-04-01'),
    endDate: new Date('2024-06-30'),
    status: 'LOCKED',
    version: 1,
    lockedAt: new Date(),
    lockedByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'p3',
    organisationId: mockOrg,
    periodType: 'QUARTERLY',
    startDate: new Date('2024-07-01'),
    endDate: new Date('2024-09-30'),
    status: 'LOCKED',
    version: 1,
    lockedAt: new Date(),
    lockedByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'p4',
    organisationId: mockOrg,
    periodType: 'QUARTERLY',
    startDate: new Date('2024-10-01'),
    endDate: new Date('2024-12-31'),
    status: 'LOCKED',
    version: 1,
    lockedAt: new Date(),
    lockedByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'p5',
    organisationId: mockOrg,
    periodType: 'QUARTERLY',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-03-31'),
    status: 'LOCKED',
    version: 1,
    lockedAt: new Date(),
    lockedByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'p6',
    organisationId: mockOrg,
    periodType: 'QUARTERLY',
    startDate: new Date('2025-04-01'),
    endDate: new Date('2025-06-30'),
    status: 'LOCKED',
    version: 1,
    lockedAt: new Date(),
    lockedByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

// Entries for each period — consistent pattern except p6 which has a spike
function mockEntriesForPeriod(periodId: string) {
  const isSpike = periodId === 'p6';
  return [
    { id: `${periodId}_payroll`, entryType: 'PAYROLL_GROSS', amountCents: 500000, periodId },
    {
      id: `${periodId}_paygw`,
      entryType: 'PAYGW_WITHHELD',
      amountCents: isSpike ? 200000 : 75000,
      periodId,
    },
    {
      id: `${periodId}_gst`,
      entryType: 'GST_COLLECTED',
      amountCents: isSpike ? 100000 : 30000,
      periodId,
    },
  ];
}

function createMockPrisma(): PrismaClient {
  return {
    period: {
      findMany: vi.fn().mockResolvedValue(mockPeriods),
    },
    ledgerEntry: {
      findMany: vi.fn().mockImplementation(({ where }) => {
        // Batch query: periodId: { in: [...] }
        if (where?.periodId?.in) {
          const entries = (where.periodId.in as string[]).flatMap(mockEntriesForPeriod);
          return Promise.resolve(entries);
        }
        if (where?.periodId) return Promise.resolve(mockEntriesForPeriod(where.periodId));
        if (where?.description) return Promise.resolve([]);
        return Promise.resolve([]);
      }),
      groupBy: vi.fn().mockImplementation(({ where }) => {
        // Return aggregated balances for tax accounts
        if (where?.accountId?.in) {
          return Promise.resolve(
            (where.accountId.in as string[]).map((id: string) => ({
              accountId: id,
              _sum: { amountCents: 75000 },
            })),
          );
        }
        return Promise.resolve([]);
      }),
    },
    account: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'acc_op',
          code: 'OPERATING',
          name: 'Operating',
          accountType: 'OPERATING',
          isDesignatedTaxAccount: false,
        },
        {
          id: 'acc_paygw',
          code: 'TAX-PAYGW',
          name: 'PAYGW',
          accountType: 'TAX_OBLIGATION',
          isDesignatedTaxAccount: true,
        },
      ]),
    },
    aiAnomalyAlert: {
      create: vi.fn().mockImplementation((args) => ({ id: 'anomaly_new', ...args.data })),
      findFirst: vi.fn().mockResolvedValue({ id: 'anomaly_001', acknowledged: false }),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockImplementation((args) => ({ id: args.where.id, ...args.data })),
    },
    aiChatMessage: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockImplementation((args) => ({ id: 'msg_new', ...args.data })),
    },
    alert: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    basReturn: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  } as unknown as PrismaClient;
}

describe('AiService', () => {
  describe('detectAnomalies', () => {
    it('should detect PAYGW spike anomaly', async () => {
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.detectAnomalies(mockOrg);

      expect(result.periodsAnalyzed).toBe(6);
      // p6 has 40% effective rate vs ~15% for others — z-score > 2 triggers spike
      const spikes = result.anomalies.filter((a) => a.anomalyType === 'PAYGW_SPIKE');
      expect(spikes.length).toBeGreaterThan(0);
    });

    it('should detect GST variance anomaly', async () => {
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.detectAnomalies(mockOrg);

      const gstAnomalies = result.anomalies.filter((a) => a.anomalyType === 'GST_VARIANCE');
      expect(gstAnomalies.length).toBeGreaterThan(0);
    });

    it('should return message when insufficient data', async () => {
      const prisma = createMockPrisma();
      (prisma.period as any).findMany = vi.fn().mockResolvedValue([mockPeriods[0]]);
      const service = new AiService(prisma);
      const result = await service.detectAnomalies(mockOrg);
      expect(result.message).toContain('at least 2 periods');
    });

    it('should store anomalies in database', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({ id: 'stored', ...args.data }));
      const prisma = createMockPrisma();
      (prisma.aiAnomalyAlert as any).create = createMock;
      const service = new AiService(prisma);
      await service.detectAnomalies(mockOrg);
      expect(createMock).toHaveBeenCalled();
    });
  });

  describe('listAnomalies', () => {
    it('should list anomaly alerts', async () => {
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.listAnomalies(mockOrg);
      expect(Array.isArray(result)).toBe(true);
    });

    it('should filter by acknowledged status', async () => {
      const findManyMock = vi.fn().mockResolvedValue([]);
      const prisma = createMockPrisma();
      (prisma.aiAnomalyAlert as any).findMany = findManyMock;
      const service = new AiService(prisma);
      await service.listAnomalies(mockOrg, false);
      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({ where: { organisationId: mockOrg, acknowledged: false } }),
      );
    });
  });

  describe('acknowledgeAnomaly', () => {
    it('should acknowledge an anomaly', async () => {
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.acknowledgeAnomaly(mockOrg, 'anomaly_001');
      expect(result.acknowledged).toBe(true);
    });
  });

  describe('forecastBAS', () => {
    it('should forecast next period BAS liability', async () => {
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.forecastBAS(mockOrg);

      expect(result.forecast).toBeDefined();
      expect(result.forecast!.nextPeriod.paygwCents).toBeGreaterThan(0);
      expect(result.forecast!.confidence).toBe('HIGH'); // 6 periods
      expect(result.historical).toHaveLength(6);
    });

    it('should return message when insufficient data', async () => {
      const prisma = createMockPrisma();
      (prisma.period as any).findMany = vi.fn().mockResolvedValue([mockPeriods[0]]);
      const service = new AiService(prisma);
      const result = await service.forecastBAS(mockOrg);
      expect(result.forecast).toBeNull();
      expect(result.message).toContain('at least 2');
    });

    it('should report trend direction', async () => {
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.forecastBAS(mockOrg);
      expect(['INCREASING', 'DECREASING', 'STABLE']).toContain(result.forecast!.trends.paygw);
    });
  });

  describe('naturalLanguageSearch', () => {
    it('should fall back to keyword search without API key', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.naturalLanguageSearch(mockOrg, 'payroll');
      expect(result.query).toBe('payroll');
      expect(result.interpretation).toContain('Keyword search');
    });
  });

  describe('categorizeTransaction', () => {
    it('should categorize payroll transaction via rules', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.categorizeTransaction(mockOrg, {
        description: 'Monthly payroll run',
        amountCents: -500000,
        date: '2025-10-15',
      });
      expect(result.entryType).toBe('PAYROLL_GROSS');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should categorize super transaction via rules', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.categorizeTransaction(mockOrg, {
        description: 'Superannuation payment Q3',
        amountCents: -57500,
        date: '2025-10-28',
      });
      expect(result.entryType).toBe('SUPER_CONTRIBUTED');
    });

    it('should default to FUNDING_ALLOCATED for positive amounts', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.categorizeTransaction(mockOrg, {
        description: 'Transfer from savings',
        amountCents: 100000,
        date: '2025-10-01',
      });
      expect(result.entryType).toBe('FUNDING_ALLOCATED');
    });
  });

  describe('chat', () => {
    it('should return fallback response without API key', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.chat(
        mockOrg,
        'user_001',
        'session_001',
        'What is my BAS status?',
      );
      expect(result.role).toBe('assistant');
      expect(result.content).toBeDefined();
      expect(result.content.length).toBeGreaterThan(0);
    });

    it('should store messages in chat history', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const createMock = vi.fn().mockImplementation((args) => ({ id: 'msg', ...args.data }));
      const prisma = createMockPrisma();
      (prisma.aiChatMessage as any).create = createMock;
      const service = new AiService(prisma);
      await service.chat(mockOrg, 'user_001', 'session_001', 'Hello');
      // Should store both user message and assistant response
      expect(createMock).toHaveBeenCalledTimes(2);
    });

    it('scopes conversation context history to the requesting user', async () => {
      const previousApiKey = process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_API_KEY;
      try {
        const prisma = createMockPrisma();
        const historyFindMany = vi.fn().mockResolvedValue([]);
        (prisma.aiChatMessage as any).findMany = historyFindMany;
        const service = new AiService(prisma);

        await service.chat(mockOrg, 'user_002', 'shared_session', 'Hello');

        expect(historyFindMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { organisationId: mockOrg, userId: 'user_002', sessionId: 'shared_session' },
          }),
        );
      } finally {
        if (previousApiKey === undefined) {
          delete process.env.ANTHROPIC_API_KEY;
        } else {
          process.env.ANTHROPIC_API_KEY = previousApiKey;
        }
      }
    });

    it('should provide helpful fallback for period questions', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.chat(
        mockOrg,
        'user_001',
        'session_002',
        'What is the period status?',
      );
      expect(result.content).toContain('period');
    });

    it('should provide helpful fallback for alert questions', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const prisma = createMockPrisma();
      const service = new AiService(prisma);
      const result = await service.chat(
        mockOrg,
        'user_001',
        'session_003',
        'Do I have any warnings?',
      );
      expect(result.content).toBeDefined();
    });
  });

  describe('getChatHistory', () => {
    it('should scope chat history to organisation, user and session', async () => {
      const prisma = createMockPrisma();
      const findManyMock = vi.fn().mockResolvedValue([]);
      (prisma.aiChatMessage as any).findMany = findManyMock;
      const service = new AiService(prisma);

      const history = await service.getChatHistory(mockOrg, 'user_001', 'session_001');

      expect(Array.isArray(history)).toBe(true);
      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organisationId: mockOrg, userId: 'user_001', sessionId: 'session_001' },
        }),
      );
    });
  });
});
