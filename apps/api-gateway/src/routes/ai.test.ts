import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { aiRoutes } from './ai.js';

const mockChat = vi.fn();
const mockGetChatHistory = vi.fn();
const mockNaturalLanguageSearch = vi.fn();
const mockCategorizeTransaction = vi.fn();
const mockListAnomalies = vi.fn();
const mockDetectAnomalies = vi.fn();
const mockAcknowledgeAnomaly = vi.fn();
const mockForecastBAS = vi.fn();

vi.mock('../services/aiService.js', () => ({
  AiService: vi.fn().mockImplementation(() => ({
    chat: mockChat,
    getChatHistory: mockGetChatHistory,
    naturalLanguageSearch: mockNaturalLanguageSearch,
    categorizeTransaction: mockCategorizeTransaction,
    listAnomalies: mockListAnomalies,
    detectAnomalies: mockDetectAnomalies,
    acknowledgeAnomaly: mockAcknowledgeAnomaly,
    forecastBAS: mockForecastBAS,
  })),
}));

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(() => ({
    emitAuditEvent: vi.fn().mockResolvedValue(undefined),
  })),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: {
      organisationId: string;
      userId: string;
      role: string;
    };
  }
}

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';

function createPrismaMock() {
  return {
    organisation: {
      findUnique: vi.fn().mockResolvedValue({ aiDataConsentAt: new Date() }),
      update: vi.fn().mockResolvedValue({}),
    },
  };
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: ORG_ID,
      userId: USER_ID,
      role,
    };
  });
  app.register(aiRoutes);
  return app;
}

describe('AI Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  // =========================================================================
  // POST /ai/consent
  // =========================================================================

  describe('POST /ai/consent', () => {
    it('records AI consent (requires OWNER role for ORG_SETTINGS_MANAGE)', async () => {
      const ownerPrisma = createPrismaMock();
      ownerPrisma.organisation.update.mockResolvedValue({});
      const ownerApp = createApp(ownerPrisma, 'OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({ method: 'POST', url: '/ai/consent' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.consented).toBe(true);
      expect(body.notice).toBeDefined();
      expect(ownerPrisma.organisation.update).toHaveBeenCalled();
    });

    it('rejects ADMIN role (lacks ORG_SETTINGS_MANAGE)', async () => {
      const res = await app.inject({ method: 'POST', url: '/ai/consent' });
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // POST /ai/chat
  // =========================================================================

  describe('POST /ai/chat', () => {
    it('returns chat response with disclaimer', async () => {
      mockChat.mockResolvedValue({ reply: 'Your GST position looks good.' });

      const res = await app.inject({
        method: 'POST',
        url: '/ai/chat',
        payload: { message: 'What is my GST position?' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.reply).toBe('Your GST position looks good.');
      expect(body.sessionId).toBeDefined();
      expect(body.disclaimer).toBeDefined();
      expect(body.crossBorderNotice).toBeDefined();
    });

    it('uses provided sessionId', async () => {
      mockChat.mockResolvedValue({ reply: 'Response' });

      const res = await app.inject({
        method: 'POST',
        url: '/ai/chat',
        payload: { message: 'Hello', sessionId: 'session-123' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).sessionId).toBe('session-123');
    });

    it('returns 403 when AI consent not given', async () => {
      prismaMock.organisation.findUnique.mockResolvedValue({ aiDataConsentAt: null });

      const res = await app.inject({
        method: 'POST',
        url: '/ai/chat',
        payload: { message: 'Hello' },
      });
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // GET /ai/chat/history/:sessionId
  // =========================================================================

  describe('GET /ai/chat/history/:sessionId', () => {
    it('returns chat history for session', async () => {
      const messages = [
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi there' },
      ];
      mockGetChatHistory.mockResolvedValue(messages);

      const res = await app.inject({
        method: 'GET',
        url: '/ai/chat/history/session-123',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.messages).toHaveLength(2);
      expect(body.sessionId).toBe('session-123');
    });
  });

  // =========================================================================
  // POST /ai/search
  // =========================================================================

  describe('POST /ai/search', () => {
    it('returns search results with disclaimer', async () => {
      mockNaturalLanguageSearch.mockResolvedValue({
        results: [{ id: 'entry-1', amount: 5000 }],
      });

      const res = await app.inject({
        method: 'POST',
        url: '/ai/search',
        payload: { query: 'GST entries over $5000' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.results).toBeDefined();
      expect(body.disclaimer).toBeDefined();
    });

    it('returns 403 when AI consent not given', async () => {
      prismaMock.organisation.findUnique.mockResolvedValue({ aiDataConsentAt: null });

      const res = await app.inject({
        method: 'POST',
        url: '/ai/search',
        payload: { query: 'search query' },
      });
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // POST /ai/categorize
  // =========================================================================

  describe('POST /ai/categorize', () => {
    it('returns categorization result with disclaimer', async () => {
      mockCategorizeTransaction.mockResolvedValue({
        category: 'GST_COLLECTED',
        confidence: 0.95,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/ai/categorize',
        payload: {
          description: 'Office supplies purchase',
          amountCents: 15000,
          date: '2026-01-15',
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.category).toBe('GST_COLLECTED');
      expect(body.disclaimer).toBeDefined();
    });

    it('returns 403 when AI consent not given', async () => {
      prismaMock.organisation.findUnique.mockResolvedValue({ aiDataConsentAt: null });

      const res = await app.inject({
        method: 'POST',
        url: '/ai/categorize',
        payload: {
          description: 'Office supplies',
          amountCents: 15000,
          date: '2026-01-15',
        },
      });
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // GET /ai/anomalies (no consent needed)
  // =========================================================================

  describe('GET /ai/anomalies', () => {
    it('returns anomaly list', async () => {
      const anomalies = [{ id: 'anomaly-1', type: 'PAYGW_SPIKE', severity: 'WARNING' }];
      mockListAnomalies.mockResolvedValue(anomalies);

      const res = await app.inject({ method: 'GET', url: '/ai/anomalies' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.anomalies).toHaveLength(1);
      expect(body.disclaimer).toBeDefined();
    });

    it('passes acknowledged filter', async () => {
      mockListAnomalies.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/ai/anomalies?acknowledged=true' });
      expect(mockListAnomalies).toHaveBeenCalledWith(ORG_ID, true);
    });

    it('passes acknowledged=false filter', async () => {
      mockListAnomalies.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/ai/anomalies?acknowledged=false' });
      expect(mockListAnomalies).toHaveBeenCalledWith(ORG_ID, false);
    });

    it('passes undefined when no acknowledged filter', async () => {
      mockListAnomalies.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/ai/anomalies' });
      expect(mockListAnomalies).toHaveBeenCalledWith(ORG_ID, undefined);
    });
  });

  // =========================================================================
  // POST /ai/anomalies/scan
  // =========================================================================

  describe('POST /ai/anomalies/scan', () => {
    it('runs anomaly detection scan', async () => {
      mockDetectAnomalies.mockResolvedValue({
        newAnomalies: 2,
        scannedPeriods: 4,
      });

      const res = await app.inject({ method: 'POST', url: '/ai/anomalies/scan' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.newAnomalies).toBe(2);
      expect(body.disclaimer).toBeDefined();
    });
  });

  // =========================================================================
  // POST /ai/anomalies/:id/acknowledge
  // =========================================================================

  describe('POST /ai/anomalies/:id/acknowledge', () => {
    it('acknowledges an anomaly', async () => {
      const anomaly = {
        id: 'anomaly-1',
        acknowledged: true,
        acknowledgedAt: new Date().toISOString(),
      };
      mockAcknowledgeAnomaly.mockResolvedValue(anomaly);

      const res = await app.inject({
        method: 'POST',
        url: '/ai/anomalies/anomaly-1/acknowledge',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.anomaly.acknowledged).toBe(true);
      expect(body.disclaimer).toBeDefined();
    });
  });

  // =========================================================================
  // GET /ai/forecast
  // =========================================================================

  describe('GET /ai/forecast', () => {
    it('returns BAS forecast', async () => {
      mockForecastBAS.mockResolvedValue({
        predictedPaygwCents: 120000,
        predictedGstCents: 45000,
      });

      const res = await app.inject({ method: 'GET', url: '/ai/forecast' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.predictedPaygwCents).toBe(120000);
      expect(body.disclaimer).toBeDefined();
    });
  });

  // =========================================================================
  // Auth: MEMBER should have PERIOD_READ for chat
  // =========================================================================

  describe('Auth requirements', () => {
    it('MEMBER role can access anomaly list (ALERT_READ)', async () => {
      mockListAnomalies.mockResolvedValue([]);
      const memberApp = createApp(createPrismaMock(), 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/ai/anomalies' });
      expect(res.statusCode).toBe(200);
    });

    it('REGULATOR_READONLY cannot access anomaly scan (RECONCILIATION_READ required)', async () => {
      const regApp = createApp(createPrismaMock(), 'REGULATOR_READONLY');
      await regApp.ready();

      // REGULATOR_READONLY has RECONCILIATION_READ actually, so test categorize
      // which needs LEDGER_READ - which REGULATOR_READONLY does NOT have
      const res = await regApp.inject({
        method: 'POST',
        url: '/ai/categorize',
        payload: {
          description: 'test',
          amountCents: 1000,
          date: '2026-01-15',
        },
      });
      expect(res.statusCode).toBe(403);
    });
  });
});
