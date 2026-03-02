// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Billing Routes
 *
 * Plan management, subscription lifecycle, invoice history, and usage tracking.
 * Currently backed by Prisma (mock mode) — Stripe integration can be plugged in later.
 *
 * GET    /billing/plans                 — List all active plans (public)
 * GET    /billing/subscription          — Get org's subscription + plan + usage
 * POST   /billing/subscription          — Start subscription (body: { planSlug, billingCycle })
 * PATCH  /billing/subscription          — Change plan or billing cycle
 * DELETE /billing/subscription          — Cancel subscription
 * POST   /billing/subscription/reactivate — Reactivate cancelled subscription
 * GET    /billing/invoices              — List org's invoices
 * POST   /billing/seed-plans            — Seed default plans (admin)
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { BillingService } from '../services/billingService.js';
import { AuditLogService } from '../services/auditLogService.js';

const CreateSubscriptionSchema = z.object({
  planSlug: z.string().min(1),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL']).optional(),
});

const UpdateSubscriptionSchema = z.object({
  planSlug: z.string().min(1).optional(),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL']).optional(),
});

export async function billingRoutes(fastify: FastifyInstance) {
  const billing = new BillingService(fastify.prisma);
  const auditLog = new AuditLogService(fastify.prisma);

  /**
   * GET /billing/plans
   *
   * List all active plans. Public endpoint (no auth required for pricing pages).
   */
  fastify.get(
    '/billing/plans',
    {
      schema: {
        tags: ['billing'],
        summary: 'List all active plans',
        description: 'Returns all active billing plans ordered by display order.',
      },
    },
    async () => {
      const plans = await billing.getPlans();
      return { plans };
    },
  );

  /**
   * GET /billing/subscription
   *
   * Returns the org's current subscription with plan details and usage stats.
   * If no subscription exists, auto-creates a 30-day trial on Professional.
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

      const sub = await billing.getOrCreateSubscription(auth.organisationId);
      const usage = await billing.getUsage(auth.organisationId);

      const plan = sub.plan;
      const features = plan.features as Record<string, unknown>;

      // Calculate trial days remaining
      let trialDaysRemaining: number | null = null;
      if (sub.status === 'TRIALING' && sub.trialEndsAt) {
        const now = new Date();
        const diff = sub.trialEndsAt.getTime() - now.getTime();
        trialDaysRemaining = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
      }

      return {
        subscription: {
          id: sub.id,
          plan: plan.name,
          planSlug: plan.slug,
          status: sub.status,
          billingCycle: sub.billingCycle,
          currentPeriodStart: sub.currentPeriodStart.toISOString(),
          currentPeriodEnd: sub.currentPeriodEnd.toISOString(),
          trialEndsAt: sub.trialEndsAt?.toISOString() ?? null,
          trialDaysRemaining,
          cancelledAt: sub.cancelledAt?.toISOString() ?? null,
          features: {
            maxUsers: plan.maxUsers,
            maxClients: plan.maxClients,
            aiFeatures: features.aiFeatures ?? false,
            payToEnabled: features.payTo ?? false,
            evidencePacks: features.evidencePacks ?? false,
            prioritySupport: features.prioritySupport ?? false,
            apiAccess: features.apiAccess ?? false,
            customBranding: features.customBranding ?? false,
          },
          usage,
          pricing: {
            monthlyAud: plan.monthlyCents / 100,
            annualAud: plan.annualCents / 100,
          },
        },
      };
    },
  );

  /**
   * POST /billing/subscription
   *
   * Create/start a new subscription.
   * RBAC: OWNER or ADMIN (ORG_SETTINGS_MANAGE)
   */
  fastify.post(
    '/billing/subscription',
    {
      schema: {
        tags: ['billing'],
        summary: 'Start subscription',
        description: 'Create or start a subscription for the organisation.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const body = CreateSubscriptionSchema.parse(request.body);

      const sub = await billing.changePlan(auth.organisationId, body.planSlug, body.billingCycle);

      await auditLog.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Subscription',
        entityId: sub.id,
        action: 'CREATE',
        actorUserId: auth.userId,
        metadata: { planSlug: body.planSlug, billingCycle: body.billingCycle },
      });

      return { subscription: sub };
    },
  );

  /**
   * PATCH /billing/subscription
   *
   * Change plan or billing cycle.
   * RBAC: OWNER or ADMIN (ORG_SETTINGS_MANAGE)
   */
  fastify.patch(
    '/billing/subscription',
    {
      schema: {
        tags: ['billing'],
        summary: 'Change plan or billing cycle',
        description: 'Update the subscription plan or billing cycle.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const body = UpdateSubscriptionSchema.parse(request.body);

      // Get current subscription first for audit diff
      const currentSub = await billing.getOrCreateSubscription(auth.organisationId);

      const sub = await billing.changePlan(
        auth.organisationId,
        body.planSlug || currentSub.plan.slug,
        body.billingCycle,
      );

      await auditLog.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Subscription',
        entityId: sub.id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        changes: {
          ...(body.planSlug ? { planSlug: { old: currentSub.plan.slug, new: body.planSlug } } : {}),
          ...(body.billingCycle
            ? { billingCycle: { old: currentSub.billingCycle, new: body.billingCycle } }
            : {}),
        },
      });

      return { subscription: sub };
    },
  );

  /**
   * DELETE /billing/subscription
   *
   * Cancel subscription.
   * RBAC: OWNER or ADMIN (ORG_SETTINGS_MANAGE)
   */
  fastify.delete(
    '/billing/subscription',
    {
      schema: {
        tags: ['billing'],
        summary: 'Cancel subscription',
        description: 'Cancel the current subscription.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);

      const sub = await billing.cancelSubscription(auth.organisationId);

      await auditLog.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Subscription',
        entityId: sub.id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        changes: { status: { old: 'ACTIVE', new: 'CANCELLED' } },
        metadata: { action: 'cancel' },
      });

      return { subscription: sub };
    },
  );

  /**
   * POST /billing/subscription/reactivate
   *
   * Reactivate a cancelled subscription.
   * RBAC: OWNER or ADMIN (ORG_SETTINGS_MANAGE)
   */
  fastify.post(
    '/billing/subscription/reactivate',
    {
      schema: {
        tags: ['billing'],
        summary: 'Reactivate subscription',
        description: 'Reactivate a cancelled subscription.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);

      const sub = await billing.reactivateSubscription(auth.organisationId);

      await auditLog.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Subscription',
        entityId: sub.id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        changes: { status: { old: 'CANCELLED', new: 'ACTIVE' } },
        metadata: { action: 'reactivate' },
      });

      return { subscription: sub };
    },
  );

  /**
   * GET /billing/invoices
   *
   * List org's invoices.
   * RBAC: OWNER or ADMIN (ORG_SETTINGS_MANAGE)
   */
  fastify.get(
    '/billing/invoices',
    {
      schema: {
        tags: ['billing'],
        summary: 'List billing invoices',
        description: 'Returns invoice history for the organisation.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);

      const invoices = await billing.getInvoices(auth.organisationId);
      return { invoices };
    },
  );

  /**
   * POST /billing/seed-plans
   *
   * Seed default plans. Admin only, for initial setup.
   * RBAC: OWNER or ADMIN (ORG_SETTINGS_MANAGE)
   */
  fastify.post(
    '/billing/seed-plans',
    {
      schema: {
        tags: ['billing'],
        summary: 'Seed default plans',
        description: 'Creates the 4 default plans if they do not exist.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);

      const result = await billing.seedPlans();

      if (result.seeded > 0) {
        await auditLog.emitAuditEvent({
          organisationId: auth.organisationId,
          entityType: 'Plan',
          entityId: 'seed',
          action: 'CREATE',
          actorUserId: auth.userId,
          metadata: { seeded: result.seeded, total: result.total },
        });
      }

      return result;
    },
  );
}
