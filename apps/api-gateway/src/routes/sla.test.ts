import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { slaRoutes } from './sla.js';
import { errorHandler } from '../middleware/errorHandler.js';

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const ORG_ID = 'org-1';
const USER_ID = 'user-1';

function createPrismaMock() {
  return {
    basReturn: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    obligation: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    connectorIntegration: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.setErrorHandler(errorHandler);
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role };
  });
  app.register(slaRoutes);
  return app;
}

describe('SLA Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /sla/dashboard', () => {
    it('returns aggregated SLA metrics with all buckets', async () => {
      prismaMock.basReturn.findMany.mockResolvedValue([]);
      prismaMock.obligation.findMany.mockResolvedValue([]);
      prismaMock.connectorIntegration.findMany.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/sla/dashboard' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);

      expect(body.generatedAt).toBeDefined();
      expect(body.overallCompliancePercent).toBeDefined();
      expect(body.services).toHaveLength(4);

      const serviceTypes = body.services.map((s: any) => s.serviceType);
      expect(serviceTypes).toContain('BAS_LODGMENT');
      expect(serviceTypes).toContain('PAYMENT_OBLIGATIONS');
      expect(serviceTypes).toContain('CONNECTOR_SYNC');
      expect(serviceTypes).toContain('REFUND_VERIFICATION');
    });

    it('correctly categorizes LODGED BAS as compliant', async () => {
      prismaMock.basReturn.findMany.mockResolvedValue([
        { id: 'bas-1', status: 'LODGED', paymentDueDate: null, lodgedAt: null },
      ]);

      const res = await app.inject({ method: 'GET', url: '/sla/dashboard' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);

      const basService = body.services.find((s: any) => s.serviceType === 'BAS_LODGMENT');
      expect(basService.total).toBe(1);
      expect(basService.compliant).toBe(1);
    });

    it('correctly categorizes DRAFT BAS with past due date as breached', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 10);

      prismaMock.basReturn.findMany.mockResolvedValue([
        { id: 'bas-1', status: 'DRAFT', paymentDueDate: pastDate, lodgedAt: null },
      ]);

      const res = await app.inject({ method: 'GET', url: '/sla/dashboard' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);

      const basService = body.services.find((s: any) => s.serviceType === 'BAS_LODGMENT');
      expect(basService.total).toBe(1);
      expect(basService.breached).toBe(1);
    });

    it('correctly categorizes connectors with stale sync as breached', async () => {
      const threeDaysAgo = new Date(Date.now() - 72 * 60 * 60 * 1000);

      prismaMock.connectorIntegration.findMany.mockResolvedValue([
        {
          id: 'conn-1',
          connectorType: 'XERO',
          lastSyncAt: threeDaysAgo,
          lastSyncError: null,
        },
      ]);

      const res = await app.inject({ method: 'GET', url: '/sla/dashboard' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);

      const connService = body.services.find((s: any) => s.serviceType === 'CONNECTOR_SYNC');
      expect(connService.total).toBe(1);
      expect(connService.breached).toBe(1);
    });

    it('correctly categorizes connectors with recent sync as compliant', async () => {
      const recentSync = new Date(Date.now() - 6 * 60 * 60 * 1000); // 6 hours ago

      prismaMock.connectorIntegration.findMany.mockResolvedValue([
        {
          id: 'conn-1',
          connectorType: 'XERO',
          lastSyncAt: recentSync,
          lastSyncError: null,
        },
      ]);

      const res = await app.inject({ method: 'GET', url: '/sla/dashboard' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);

      const connService = body.services.find((s: any) => s.serviceType === 'CONNECTOR_SYNC');
      expect(connService.compliant).toBe(1);
    });

    it('allows MEMBER role access (PERIOD_READ permission)', async () => {
      prismaMock.basReturn.findMany.mockResolvedValue([]);
      prismaMock.obligation.findMany.mockResolvedValue([]);
      prismaMock.connectorIntegration.findMany.mockResolvedValue([]);

      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/sla/dashboard' });
      expect(res.statusCode).toBe(200);
    });
  });

  describe('GET /sla/details', () => {
    it('returns connector sync details', async () => {
      const recentSync = new Date(Date.now() - 6 * 60 * 60 * 1000);

      prismaMock.connectorIntegration.findMany.mockResolvedValue([
        {
          id: 'conn-1',
          connectorType: 'XERO',
          lastSyncAt: recentSync,
          lastSyncError: null,
        },
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/sla/details?serviceType=CONNECTOR_SYNC',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.serviceType).toBe('CONNECTOR_SYNC');
      expect(body.items).toHaveLength(1);
      expect(body.items[0].label).toBe('XERO');
      expect(body.items[0].status).toBe('COMPLIANT');
    });

    it('returns payment obligations details', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);

      prismaMock.obligation.findMany.mockResolvedValue([
        {
          id: 'ob-1',
          obligationType: 'PAYGW',
          dueDate: futureDate,
          amountCents: 50000,
        },
      ]);

      const res = await app.inject({
        method: 'GET',
        url: '/sla/details?serviceType=PAYMENT_OBLIGATIONS',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.serviceType).toBe('PAYMENT_OBLIGATIONS');
      expect(body.items).toHaveLength(1);
      expect(body.items[0].status).toBe('COMPLIANT');
    });

    it('returns empty items for unsupported service types', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/sla/details?serviceType=BAS_LODGMENT',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.items).toEqual([]);
    });

    it('allows MEMBER role access (PERIOD_READ permission)', async () => {
      prismaMock.connectorIntegration.findMany.mockResolvedValue([]);

      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'GET',
        url: '/sla/details?serviceType=CONNECTOR_SYNC',
      });

      expect(res.statusCode).toBe(200);
    });
  });
});
