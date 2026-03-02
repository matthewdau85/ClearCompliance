// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Incident API Routes
 *
 * Tracks security and compliance incidents with resolution workflow.
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { AuditLogService } from '../services/auditLogService.js';

const ListIncidentsQuerySchema = z.object({
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  resolved: z.coerce.boolean().optional(),
  incidentType: z
    .enum([
      'SECURITY_EVENT',
      'DATA_INTEGRITY_ISSUE',
      'UNAUTHORIZED_ACCESS',
      'SYSTEM_ERROR',
      'COMPLIANCE_BREACH',
    ])
    .optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(50),
});

const ResolveIncidentBodySchema = z.object({
  resolution: z.string().min(1, 'Resolution description is required'),
  rootCause: z.string().optional(),
});

const CreateIncidentBodySchema = z.object({
  incidentType: z.enum([
    'SECURITY_EVENT',
    'DATA_INTEGRITY_ISSUE',
    'UNAUTHORIZED_ACCESS',
    'SYSTEM_ERROR',
    'COMPLIANCE_BREACH',
  ]),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  title: z.string().min(1),
  description: z.string().min(1),
});

export const incidentsRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /incidents
   *
   * List incidents for the current organisation
   */
  fastify.get(
    '/incidents',
    {
      schema: {
        tags: ['incidents'],
        summary: 'List incidents',
        description:
          'List security and compliance incidents for the organisation with optional filters.',
        querystring: {
          type: 'object',
          properties: {
            severity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
            resolved: { type: 'boolean' },
            incidentType: {
              type: 'string',
              enum: [
                'SECURITY_EVENT',
                'DATA_INTEGRITY_ISSUE',
                'UNAUTHORIZED_ACCESS',
                'SYSTEM_ERROR',
                'COMPLIANCE_BREACH',
              ],
            },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
          },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const query = ListIncidentsQuerySchema.parse(request.query);

      const resolved =
        typeof query.resolved === 'boolean' ? (query.resolved ? { not: null } : null) : undefined;

      const incidents = await fastify.prisma.incident.findMany({
        where: {
          organisationId: auth.organisationId,
          ...(query.severity && { severity: query.severity }),
          ...(query.incidentType && { incidentType: query.incidentType }),
          ...(resolved !== undefined && { resolvedAt: resolved }),
        },
        orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
        take: query.limit,
      });

      return { incidents };
    },
  );

  /**
   * GET /incidents/:id
   *
   * Get a single incident by ID
   */
  fastify.get(
    '/incidents/:id',
    {
      schema: {
        tags: ['incidents'],
        summary: 'Get incident by ID',
        description: 'Retrieve a single incident by its ID.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const { id } = request.params as { id: string };

      const incident = await fastify.prisma.incident.findFirst({
        where: {
          id,
          organisationId: auth.organisationId,
        },
      });

      if (!incident) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Incident not found',
        });
      }

      return { incident };
    },
  );

  /**
   * POST /incidents/:id/resolve
   *
   * Resolve an incident with resolution details
   */
  fastify.post(
    '/incidents/:id/resolve',
    {
      schema: {
        tags: ['incidents'],
        summary: 'Resolve incident',
        description: 'Resolve an incident with resolution details and optional root cause.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['resolution'],
          properties: {
            resolution: { type: 'string' },
            rootCause: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.INCIDENT_RESOLVE);
      const { id } = request.params as { id: string };
      const body = ResolveIncidentBodySchema.parse(request.body);

      const incident = await fastify.prisma.incident.findFirst({
        where: {
          id,
          organisationId: auth.organisationId,
        },
      });

      if (!incident) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Incident not found',
        });
      }

      if (incident.resolvedAt) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'Incident is already resolved',
        });
      }

      const updated = await fastify.prisma.incident.update({
        where: { id },
        data: {
          resolution: body.resolution,
          rootCause: body.rootCause,
          resolvedAt: new Date(),
          resolvedByUserId: auth.userId,
        },
      });

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Incident',
        entityId: id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { subAction: 'RESOLVE', resolution: body.resolution, rootCause: body.rootCause },
      });

      return { incident: updated };
    },
  );

  /**
   * POST /incidents
   * Report a new incident manually
   */
  fastify.post(
    '/incidents',
    {
      schema: {
        tags: ['incidents'],
        summary: 'Create incident',
        description: 'Report a new security or compliance incident.',
        body: {
          type: 'object',
          required: ['incidentType', 'severity', 'title', 'description'],
          properties: {
            incidentType: {
              type: 'string',
              enum: [
                'SECURITY_EVENT',
                'DATA_INTEGRITY_ISSUE',
                'UNAUTHORIZED_ACCESS',
                'SYSTEM_ERROR',
                'COMPLIANCE_BREACH',
              ],
            },
            severity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
            title: { type: 'string' },
            description: { type: 'string' },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.INCIDENT_RESOLVE);
      const body = CreateIncidentBodySchema.parse(request.body);

      const incident = await fastify.prisma.incident.create({
        data: {
          organisationId: auth.organisationId,
          incidentType: body.incidentType,
          severity: body.severity,
          title: body.title,
          description: body.description,
        },
      });

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Incident',
        entityId: incident.id,
        action: 'CREATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { incidentType: body.incidentType, severity: body.severity, title: body.title },
      });

      return { incident };
    },
  );
};
