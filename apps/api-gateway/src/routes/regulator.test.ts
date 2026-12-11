// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { regulatorRoutes } from './regulator.js';

const mockGenerateEvidencePack = vi.fn();
const mockVerifyChain = vi.fn();

vi.mock('../services/evidenceService.js', () => ({
  EvidenceService: vi.fn().mockImplementation(function () {
    return {
      generateEvidencePack: mockGenerateEvidencePack,
    };
  }),
}));

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      verifyChain: mockVerifyChain,
    };
  }),
}));

// Mock the regulatorAuth middleware so we can inject auth context directly
vi.mock('../middleware/regulatorAuth.js', () => ({
  regulatorAuthMiddleware: async (request: any) => {
    // Simulates successful regulator token auth
    request.regulatorAuth = {
      tokenId: 'cregtoken000000000001',
      organisationId: 'corg00000000000000001',
      tokenName: 'ATO Audit Token',
    };
  },
  requireRegulatorAuth: (request: any) => {
    if (!request.regulatorAuth) throw new Error('Regulator auth context not set');
    return request.regulatorAuth;
  },
}));

const ORG_ID = 'corg00000000000000001';
const MOCK_DATE = '2026-01-01T00:00:00.000Z';
const MOCK_DATE_END = '2026-03-31T00:00:00.000Z';

function makePeriod(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cperiod0000000000001',
    organisationId: ORG_ID,
    periodType: 'QUARTERLY',
    startDate: new Date(MOCK_DATE),
    endDate: new Date(MOCK_DATE_END),
    status: 'LOCKED',
    version: 1,
    lockedAt: new Date(MOCK_DATE),
    ...overrides,
  };
}

function createPrismaMock() {
  return {
    period: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
  };
}

function createApp(prismaMock: ReturnType<typeof createPrismaMock>): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.register(regulatorRoutes);
  return app;
}

describe('Regulator Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /regulator/periods', () => {
    it('returns list of locked periods', async () => {
      prismaMock.period.findMany.mockResolvedValue([makePeriod()]);

      const res = await app.inject({ method: 'GET', url: '/regulator/periods' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.periods).toHaveLength(1);
      expect(body.periods[0].status).toBe('LOCKED');
    });

    it('returns empty list when no locked periods', async () => {
      prismaMock.period.findMany.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/regulator/periods' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).periods).toEqual([]);
    });
  });

  describe('GET /regulator/periods/:periodId', () => {
    it('returns a locked period by id', async () => {
      prismaMock.period.findFirst.mockResolvedValue(makePeriod());

      const res = await app.inject({
        method: 'GET',
        url: '/regulator/periods/cperiod0000000000001',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.period.id).toBe('cperiod0000000000001');
      expect(body.period.status).toBe('LOCKED');
    });

    it('returns 404 when period not found', async () => {
      prismaMock.period.findFirst.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/regulator/periods/nonexistent' });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('GET /regulator/periods/:periodId/evidence', () => {
    it('returns evidence pack for a locked period', async () => {
      mockGenerateEvidencePack.mockResolvedValue({
        manifest: {
          periodId: 'cperiod0000000000001',
          rootHash: 'a'.repeat(64),
          generatedAt: MOCK_DATE,
        },
        files: new Map([
          ['ledger.json', JSON.stringify({ entries: [] })],
          ['summary.json', JSON.stringify({ total: 0 })],
          ['README.txt', 'Synthetic evidence pack'],
          ['ledger_entries.csv', 'amount\n100'],
        ]),
      });

      const res = await app.inject({
        method: 'GET',
        url: '/regulator/periods/cperiod0000000000001/evidence',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.manifest.periodId).toBe('cperiod0000000000001');
      expect(body.files['ledger.json']).toBeDefined();
      expect(body.files['README.txt']).toBe('Synthetic evidence pack');
      expect(body.files['ledger_entries.csv']).toBe('amount\n100');
    });

    it('returns 404 when period not found', async () => {
      mockGenerateEvidencePack.mockRejectedValue(new Error('Period not found'));

      const res = await app.inject({
        method: 'GET',
        url: '/regulator/periods/nonexistent/evidence',
      });
      expect(res.statusCode).toBe(404);
    });

    it('returns 400 when period is not locked', async () => {
      mockGenerateEvidencePack.mockRejectedValue(
        new Error('Period must be locked to generate evidence pack'),
      );

      const res = await app.inject({
        method: 'GET',
        url: '/regulator/periods/cperiod0000000000001/evidence',
      });
      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /regulator/audit/verify', () => {
    it('returns chain verification result', async () => {
      mockVerifyChain.mockResolvedValue({
        valid: true,
        totalEntries: 100,
        checkedEntries: 100,
        brokenAt: null,
      });

      const res = await app.inject({ method: 'GET', url: '/regulator/audit/verify' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.valid).toBe(true);
      expect(body.totalEntries).toBe(100);
    });
  });

  describe('GET /regulator/whoami', () => {
    it('returns current regulator token info', async () => {
      const res = await app.inject({ method: 'GET', url: '/regulator/whoami' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.type).toBe('regulator');
      expect(body.tokenId).toBe('cregtoken000000000001');
      expect(body.tokenName).toBe('ATO Audit Token');
      expect(body.organisationId).toBe(ORG_ID);
    });
  });
});
