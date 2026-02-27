import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { atoMonitorRoutes } from './atoMonitor.js';

const mockGetStatus = vi.fn();
const mockCheckForChanges = vi.fn();
const mockCheckSingle = vi.fn();
const mockGetEvents = vi.fn();
const mockAddUrl = vi.fn();
const mockUpdateUrl = vi.fn();
const mockRemoveUrl = vi.fn();
const mockSeedDefaults = vi.fn();

vi.mock('../services/atoMonitorService.js', () => ({
  AtoMonitorService: vi.fn().mockImplementation(() => ({
    getStatus: mockGetStatus,
    checkForChanges: mockCheckForChanges,
    checkSingle: mockCheckSingle,
    getEvents: mockGetEvents,
    addUrl: mockAddUrl,
    updateUrl: mockUpdateUrl,
    removeUrl: mockRemoveUrl,
    seedDefaults: mockSeedDefaults,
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
  app.register(atoMonitorRoutes);
  return app;
}

describe('ATO Monitor Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  // =========================================================================
  // GET /ato-monitor/status
  // =========================================================================

  describe('GET /ato-monitor/status', () => {
    it('returns all monitor statuses', async () => {
      const monitors = [
        { id: 'mon-1', name: 'PAYGW Rates', url: 'https://ato.gov.au/paygw', status: 'OK' },
        { id: 'mon-2', name: 'GST Rules', url: 'https://ato.gov.au/gst', status: 'CHANGED' },
      ];
      mockGetStatus.mockResolvedValue(monitors);

      const res = await app.inject({ method: 'GET', url: '/ato-monitor/status' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.monitors).toHaveLength(2);
    });

    it('returns empty monitors when none exist', async () => {
      mockGetStatus.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/ato-monitor/status' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).monitors).toEqual([]);
    });
  });

  // =========================================================================
  // POST /ato-monitor/check
  // =========================================================================

  describe('POST /ato-monitor/check', () => {
    it('triggers check on all enabled URLs', async () => {
      mockCheckForChanges.mockResolvedValue({ checked: 5, changed: 1 });

      const res = await app.inject({ method: 'POST', url: '/ato-monitor/check' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.checked).toBe(5);
      expect(body.changed).toBe(1);
    });
  });

  // =========================================================================
  // POST /ato-monitor/check/:id
  // =========================================================================

  describe('POST /ato-monitor/check/:id', () => {
    it('triggers check on a single URL', async () => {
      mockCheckSingle.mockResolvedValue({ changed: false, status: 'OK' });

      const res = await app.inject({ method: 'POST', url: '/ato-monitor/check/mon-1' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.changed).toBe(false);
    });

    it('returns 404 when monitor not found', async () => {
      mockCheckSingle.mockRejectedValue(new Error('Monitor not found'));

      const res = await app.inject({ method: 'POST', url: '/ato-monitor/check/nonexistent' });
      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).error).toBe('Monitor not found');
    });
  });

  // =========================================================================
  // GET /ato-monitor/events
  // =========================================================================

  describe('GET /ato-monitor/events', () => {
    it('returns all events with default limit', async () => {
      const events = [{ id: 'evt-1', monitorId: 'mon-1', eventType: 'CHANGE_DETECTED' }];
      mockGetEvents.mockResolvedValue(events);

      const res = await app.inject({ method: 'GET', url: '/ato-monitor/events' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).events).toHaveLength(1);
      expect(mockGetEvents).toHaveBeenCalledWith(undefined, 50);
    });

    it('passes custom limit', async () => {
      mockGetEvents.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/ato-monitor/events?limit=10' });
      expect(mockGetEvents).toHaveBeenCalledWith(undefined, 10);
    });
  });

  // =========================================================================
  // GET /ato-monitor/events/:monitorId
  // =========================================================================

  describe('GET /ato-monitor/events/:monitorId', () => {
    it('returns events for specific monitor', async () => {
      mockGetEvents.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/ato-monitor/events/mon-1' });
      expect(res.statusCode).toBe(200);
      expect(mockGetEvents).toHaveBeenCalledWith('mon-1', 50);
    });

    it('passes custom limit for specific monitor', async () => {
      mockGetEvents.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/ato-monitor/events/mon-1?limit=25' });
      expect(mockGetEvents).toHaveBeenCalledWith('mon-1', 25);
    });
  });

  // =========================================================================
  // POST /ato-monitor/urls
  // =========================================================================

  describe('POST /ato-monitor/urls', () => {
    it('adds a custom monitored URL', async () => {
      const monitor = {
        id: 'mon-new',
        url: 'https://ato.gov.au/custom',
        name: 'Custom Page',
        checkFrequency: 'daily',
      };
      mockAddUrl.mockResolvedValue(monitor);

      const res = await app.inject({
        method: 'POST',
        url: '/ato-monitor/urls',
        payload: {
          url: 'https://ato.gov.au/custom',
          name: 'Custom Page',
          checkFrequency: 'daily',
        },
      });
      expect(res.statusCode).toBe(201);
      expect(JSON.parse(res.body).monitor.name).toBe('Custom Page');
    });

    it('returns 409 when URL already monitored', async () => {
      mockAddUrl.mockRejectedValue(new Error('Unique constraint violation'));

      const res = await app.inject({
        method: 'POST',
        url: '/ato-monitor/urls',
        payload: {
          url: 'https://ato.gov.au/existing',
          name: 'Existing Page',
        },
      });
      expect(res.statusCode).toBe(409);
      expect(JSON.parse(res.body).error).toBe('URL already monitored');
    });
  });

  // =========================================================================
  // PATCH /ato-monitor/urls/:id
  // =========================================================================

  describe('PATCH /ato-monitor/urls/:id', () => {
    it('updates monitor settings', async () => {
      const updated = { id: 'mon-1', name: 'Updated Name', checkFrequency: 'hourly' };
      mockUpdateUrl.mockResolvedValue(updated);

      const res = await app.inject({
        method: 'PATCH',
        url: '/ato-monitor/urls/mon-1',
        payload: { name: 'Updated Name', checkFrequency: 'hourly' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).monitor.name).toBe('Updated Name');
    });

    it('returns 404 when monitor not found', async () => {
      mockUpdateUrl.mockRejectedValue(new Error('Monitor not found'));

      const res = await app.inject({
        method: 'PATCH',
        url: '/ato-monitor/urls/nonexistent',
        payload: { name: 'Updated' },
      });
      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // DELETE /ato-monitor/urls/:id
  // =========================================================================

  describe('DELETE /ato-monitor/urls/:id', () => {
    it('deletes a custom monitored URL', async () => {
      mockRemoveUrl.mockResolvedValue(undefined);

      const res = await app.inject({ method: 'DELETE', url: '/ato-monitor/urls/mon-1' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).success).toBe(true);
    });

    it('returns 404 when monitor not found', async () => {
      mockRemoveUrl.mockRejectedValue(new Error('Monitor not found'));

      const res = await app.inject({ method: 'DELETE', url: '/ato-monitor/urls/nonexistent' });
      expect(res.statusCode).toBe(404);
    });

    it('returns 400 when trying to delete built-in URL', async () => {
      mockRemoveUrl.mockRejectedValue(new Error('Cannot delete built-in monitor'));

      const res = await app.inject({ method: 'DELETE', url: '/ato-monitor/urls/built-in-1' });
      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).error).toBe('Cannot delete built-in monitor');
    });
  });

  // =========================================================================
  // POST /ato-monitor/seed
  // =========================================================================

  describe('POST /ato-monitor/seed', () => {
    it('seeds built-in ATO URLs', async () => {
      mockSeedDefaults.mockResolvedValue({ seeded: 5 });

      const res = await app.inject({ method: 'POST', url: '/ato-monitor/seed' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).seeded).toEqual({ seeded: 5 });
    });
  });

  // =========================================================================
  // Auth requirements
  // =========================================================================

  describe('Auth requirements', () => {
    it('rejects MEMBER role (requires ORG_SETTINGS_MANAGE)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/ato-monitor/status' });
      expect(res.statusCode).toBe(403);
    });

    it('allows OWNER role', async () => {
      mockGetStatus.mockResolvedValue([]);
      const ownerApp = createApp('OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({ method: 'GET', url: '/ato-monitor/status' });
      expect(res.statusCode).toBe(200);
    });
  });
});
