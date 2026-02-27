/**
 * DSAR (Data Subject Access Request) Export Route
 *
 * Exports all personal data associated with the authenticated user
 * in compliance with the Australian Privacy Act 1988 (APP 12)
 * and GDPR Article 15/20 data portability requirements.
 *
 * GET /users/me/export — Export all user data as JSON
 */

import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../middleware/auth.js';
import { AuditLogService } from '../services/auditLogService.js';

export async function dsarExportRoutes(fastify: FastifyInstance) {
  /**
   * GET /users/me/export
   *
   * Returns all personal data held for the authenticated user.
   * Includes: profile, preferences, audit trail, and organisation context.
   */
  fastify.get(
    '/users/me/export',
    {
      schema: {
        tags: ['auth'],
        summary: 'Export all personal data (DSAR)',
        description:
          'Data Subject Access Request — exports all personal data associated with the authenticated user in JSON format. Complies with Australian Privacy Act APP 12 and GDPR Article 15.',
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const prisma = fastify.prisma;

      // Fetch user profile (excluding password hash and MFA secrets)
      const user = await (prisma as any).user.findUnique({
        where: { id: auth.userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          mfaEnabled: true,
          mfaMethod: true,
          lastActivityAt: true,
          lastLoginAt: true,
          preferences: true,
          organisationId: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!user) {
        return reply.status(404).send({ error: 'Not Found', message: 'User not found' });
      }

      // Fetch audit logs for this user's actions
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          organisationId: auth.organisationId,
          actorUserId: auth.userId,
        },
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 10000,
      });

      // Fetch organisation context (non-sensitive fields only)
      const organisation = await prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          id: true,
          name: true,
          createdAt: true,
        },
      });

      const exportData = {
        exportedAt: new Date().toISOString(),
        dataSubject: {
          userId: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          isActive: user.isActive,
          mfaEnabled: user.mfaEnabled,
          mfaMethod: user.mfaMethod,
          lastActivityAt: user.lastActivityAt,
          lastLoginAt: user.lastLoginAt,
          preferences: user.preferences,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
        organisation: {
          id: organisation?.id,
          name: organisation?.name,
          memberSince: user.createdAt,
        },
        activityLog: {
          totalActions: auditLogs.length,
          entries: auditLogs,
        },
        metadata: {
          exportFormat: 'JSON',
          exportVersion: '1.0',
          dataRetentionPolicy: 'See https://docs.clearcompliance.com.au/privacy',
          requestedBy: auth.userId,
          requestedAt: new Date().toISOString(),
        },
      };

      // Audit the DSAR export itself
      const auditService = new AuditLogService(prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'User',
        entityId: auth.userId,
        action: 'EXPORT',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { type: 'DSAR', recordCount: auditLogs.length },
      });

      return reply
        .header('Content-Disposition', `attachment; filename="dsar-export-${auth.userId}.json"`)
        .send(exportData);
    },
  );
}
