// Proprietary and confidential. Unauthorized copying is prohibited.

import type { FastifyPluginAsync } from 'fastify';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { PeriodService } from '../services/periodService.js';
import { ReconciliationService } from '../services/reconciliationService.js';
import { AutoSweepService } from '../services/autoSweepService.js';
import { AuditLogService } from '../services/auditLogService.js';
import {
  Action,
  CreatePeriodRequestSchema,
  ReopenPeriodRequestSchema,
  PeriodResponseSchema,
  PeriodListResponseSchema,
  PeriodWithSnapshotResponseSchema,
  PeriodReopenResponseSchema,
} from '@clearcompliance/shared';

export const periodsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/periods',
    {
      schema: {
        tags: ['periods'],
        summary: 'List periods',
        description: 'List all periods for the authenticated organisation.',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const rows = await fastify.prisma.period.findMany({
        where: { organisationId: auth.organisationId },
        orderBy: [{ startDate: 'desc' }],
      });

      // Validate response
      const response = PeriodListResponseSchema.parse({ periods: rows });
      return response;
    },
  );

  fastify.post(
    '/periods',
    {
      schema: {
        tags: ['periods'],
        summary: 'Create period',
        description: 'Create a new compliance period.',
        body: {
          type: 'object',
          required: ['periodType', 'startDate', 'endDate'],
          properties: {
            periodType: { type: 'string', enum: ['QUARTERLY', 'MONTHLY'] },
            startDate: { type: 'string', format: 'date-time' },
            endDate: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.PERIOD_CREATE);
      const body = CreatePeriodRequestSchema.parse(request.body);

      // Validate no overlapping periods
      const overlapping = await fastify.prisma.period.findFirst({
        where: {
          organisationId: auth.organisationId,
          periodType: body.periodType,
          OR: [
            {
              startDate: { lte: new Date(body.endDate) },
              endDate: { gte: new Date(body.startDate) },
            },
          ],
        },
      });
      if (overlapping) {
        return _reply.status(409).send({
          error: 'Conflict',
          message: `Period overlaps with existing ${overlapping.periodType} period (${overlapping.startDate.toISOString().split('T')[0]} to ${overlapping.endDate.toISOString().split('T')[0]})`,
        });
      }

      try {
        const created = await fastify.prisma.period.create({
          data: {
            organisationId: auth.organisationId,
            periodType: body.periodType,
            startDate: new Date(body.startDate),
            endDate: new Date(body.endDate),
            status: 'OPEN',
            version: 1,
          },
        });

        // Validate response
        const response = PeriodResponseSchema.parse({ period: created });
        return response;
      } catch (e) {
        // Let global error handler map Prisma errors (P2002 etc.)
        throw e;
      }
    },
  );

  fastify.get(
    '/periods/:id',
    {
      schema: {
        tags: ['periods'],
        summary: 'Get period by ID',
        description: 'Retrieve a single period by its ID, including snapshots.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireAuth(request);
      const id = (request.params as any).id as string;

      const row = await fastify.prisma.period.findFirst({
        where: { id, organisationId: auth.organisationId },
        include: { snapshots: true },
      });

      if (!row) {
        _reply.status(404);
        return { error: 'Not Found', message: 'Period not found' };
      }

      // Validate response
      const response = PeriodResponseSchema.parse({ period: row });
      return response;
    },
  );

  fastify.post(
    '/periods/:id/lock',
    {
      schema: {
        tags: ['periods'],
        summary: 'Lock period',
        description:
          'Lock an open period, creating a snapshot. Use ?force=true to bypass reconciliation checks.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        querystring: {
          type: 'object',
          properties: { force: { type: 'string', enum: ['true', 'false'] } },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.PERIOD_LOCK);
      const id = (request.params as any).id as string;
      const query = request.query as { force?: string };
      const forceParam = query.force === 'true';

      const period = await fastify.prisma.period.findFirst({
        where: { id, organisationId: auth.organisationId },
      });

      if (!period) {
        _reply.status(404);
        return { error: 'Not Found', message: 'Period not found' };
      }

      if (period.status !== 'OPEN') {
        _reply.status(400);
        return { error: 'Bad Request', message: 'Period is not OPEN' };
      }

      // Auto-sweep: allocate tax obligations before locking
      const autoSweepService = new AutoSweepService(fastify.prisma);
      const sweepResult = await autoSweepService.sweep(
        auth.organisationId,
        id,
        auth.userId,
        (request as any).id,
      );

      // Phase T: Reconcile once and use result for both lock check and audit log
      const reconciliationService = new ReconciliationService(fastify.prisma);
      const reconResult = await reconciliationService.reconcilePeriod(auth.organisationId, id);

      if (!reconResult.canLock && !forceParam) {
        _reply.status(422);
        return {
          error: 'Unprocessable Entity',
          message: reconResult.lockBlockReason,
          hint: 'Add ?force=true to lock anyway (not recommended)',
        };
      }

      // Record reconciliation result in audit log
      await reconciliationService.recordReconciliation(
        auth.organisationId,
        id,
        reconResult,
        auth.userId,
        (request as any).id,
      );

      const result = await fastify.prisma.$transaction(async (tx: any) => {
        const svc = new PeriodService(tx);
        const snapshot = await svc.createSnapshot(id, auth.userId, auth.organisationId);

        // Optimistic concurrency control: use version in WHERE clause.
        // If updateMany returns count=0 the row was concurrently modified.
        const updated = await tx.period.updateMany({
          where: {
            id,
            organisationId: auth.organisationId,
            version: period.version,
            status: 'OPEN',
          },
          data: {
            status: 'LOCKED',
            lockedAt: new Date(),
            lockedByUserId: auth.userId,
            version: period.version + 1,
          },
        });

        if (updated.count === 0) {
          return null; // Concurrent modification
        }

        const locked = await tx.period.findFirst({
          where: { id, organisationId: auth.organisationId },
        });

        return { locked, snapshot };
      });

      if (!result) {
        _reply.status(409);
        return {
          error: 'Conflict',
          message: 'Period was concurrently modified. Refresh and retry.',
        };
      }

      // Validate response
      const response = PeriodWithSnapshotResponseSchema.parse({
        period: result.locked,
        snapshot: {
          ...result.snapshot,
          version: period.version,
          canonicalJson: result.snapshot.canonicalManifest,
        },
      });
      return { ...response, autoSweep: sweepResult };
    },
  );

  fastify.post(
    '/periods/:id/reopen',
    {
      schema: {
        tags: ['periods'],
        summary: 'Reopen period',
        description: 'Reopen a locked period with optimistic concurrency control.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['reason'],
          properties: { reason: { type: 'string' } },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.PERIOD_REOPEN);
      const id = (request.params as any).id as string;
      const body = ReopenPeriodRequestSchema.parse(request.body);

      const period = await fastify.prisma.period.findFirst({
        where: { id, organisationId: auth.organisationId },
      });

      if (!period) {
        _reply.status(404);
        return { error: 'Not Found', message: 'Period not found' };
      }

      if (period.status !== 'LOCKED') {
        _reply.status(400);
        return { error: 'Bad Request', message: 'Period is not LOCKED' };
      }

      // Optimistic concurrency control: use version in WHERE clause inside a
      // transaction. If updateMany returns count=0 the row was concurrently
      // modified and we return 409 Conflict.
      const result = await fastify.prisma.$transaction(async (tx: any) => {
        const updated = await tx.period.updateMany({
          where: {
            id,
            organisationId: auth.organisationId,
            version: period.version,
            status: 'LOCKED',
          },
          data: {
            status: 'OPEN',
            version: period.version + 1,
            lockedAt: null,
            lockedByUserId: null,
          },
        });

        if (updated.count === 0) {
          return null; // Concurrent modification
        }

        // Fetch the updated row
        const reopened = await tx.period.findFirst({
          where: { id, organisationId: auth.organisationId },
        });

        // Emit audit log entry for reopen
        const auditService = new AuditLogService(tx);
        await auditService.emitAuditEvent({
          organisationId: auth.organisationId,
          entityType: 'Period',
          entityId: id,
          action: 'UPDATE',
          actorUserId: auth.userId,
          changes: {
            status: { old: 'LOCKED', new: 'OPEN' },
            reason: { old: null, new: body.reason },
            version: { old: period.version, new: period.version + 1 },
          },
        });

        // Invalidate any DRAFT BAS returns for this period
        await tx.basReturn.updateMany({
          where: { organisationId: auth.organisationId, periodId: id, status: 'DRAFT' },
          data: { status: 'REJECTED' },
        });

        // Reverse previous auto-sweep allocations so next lock cycle sweeps fresh
        const sweepService = new AutoSweepService(tx);
        await sweepService.reverseSweep(auth.organisationId, id, auth.userId);

        return reopened;
      });

      if (!result) {
        _reply.status(409);
        return {
          error: 'Conflict',
          message: 'Period was concurrently modified. Refresh and retry.',
        };
      }

      // Validate response
      const response = PeriodReopenResponseSchema.parse({
        period: result,
        reopenReason: body.reason,
      });
      return response;
    },
  );

  fastify.post(
    '/periods/:id/archive',
    {
      schema: {
        tags: ['periods'],
        summary: 'Archive period',
        description: 'Archive a locked period. Cannot archive OPEN periods.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.PERIOD_ARCHIVE);
      const id = (request.params as any).id as string;

      const period = await fastify.prisma.period.findFirst({
        where: { id, organisationId: auth.organisationId },
      });

      if (!period) {
        _reply.status(404);
        return { error: 'Not Found', message: 'Period not found' };
      }

      if (period.status === 'OPEN') {
        _reply.status(400);
        return { error: 'Bad Request', message: 'Cannot archive an OPEN period. Lock it first.' };
      }

      if (period.status === 'ARCHIVED') {
        _reply.status(400);
        return { error: 'Bad Request', message: 'Period is already ARCHIVED' };
      }

      // Check that BAS has been lodged AND paid for this period
      const basReturn = await fastify.prisma.basReturn.findFirst({
        where: { organisationId: auth.organisationId, periodId: id },
      });
      if (basReturn && basReturn.status === 'DRAFT') {
        return _reply.status(422).send({
          error: 'Unprocessable Entity',
          message: 'Cannot archive period with a DRAFT BAS return. Lodge or delete the BAS first.',
        });
      }
      if (
        basReturn &&
        basReturn.status === 'LODGED' &&
        (basReturn as any).totalPayableCents > 0 &&
        !(basReturn as any).paidAt
      ) {
        return _reply.status(422).send({
          error: 'Unprocessable Entity',
          message:
            'Cannot archive period with an unpaid BAS return. Complete payment before archiving.',
        });
      }

      // Optimistic concurrency control: use version in WHERE clause inside a
      // transaction to prevent concurrent reopen+archive races.
      const result = await fastify.prisma.$transaction(async (tx: any) => {
        const updated = await tx.period.updateMany({
          where: {
            id,
            organisationId: auth.organisationId,
            version: period.version,
            status: 'LOCKED',
          },
          data: {
            status: 'ARCHIVED',
            version: period.version + 1,
          },
        });

        if (updated.count === 0) {
          return null; // Concurrent modification
        }

        const archived = await tx.period.findFirst({
          where: { id, organisationId: auth.organisationId },
        });

        // Emit audit log entry
        const auditService = new AuditLogService(tx);
        await auditService.emitAuditEvent({
          organisationId: auth.organisationId,
          entityType: 'Period',
          entityId: id,
          action: 'UPDATE',
          actorUserId: auth.userId,
          changes: {
            status: { old: period.status, new: 'ARCHIVED' },
            version: { old: period.version, new: period.version + 1 },
          },
        });

        return archived;
      });

      if (!result) {
        _reply.status(409);
        return {
          error: 'Conflict',
          message: 'Period was concurrently modified. Refresh and retry.',
        };
      }

      // Validate response
      const response = PeriodResponseSchema.parse({ period: result });
      return response;
    },
  );
};
