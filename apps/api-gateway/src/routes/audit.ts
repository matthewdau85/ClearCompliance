// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
  fastify.get(
    '/audit/logs',
    {
      schema: {
        tags: ['audit'],
        summary: 'List audit logs',
        description: 'List audit log entries for the organisation with optional filters.',
        querystring: {
          type: 'object',
          properties: {
            entityType: { type: 'string' },
            entityId: { type: 'string' },
            limit: { type: 'integer' },
            offset: { type: 'integer' },
          },
        },
      },
    },
    async (request) => {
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
    },
  );

  /**
   * GET /audit/logs/export
   * Export audit logs as CSV
   */
  fastify.get(
    '/audit/logs/export',
    {
      schema: {
        tags: ['audit'],
        summary: 'Export audit logs as CSV',
        description: 'Export audit log entries for the organisation as a CSV file.',
        querystring: {
          type: 'object',
          properties: {
            entityType: { type: 'string' },
            entityId: { type: 'string' },
            format: { type: 'string', enum: ['csv'], default: 'csv' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const query = ListAuditLogsQuerySchema.parse(request.query);

      const service = new AuditLogService(fastify.prisma);

      // Fetch all matching logs (no pagination for export)
      const auditLogs = await service.listAuditLogs(auth.organisationId, {
        entityType: query.entityType,
        entityId: query.entityId,
        limit: 10000, // reasonable upper bound for CSV export
        offset: 0,
      });

      // CSV helper: escape fields containing commas, quotes, or newlines
      const escapeCsv = (val: string): string => {
        if (val.includes(',') || val.includes('"') || val.includes('\n')) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      };

      const headers = ['Timestamp', 'User', 'Action', 'Entity Type', 'Entity ID', 'Details'];
      const rows = auditLogs.map((log) => {
        const details = log.changes || log.metadata || '';
        const detailsStr = typeof details === 'string' ? details : JSON.stringify(details);
        return [
          escapeCsv(log.createdAt.toISOString()),
          escapeCsv(log.actorUserId || 'System'),
          escapeCsv(log.action),
          escapeCsv(log.entityType),
          escapeCsv(log.entityId),
          escapeCsv(detailsStr),
        ].join(',');
      });

      const csv = [headers.join(','), ...rows].join('\n');

      reply.header('Content-Type', 'text/csv');
      reply.header(
        'Content-Disposition',
        `attachment; filename="audit-log-${new Date().toISOString().slice(0, 10)}.csv"`,
      );
      return reply.send(csv);
    },
  );

  /**
   * GET /audit/logs/:auditLogId
   * Get a single audit log entry
   */
  fastify.get(
    '/audit/logs/:auditLogId',
    {
      schema: {
        tags: ['audit'],
        summary: 'Get audit log entry',
        description: 'Retrieve a single audit log entry by its ID.',
        params: {
          type: 'object',
          required: ['auditLogId'],
          properties: { auditLogId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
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
    },
  );

  /**
   * GET /audit/verify
   * Verify the hash chain integrity
   */
  fastify.get(
    '/audit/verify',
    {
      schema: {
        tags: ['audit'],
        summary: 'Verify audit hash chain',
        description: 'Verify the integrity of the audit log hash chain.',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const service = new AuditLogService(fastify.prisma);

      const result = await service.verifyChain(auth.organisationId);

      const response = ChainVerificationResponseSchema.parse(result);

      return response;
    },
  );
}
