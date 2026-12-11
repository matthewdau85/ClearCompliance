// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Bedrock AI Service Tests
 *
 * Tests for anomaly detection, forecasting, NL search, categorization, and chatbot.
 * Local methods and no-Bedrock fallbacks use a service with no client; Bedrock
 * paths use a fake transport (no AWS credentials, no network, no SDK).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BedrockAiService, createBedrockAiService } from './bedrockAiService.js';
import { BEDROCK_AU_REGION, CanonicalBedrockClient } from './ai/bedrockClient.js';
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

describe('BedrockAiService', () => {
  describe('detectAnomalies', () => {
    it('should detect PAYGW spike anomaly', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.detectAnomalies(mockOrg);

      expect(result.periodsAnalyzed).toBe(6);
      // p6 has 40% effective rate vs ~15% for others — z-score > 2 triggers spike
      const spikes = result.anomalies.filter((a) => a.anomalyType === 'PAYGW_SPIKE');
      expect(spikes.length).toBeGreaterThan(0);
    });

    it('should detect GST variance anomaly', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.detectAnomalies(mockOrg);

      const gstAnomalies = result.anomalies.filter((a) => a.anomalyType === 'GST_VARIANCE');
      expect(gstAnomalies.length).toBeGreaterThan(0);
    });

    it('should return message when insufficient data', async () => {
      const prisma = createMockPrisma();
      (prisma.period as any).findMany = vi.fn().mockResolvedValue([mockPeriods[0]]);
      const service = new BedrockAiService(prisma);
      const result = await service.detectAnomalies(mockOrg);
      expect(result.message).toContain('at least 2 periods');
    });

    it('should store anomalies in database', async () => {
      const createMock = vi.fn().mockImplementation((args) => ({ id: 'stored', ...args.data }));
      const prisma = createMockPrisma();
      (prisma.aiAnomalyAlert as any).create = createMock;
      const service = new BedrockAiService(prisma);
      await service.detectAnomalies(mockOrg);
      expect(createMock).toHaveBeenCalled();
    });
  });

  describe('listAnomalies', () => {
    it('should list anomaly alerts', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.listAnomalies(mockOrg);
      expect(Array.isArray(result)).toBe(true);
    });

    it('should filter by acknowledged status', async () => {
      const findManyMock = vi.fn().mockResolvedValue([]);
      const prisma = createMockPrisma();
      (prisma.aiAnomalyAlert as any).findMany = findManyMock;
      const service = new BedrockAiService(prisma);
      await service.listAnomalies(mockOrg, false);
      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({ where: { organisationId: mockOrg, acknowledged: false } }),
      );
    });
  });

  describe('acknowledgeAnomaly', () => {
    it('should acknowledge an anomaly', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.acknowledgeAnomaly(mockOrg, 'anomaly_001');
      expect(result.acknowledged).toBe(true);
    });
  });

  describe('forecastBAS', () => {
    it('should forecast next period BAS liability', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.forecastBAS(mockOrg);

      expect(result.forecast).toBeDefined();
      expect(result.forecast!.nextPeriod.paygwCents).toBeGreaterThan(0);
      expect(result.forecast!.confidence).toBe('HIGH'); // 6 periods
      expect(result.historical).toHaveLength(6);
    });

    it('should return message when insufficient data', async () => {
      const prisma = createMockPrisma();
      (prisma.period as any).findMany = vi.fn().mockResolvedValue([mockPeriods[0]]);
      const service = new BedrockAiService(prisma);
      const result = await service.forecastBAS(mockOrg);
      expect(result.forecast).toBeNull();
      expect(result.message).toContain('at least 2');
    });

    it('should report trend direction', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.forecastBAS(mockOrg);
      expect(['INCREASING', 'DECREASING', 'STABLE']).toContain(result.forecast!.trends.paygw);
    });
  });

  describe('naturalLanguageSearch', () => {
    it('should fall back to keyword search without API key', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.naturalLanguageSearch(mockOrg, 'payroll');
      expect(result.query).toBe('payroll');
      expect(result.interpretation).toContain('Keyword search');
    });
  });

  describe('categorizeTransaction', () => {
    it('should categorize payroll transaction via rules', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.categorizeTransaction(mockOrg, {
        description: 'Monthly payroll run',
        amountCents: -500000,
        date: '2025-10-15',
      });
      expect(result.entryType).toBe('PAYROLL_GROSS');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should categorize super transaction via rules', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.categorizeTransaction(mockOrg, {
        description: 'Superannuation payment Q3',
        amountCents: -57500,
        date: '2025-10-28',
      });
      expect(result.entryType).toBe('SUPER_CONTRIBUTED');
    });

    it('should default to FUNDING_ALLOCATED for positive amounts', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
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
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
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
      const createMock = vi.fn().mockImplementation((args) => ({ id: 'msg', ...args.data }));
      const prisma = createMockPrisma();
      (prisma.aiChatMessage as any).create = createMock;
      const service = new BedrockAiService(prisma);
      await service.chat(mockOrg, 'user_001', 'session_001', 'Hello');
      // Should store both user message and assistant response
      expect(createMock).toHaveBeenCalledTimes(2);
    });

    it('should provide helpful fallback for period questions', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const result = await service.chat(
        mockOrg,
        'user_001',
        'session_002',
        'What is the period status?',
      );
      expect(result.content).toContain('period');
    });

    it('should provide helpful fallback for alert questions', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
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
    it('should return chat history for session', async () => {
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma);
      const history = await service.getChatHistory(mockOrg, 'session_001');
      expect(Array.isArray(history)).toBe(true);
    });
  });
});

// --- Fake Bedrock client (transport-level fake; no SDK, no network) --------
const BEDROCK_CONFIG = {
  region: BEDROCK_AU_REGION,
  haikuInferenceProfileId: 'au.anthropic.claude-haiku-4-5-20251001-v1:0',
  sonnetInferenceProfileId: 'au.anthropic.claude-sonnet-4-6',
  killSwitchOn: false,
};

function fakeBedrockClient(reply: string | Error) {
  const calls: Array<{ inferenceProfileId: string; userText: string; maxOutputTokens: number }> =
    [];
  const transport = {
    calls,
    async converse(req: { inferenceProfileId: string; userText: string; maxOutputTokens: number }) {
      calls.push(req);
      if (reply instanceof Error) throw reply;
      return {
        text: reply,
        usage: {
          inputTokens: 100,
          outputTokens: 50,
          cacheReadTokens: null,
          cacheWriteTokens: null,
        },
      };
    },
  };
  return {
    client: new CanonicalBedrockClient(BEDROCK_CONFIG, transport as never),
    calls,
  };
}

describe('BedrockAiService with a Bedrock client', () => {
  describe('naturalLanguageSearch via Bedrock', () => {
    it('should use Bedrock (Haiku) and apply the parsed filters locally', async () => {
      const { client, calls } = fakeBedrockClient(
        JSON.stringify({
          periodIds: ['p1'],
          entryTypes: null,
          accountIds: null,
          minAmountCents: null,
          maxAmountCents: null,
          description: 'AI-interpreted search',
        }),
      );
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma, client);
      const result = await service.naturalLanguageSearch(mockOrg, 'payroll in p1');
      expect(calls).toHaveLength(1);
      expect(calls[0]?.inferenceProfileId).toBe(BEDROCK_CONFIG.haikuInferenceProfileId);
      expect(result.interpretation).toBe('AI-interpreted search');
      expect(result.resultCount).toBe(3);
    });

    it('should fall back to keyword search when Bedrock fails', async () => {
      const { client, calls } = fakeBedrockClient(new Error('AccessDenied'));
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma, client);
      const result = await service.naturalLanguageSearch(mockOrg, 'payroll');
      expect(calls).toHaveLength(1);
      expect(result.interpretation).toContain('Keyword search');
    });

    it('should fall back to keyword search when Bedrock returns non-JSON', async () => {
      const { client } = fakeBedrockClient('not json at all');
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma, client);
      const result = await service.naturalLanguageSearch(mockOrg, 'payroll');
      expect(result.interpretation).toContain('Keyword search');
    });

    it('should fall back to keyword search (no model call) for a TFN-shaped query', async () => {
      const { client, calls } = fakeBedrockClient('{}');
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma, client);
      const result = await service.naturalLanguageSearch(mockOrg, '123 456 782');
      expect(calls).toHaveLength(0);
      expect(result.interpretation).toContain('Keyword search');
    });
  });

  describe('categorizeTransaction via Bedrock', () => {
    it('should use Bedrock (Haiku) and return the parsed category', async () => {
      const { client, calls } = fakeBedrockClient(
        JSON.stringify({
          entryType: 'GST_COLLECTED',
          accountId: 'acc_op',
          confidence: 0.9,
          reasoning: 'model',
        }),
      );
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma, client);
      const result = await service.categorizeTransaction(mockOrg, {
        description: 'Sale to customer',
        amountCents: 11000,
        date: '2025-10-15',
      });
      expect(calls).toHaveLength(1);
      expect(calls[0]?.inferenceProfileId).toBe(BEDROCK_CONFIG.haikuInferenceProfileId);
      expect(result.entryType).toBe('GST_COLLECTED');
      expect(result.confidence).toBe(0.9);
    });

    it('should fall back to rules when Bedrock fails', async () => {
      const { client } = fakeBedrockClient(new Error('ThrottlingException'));
      const prisma = createMockPrisma();
      const service = new BedrockAiService(prisma, client);
      const result = await service.categorizeTransaction(mockOrg, {
        description: 'Monthly payroll run',
        amountCents: -500000,
        date: '2025-10-15',
      });
      expect(result.entryType).toBe('PAYROLL_GROSS');
    });
  });

  describe('chat via Bedrock', () => {
    it('should use Bedrock (Sonnet), store both messages, and append the disclaimer', async () => {
      const { client, calls } = fakeBedrockClient('General information only.');
      const createMock = vi.fn().mockImplementation((args) => ({ id: 'msg', ...args.data }));
      const prisma = createMockPrisma();
      (prisma.aiChatMessage as any).create = createMock;
      const service = new BedrockAiService(prisma, client);
      const result = await service.chat(
        mockOrg,
        'user_001',
        'session_001',
        'What is my BAS status?',
      );
      expect(calls).toHaveLength(1);
      expect(calls[0]?.inferenceProfileId).toBe(BEDROCK_CONFIG.sonnetInferenceProfileId);
      expect(result.role).toBe('assistant');
      expect(result.content).toContain('General information only.');
      expect(result.content).toContain('does not constitute tax');
      expect(createMock).toHaveBeenCalledTimes(2);
      // The stored assistant reply records the model/region for the s 30 file.
      const assistantCall = createMock.mock.calls[1]?.[0];
      expect(assistantCall?.data?.contextSummary?.model).toBe('bedrock-au');
      expect(assistantCall?.data?.contextSummary?.region).toBe('ap-southeast-2');
    });

    it('should refuse a TFN in the chat message (stored refusal, no model call)', async () => {
      const { client, calls } = fakeBedrockClient('General information only.');
      const createMock = vi.fn().mockImplementation((args) => ({ id: 'msg', ...args.data }));
      const prisma = createMockPrisma();
      (prisma.aiChatMessage as any).create = createMock;
      const service = new BedrockAiService(prisma, client);
      const result = await service.chat(
        mockOrg,
        'user_001',
        'session_001',
        'My TFN is 123 456 782, what do I owe?',
      );
      expect(calls).toHaveLength(0);
      expect(result.content).toContain('Tax File Number');
      expect(createMock).toHaveBeenCalledTimes(2);
    });

    it('should return an AI-unavailable notice (not stored) when Bedrock fails', async () => {
      const { client } = fakeBedrockClient(new Error('AccessDenied'));
      const createMock = vi.fn().mockImplementation((args) => ({ id: 'msg', ...args.data }));
      const prisma = createMockPrisma();
      (prisma.aiChatMessage as any).create = createMock;
      const service = new BedrockAiService(prisma, client);
      const result = await service.chat(mockOrg, 'user_001', 'session_001', 'Hello');
      expect(result.content).toContain('unavailable');
      // Only the user message is stored — never persist a fabricated answer.
      expect(createMock).toHaveBeenCalledTimes(1);
    });
  });
});

describe('createBedrockAiService', () => {
  it('should build a no-AI service when Bedrock is not configured', async () => {
    const prisma = createMockPrisma();
    const service = createBedrockAiService(prisma, {});
    const result = await service.naturalLanguageSearch(mockOrg, 'payroll');
    expect(result.interpretation).toContain('Keyword search');
  });

  it('should build an AI-enabled service from valid env (no network call)', () => {
    const prisma = createMockPrisma();
    expect(() =>
      createBedrockAiService(prisma, {
        BEDROCK_REGION: 'ap-southeast-2',
        BEDROCK_HAIKU_INFERENCE_PROFILE_ID: 'au.anthropic.claude-haiku-4-5-20251001-v1:0',
        BEDROCK_SONNET_INFERENCE_PROFILE_ID: 'au.anthropic.claude-sonnet-4-6',
      }),
    ).not.toThrow();
  });

  it('should throw fail-closed on a half-configured Bedrock setup', () => {
    const prisma = createMockPrisma();
    expect(() => createBedrockAiService(prisma, { BEDROCK_REGION: 'ap-southeast-2' })).toThrow(
      /No Bedrock inference profile/,
    );
  });
});
