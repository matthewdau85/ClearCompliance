/**
 * Billing Routes
 *
 * Mock billing/subscription endpoints for the billing page.
 * Returns static demo data — no Stripe integration.
 *
 * GET /billing/subscription — Get mock subscription details
 * GET /billing/invoices     — Get mock invoice history
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';

export async function billingRoutes(fastify: FastifyInstance) {
  /**
   * GET /billing/subscription
   *
   * Returns mock subscription data including plan, features, usage, and pricing.
   * RBAC: OWNER or ADMIN (ORG_SETTINGS_MANAGE)
   */
  fastify.get(
    '/billing/subscription',
    {
      schema: {
        tags: ['billing'],
        summary: 'Get subscription details',
        description: 'Returns the current subscription plan, features, usage metrics, and pricing.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);

      // Count actual users and clients for usage metrics
      const [userCount, clientCount, periodsThisMonth, basThisMonth] = await Promise.all([
        fastify.prisma.user.count({
          where: { organisationId: auth.organisationId },
        }),
        fastify.prisma.agentClientAccess.count({
          where: {
            agentOrganisationId: auth.organisationId,
            revokedAt: null,
          },
        }),
        fastify.prisma.period.count({
          where: {
            organisationId: auth.organisationId,
            createdAt: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        }),
        fastify.prisma.basReturn.count({
          where: {
            organisationId: auth.organisationId,
            status: { in: ['LODGED', 'PAID'] },
            lodgedAt: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        }),
      ]);

      return {
        subscription: {
          plan: 'Professional',
          status: 'active',
          currentPeriodStart: '2026-01-01',
          currentPeriodEnd: '2026-12-31',
          features: {
            maxUsers: 25,
            maxClients: 100,
            aiFeatures: true,
            payToEnabled: true,
            evidencePacks: true,
            prioritySupport: false,
          },
          usage: {
            users: userCount,
            clients: clientCount,
            periodsThisMonth,
            basLodgementsThisMonth: basThisMonth,
          },
          pricing: {
            monthlyAud: 99,
            annualAud: 990,
          },
        },
      };
    },
  );

  /**
   * GET /billing/invoices
   *
   * Returns mock invoice history (3 most recent months).
   * RBAC: OWNER or ADMIN (ORG_SETTINGS_MANAGE)
   */
  fastify.get(
    '/billing/invoices',
    {
      schema: {
        tags: ['billing'],
        summary: 'List billing invoices',
        description: 'Returns mock invoice history for the organisation.',
      },
    },
    async (request) => {
      requireRole(request, Action.ORG_SETTINGS_MANAGE);

      const now = new Date();

      return {
        invoices: [
          {
            id: 'inv_2026_02',
            date: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0],
            amountCents: 9900,
            status: 'PAID',
            description: 'Professional Plan - Monthly',
          },
          {
            id: 'inv_2026_01',
            date: new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString().split('T')[0],
            amountCents: 9900,
            status: 'PAID',
            description: 'Professional Plan - Monthly',
          },
          {
            id: 'inv_2025_12',
            date: new Date(now.getFullYear(), now.getMonth() - 3, 1).toISOString().split('T')[0],
            amountCents: 9900,
            status: 'PAID',
            description: 'Professional Plan - Monthly',
          },
        ],
      };
    },
  );
}
