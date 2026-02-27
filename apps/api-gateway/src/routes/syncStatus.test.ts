import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { syncStatusRoutes } from './syncStatus.js';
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
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    period: {
      count: vi.fn().mockResolvedValue(0),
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
  app.register(syncStatusRoutes);
  return app;
}

describe('Sync Status Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /sync/status', () => {
    it('returns sync status with last sync time and pending changes', async () => {
      const lastSync = new Date('2026-02-27T10:00:00.000Z');
      prismaMock.auditLog.findFirst.mockResolvedValue({ createdAt: lastSync });
      prismaMock.period.count.mockResolvedValue(3);

      const res = await app.inject({ method: 'GET', url: '/sync/status' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);

      expect(body.lastSyncAt).toBe('2026-02-27T10:00:00.000Z');
      expect(body.lastSyncStatus).toBe('COMPLETED');
      expect(body.pendingChanges).toBe(3);
      expect(body.isOnline).toBe(true);
    });

    it('returns null lastSyncAt when no audit logs exist', async () => {
      prismaMock.auditLog.findFirst.mockResolvedValue(null);
      prismaMock.period.count.mockResolvedValue(0);

      const res = await app.inject({ method: 'GET', url: '/sync/status' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);

      expect(body.lastSyncAt).toBeNull();
      expect(body.lastSyncStatus).toBeNull();
      expect(body.pendingChanges).toBe(0);
      expect(body.isOnline).toBe(true);
    });

    it('queries auditLog with correct organisation and ordering', async () => {
      prismaMock.auditLog.findFirst.mockResolvedValue(null);

      await app.inject({ method: 'GET', url: '/sync/status' });

      expect(prismaMock.auditLog.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organisationId: ORG_ID },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        }),
      );
    });

    it('counts OPEN periods for pending changes', async () => {
      prismaMock.period.count.mockResolvedValue(5);

      await app.inject({ method: 'GET', url: '/sync/status' });

      expect(prismaMock.period.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            organisationId: ORG_ID,
            status: 'OPEN',
          },
        }),
      );
    });

    it('allows MEMBER role access (DASHBOARD_READ permission)', async () => {
      prismaMock.auditLog.findFirst.mockResolvedValue(null);
      prismaMock.period.count.mockResolvedValue(0);

      const memberApp = createApp(prismaMock, 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/sync/status' });
      expect(res.statusCode).toBe(200);
    });
  });
});
