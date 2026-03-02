// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Billing Service
 *
 * Manages plans, subscriptions, invoices, and usage tracking.
 * Currently operates in mock/demo mode — no real Stripe integration.
 * Stripe can be plugged in later by replacing the mock operations.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';

/** Default plan definitions for seeding */
const DEFAULT_PLANS = [
  {
    name: 'Free',
    slug: 'free',
    description: 'Get started with basic compliance tracking for a single entity.',
    monthlyCents: 0,
    annualCents: 0,
    maxUsers: 2,
    maxClients: 1,
    features: {
      aiFeatures: false,
      payTo: false,
      evidencePacks: false,
      prioritySupport: false,
      apiAccess: false,
      customBranding: false,
    },
    displayOrder: 0,
  },
  {
    name: 'Starter',
    slug: 'starter',
    description: 'For small businesses managing their own tax compliance.',
    monthlyCents: 4900,
    annualCents: 49000,
    maxUsers: 5,
    maxClients: 5,
    features: {
      aiFeatures: false,
      payTo: true,
      evidencePacks: true,
      prioritySupport: false,
      apiAccess: false,
      customBranding: false,
    },
    displayOrder: 1,
  },
  {
    name: 'Professional',
    slug: 'professional',
    description: 'For growing practices with AI-powered compliance insights.',
    monthlyCents: 9900,
    annualCents: 99000,
    maxUsers: 25,
    maxClients: 100,
    features: {
      aiFeatures: true,
      payTo: true,
      evidencePacks: true,
      prioritySupport: false,
      apiAccess: false,
      customBranding: false,
    },
    displayOrder: 2,
  },
  {
    name: 'Enterprise',
    slug: 'enterprise',
    description: 'Unlimited access with dedicated support for large firms.',
    monthlyCents: 24900,
    annualCents: 249000,
    maxUsers: 9999,
    maxClients: 9999,
    features: {
      aiFeatures: true,
      payTo: true,
      evidencePacks: true,
      prioritySupport: true,
      apiAccess: true,
      customBranding: true,
    },
    displayOrder: 3,
  },
];

export class BillingService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Get all active plans ordered by displayOrder
   */
  async getPlans() {
    return this.prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
    });
  }

  /**
   * Get or create a subscription for an organisation.
   * If none exists, creates a trial subscription on the Professional plan (30 days).
   */
  async getOrCreateSubscription(orgId: string) {
    // Look for existing subscription
    const existing = await this.prisma.subscription.findFirst({
      where: { organisationId: orgId },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });

    if (existing) {
      return existing;
    }

    // Auto-create trial on Professional plan
    const profPlan = await this.prisma.plan.findFirst({
      where: { slug: 'professional', isActive: true },
    });

    if (!profPlan) {
      throw new Error('Professional plan not found. Run seed-plans first.');
    }

    const now = new Date();
    const trialEnd = new Date(now);
    trialEnd.setDate(trialEnd.getDate() + 30);

    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    const sub = await this.prisma.subscription.create({
      data: {
        organisationId: orgId,
        planId: profPlan.id,
        status: 'TRIALING',
        billingCycle: 'MONTHLY',
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        trialEndsAt: trialEnd,
      },
      include: { plan: true },
    });

    return sub;
  }

  /**
   * Change the plan for an organisation's subscription
   */
  async changePlan(orgId: string, planSlug: string, billingCycle?: 'MONTHLY' | 'ANNUAL') {
    const plan = await this.prisma.plan.findFirst({
      where: { slug: planSlug, isActive: true },
    });

    if (!plan) {
      throw new Error(`Plan "${planSlug}" not found`);
    }

    const sub = await this.prisma.subscription.findFirst({
      where: { organisationId: orgId },
      orderBy: { createdAt: 'desc' },
    });

    if (!sub) {
      throw new Error('No subscription found for this organisation');
    }

    const now = new Date();
    const periodEnd = new Date(now);
    if (billingCycle === 'ANNUAL') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const updated = await this.prisma.subscription.update({
      where: { id: sub.id },
      data: {
        planId: plan.id,
        status:
          sub.status === 'CANCELLED' ? 'ACTIVE' : sub.status === 'TRIALING' ? 'ACTIVE' : sub.status,
        billingCycle: billingCycle || sub.billingCycle,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelledAt: null,
      },
      include: { plan: true },
    });

    return updated;
  }

  /**
   * Cancel an organisation's subscription
   */
  async cancelSubscription(orgId: string) {
    const sub = await this.prisma.subscription.findFirst({
      where: { organisationId: orgId },
      orderBy: { createdAt: 'desc' },
    });

    if (!sub) {
      throw new Error('No subscription found for this organisation');
    }

    if (sub.status === 'CANCELLED') {
      throw new Error('Subscription is already cancelled');
    }

    const updated = await this.prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
      include: { plan: true },
    });

    return updated;
  }

  /**
   * Reactivate a cancelled subscription
   */
  async reactivateSubscription(orgId: string) {
    const sub = await this.prisma.subscription.findFirst({
      where: { organisationId: orgId },
      orderBy: { createdAt: 'desc' },
    });

    if (!sub) {
      throw new Error('No subscription found for this organisation');
    }

    if (sub.status !== 'CANCELLED') {
      throw new Error('Subscription is not cancelled');
    }

    const now = new Date();
    const periodEnd = new Date(now);
    if (sub.billingCycle === 'ANNUAL') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const updated = await this.prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status: 'ACTIVE',
        cancelledAt: null,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
      include: { plan: true },
    });

    return updated;
  }

  /**
   * Get invoices for an organisation
   */
  async getInvoices(orgId: string) {
    return this.prisma.billingInvoice.findMany({
      where: { organisationId: orgId },
      orderBy: { issuedAt: 'desc' },
    });
  }

  /**
   * Get usage stats for an organisation
   */
  async getUsage(orgId: string) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [userCount, clientCount, periodsThisMonth, basLodgments, evidencePackCount] =
      await Promise.all([
        this.prisma.user.count({
          where: { organisationId: orgId },
        }),
        this.prisma.agentClientAccess.count({
          where: {
            agentOrganisationId: orgId,
            revokedAt: null,
          },
        }),
        this.prisma.period.count({
          where: {
            organisationId: orgId,
            createdAt: { gte: monthStart },
          },
        }),
        this.prisma.basReturn.count({
          where: {
            organisationId: orgId,
            status: { in: ['LODGED', 'PAID'] },
            lodgedAt: { gte: monthStart },
          },
        }),
        this.prisma.evidencePack.count({
          where: { organisationId: orgId },
        }),
      ]);

    // Rough storage estimate: 50KB per evidence pack + 1KB per ledger entry
    const ledgerCount = await this.prisma.ledgerEntry.count({
      where: { organisationId: orgId },
    });
    const storageEstimateBytes = evidencePackCount * 51200 + ledgerCount * 1024;

    return {
      users: userCount,
      clients: clientCount,
      periodsThisMonth,
      basLodgmentsThisMonth: basLodgments,
      evidencePacksGenerated: evidencePackCount,
      storageEstimateBytes,
    };
  }

  /**
   * Seed default plans if they don't already exist
   */
  async seedPlans() {
    let created = 0;
    for (const planData of DEFAULT_PLANS) {
      const existing = await this.prisma.plan.findFirst({
        where: { slug: planData.slug },
      });
      if (!existing) {
        await this.prisma.plan.create({ data: planData });
        created++;
      }
    }
    return { seeded: created, total: DEFAULT_PLANS.length };
  }
}
