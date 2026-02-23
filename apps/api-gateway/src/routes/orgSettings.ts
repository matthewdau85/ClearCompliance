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
import { AuditLogService } from '../services/auditLogService.js';

const UpdateSettingsSchema = z.object({
  abn: z.string().max(20).optional().nullable(),
  acn: z.string().max(20).optional().nullable(),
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
    .array(z.enum(['PAYGW', 'GST', 'SUPER', 'FBT', 'MEDICARE', 'PAYGI', 'FTC', 'WET', 'LCT']))
    .optional(),
  autoIngestEnabled: z.boolean().optional(),
  paymentTimingStrategy: z.enum(['IMMEDIATE', 'DUE_DATE', 'CUSTOM']).optional(),
  atoBpayBillerCode: z.string().max(20).optional().nullable(),
  atoBpayCRN: z.string().max(30).optional().nullable(),
  atoNppPayeeId: z.string().max(50).optional().nullable(),
  termsAcceptedAt: z.string().datetime().optional(),
  termsVersion: z.string().max(20).optional(),
  payToConsentAt: z.string().datetime().optional(),
  aiDataConsentAt: z.string().datetime().optional(),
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
          abn: true,
          acn: true,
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
          paymentTimingStrategy: true,
          atoBpayBillerCode: true,
          atoBpayCRN: true,
          atoNppPayeeId: true,
          termsAcceptedAt: true,
          termsVersion: true,
          payToConsentAt: true,
          aiDataConsentAt: true,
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
            paymentTimingStrategy: { type: 'string', enum: ['IMMEDIATE', 'DUE_DATE', 'CUSTOM'] },
            atoBpayBillerCode: { type: 'string', nullable: true },
            atoBpayCRN: { type: 'string', nullable: true },
            atoNppPayeeId: { type: 'string', nullable: true },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const body = UpdateSettingsSchema.parse(request.body);

      const data: Record<string, unknown> = {};
      if (body.abn !== undefined) {
        data.abn = body.abn;
      }
      if (body.acn !== undefined) {
        data.acn = body.acn;
      }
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
      if (body.paymentTimingStrategy !== undefined) {
        data.paymentTimingStrategy = body.paymentTimingStrategy;
      }
      if (body.atoBpayBillerCode !== undefined) {
        data.atoBpayBillerCode = body.atoBpayBillerCode;
      }
      if (body.atoBpayCRN !== undefined) {
        data.atoBpayCRN = body.atoBpayCRN;
      }
      if (body.atoNppPayeeId !== undefined) {
        data.atoNppPayeeId = body.atoNppPayeeId;
      }
      if (body.termsAcceptedAt !== undefined) {
        data.termsAcceptedAt = new Date(body.termsAcceptedAt);
      }
      if (body.termsVersion !== undefined) {
        data.termsVersion = body.termsVersion;
      }
      if (body.payToConsentAt !== undefined) {
        data.payToConsentAt = new Date(body.payToConsentAt);
      }
      if (body.aiDataConsentAt !== undefined) {
        data.aiDataConsentAt = new Date(body.aiDataConsentAt);
      }

      const org = await fastify.prisma.organisation.update({
        where: { id: auth.organisationId },
        data,
        select: {
          id: true,
          name: true,
          abn: true,
          acn: true,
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
          paymentTimingStrategy: true,
          atoBpayBillerCode: true,
          atoBpayCRN: true,
          atoNppPayeeId: true,
          termsAcceptedAt: true,
          termsVersion: true,
          payToConsentAt: true,
          aiDataConsentAt: true,
        },
      });

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Organisation',
        entityId: auth.organisationId,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { updatedFields: Object.keys(body) },
      });

      return { settings: org };
    },
  );
}
