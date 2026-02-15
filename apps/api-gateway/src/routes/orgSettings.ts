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
  payToEnabled: z.boolean().optional(),
  trustAccountBSB: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  trustAccountNumber: z.string().min(4).max(20).optional(),
  trustAccountName: z.string().max(200).optional(),
  activeTaxSpecIds: z.array(z.string().regex(/^au-\d{4}$/)).optional(),
  autoSweepEnabled: z.boolean().optional(),
  sweepFrequency: z.enum(['WEEKLY', 'FORTNIGHTLY', 'MONTHLY']).optional(),
  enabledTaxTypes: z
    .array(
      z.enum([
        'PAYGW',
        'GST',
        'SUPER',
        'FBT',
        'MEDICARE',
        'PAYGI',
        'FTC',
        'WET',
        'LCT',
        'PAYROLL_TAX',
      ]),
    )
    .optional(),
  autoIngestEnabled: z.boolean().optional(),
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
          payToEnabled: true,
          trustAccountBSB: true,
          trustAccountNumber: true,
          trustAccountName: true,
          activeTaxSpecIds: true,
          autoSweepEnabled: true,
          sweepFrequency: true,
          enabledTaxTypes: true,
          autoIngestEnabled: true,
          lastIngestAt: true,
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
            payToEnabled: { type: 'boolean' },
            autoSweepEnabled: { type: 'boolean' },
            trustAccountBSB: { type: 'string' },
            trustAccountNumber: { type: 'string' },
            trustAccountName: { type: 'string' },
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
      if (body.payToEnabled !== undefined) {
        data.payToEnabled = body.payToEnabled;
      }
      if (body.trustAccountBSB !== undefined) {
        data.trustAccountBSB = body.trustAccountBSB;
      }
      if (body.trustAccountNumber !== undefined) {
        data.trustAccountNumber = body.trustAccountNumber;
      }
      if (body.trustAccountName !== undefined) {
        data.trustAccountName = body.trustAccountName;
      }
      if (body.activeTaxSpecIds !== undefined) {
        data.activeTaxSpecIds = body.activeTaxSpecIds;
      }
      if (body.autoSweepEnabled !== undefined) {
        data.autoSweepEnabled = body.autoSweepEnabled;
      }
      if (body.sweepFrequency !== undefined) {
        data.sweepFrequency = body.sweepFrequency;
      }
      if (body.enabledTaxTypes !== undefined) {
        data.enabledTaxTypes = body.enabledTaxTypes;
      }
      if (body.autoIngestEnabled !== undefined) {
        data.autoIngestEnabled = body.autoIngestEnabled;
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
          payToEnabled: true,
          trustAccountBSB: true,
          trustAccountNumber: true,
          trustAccountName: true,
          activeTaxSpecIds: true,
          autoSweepEnabled: true,
          sweepFrequency: true,
          enabledTaxTypes: true,
          autoIngestEnabled: true,
          lastIngestAt: true,
        },
      });

      return { settings: org };
    },
  );
}
