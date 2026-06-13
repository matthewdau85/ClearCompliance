// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Stripe Webhook Handler
 *
 * Receives checkout.session.completed events from Stripe Payment Links.
 * On successful payment, provisions ClearLearn course access for the buyer.
 *
 * POST /webhooks/stripe   — Stripe posts signed events here (no auth)
 *
 * ─── SETUP CHECKLIST ────────────────────────────────────────────────────────
 * 1. Add env vars to .env / Vercel project:
 *      STRIPE_SECRET_KEY=sk_live_...
 *      STRIPE_WEBHOOK_SECRET=whsec_...
 *      STRIPE_CORE_PRICE_ID=price_...   (from Stripe Dashboard after creating products)
 *      STRIPE_PRO_PRICE_ID=price_...
 * 2. In Stripe Dashboard → Webhooks → Add endpoint:
 *      URL:    https://your-api.vercel.app/webhooks/stripe
 *      Events: checkout.session.completed, checkout.session.expired
 * 3. Run: pnpm add stripe  (in apps/api-gateway)
 * 4. Run a migration if you need the courseTier column:
 *      pnpm prisma migrate dev --name add_course_tier
 *
 * ─── RAW BODY NOTE ──────────────────────────────────────────────────────────
 * Stripe HMAC is computed on exact raw request bytes. This implementation
 * re-serialises parsed JSON as a fallback (same pattern as /sbr/callback).
 * For strict production verification, add a content-type parser in server.ts:
 *
 *   fastify.addContentTypeParser('application/json', { parseAs: 'buffer' },
 *     (req, body, done) => done(null, body));
 *
 * Then pass the Buffer directly to stripe.webhooks.constructEvent().
 * ────────────────────────────────────────────────────────────────────────────
 */

import type { FastifyInstance } from 'fastify';
import Stripe from 'stripe';
import { createHash } from 'node:crypto';
import { AuditLogService } from '../services/auditLogService.js';

// ─── Product → plan slug mapping ─────────────────────────────────────────────
//
// Match against the plan slugs seeded by BillingService.seedPlans().
// Default seeded slugs are: 'starter', 'professional', 'business', 'enterprise'.
// Map Core → 'starter' (lowest paid tier), Pro → 'professional'.
// Adjust if you add dedicated ClearLearn plan slugs.

const TIER_TO_PLAN_SLUG: Record<string, string> = {
  core: 'starter',
  pro: 'professional',
};

type CourseTier = 'core' | 'pro';

function getTierFromPriceId(priceId: string): CourseTier | null {
  const { STRIPE_CORE_PRICE_ID, STRIPE_PRO_PRICE_ID } = process.env;
  if (STRIPE_CORE_PRICE_ID && priceId === STRIPE_CORE_PRICE_ID) return 'core';
  if (STRIPE_PRO_PRICE_ID && priceId === STRIPE_PRO_PRICE_ID) return 'pro';
  return null;
}

// ─── Route plugin ─────────────────────────────────────────────────────────────

export async function stripeWebhookRoutes(fastify: FastifyInstance) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripeKey = process.env.STRIPE_SECRET_KEY;

  if (!stripeKey) {
    fastify.log.warn('[stripe-webhook] STRIPE_SECRET_KEY not set — webhook handler disabled');
    return;
  }

  // No explicit apiVersion: pin to the SDK's bundled version so the typed API
  // surface always matches the installed `stripe` package (avoids version-literal drift).
  const stripe = new Stripe(stripeKey);

  /**
   * POST /webhooks/stripe
   *
   * Public endpoint — no JWT auth. Security via Stripe-Signature HMAC.
   * Returns 200 immediately; heavy provisioning is synchronous but fast.
   */
  fastify.post(
    '/webhooks/stripe',
    {
      schema: {
        tags: ['webhooks'],
        summary: 'Stripe webhook receiver',
        description: 'Receives Stripe events and provisions ClearLearn course access on purchase.',
      },
    },
    async (request, reply) => {
      // ── 1. Verify Stripe signature ────────────────────────────────────────
      const signature = request.headers['stripe-signature'] as string | undefined;

      if (webhookSecret && signature) {
        const rawBody: string | Buffer = (request as any).rawBody ?? JSON.stringify(request.body);
        try {
          stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Signature verification failed';
          fastify.log.warn(`[stripe-webhook] Signature rejected: ${msg}`);
          return reply.status(400).send({ error: 'Invalid signature' });
        }
      } else if (process.env.NODE_ENV === 'production') {
        fastify.log.error('[stripe-webhook] Missing signature or webhook secret in production');
        return reply.status(400).send({ error: 'Signature required in production' });
      } else {
        fastify.log.warn('[stripe-webhook] Skipping signature check (dev / no secret configured)');
      }

      // ── 2. Route event ────────────────────────────────────────────────────
      const event = request.body as Stripe.Event;
      fastify.log.info(`[stripe-webhook] Event: ${event.type} (${event.id})`);

      try {
        switch (event.type) {
          case 'checkout.session.completed': {
            const session = event.data.object as Stripe.Checkout.Session;
            await handleCheckoutCompleted(fastify, stripe, session);
            break;
          }
          case 'checkout.session.expired': {
            const session = event.data.object as Stripe.Checkout.Session;
            fastify.log.info(
              `[stripe-webhook] Checkout expired for ${session.customer_email ?? 'unknown'}`,
            );
            break;
          }
          default:
            fastify.log.debug(`[stripe-webhook] Unhandled event type: ${event.type}`);
        }
      } catch (err) {
        // Log error but return 200 — Stripe retries on 5xx, risking duplicate provisioning.
        fastify.log.error(`[stripe-webhook] Handler error for ${event.type}: ${String(err)}`);
      }

      return reply.status(200).send({ received: true });
    },
  );
}

// ─── checkout.session.completed ───────────────────────────────────────────────

async function handleCheckoutCompleted(
  fastify: FastifyInstance,
  stripe: Stripe,
  session: Stripe.Checkout.Session,
) {
  const prisma = fastify.prisma;
  const email = (session.customer_email ?? session.customer_details?.email ?? '').toLowerCase();

  if (!email) {
    fastify.log.error(
      `[stripe-webhook] No email on session ${session.id} — cannot provision access`,
    );
    return;
  }

  // ── Idempotency: skip if this checkout session was already provisioned ────────
  // Stripe may redeliver checkout.session.completed; provisioning must run exactly once.
  const existingForSession = await prisma.subscription.findFirst({
    where: { stripeSubId: session.id },
  });
  if (existingForSession) {
    fastify.log.info(
      `[stripe-webhook] Session ${session.id} already provisioned — skipping (idempotent)`,
    );
    return;
  }

  // ── Determine course tier ───────────────────────────────────────────────────
  let tier: CourseTier = 'core'; // safe default

  try {
    const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 5 });
    for (const item of lineItems.data) {
      const priceId = item.price?.id;
      if (priceId) {
        const detected = getTierFromPriceId(priceId);
        if (detected) {
          tier = detected;
          break;
        }
      }
    }
  } catch (err) {
    fastify.log.warn(`[stripe-webhook] Could not list line items: ${String(err)}`);
  }

  // Also check Payment Link metadata as a fallback (set when creating the link).
  if (session.metadata?.tier === 'pro') tier = 'pro';

  fastify.log.info(`[stripe-webhook] Provisioning tier=${tier} for ${email}`);

  const stripeCustomerId = session.customer as string | null;

  // ── Find or create user ─────────────────────────────────────────────────────
  // Users belong to exactly one organisation via User.organisationId (+ role).
  let user = await prisma.user.findFirst({
    where: { email },
  });

  let orgId: string;

  if (!user) {
    // New user — create org + owner user in one transaction.
    const tempPasswordHash = createHash('sha256')
      .update(`${email}:${session.id}:${Date.now()}`)
      .digest('hex');

    const created = await prisma.$transaction(async (tx) => {
      const org = await tx.organisation.create({
        data: {
          name: `${email.split('@')[0]}'s ClearCompliance`,
          learnModuleEnabled: true,
        },
      });
      const u = await tx.user.create({
        data: {
          email,
          name: session.customer_details?.name ?? email.split('@')[0],
          passwordHash: tempPasswordHash,
          organisationId: org.id,
          role: 'OWNER',
        },
      });
      return { org, user: u };
    });

    user = created.user;
    orgId = created.org.id;
    fastify.log.info(`[stripe-webhook] Created user ${user.id} and org ${orgId}`);
  } else {
    // Existing user — they already belong to an organisation.
    orgId = user.organisationId;
    const existingOrg = await prisma.organisation.findUnique({ where: { id: orgId } });
    if (existingOrg && !existingOrg.learnModuleEnabled) {
      await prisma.organisation.update({
        where: { id: orgId },
        data: { learnModuleEnabled: true },
      });
    }
    fastify.log.info(`[stripe-webhook] Using existing user ${user.id}, org ${orgId}`);
  }

  // ── Create / upgrade subscription ──────────────────────────────────────────
  const planSlug = TIER_TO_PLAN_SLUG[tier] ?? 'starter';
  const plan = await prisma.plan.findFirst({
    where: { slug: planSlug, isActive: true },
  });

  if (plan) {
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setFullYear(periodEnd.getFullYear() + 1); // 1-year access for one-time purchase

    const existingSub = await prisma.subscription.findFirst({
      where: { organisationId: orgId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });

    if (existingSub) {
      // Upgrade if purchasing a higher tier (only upgrade, never downgrade).
      const shouldUpgrade = tier === 'pro' && existingSub.plan?.slug !== 'professional';

      await prisma.subscription.update({
        where: { id: existingSub.id },
        data: {
          planId: shouldUpgrade ? plan.id : existingSub.planId,
          status: 'ACTIVE',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          cancelledAt: null,
          stripeCustomerId: stripeCustomerId ?? existingSub.stripeCustomerId,
          stripeSubId: session.id, // store session ID as reference
        },
      });
    } else {
      await prisma.subscription.create({
        data: {
          organisationId: orgId,
          planId: plan.id,
          status: 'ACTIVE',
          billingCycle: 'ANNUAL', // One-time purchase = annual period
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          stripeCustomerId,
          stripeSubId: session.id,
        },
      });
    }

    fastify.log.info(`[stripe-webhook] Subscription set to ${planSlug} (ACTIVE) for org ${orgId}`);
  } else {
    fastify.log.warn(
      `[stripe-webhook] Plan slug '${planSlug}' not found — learnModule enabled but no subscription created. Run BillingService.seedPlans() first.`,
    );
  }

  // ── Audit record ───────────────────────────────────────────────────────────
  try {
    const auditService = new AuditLogService(prisma);
    await auditService.emitAuditEvent({
      organisationId: orgId,
      actorUserId: user!.id,
      entityType: 'Purchase',
      entityId: session.id,
      action: 'CREATE',
      metadata: {
        stripeSessionId: session.id,
        tier,
        planSlug,
        amountTotal: session.amount_total,
        currency: session.currency,
        customerEmail: email,
      },
    });
  } catch (err) {
    fastify.log.warn(`[stripe-webhook] Audit log failed (non-fatal): ${String(err)}`);
  }

  // ── TODO: Send welcome email ───────────────────────────────────────────────
  //
  // Recommended: Resend (resend.com) — simple API, Australian-friendly.
  //
  //   import { Resend } from 'resend';
  //   const resend = new Resend(process.env.RESEND_API_KEY);
  //   await resend.emails.send({
  //     from: 'ClearCompliance <hello@clearcompliance.com.au>',
  //     to: email,
  //     subject: `Your ClearCompliance ${tier === 'pro' ? 'Pro Bundle' : 'Core Course'} is ready`,
  //     html: buildWelcomeEmail(user!.name, tier, loginUrl),
  //   });
  //
  // The email should include:
  //   - Login link (or password-reset link for new users)
  //   - Tax invoice / receipt (required for Australian Consumer Law compliance)
  //   - First steps / "start with Module 1" CTA

  fastify.log.info(`[stripe-webhook] ✅ Done: ${email} → ${tier} (org: ${orgId})`);
}
