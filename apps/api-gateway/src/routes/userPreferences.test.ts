// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { userPreferencesRoutes } from './userPreferences.js';

// Extend FastifyRequest for auth
declare module 'fastify' {
  interface FastifyRequest {
    auth?: {
      organisationId: string;
      userId: string;
      role: string;
    };
  }
}

function createPrismaMock() {
  return {
    user: {
      findUnique: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue({}),
    },
    alert: {
      count: vi.fn().mockResolvedValue(0),
    },
    obligation: {
      count: vi.fn().mockResolvedValue(0),
    },
    basReturn: {
      count: vi.fn().mockResolvedValue(0),
    },
  };
}

function createApp(prismaMock: ReturnType<typeof createPrismaMock>): FastifyInstance {
  const app = Fastify();

  app.decorate('prisma', prismaMock);

  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: 'org-1',
      userId: 'user-1',
      role: 'ADMIN',
    };
  });

  app.register(userPreferencesRoutes);

  return app;
}

describe('User Preferences Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /users/me/preferences', () => {
    it('returns empty preferences when user has none', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ preferences: null });

      const res = await app.inject({ method: 'GET', url: '/users/me/preferences' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.preferences).toEqual({});
    });

    it('returns empty preferences when user not found', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/users/me/preferences' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.preferences).toEqual({});
    });

    it('returns existing preferences', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        preferences: { tourCompleted: true },
      });

      const res = await app.inject({ method: 'GET', url: '/users/me/preferences' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.preferences).toEqual({ tourCompleted: true });
    });

    it('queries with the authenticated userId', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ preferences: {} });

      await app.inject({ method: 'GET', url: '/users/me/preferences' });
      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { preferences: true },
      });
    });
  });

  describe('PATCH /users/me/preferences', () => {
    it('merges new preferences into empty existing preferences', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ preferences: null });
      prismaMock.user.update.mockResolvedValue({});

      const res = await app.inject({
        method: 'PATCH',
        url: '/users/me/preferences',
        payload: { tourCompleted: true },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.preferences).toEqual({ tourCompleted: true });
    });

    it('merges new preferences into existing preferences', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        preferences: { tourCompleted: false },
      });
      prismaMock.user.update.mockResolvedValue({});

      const res = await app.inject({
        method: 'PATCH',
        url: '/users/me/preferences',
        payload: { tourCompleted: true },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.preferences).toEqual({ tourCompleted: true });
    });

    it('preserves existing keys when merging', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        preferences: { tourCompleted: true },
      });
      prismaMock.user.update.mockResolvedValue({});

      const dismissedAt = '2026-02-20T00:00:00.000Z';
      const res = await app.inject({
        method: 'PATCH',
        url: '/users/me/preferences',
        payload: { reEngagementDismissedAt: dismissedAt },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.preferences).toEqual({
        tourCompleted: true,
        reEngagementDismissedAt: dismissedAt,
      });
    });

    it('calls prisma.user.update with merged preferences', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        preferences: { tourCompleted: false },
      });
      prismaMock.user.update.mockResolvedValue({});

      await app.inject({
        method: 'PATCH',
        url: '/users/me/preferences',
        payload: { tourCompleted: true },
      });

      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { preferences: { tourCompleted: true } },
      });
    });

    it('rejects unknown fields (strict schema)', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ preferences: {} });

      const res = await app.inject({
        method: 'PATCH',
        url: '/users/me/preferences',
        payload: { unknownField: 'bad' },
      });

      // Zod strict() rejects unrecognised keys
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });
  });

  describe('GET /users/me/re-engagement', () => {
    it('returns show: false when lastLoginAt is null', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        lastLoginAt: null,
        preferences: {},
      });

      const res = await app.inject({ method: 'GET', url: '/users/me/re-engagement' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.show).toBe(false);
    });

    it('returns show: false when user not found', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/users/me/re-engagement' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.show).toBe(false);
    });

    it('returns show: false when lastLoginAt is recent (within 60 days)', async () => {
      const recentLogin = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
      prismaMock.user.findUnique.mockResolvedValue({
        lastLoginAt: recentLogin,
        preferences: {},
      });

      const res = await app.inject({ method: 'GET', url: '/users/me/re-engagement' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.show).toBe(false);
    });

    it('returns show: true with counts when lastLoginAt is older than 60 days', async () => {
      const oldLogin = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000); // 90 days ago
      prismaMock.user.findUnique.mockResolvedValue({
        lastLoginAt: oldLogin,
        preferences: {},
      });
      prismaMock.alert.count.mockResolvedValue(3);
      prismaMock.obligation.count.mockResolvedValue(2);
      prismaMock.basReturn.count.mockResolvedValue(1);

      const res = await app.inject({ method: 'GET', url: '/users/me/re-engagement' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.show).toBe(true);
      expect(body.daysSinceLastLogin).toBe(90);
      expect(body.newAlertCount).toBe(3);
      expect(body.upcomingObligationCount).toBe(2);
      expect(body.pendingBasCount).toBe(1);
    });

    it('returns show: false when dismissed recently (within 7 days)', async () => {
      const oldLogin = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000); // 90 days ago
      const recentDismissal = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000); // 3 days ago
      prismaMock.user.findUnique.mockResolvedValue({
        lastLoginAt: oldLogin,
        preferences: { reEngagementDismissedAt: recentDismissal.toISOString() },
      });

      const res = await app.inject({ method: 'GET', url: '/users/me/re-engagement' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.show).toBe(false);
    });

    it('returns show: true when dismissal is older than 7 days', async () => {
      const oldLogin = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000); // 90 days ago
      const oldDismissal = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000); // 10 days ago
      prismaMock.user.findUnique.mockResolvedValue({
        lastLoginAt: oldLogin,
        preferences: { reEngagementDismissedAt: oldDismissal.toISOString() },
      });
      prismaMock.alert.count.mockResolvedValue(0);
      prismaMock.obligation.count.mockResolvedValue(0);
      prismaMock.basReturn.count.mockResolvedValue(0);

      const res = await app.inject({ method: 'GET', url: '/users/me/re-engagement' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.show).toBe(true);
      expect(body.daysSinceLastLogin).toBe(90);
      expect(body.newAlertCount).toBe(0);
      expect(body.upcomingObligationCount).toBe(0);
      expect(body.pendingBasCount).toBe(0);
    });

    it('queries counts with correct filters', async () => {
      const oldLogin = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      prismaMock.user.findUnique.mockResolvedValue({
        lastLoginAt: oldLogin,
        preferences: {},
      });
      prismaMock.alert.count.mockResolvedValue(0);
      prismaMock.obligation.count.mockResolvedValue(0);
      prismaMock.basReturn.count.mockResolvedValue(0);

      await app.inject({ method: 'GET', url: '/users/me/re-engagement' });

      expect(prismaMock.alert.count).toHaveBeenCalledWith({
        where: {
          organisationId: 'org-1',
          acknowledged: false,
          deletedAt: null,
        },
      });
      expect(prismaMock.obligation.count).toHaveBeenCalledWith({
        where: {
          organisationId: 'org-1',
          status: { in: ['PENDING', 'OVERDUE'] },
          deletedAt: null,
        },
      });
      expect(prismaMock.basReturn.count).toHaveBeenCalledWith({
        where: {
          organisationId: 'org-1',
          status: 'DRAFT',
        },
      });
    });
  });
});
