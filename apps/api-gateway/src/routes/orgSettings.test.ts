// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      emitAuditEvent: vi.fn().mockResolvedValue(undefined),
    };
  }),
}));

// Mock shared modules
vi.mock('@clearcompliance/shared', async (importOriginal) => {
  const original = (await importOriginal()) as Record<string, unknown>;
  return {
    ...original,
    loadConfigOrExit: () => ({
      security: { jwtSecret: 'test-secret-32-chars-long!!!!!!!' },
    }),
  };
});

import { orgSettingsRoutes } from './orgSettings.js';

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const mockOrg = {
  id: 'org-1',
  name: 'Test Org',
  learnModuleEnabled: true,
  wizardCompletedAt: null,
  reconciliationThresholdPercent: 5,
};

function createApp(role = 'ADMIN'): FastifyInstance {
  const app = Fastify();

  const mockFindUnique = vi.fn().mockResolvedValue(mockOrg);
  const mockUpdate = vi.fn().mockResolvedValue({ ...mockOrg, learnModuleEnabled: false });

  app.decorate('prisma', {
    organisation: {
      findUnique: mockFindUnique,
      update: mockUpdate,
    },
  });

  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: 'org-1', userId: 'user-1', role };
  });

  app.register(orgSettingsRoutes);
  return app;
}

describe('Org Settings Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
  });

  describe('GET /org/settings', () => {
    it('should return org settings', async () => {
      app = createApp();
      await app.ready();

      const res = await app.inject({
        method: 'GET',
        url: '/org/settings',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.settings.id).toBe('org-1');
      expect(body.settings.learnModuleEnabled).toBe(true);
    });
  });

  describe('PATCH /org/settings', () => {
    it('should update org settings for OWNER role', async () => {
      app = createApp('OWNER');
      await app.ready();

      const res = await app.inject({
        method: 'PATCH',
        url: '/org/settings',
        payload: { learnModuleEnabled: false },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.settings.learnModuleEnabled).toBe(false);
    });

    it('should update wizardCompletedAt', async () => {
      app = createApp('OWNER');
      await app.ready();

      const now = new Date().toISOString();
      const res = await app.inject({
        method: 'PATCH',
        url: '/org/settings',
        payload: { wizardCompletedAt: now },
      });

      expect(res.statusCode).toBe(200);
    });

    it('should reject MEMBER role', async () => {
      app = createApp('MEMBER');
      await app.ready();

      const res = await app.inject({
        method: 'PATCH',
        url: '/org/settings',
        payload: { learnModuleEnabled: false },
      });

      // AuthorizationError should be thrown and result in 403
      expect(res.statusCode).toBe(403);
    });
  });
});
