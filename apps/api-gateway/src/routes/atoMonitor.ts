// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Monitor Routes
 *
 * Owner-only dashboard for monitoring ATO page changes.
 *
 * GET    /ato-monitor/status         — List all monitors with health
 * POST   /ato-monitor/check          — Trigger check of all enabled URLs
 * POST   /ato-monitor/check/:id      — Trigger check of a single URL
 * GET    /ato-monitor/events          — All events (paginated)
 * GET    /ato-monitor/events/:monitorId — Events for one URL
 * POST   /ato-monitor/urls           — Add custom URL
 * PATCH  /ato-monitor/urls/:id       — Update URL settings
 * DELETE /ato-monitor/urls/:id       — Delete custom URL
 * POST   /ato-monitor/seed           — Seed built-in URLs
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Action } from '@clearcompliance/shared';
import { requireRole } from '../middleware/auth.js';
import { AtoMonitorService } from '../services/atoMonitorService.js';

const AddUrlSchema = z.object({
  url: z.string().url(),
  name: z.string().min(1).max(200),
  checkFrequency: z.enum(['hourly', 'daily', 'weekly']).default('daily'),
});

const UpdateUrlSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  checkFrequency: z.enum(['hourly', 'daily', 'weekly']).optional(),
  enabled: z.boolean().optional(),
});

export async function atoMonitorRoutes(fastify: FastifyInstance) {
  /** GET /ato-monitor/status */
  fastify.get(
    '/ato-monitor/status',
    { schema: { tags: ['ato-monitor'], summary: 'Get all monitor statuses' } },
    async (request) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const service = new AtoMonitorService(fastify.prisma);
      const monitors = await service.getStatus();
      return { monitors };
    },
  );

  /** POST /ato-monitor/check — check all */
  fastify.post(
    '/ato-monitor/check',
    { schema: { tags: ['ato-monitor'], summary: 'Run check on all enabled URLs' } },
    async (request) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const service = new AtoMonitorService(fastify.prisma);
      const result = await service.checkForChanges();
      return result;
    },
  );

  /** POST /ato-monitor/check/:id — check single */
  fastify.post(
    '/ato-monitor/check/:id',
    { schema: { tags: ['ato-monitor'], summary: 'Run check on a single URL' } },
    async (request, reply) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const { id } = request.params as { id: string };
      const service = new AtoMonitorService(fastify.prisma);
      try {
        const result = await service.checkSingle(id);
        return result;
      } catch (err) {
        if (err instanceof Error && err.message === 'Monitor not found') {
          return reply.status(404).send({ error: 'Monitor not found' });
        }
        throw err;
      }
    },
  );

  /** GET /ato-monitor/events — all events */
  fastify.get(
    '/ato-monitor/events',
    { schema: { tags: ['ato-monitor'], summary: 'List all monitor events' } },
    async (request) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const { monitorId, limit } = request.query as { monitorId?: string; limit?: string };
      const service = new AtoMonitorService(fastify.prisma);
      const events = await service.getEvents(monitorId, limit ? parseInt(limit, 10) : 50);
      return { events };
    },
  );

  /** GET /ato-monitor/events/:monitorId — events for one URL */
  fastify.get(
    '/ato-monitor/events/:monitorId',
    { schema: { tags: ['ato-monitor'], summary: 'List events for a specific monitor' } },
    async (request) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const { monitorId } = request.params as { monitorId: string };
      const { limit } = request.query as { limit?: string };
      const service = new AtoMonitorService(fastify.prisma);
      const events = await service.getEvents(monitorId, limit ? parseInt(limit, 10) : 50);
      return { events };
    },
  );

  /** POST /ato-monitor/urls — add custom URL */
  fastify.post(
    '/ato-monitor/urls',
    { schema: { tags: ['ato-monitor'], summary: 'Add a custom monitored URL' } },
    async (request, reply) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const body = AddUrlSchema.parse(request.body);
      const service = new AtoMonitorService(fastify.prisma);
      try {
        const monitor = await service.addUrl(body.url, body.name, body.checkFrequency);
        return reply.status(201).send({ monitor });
      } catch (err) {
        if (err instanceof Error && err.message.includes('Unique constraint')) {
          return reply.status(409).send({ error: 'URL already monitored' });
        }
        throw err;
      }
    },
  );

  /** PATCH /ato-monitor/urls/:id — update settings */
  fastify.patch(
    '/ato-monitor/urls/:id',
    { schema: { tags: ['ato-monitor'], summary: 'Update monitor settings' } },
    async (request, reply) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const { id } = request.params as { id: string };
      const body = UpdateUrlSchema.parse(request.body);
      const service = new AtoMonitorService(fastify.prisma);
      try {
        const monitor = await service.updateUrl(id, body);
        return { monitor };
      } catch (err) {
        if (err instanceof Error && err.message.includes('not found')) {
          return reply.status(404).send({ error: 'Monitor not found' });
        }
        throw err;
      }
    },
  );

  /** DELETE /ato-monitor/urls/:id — delete custom URL */
  fastify.delete(
    '/ato-monitor/urls/:id',
    { schema: { tags: ['ato-monitor'], summary: 'Delete a custom monitored URL' } },
    async (request, reply) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const { id } = request.params as { id: string };
      const service = new AtoMonitorService(fastify.prisma);
      try {
        await service.removeUrl(id);
        return { success: true };
      } catch (err) {
        if (err instanceof Error) {
          if (err.message === 'Monitor not found') {
            return reply.status(404).send({ error: 'Monitor not found' });
          }
          if (err.message.includes('built-in')) {
            return reply.status(400).send({ error: err.message });
          }
        }
        throw err;
      }
    },
  );

  /** POST /ato-monitor/seed — seed built-in URLs */
  fastify.post(
    '/ato-monitor/seed',
    { schema: { tags: ['ato-monitor'], summary: 'Seed built-in ATO URLs' } },
    async (request) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const service = new AtoMonitorService(fastify.prisma);
      const seeded = await service.seedDefaults();
      return { seeded };
    },
  );
}
