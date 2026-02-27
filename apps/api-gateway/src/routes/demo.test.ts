import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { demoRoutes } from './demo.js';

const mockListDatasets = vi.fn();
const mockReset = vi.fn();

vi.mock('../services/demoResetService.js', () => ({
  DemoResetService: vi.fn().mockImplementation(() => ({
    listDatasets: mockListDatasets,
    reset: mockReset,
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

function createApp(role = 'OWNER'): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: ORG_ID,
      userId: USER_ID,
      role,
    };
  });
  app.register(demoRoutes);
  return app;
}

describe('Demo Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  // =========================================================================
  // GET /demo/datasets
  // =========================================================================

  describe('GET /demo/datasets', () => {
    it('returns available demo datasets', async () => {
      const datasets = [
        { id: 'starter', name: 'Starter', description: 'Minimal demo data' },
        { id: 'active-business', name: 'Active Business', description: 'Full business cycle' },
        { id: 'full-compliance', name: 'Full Compliance', description: 'All features' },
      ];
      mockListDatasets.mockReturnValue(datasets);

      const res = await app.inject({ method: 'GET', url: '/demo/datasets' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.datasets).toHaveLength(3);
      expect(body.datasets[0].id).toBe('starter');
    });

    it('returns empty list when no datasets', async () => {
      mockListDatasets.mockReturnValue([]);

      const res = await app.inject({ method: 'GET', url: '/demo/datasets' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).datasets).toEqual([]);
    });
  });

  // =========================================================================
  // POST /demo/reset
  // =========================================================================

  describe('POST /demo/reset', () => {
    it('resets demo data with starter dataset', async () => {
      mockReset.mockResolvedValue({ seeded: 25, dataset: 'starter' });

      const res = await app.inject({
        method: 'POST',
        url: '/demo/reset',
        payload: { dataset: 'starter' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.seeded).toBe(25);
      expect(body.dataset).toBe('starter');
    });

    it('resets demo data with active-business dataset', async () => {
      mockReset.mockResolvedValue({ seeded: 100, dataset: 'active-business' });

      const res = await app.inject({
        method: 'POST',
        url: '/demo/reset',
        payload: { dataset: 'active-business' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).dataset).toBe('active-business');
    });

    it('resets demo data with full-compliance dataset', async () => {
      mockReset.mockResolvedValue({ seeded: 200, dataset: 'full-compliance' });

      const res = await app.inject({
        method: 'POST',
        url: '/demo/reset',
        payload: { dataset: 'full-compliance' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).dataset).toBe('full-compliance');
    });

    it('rejects invalid dataset name', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/demo/reset',
        payload: { dataset: 'invalid-dataset' },
      });
      expect(res.statusCode).toBe(400);
    });

    it('rejects missing dataset field', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/demo/reset',
        payload: {},
      });
      expect(res.statusCode).toBe(400);
    });
  });

  // =========================================================================
  // Auth requirements
  // =========================================================================

  describe('Auth requirements', () => {
    it('MEMBER cannot reset demo data (requires ORG_SETTINGS_MANAGE)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: '/demo/reset',
        payload: { dataset: 'starter' },
      });
      expect(res.statusCode).toBe(403);
    });

    it('OWNER can reset demo data', async () => {
      mockReset.mockResolvedValue({ seeded: 25, dataset: 'starter' });
      const ownerApp = createApp('OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({
        method: 'POST',
        url: '/demo/reset',
        payload: { dataset: 'starter' },
      });
      expect(res.statusCode).toBe(200);
    });
  });
});
