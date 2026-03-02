// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * SLA Monitoring Routes
 *
 * Provides uptime and service-level agreement metrics for:
 * - BAS lodgment timelines (due date compliance)
 * - Payment obligation deadlines
 * - Connector sync health
 * - Refund verification turnaround
 *
 * GET /sla/dashboard  — Aggregated SLA metrics
 * GET /sla/details    — Per-item SLA breakdown
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';

/** Business days between two dates (Mon-Fri, no public holidays) */
function businessDaysBetween(start: Date, end: Date): number {
  let count = 0;
  const current = new Date(start);
  while (current <= end) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) count++;
    current.setDate(current.getDate() + 1);
  }
  return count;
}

interface SlaBucket {
  serviceType: string;
  total: number;
  compliant: number;
  atRisk: number;
  breached: number;
}

export async function slaRoutes(fastify: FastifyInstance) {
  /**
   * GET /sla/dashboard
   *
   * Returns aggregated SLA metrics across all tracked service types.
   */
  fastify.get(
    '/sla/dashboard',
    {
      schema: {
        tags: ['sla'],
        summary: 'SLA compliance dashboard',
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PERIOD_READ);
      const orgId = auth.organisationId;
      const now = new Date();

      // 1. BAS Lodgment SLA — ATO requires lodgment by due date
      const openBas = await fastify.prisma.basReturn.findMany({
        where: {
          organisationId: orgId,
          status: { in: ['DRAFT', 'LODGED'] },
        },
        select: {
          id: true,
          status: true,
          paymentDueDate: true,
          createdAt: true,
          lodgedAt: true,
        },
      });

      const basLodgment: SlaBucket = {
        serviceType: 'BAS_LODGMENT',
        total: openBas.length,
        compliant: 0,
        atRisk: 0,
        breached: 0,
      };

      for (const bas of openBas) {
        if (bas.status === 'LODGED') {
          basLodgment.compliant++;
        } else if (bas.paymentDueDate) {
          const daysRemaining = businessDaysBetween(now, new Date(bas.paymentDueDate));
          if (daysRemaining <= 0) basLodgment.breached++;
          else if (daysRemaining <= 5) basLodgment.atRisk++;
          else basLodgment.compliant++;
        } else {
          basLodgment.compliant++;
        }
      }

      // 2. Payment Obligations SLA — track overdue obligations
      const pendingObligations = await fastify.prisma.obligation.findMany({
        where: {
          organisationId: orgId,
          status: 'PENDING',
          deletedAt: null,
        },
        select: { id: true, dueDate: true },
      });

      const obligations: SlaBucket = {
        serviceType: 'PAYMENT_OBLIGATIONS',
        total: pendingObligations.length,
        compliant: 0,
        atRisk: 0,
        breached: 0,
      };

      for (const ob of pendingObligations) {
        const daysRemaining = businessDaysBetween(now, new Date(ob.dueDate));
        if (daysRemaining <= 0) obligations.breached++;
        else if (daysRemaining <= 5) obligations.atRisk++;
        else obligations.compliant++;
      }

      // 3. Connector Sync SLA — connectors should sync at least daily
      const connectors = await fastify.prisma.connectorIntegration.findMany({
        where: {
          organisationId: orgId,
          status: 'CONNECTED',
          isActive: true,
        },
        select: {
          id: true,
          connectorType: true,
          lastSyncAt: true,
          lastSyncError: true,
        },
      });

      const connectorSync: SlaBucket = {
        serviceType: 'CONNECTOR_SYNC',
        total: connectors.length,
        compliant: 0,
        atRisk: 0,
        breached: 0,
      };

      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

      for (const conn of connectors) {
        if (!conn.lastSyncAt) {
          connectorSync.breached++;
        } else if (conn.lastSyncAt < twoDaysAgo) {
          connectorSync.breached++;
        } else if (conn.lastSyncAt < oneDayAgo) {
          connectorSync.atRisk++;
        } else {
          connectorSync.compliant++;
        }
      }

      // 4. Refund Verification SLA — 14 business days from lodgment
      const refundVerifications = await fastify.prisma.basReturn.findMany({
        where: {
          organisationId: orgId,
          status: 'LODGED',
          totalPayableCents: { lt: 0 },
        },
        select: { id: true, lodgedAt: true },
      });

      const refundSla: SlaBucket = {
        serviceType: 'REFUND_VERIFICATION',
        total: refundVerifications.length,
        compliant: 0,
        atRisk: 0,
        breached: 0,
      };

      for (const rv of refundVerifications) {
        if (rv.lodgedAt) {
          const elapsed = businessDaysBetween(new Date(rv.lodgedAt), now);
          if (elapsed > 14) refundSla.breached++;
          else if (elapsed > 10) refundSla.atRisk++;
          else refundSla.compliant++;
        } else {
          refundSla.compliant++;
        }
      }

      const buckets = [basLodgment, obligations, connectorSync, refundSla];
      const overallCompliance =
        buckets.reduce((sum, b) => sum + b.compliant, 0) /
        Math.max(
          1,
          buckets.reduce((sum, b) => sum + b.total, 0),
        );

      return reply.send({
        generatedAt: now.toISOString(),
        overallCompliancePercent: Math.round(overallCompliance * 100),
        services: buckets,
      });
    },
  );

  /**
   * GET /sla/details
   *
   * Per-item breakdown of SLA status for a specific service type.
   */
  fastify.get(
    '/sla/details',
    {
      schema: {
        tags: ['sla'],
        summary: 'Detailed SLA status per item',
        querystring: {
          type: 'object',
          properties: {
            serviceType: {
              type: 'string',
              enum: [
                'BAS_LODGMENT',
                'PAYMENT_OBLIGATIONS',
                'CONNECTOR_SYNC',
                'REFUND_VERIFICATION',
              ],
            },
          },
          required: ['serviceType'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PERIOD_READ);
      const orgId = auth.organisationId;
      const { serviceType } = request.query as { serviceType: string };
      const now = new Date();

      if (serviceType === 'CONNECTOR_SYNC') {
        const connectors = await fastify.prisma.connectorIntegration.findMany({
          where: { organisationId: orgId, status: 'CONNECTED', isActive: true },
          select: { id: true, connectorType: true, lastSyncAt: true, lastSyncError: true },
        });
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

        return reply.send({
          serviceType,
          items: connectors.map((c) => ({
            id: c.id,
            label: c.connectorType,
            lastActivity: c.lastSyncAt?.toISOString() ?? null,
            status:
              !c.lastSyncAt || c.lastSyncAt < twoDaysAgo
                ? 'BREACHED'
                : c.lastSyncAt < oneDayAgo
                  ? 'AT_RISK'
                  : 'COMPLIANT',
            error: c.lastSyncError,
          })),
        });
      }

      if (serviceType === 'PAYMENT_OBLIGATIONS') {
        const obligations = await fastify.prisma.obligation.findMany({
          where: { organisationId: orgId, status: 'PENDING', deletedAt: null },
          select: { id: true, obligationType: true, dueDate: true, amountCents: true },
          orderBy: { dueDate: 'asc' },
        });

        return reply.send({
          serviceType,
          items: obligations.map((o) => {
            const daysRemaining = businessDaysBetween(now, new Date(o.dueDate));
            return {
              id: o.id,
              label: o.obligationType,
              dueDate: o.dueDate.toISOString().slice(0, 10),
              amountCents: o.amountCents,
              daysRemaining,
              status:
                daysRemaining <= 0 ? 'BREACHED' : daysRemaining <= 5 ? 'AT_RISK' : 'COMPLIANT',
            };
          }),
        });
      }

      return reply.send({ serviceType, items: [] });
    },
  );
}
