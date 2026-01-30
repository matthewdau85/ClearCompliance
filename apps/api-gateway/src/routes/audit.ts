import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../middleware/auth.js';
import { AuditLogService } from '../services/auditLogService.js';
import {
  ListAuditLogsQuerySchema,
  AuditLogListResponseSchema,
  AuditLogResponseSchema,
  ChainVerificationResponseSchema,
} from '@clearcompliance/shared';

export async function auditRoutes(fastify: FastifyInstance) {
  /**
   * GET /audit/logs
   * List audit logs for the organisation
   */
  fastify.get('/audit/logs', async (request) => {
    const auth = requireAuth(request);
    const query = ListAuditLogsQuerySchema.parse(request.query);

    const service = new AuditLogService(fastify.prisma);

    const auditLogs = await service.listAuditLogs(auth.organisationId, {
      entityType: query.entityType,
      entityId: query.entityId,
      limit: query.limit,
      offset: query.offset,
    });

    // Convert Date to ISO string for response
    const formattedLogs = auditLogs.map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    }));

    const response = AuditLogListResponseSchema.parse({
      auditLogs: formattedLogs,
    });

    return response;
  });

  /**
   * GET /audit/logs/:auditLogId
   * Get a single audit log entry
   */
  fastify.get('/audit/logs/:auditLogId', async (request, reply) => {
    const auth = requireAuth(request);
    const { auditLogId } = request.params as { auditLogId: string };

    const service = new AuditLogService(fastify.prisma);

    const auditLog = await service.getAuditLog(auth.organisationId, auditLogId);

    if (!auditLog) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Audit log entry not found',
      });
    }

    const response = AuditLogResponseSchema.parse({
      auditLog: {
        ...auditLog,
        createdAt: auditLog.createdAt.toISOString(),
      },
    });

    return response;
  });

  /**
   * GET /audit/verify
   * Verify the hash chain integrity
   */
  fastify.get('/audit/verify', async (request) => {
    const auth = requireAuth(request);

    const service = new AuditLogService(fastify.prisma);

    const result = await service.verifyChain(auth.organisationId);

    const response = ChainVerificationResponseSchema.parse(result);

    return response;
  });
}
