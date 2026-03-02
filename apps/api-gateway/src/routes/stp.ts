// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * STP (Single Touch Payroll) Phase 2 Routes
 *
 * POST   /stp/employees           — Create employee
 * GET    /stp/employees           — List employees
 * GET    /stp/employees/:id       — Get employee
 * POST   /stp/employees/:id/terminate — Terminate employee
 * POST   /stp/pay-events          — Create pay event
 * GET    /stp/pay-events/:employeeId — Get pay events for employee
 * GET    /stp/pending-events      — Get all pending events
 * GET    /stp/ytd-summary         — Get YTD summary for all employees
 * POST   /stp/finalise            — Create EOFY finalisation events
 * POST   /stp/ytd-reset           — Reset YTD totals (new FY)
 * POST   /stp/employees/:id/tfn   — Store encrypted TFN
 * GET    /stp/employees/:id/tfn   — Retrieve decrypted TFN (audit-logged)
 * POST   /stp/tfn-migrate         — Migrate all plain-text TFNs to encrypted
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Action } from '@clearcompliance/shared';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { StpService } from '../services/stpService.js';
import { TfnService } from '../services/tfnService.js';

const CreateEmployeeSchema = z.object({
  employeeNumber: z.string().min(1).max(20),
  givenName: z.string().min(1).max(100),
  familyName: z.string().min(1).max(100),
  dateOfBirth: z.string().optional(),
  tfn: z.string().max(20).optional(),
  email: z.string().email().max(200).optional(),
  phone: z.string().max(30).optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CASUAL', 'LABOUR_HIRE']).optional(),
  employmentBasis: z.enum(['ONGOING', 'FIXED_TERM', 'SEASONAL']).optional(),
  startDate: z.string(),
  residencyStatus: z.enum(['RESIDENT', 'FOREIGN_RESIDENT', 'WORKING_HOLIDAY']).optional(),
  taxFreeThreshold: z.boolean().optional(),
  helpDebt: z.boolean().optional(),
  sfssDebt: z.boolean().optional(),
  superFundName: z.string().max(200).optional(),
  superFundAbn: z.string().max(20).optional(),
  superFundUsi: z.string().max(20).optional(),
  memberNumber: z.string().max(50).optional(),
});

const CreatePayEventSchema = z.object({
  employeeId: z.string().uuid(),
  eventType: z.enum(['PAYROLL', 'UPDATE', 'FINALISATION']).optional(),
  periodStart: z.string(),
  periodEnd: z.string(),
  paymentDate: z.string(),
  grossPayCents: z.number().int().min(0),
  taxWithheldCents: z.number().int().min(0),
  superGuaranteeCents: z.number().int().min(0).optional(),
  superSacrifice: z.number().int().min(0).optional(),
  allowancesCents: z.number().int().min(0).optional(),
  deductionsCents: z.number().int().min(0).optional(),
  lumpSumACents: z.number().int().min(0).optional(),
  lumpSumBCents: z.number().int().min(0).optional(),
  lumpSumDCents: z.number().int().min(0).optional(),
  lumpSumECents: z.number().int().min(0).optional(),
  fbtReportableCents: z.number().int().min(0).optional(),
  otherIncomeCents: z.number().int().min(0).optional(),
});

export async function stpRoutes(fastify: FastifyInstance) {
  // ─── Employee CRUD ──────────────────────────────────────────────────────

  fastify.post(
    '/stp/employees',
    {
      schema: {
        tags: ['stp'],
        summary: 'Create a new employee for STP reporting',
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const body = CreateEmployeeSchema.parse(request.body);
      const stp = new StpService(fastify.prisma, auth.organisationId);

      try {
        const employee = await stp.createEmployee(body);
        return reply.status(201).send({ employee });
      } catch (err: unknown) {
        if (err instanceof Error) {
          return reply.status(400).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  fastify.get(
    '/stp/employees',
    {
      schema: {
        tags: ['stp'],
        summary: 'List employees',
        querystring: {
          type: 'object',
          properties: {
            activeOnly: { type: 'boolean', default: true },
          },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const { activeOnly } = request.query as { activeOnly?: boolean };
      const stp = new StpService(fastify.prisma, auth.organisationId);
      const employees = await stp.listEmployees(activeOnly ?? true);
      return { employees };
    },
  );

  fastify.get(
    '/stp/employees/:id',
    {
      schema: {
        tags: ['stp'],
        summary: 'Get employee details',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const { id } = request.params as { id: string };
      const stp = new StpService(fastify.prisma, auth.organisationId);
      const employee = await stp.getEmployee(id);
      if (!employee) {
        return reply.status(404).send({ error: 'Employee not found' });
      }
      return { employee };
    },
  );

  fastify.post(
    '/stp/employees/:id/terminate',
    {
      schema: {
        tags: ['stp'],
        summary: 'Terminate an employee',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            cessationReason: { type: 'string' },
            endDate: { type: 'string' },
          },
          required: ['cessationReason', 'endDate'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const { id } = request.params as { id: string };
      const { cessationReason, endDate } = request.body as {
        cessationReason: string;
        endDate: string;
      };
      const stp = new StpService(fastify.prisma, auth.organisationId);

      try {
        const employee = await stp.terminateEmployee(id, cessationReason, endDate);
        return { employee };
      } catch (err: unknown) {
        if (err instanceof Error) {
          return reply.status(400).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  // ─── Pay Events ─────────────────────────────────────────────────────────

  fastify.post(
    '/stp/pay-events',
    {
      schema: {
        tags: ['stp'],
        summary: 'Create a pay event (STP submission)',
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const body = CreatePayEventSchema.parse(request.body);
      const stp = new StpService(fastify.prisma, auth.organisationId);

      try {
        const event = await stp.createPayEvent(body);
        return reply.status(201).send({ event });
      } catch (err: unknown) {
        if (err instanceof Error) {
          return reply.status(400).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  fastify.get(
    '/stp/pay-events/:employeeId',
    {
      schema: {
        tags: ['stp'],
        summary: 'Get pay events for an employee',
        params: {
          type: 'object',
          properties: { employeeId: { type: 'string' } },
          required: ['employeeId'],
        },
        querystring: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['PENDING', 'SUBMITTED', 'ACCEPTED', 'REJECTED', 'ERROR'],
            },
          },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const { employeeId } = request.params as { employeeId: string };
      const { status } = request.query as { status?: string };
      const stp = new StpService(fastify.prisma, auth.organisationId);
      const events = await stp.getPayEvents(
        employeeId,
        status as 'PENDING' | 'SUBMITTED' | 'ACCEPTED' | 'REJECTED' | 'ERROR' | undefined,
      );
      return { events };
    },
  );

  fastify.get(
    '/stp/pending-events',
    {
      schema: {
        tags: ['stp'],
        summary: 'Get all pending STP events',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const stp = new StpService(fastify.prisma, auth.organisationId);
      const events = await stp.getPendingEvents();
      return { events };
    },
  );

  // ─── YTD & Finalisation ─────────────────────────────────────────────────

  fastify.get(
    '/stp/ytd-summary',
    {
      schema: {
        tags: ['stp'],
        summary: 'Get YTD summary for all active employees',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const stp = new StpService(fastify.prisma, auth.organisationId);
      const summary = await stp.getYtdSummary();
      return { summary };
    },
  );

  fastify.post(
    '/stp/finalise',
    {
      schema: {
        tags: ['stp'],
        summary: 'Create EOFY finalisation events for all active employees',
        body: {
          type: 'object',
          properties: {
            financialYearEnd: { type: 'string', description: 'e.g. 2026-06-30' },
          },
          required: ['financialYearEnd'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_LODGE);
      const { financialYearEnd } = request.body as { financialYearEnd: string };
      const stp = new StpService(fastify.prisma, auth.organisationId);
      const count = await stp.createFinalisationEvents(financialYearEnd);
      return { finalisedCount: count };
    },
  );

  fastify.post(
    '/stp/ytd-reset',
    {
      schema: {
        tags: ['stp'],
        summary: 'Reset YTD totals for new financial year',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_LODGE);
      const stp = new StpService(fastify.prisma, auth.organisationId);
      const count = await stp.resetYtdTotals();
      return { resetCount: count };
    },
  );

  // ─── TFN Security ──────────────────────────────────────────────────────

  const tfnService = new TfnService(fastify.prisma);

  fastify.post(
    '/stp/employees/:id/tfn',
    {
      schema: {
        tags: ['stp'],
        summary: 'Store encrypted TFN for employee',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: { tfn: { type: 'string' } },
          required: ['tfn'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const { id } = request.params as { id: string };
      const { tfn } = request.body as { tfn: string };

      if (!tfnService.isEncryptionAvailable()) {
        return reply.status(503).send({ error: 'TFN encryption not configured' });
      }

      try {
        const result = await tfnService.storeEmployeeTFN(id, tfn, auth.userId, auth.organisationId);
        return { masked: result.masked };
      } catch (err: unknown) {
        if (err instanceof Error) {
          return reply.status(400).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  fastify.get(
    '/stp/employees/:id/tfn',
    {
      schema: {
        tags: ['stp'],
        summary: 'Retrieve decrypted TFN (audit-logged access)',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        querystring: {
          type: 'object',
          properties: { reason: { type: 'string' } },
          required: ['reason'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const { id } = request.params as { id: string };
      const { reason } = request.query as { reason: string };

      if (!tfnService.isEncryptionAvailable()) {
        return reply.status(503).send({ error: 'TFN encryption not configured' });
      }

      try {
        const tfn = await tfnService.retrieveEmployeeTFN(
          id,
          auth.userId,
          auth.organisationId,
          reason,
        );
        return { tfn };
      } catch (err: unknown) {
        if (err instanceof Error) {
          return reply.status(404).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  fastify.post(
    '/stp/tfn-migrate',
    {
      schema: {
        tags: ['stp'],
        summary: 'Migrate all plain-text TFNs to encrypted storage',
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);

      if (!tfnService.isEncryptionAvailable()) {
        return reply.status(503).send({ error: 'TFN encryption not configured' });
      }

      const count = await tfnService.migrateOrgTFNs(auth.organisationId, auth.userId);
      return { migratedCount: count };
    },
  );
}
