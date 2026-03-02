// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Organisation Settings Routes
 *
 * GET  /org/settings  — Get org settings
 * PATCH /org/settings — Update org settings (admin only)
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Action, isValidABN } from '@clearcompliance/shared';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AuditLogService } from '../services/auditLogService.js';
import { AbrLookupService, AbrLookupError } from '../services/abrLookupService.js';
import { SuperFundService } from '../services/superFundService.js';
import { AccountBootstrapService } from '../services/accountBootstrapService.js';
import { PeriodBootstrapService } from '../services/periodBootstrapService.js';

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
  prototypeMode: z.boolean().optional(),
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
          prototypeMode: true,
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
            prototypeMode: { type: 'boolean' },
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
      if (body.prototypeMode !== undefined) {
        // Only OWNER can toggle prototype mode
        if (auth.role !== 'OWNER') {
          throw new Error('Only the organisation owner can toggle prototype mode');
        }
        data.prototypeMode = body.prototypeMode;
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
          prototypeMode: true,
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

  // ─── ABR Lookup ──────────────────────────────────────────────────────────
  const abrService = new AbrLookupService();

  fastify.get(
    '/abr/lookup/:abn',
    {
      schema: {
        tags: ['abr'],
        summary: 'Look up ABN details from ABR',
        params: {
          type: 'object',
          properties: { abn: { type: 'string' } },
          required: ['abn'],
        },
      },
    },
    async (request, reply) => {
      requireAuth(request);
      const { abn } = request.params as { abn: string };

      try {
        const result = await abrService.lookupABN(abn);
        return { entity: result };
      } catch (err) {
        if (err instanceof AbrLookupError) {
          const statusMap: Record<string, number> = {
            INVALID_ABN: 400,
            NOT_FOUND: 404,
            SERVICE_UNAVAILABLE: 503,
            API_ERROR: 502,
          };
          return reply
            .status(statusMap[err.code] ?? 500)
            .send({ error: err.message, code: err.code });
        }
        throw err;
      }
    },
  );

  fastify.get(
    '/abr/status',
    {
      schema: {
        tags: ['abr'],
        summary: 'Check if ABR lookup is available',
      },
    },
    async (request) => {
      requireAuth(request);
      return { available: abrService.isAvailable() };
    },
  );

  // ─── Tax Registration Profile ────────────────────────────────────────────

  const TaxRegistrationSchema = z.object({
    gstRegistered: z.boolean().optional(),
    paygwRegistered: z.boolean().optional(),
    isEmployer: z.boolean().optional(),
    fbtLiable: z.boolean().optional(),
    paygiLiable: z.boolean().optional(),
    fuelTaxCredits: z.boolean().optional(),
    wetLiable: z.boolean().optional(),
    lctLiable: z.boolean().optional(),
    basFrequency: z.enum(['MONTHLY', 'QUARTERLY']).optional(),
    simplerBas: z.boolean().optional(),
    entityType: z.string().max(50).optional().nullable(),
    entityName: z.string().max(200).optional().nullable(),
    abnStatus: z.enum(['Active', 'Cancelled']).optional().nullable(),
    gstRegisteredFrom: z.string().max(20).optional().nullable(),
    state: z.string().max(10).optional().nullable(),
    postcode: z.string().max(10).optional().nullable(),
  });

  fastify.get(
    '/org/tax-registration',
    {
      schema: {
        tags: ['settings'],
        summary: 'Get tax registration profile',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          id: true,
          abn: true,
          gstRegistered: true,
          paygwRegistered: true,
          isEmployer: true,
          fbtLiable: true,
          paygiLiable: true,
          fuelTaxCredits: true,
          wetLiable: true,
          lctLiable: true,
          basFrequency: true,
          simplerBas: true,
          entityType: true,
          entityName: true,
          abnStatus: true,
          gstRegisteredFrom: true,
          state: true,
          postcode: true,
        },
      });
      if (!org) throw new Error('Organisation not found');
      return { taxRegistration: org };
    },
  );

  fastify.patch(
    '/org/tax-registration',
    {
      schema: {
        tags: ['settings'],
        summary: 'Update tax registration profile',
        body: {
          type: 'object',
          properties: {
            gstRegistered: { type: 'boolean' },
            paygwRegistered: { type: 'boolean' },
            isEmployer: { type: 'boolean' },
            fbtLiable: { type: 'boolean' },
            paygiLiable: { type: 'boolean' },
            fuelTaxCredits: { type: 'boolean' },
            wetLiable: { type: 'boolean' },
            lctLiable: { type: 'boolean' },
            basFrequency: { type: 'string', enum: ['MONTHLY', 'QUARTERLY'] },
            simplerBas: { type: 'boolean' },
            entityType: { type: 'string', nullable: true },
            entityName: { type: 'string', nullable: true },
            abnStatus: { type: 'string', enum: ['Active', 'Cancelled'], nullable: true },
            gstRegisteredFrom: { type: 'string', nullable: true },
            state: { type: 'string', nullable: true },
            postcode: { type: 'string', nullable: true },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const body = TaxRegistrationSchema.parse(request.body);

      const data: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(body)) {
        if (value !== undefined) data[key] = value;
      }

      const org = await fastify.prisma.organisation.update({
        where: { id: auth.organisationId },
        data,
        select: {
          id: true,
          abn: true,
          gstRegistered: true,
          paygwRegistered: true,
          isEmployer: true,
          fbtLiable: true,
          paygiLiable: true,
          fuelTaxCredits: true,
          wetLiable: true,
          lctLiable: true,
          basFrequency: true,
          simplerBas: true,
          entityType: true,
          entityName: true,
          abnStatus: true,
          gstRegisteredFrom: true,
          state: true,
          postcode: true,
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
        metadata: { updatedFields: Object.keys(body), scope: 'taxRegistration' },
      });

      return { taxRegistration: org };
    },
  );

  // ─── ABR Auto-populate ───────────────────────────────────────────────────

  fastify.post(
    '/org/abr-populate',
    {
      schema: {
        tags: ['abr', 'settings'],
        summary: 'Look up ABN from ABR and auto-populate tax registration',
        body: {
          type: 'object',
          properties: { abn: { type: 'string' } },
          required: ['abn'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const { abn } = request.body as { abn: string };

      if (!isValidABN(abn)) {
        return reply.status(400).send({ error: 'Invalid ABN checksum' });
      }

      let lookupResult;
      try {
        lookupResult = await abrService.lookupABN(abn);
      } catch (err) {
        if (err instanceof AbrLookupError) {
          const statusMap: Record<string, number> = {
            INVALID_ABN: 400,
            NOT_FOUND: 404,
            SERVICE_UNAVAILABLE: 503,
            API_ERROR: 502,
          };
          return reply
            .status(statusMap[err.code] ?? 500)
            .send({ error: err.message, code: err.code });
        }
        throw err;
      }

      // Auto-populate org fields from ABR data
      await fastify.prisma.organisation.update({
        where: { id: auth.organisationId },
        data: {
          abn: lookupResult.abn,
          entityType: lookupResult.entityType,
          entityName: lookupResult.entityName.fullName,
          abnStatus: lookupResult.abnStatus,
          gstRegistered: lookupResult.gstRegistered,
          gstRegisteredFrom: lookupResult.gstRegisteredFrom,
          state: lookupResult.state,
          postcode: lookupResult.postcode,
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
        metadata: { source: 'ABR', abn: lookupResult.abn },
      });

      return { entity: lookupResult, populated: true };
    },
  );

  // ─── Default Super Fund Configuration ───────────────────────────────────

  const superFundService = new SuperFundService();

  const SuperFundConfigSchema = z.object({
    defaultSuperFundName: z.string().max(200).optional().nullable(),
    defaultSuperFundAbn: z.string().max(20).optional().nullable(),
    defaultSuperFundUsi: z.string().max(20).optional().nullable(),
  });

  fastify.get(
    '/org/super-fund',
    {
      schema: {
        tags: ['settings', 'super'],
        summary: 'Get default super fund configuration',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          id: true,
          defaultSuperFundName: true,
          defaultSuperFundAbn: true,
          defaultSuperFundUsi: true,
        },
      });
      if (!org) throw new Error('Organisation not found');
      return { superFund: org };
    },
  );

  fastify.patch(
    '/org/super-fund',
    {
      schema: {
        tags: ['settings', 'super'],
        summary: 'Update default super fund configuration',
        body: {
          type: 'object',
          properties: {
            defaultSuperFundName: { type: 'string', nullable: true },
            defaultSuperFundAbn: { type: 'string', nullable: true },
            defaultSuperFundUsi: { type: 'string', nullable: true },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const body = SuperFundConfigSchema.parse(request.body);

      // Validate fund if all three fields are provided
      if (body.defaultSuperFundName && body.defaultSuperFundAbn && body.defaultSuperFundUsi) {
        const validation = superFundService.validateFund({
          fundName: body.defaultSuperFundName,
          fundAbn: body.defaultSuperFundAbn,
          fundUsi: body.defaultSuperFundUsi,
        });
        if (!validation.valid) {
          return reply.status(400).send({ errors: validation.errors });
        }
      }

      const data: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(body)) {
        if (value !== undefined) data[key] = value;
      }

      const org = await fastify.prisma.organisation.update({
        where: { id: auth.organisationId },
        data,
        select: {
          id: true,
          defaultSuperFundName: true,
          defaultSuperFundAbn: true,
          defaultSuperFundUsi: true,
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
        metadata: { updatedFields: Object.keys(body), scope: 'superFund' },
      });

      return { superFund: org };
    },
  );

  fastify.post(
    '/org/super-fund/validate',
    {
      schema: {
        tags: ['super'],
        summary: 'Validate a super fund configuration',
        body: {
          type: 'object',
          properties: {
            fundName: { type: 'string' },
            fundAbn: { type: 'string' },
            fundUsi: { type: 'string' },
          },
        },
      },
    },
    async (request) => {
      requireAuth(request);
      const body = request.body as Record<string, string>;
      const result = superFundService.validateFund({
        fundName: body.fundName,
        fundAbn: body.fundAbn,
        fundUsi: body.fundUsi,
      });
      return { validation: result };
    },
  );

  // ─── STP Configuration ──────────────────────────────────────────────────

  const StpConfigSchema = z.object({
    stpBranchNumber: z.string().max(20).optional().nullable(),
    stpBmsId: z.string().max(50).optional().nullable(),
    payCycleFrequency: z.enum(['WEEKLY', 'FORTNIGHTLY', 'MONTHLY']).optional(),
    lodgmentMethod: z.enum(['SELF', 'TAX_AGENT', 'BAS_AGENT']).optional(),
    taxAgentNumber: z.string().max(20).optional().nullable(),
    financialYearEnd: z
      .string()
      .regex(/^\d{2}-\d{2}$/)
      .optional(),
  });

  fastify.get(
    '/org/stp-config',
    {
      schema: {
        tags: ['settings', 'stp'],
        summary: 'Get STP configuration',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          id: true,
          stpBranchNumber: true,
          stpBmsId: true,
          payCycleFrequency: true,
          lodgmentMethod: true,
          taxAgentNumber: true,
          financialYearEnd: true,
          isEmployer: true,
        },
      });
      if (!org) throw new Error('Organisation not found');
      return { stpConfig: org };
    },
  );

  fastify.patch(
    '/org/stp-config',
    {
      schema: {
        tags: ['settings', 'stp'],
        summary: 'Update STP configuration',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const body = StpConfigSchema.parse(request.body);

      const data: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(body)) {
        if (value !== undefined) data[key] = value;
      }

      const org = await fastify.prisma.organisation.update({
        where: { id: auth.organisationId },
        data,
        select: {
          id: true,
          stpBranchNumber: true,
          stpBmsId: true,
          payCycleFrequency: true,
          lodgmentMethod: true,
          taxAgentNumber: true,
          financialYearEnd: true,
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
        metadata: { updatedFields: Object.keys(body), scope: 'stpConfig' },
      });

      return { stpConfig: org };
    },
  );

  // ─── Account Bootstrap ──────────────────────────────────────────────────

  fastify.post(
    '/org/bootstrap-accounts',
    {
      schema: {
        tags: ['settings'],
        summary: 'Auto-create chart of accounts based on tax registrations',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);

      // Fetch tax registration flags
      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          gstRegistered: true,
          paygwRegistered: true,
          isEmployer: true,
          fbtLiable: true,
          paygiLiable: true,
          fuelTaxCredits: true,
          wetLiable: true,
          lctLiable: true,
        },
      });
      if (!org) throw new Error('Organisation not found');

      const bootstrapService = new AccountBootstrapService(fastify.prisma);
      const count = await bootstrapService.bootstrapAccounts(auth.organisationId, org);

      return { createdCount: count };
    },
  );

  // ─── Period Bootstrap ───────────────────────────────────────────────────

  fastify.post(
    '/org/bootstrap-periods',
    {
      schema: {
        tags: ['settings'],
        summary: 'Auto-create initial periods based on BAS frequency',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);

      // Fetch BAS configuration
      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          basFrequency: true,
          financialYearEnd: true,
          lodgmentMethod: true,
        },
      });
      if (!org) throw new Error('Organisation not found');

      const periodService = new PeriodBootstrapService(fastify.prisma);
      const created = await periodService.bootstrapPeriods(auth.organisationId, {
        basFrequency: org.basFrequency as 'MONTHLY' | 'QUARTERLY',
        financialYearEnd: org.financialYearEnd,
        lodgmentMethod: org.lodgmentMethod as 'SELF' | 'TAX_AGENT' | 'BAS_AGENT',
      });

      return { periods: created, createdCount: created.length };
    },
  );
}
