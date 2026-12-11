// Proprietary and confidential. Unauthorized copying is prohibited.

import type { FastifyInstance } from 'fastify';
import { regulatorAuthMiddleware, requireRegulatorAuth } from '../middleware/regulatorAuth.js';
import { EvidenceService } from '../services/evidenceService.js';
import { runWithTenantContext, setAccessLevel } from '../middleware/tenantIsolation.js';

/**
 * Regulator Portal Routes
 *
 * All routes in this tree require regulator token authentication.
 * These are read-only endpoints for evidence access.
 */
export async function regulatorRoutes(fastify: FastifyInstance) {
  fastify.addHook('onRoute', (routeOptions) => {
    routeOptions.config = { ...routeOptions.config, regulatorTokenAuth: true };
    const handler = routeOptions.handler;
    // Fastify may resume a handler outside the async authentication hook's store.
    // Establish a fresh scope from validated auth, never from request headers.
    routeOptions.handler = async function (request, reply) {
      const auth = requireRegulatorAuth(request);
      return runWithTenantContext(auth.organisationId, async () => {
        setAccessLevel(null);
        return handler.call(this, request, reply);
      });
    };
  });

  // Apply regulator auth middleware to all routes in this tree
  fastify.addHook('preHandler', regulatorAuthMiddleware);

  /**
   * GET /regulator/periods
   * List all locked periods (evidence available)
   */
  fastify.get(
    '/regulator/periods',
    {
      schema: {
        tags: ['regulator'],
        summary: 'List locked periods',
        description: 'List all locked periods with available evidence (regulator access).',
      },
    },
    async (request) => {
      const auth = requireRegulatorAuth(request);

      const periods = await fastify.prisma.period.findMany({
        where: {
          organisationId: auth.organisationId,
          status: 'LOCKED',
        },
        orderBy: { startDate: 'desc' },
        select: {
          id: true,
          periodType: true,
          startDate: true,
          endDate: true,
          status: true,
          version: true,
          lockedAt: true,
        },
      });

      return {
        periods: periods.map((p) => ({
          id: p.id,
          periodType: p.periodType,
          startDate: p.startDate.toISOString(),
          endDate: p.endDate.toISOString(),
          status: p.status,
          version: p.version,
          lockedAt: p.lockedAt?.toISOString() ?? null,
        })),
      };
    },
  );

  /**
   * GET /regulator/periods/:periodId
   * Get details of a specific locked period
   */
  fastify.get(
    '/regulator/periods/:periodId',
    {
      schema: {
        tags: ['regulator'],
        summary: 'Get locked period details',
        description: 'Get details of a specific locked period (regulator access).',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRegulatorAuth(request);
      const { periodId } = request.params as { periodId: string };

      const period = await fastify.prisma.period.findFirst({
        where: {
          id: periodId,
          organisationId: auth.organisationId,
          status: 'LOCKED',
        },
      });

      if (!period) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Period not found or not locked',
        });
      }

      return {
        period: {
          id: period.id,
          periodType: period.periodType,
          startDate: period.startDate.toISOString(),
          endDate: period.endDate.toISOString(),
          status: period.status,
          version: period.version,
          lockedAt: period.lockedAt?.toISOString() ?? null,
          lockedByUserId: period.lockedByUserId,
        },
      };
    },
  );

  /**
   * GET /regulator/periods/:periodId/evidence
   * Get evidence pack for a locked period
   */
  fastify.get(
    '/regulator/periods/:periodId/evidence',
    {
      schema: {
        tags: ['regulator'],
        summary: 'Get evidence pack',
        description: 'Get evidence pack for a locked period (regulator access).',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRegulatorAuth(request);
      const { periodId } = request.params as { periodId: string };

      const service = new EvidenceService(fastify.prisma);

      try {
        const pack = await service.generateEvidencePack(
          auth.organisationId,
          periodId,
          null, // Regulator access, no user ID
        );

        // Convert files to parsed JSON objects
        const filesObject: Record<string, unknown> = {};
        for (const [path, content] of pack.files) {
          filesObject[path] = path.endsWith('.json') ? JSON.parse(content) : content;
        }

        return {
          manifest: pack.manifest,
          files: filesObject,
        };
      } catch (error) {
        if (error instanceof Error) {
          if (error.message === 'Period not found') {
            return reply.status(404).send({
              error: 'Not Found',
              message: 'Period not found',
            });
          }
          if (error.message === 'Period must be locked to generate evidence pack') {
            return reply.status(400).send({
              error: 'Bad Request',
              message: 'Period is not locked',
            });
          }
        }
        throw error;
      }
    },
  );

  /**
   * GET /regulator/audit
   * Get audit chain verification status
   */
  fastify.get(
    '/regulator/audit/verify',
    {
      schema: {
        tags: ['regulator'],
        summary: 'Verify audit chain',
        description: 'Verify the audit chain integrity (regulator access).',
      },
    },
    async (request) => {
      const auth = requireRegulatorAuth(request);

      const { AuditLogService } = await import('../services/auditLogService.js');
      const auditService = new AuditLogService(fastify.prisma);

      const result = await auditService.verifyChain(auth.organisationId);

      return result;
    },
  );

  /**
   * GET /regulator/whoami
   * Return info about the current regulator token
   */
  fastify.get(
    '/regulator/whoami',
    {
      schema: {
        tags: ['regulator'],
        summary: 'Get regulator token info',
        description: 'Return info about the current regulator token.',
      },
    },
    async (request) => {
      const auth = requireRegulatorAuth(request);

      return {
        type: 'regulator',
        tokenId: auth.tokenId,
        tokenName: auth.tokenName,
        organisationId: auth.organisationId,
      };
    },
  );
}
