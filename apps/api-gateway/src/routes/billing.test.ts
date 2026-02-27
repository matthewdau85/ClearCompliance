import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { billingRoutes } from './billing.js';

const mockGetPlans = vi.fn();
const mockGetOrCreateSubscription = vi.fn();
const mockGetUsage = vi.fn();
const mockChangePlan = vi.fn();
const mockCancelSubscription = vi.fn();
const mockReactivateSubscription = vi.fn();
const mockGetInvoices = vi.fn();
const mockSeedPlans = vi.fn();

vi.mock('../services/billingService.js', () => ({
  BillingService: vi.fn().mockImplementation(() => ({
    getPlans: mockGetPlans,
    getOrCreateSubscription: mockGetOrCreateSubscription,
    getUsage: mockGetUsage,
    changePlan: mockChangePlan,
    cancelSubscription: mockCancelSubscription,
    reactivateSubscription: mockReactivateSubscription,
    getInvoices: mockGetInvoices,
    seedPlans: mockSeedPlans,
  })),
}));

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(() => ({
    emitAuditEvent: vi.fn().mockResolvedValue(undefined),
  })),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: {
      organisationId: string;
      userId: string;
      role: string;
    };
  }
}

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';

function makePlan(overrides: Record<string, unknown> = {}) {
  return {
    id: 'plan-1',
    name: 'Professional',
    slug: 'professional',
    monthlyCents: 9900,
    annualCents: 99000,
    maxUsers: 10,
    maxClients: 50,
    features: {
      aiFeatures: true,
      payTo: true,
      evidencePacks: true,
      prioritySupport: false,
      apiAccess: false,
      customBranding: false,
    },
    ...overrides,
  };
}

function makeSubscription(overrides: Record<string, unknown> = {}) {
  const plan = makePlan();
  return {
    id: 'sub-1',
    organisationId: ORG_ID,
    status: 'ACTIVE',
    billingCycle: 'MONTHLY',
    currentPeriodStart: new Date('2026-01-01'),
    currentPeriodEnd: new Date('2026-02-01'),
    trialEndsAt: null,
    cancelledAt: null,
    plan,
    ...overrides,
  };
}

function createApp(role = 'OWNER'): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: ORG_ID,
      userId: USER_ID,
      role,
    };
  });
  app.register(billingRoutes);
  return app;
}

describe('Billing Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  // =========================================================================
  // GET /billing/plans
  // =========================================================================

  describe('GET /billing/plans', () => {
    it('returns list of active plans', async () => {
      const plans = [
        makePlan(),
        makePlan({ id: 'plan-2', name: 'Enterprise', slug: 'enterprise' }),
      ];
      mockGetPlans.mockResolvedValue(plans);

      const res = await app.inject({ method: 'GET', url: '/billing/plans' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.plans).toHaveLength(2);
    });

    it('returns empty list when no plans', async () => {
      mockGetPlans.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/billing/plans' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).plans).toEqual([]);
    });
  });

  // =========================================================================
  // GET /billing/subscription
  // =========================================================================

  describe('GET /billing/subscription', () => {
    it('returns subscription with plan details and usage', async () => {
      mockGetOrCreateSubscription.mockResolvedValue(makeSubscription());
      mockGetUsage.mockResolvedValue({ currentUsers: 3, currentClients: 10 });

      const res = await app.inject({ method: 'GET', url: '/billing/subscription' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.subscription.plan).toBe('Professional');
      expect(body.subscription.status).toBe('ACTIVE');
      expect(body.subscription.usage).toBeDefined();
      expect(body.subscription.features.aiFeatures).toBe(true);
      expect(body.subscription.pricing.monthlyAud).toBe(99);
    });

    it('includes trial days remaining for TRIALING subscription', async () => {
      const trialEndsAt = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
      mockGetOrCreateSubscription.mockResolvedValue(
        makeSubscription({ status: 'TRIALING', trialEndsAt }),
      );
      mockGetUsage.mockResolvedValue({ currentUsers: 1, currentClients: 0 });

      const res = await app.inject({ method: 'GET', url: '/billing/subscription' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.subscription.status).toBe('TRIALING');
      expect(body.subscription.trialDaysRemaining).toBeGreaterThan(0);
    });

    it('trialDaysRemaining is null for non-trial subscription', async () => {
      mockGetOrCreateSubscription.mockResolvedValue(makeSubscription());
      mockGetUsage.mockResolvedValue({});

      const res = await app.inject({ method: 'GET', url: '/billing/subscription' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).subscription.trialDaysRemaining).toBeNull();
    });
  });

  // =========================================================================
  // POST /billing/subscription
  // =========================================================================

  describe('POST /billing/subscription', () => {
    it('starts a new subscription', async () => {
      const sub = makeSubscription();
      mockChangePlan.mockResolvedValue(sub);

      const res = await app.inject({
        method: 'POST',
        url: '/billing/subscription',
        payload: { planSlug: 'professional', billingCycle: 'MONTHLY' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).subscription).toBeDefined();
    });

    it('rejects missing planSlug', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/billing/subscription',
        payload: {},
      });
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });
  });

  // =========================================================================
  // PATCH /billing/subscription
  // =========================================================================

  describe('PATCH /billing/subscription', () => {
    it('changes plan slug', async () => {
      mockGetOrCreateSubscription.mockResolvedValue(makeSubscription());
      const updatedSub = makeSubscription({
        plan: makePlan({ slug: 'enterprise', name: 'Enterprise' }),
      });
      mockChangePlan.mockResolvedValue(updatedSub);

      const res = await app.inject({
        method: 'PATCH',
        url: '/billing/subscription',
        payload: { planSlug: 'enterprise' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).subscription).toBeDefined();
    });

    it('changes billing cycle', async () => {
      mockGetOrCreateSubscription.mockResolvedValue(makeSubscription());
      const updatedSub = makeSubscription({ billingCycle: 'ANNUAL' });
      mockChangePlan.mockResolvedValue(updatedSub);

      const res = await app.inject({
        method: 'PATCH',
        url: '/billing/subscription',
        payload: { billingCycle: 'ANNUAL' },
      });
      expect(res.statusCode).toBe(200);
    });
  });

  // =========================================================================
  // DELETE /billing/subscription
  // =========================================================================

  describe('DELETE /billing/subscription', () => {
    it('cancels subscription', async () => {
      const cancelledSub = makeSubscription({
        status: 'CANCELLED',
        cancelledAt: new Date(),
      });
      mockCancelSubscription.mockResolvedValue(cancelledSub);

      const res = await app.inject({ method: 'DELETE', url: '/billing/subscription' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).subscription).toBeDefined();
    });
  });

  // =========================================================================
  // POST /billing/subscription/reactivate
  // =========================================================================

  describe('POST /billing/subscription/reactivate', () => {
    it('reactivates a cancelled subscription', async () => {
      const reactivatedSub = makeSubscription({ status: 'ACTIVE' });
      mockReactivateSubscription.mockResolvedValue(reactivatedSub);

      const res = await app.inject({
        method: 'POST',
        url: '/billing/subscription/reactivate',
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).subscription).toBeDefined();
    });
  });

  // =========================================================================
  // GET /billing/invoices
  // =========================================================================

  describe('GET /billing/invoices', () => {
    it('returns list of invoices', async () => {
      const invoices = [
        { id: 'inv-1', amountCents: 9900, status: 'PAID', createdAt: '2026-01-01' },
        { id: 'inv-2', amountCents: 9900, status: 'PAID', createdAt: '2026-02-01' },
      ];
      mockGetInvoices.mockResolvedValue(invoices);

      const res = await app.inject({ method: 'GET', url: '/billing/invoices' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).invoices).toHaveLength(2);
    });

    it('returns empty list when no invoices', async () => {
      mockGetInvoices.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/billing/invoices' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).invoices).toEqual([]);
    });
  });

  // =========================================================================
  // POST /billing/seed-plans
  // =========================================================================

  describe('POST /billing/seed-plans', () => {
    it('seeds default plans', async () => {
      mockSeedPlans.mockResolvedValue({ seeded: 4, total: 4 });

      const res = await app.inject({ method: 'POST', url: '/billing/seed-plans' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.seeded).toBe(4);
      expect(body.total).toBe(4);
    });

    it('returns 0 seeded when plans already exist', async () => {
      mockSeedPlans.mockResolvedValue({ seeded: 0, total: 4 });

      const res = await app.inject({ method: 'POST', url: '/billing/seed-plans' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).seeded).toBe(0);
    });
  });

  // =========================================================================
  // Auth requirements
  // =========================================================================

  describe('Auth requirements', () => {
    it('MEMBER cannot access subscription (requires ORG_SETTINGS_MANAGE)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/billing/subscription' });
      expect(res.statusCode).toBe(403);
    });

    it('OWNER can access billing', async () => {
      mockGetOrCreateSubscription.mockResolvedValue(makeSubscription());
      mockGetUsage.mockResolvedValue({});
      const ownerApp = createApp('OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({ method: 'GET', url: '/billing/subscription' });
      expect(res.statusCode).toBe(200);
    });

    it('plans endpoint is accessible without specific role checks', async () => {
      mockGetPlans.mockResolvedValue([]);

      // Plans endpoint has no requireRole call — it's public.
      // Even MEMBER should be able to list plans.
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/billing/plans' });
      expect(res.statusCode).toBe(200);
    });
  });
});
