/**
 * Organisation Settings Routes
 *
 * GET  /org/settings  — Get org settings
 * PATCH /org/settings — Update org settings (admin only)
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Action } from '@clearcompliance/shared';
import { requireAuth, requireRole } from '../middleware/auth.js';

const UpdateSettingsSchema = z.object({
  learnModuleEnabled: z.boolean().optional(),
  wizardCompletedAt: z.string().datetime().optional(),
});

export async function orgSettingsRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/org/settings',
    {
      schema: {
        tags: ['settings'],
        summary: 'Get organisation settings',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          id: true,
          name: true,
          learnModuleEnabled: true,
          wizardCompletedAt: true,
          reconciliationThresholdPercent: true,
        },
      });
      if (!org) {
        throw new Error('Organisation not found');
      }
      return { settings: org };
    },
  );

  fastify.patch(
    '/org/settings',
    {
      schema: {
        tags: ['settings'],
        summary: 'Update organisation settings',
        body: {
          type: 'object',
          properties: {
            learnModuleEnabled: { type: 'boolean' },
            wizardCompletedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const body = UpdateSettingsSchema.parse(request.body);

      const data: Record<string, unknown> = {};
      if (body.learnModuleEnabled !== undefined) {
        data.learnModuleEnabled = body.learnModuleEnabled;
      }
      if (body.wizardCompletedAt !== undefined) {
        data.wizardCompletedAt = new Date(body.wizardCompletedAt);
      }

      const org = await fastify.prisma.organisation.update({
        where: { id: auth.organisationId },
        data,
        select: {
          id: true,
          name: true,
          learnModuleEnabled: true,
          wizardCompletedAt: true,
          reconciliationThresholdPercent: true,
        },
      });

      return { settings: org };
    },
  );
}
