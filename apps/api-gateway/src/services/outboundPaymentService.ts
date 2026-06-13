// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Outbound Payment Orchestrator Service
 *
 * Coordinates the full outbound payment lifecycle from BAS lodgment
 * confirmation through to ATO payment settlement. Subscribes to the
 * BAS_LODGED domain event and orchestrates:
 *
 * 1. Double-payment prevention (idempotency)
 * 2. Trust sub-ledger balance check
 * 3. Hold placement on trust funds
 * 4. ATO payment routing resolution
 * 5. Velocity check
 * 6. Payment submission via PaymentGateway
 * 7. Settlement confirmation / failure handling
 * 8. Retry with exponential backoff
 * 9. Full audit trail via PaymentEvent records
 */

import type { PrismaClient } from '@prisma/client';
import { sha256, isSimulationMode } from '@clearcompliance/shared';
import { type PaymentGateway, MockPaymentGateway } from '@clearcompliance/connectors';
import { createLogger } from '../utils/logger.js';
import { AuditLogService } from './auditLogService.js';
import { TrustSubLedgerService } from './trustSubLedgerService.js';
import { ATOPaymentRoutingService } from './atoPaymentRoutingService.js';
import { domainEvents, type DomainEventMap } from '../events/typedEventEmitter.js';
import { runWithTenantContext } from '../middleware/tenantIsolation.js';

const logger = createLogger('outbound-payment');

/** Retry backoff schedule in milliseconds: 5min, 20min, 80min */
const RETRY_DELAYS_MS = [5 * 60_000, 20 * 60_000, 80 * 60_000];

export class OutboundPaymentService {
  private trustSubLedger: TrustSubLedgerService;
  private routingService: ATOPaymentRoutingService;
  private gateway: PaymentGateway;
  private auditService: AuditLogService;

  constructor(
    private prisma: PrismaClient,
    gateway?: PaymentGateway,
  ) {
    this.trustSubLedger = new TrustSubLedgerService(prisma);
    this.routingService = new ATOPaymentRoutingService(prisma);
    this.gateway = gateway ?? new MockPaymentGateway();
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Main entry point — called by the BAS_LODGED event handler.
   */
  async initiatePayment(
    event: DomainEventMap['BAS_LODGED'],
  ): Promise<{ id: string; status: string; correlationId: string }> {
    const {
      basReturnId,
      organisationId,
      totalPayableCents,
      paymentDueDate,
      periodId,
      periodType,
      actorUserId,
      requestId,
    } = event;

    return runWithTenantContext(organisationId, async () => {
      // 1. Double-payment prevention
      const hasActive = await this.trustSubLedger.hasActivePayment(organisationId, basReturnId);
      if (hasActive) {
        logger.info({ basReturnId }, 'Active payment already exists, skipping');
        const existing = await this.prisma.outboundPayment.findFirst({
          where: {
            organisationId,
            basReturnId,
            status: { notIn: ['FAILED', 'CANCELLED', 'REVERSED'] },
          },
          select: { id: true, status: true, correlationId: true },
        });
        return existing!;
      }

      const idempotencyKey = this.generateIdempotencyKey(organisationId, basReturnId);
      const correlationId = this.generateCorrelationId();

      // Determine timing
      const org = await this.prisma.organisation.findUnique({
        where: { id: organisationId },
        select: {
          paymentTimingStrategy: true,
          trustAccountBSB: true,
          trustAccountNumber: true,
          trustAccountName: true,
        },
      });

      const timingStrategy = org?.paymentTimingStrategy ?? 'IMMEDIATE';
      let scheduledAt: Date | null = null;

      if (timingStrategy === 'DUE_DATE' && paymentDueDate) {
        // Schedule 2 business days before due date
        scheduledAt = new Date(paymentDueDate.getTime() - 2 * 24 * 60 * 60 * 1000);
        if (scheduledAt <= new Date()) {
          scheduledAt = null; // Due date too close, pay immediately
        }
      }

      // 2. Create OutboundPayment record
      let payment = await this.prisma.outboundPayment.create({
        data: {
          organisationId,
          basReturnId,
          periodId,
          amountCents: totalPayableCents,
          timingStrategy,
          scheduledAt,
          status: 'PENDING_BALANCE_CHECK',
          idempotencyKey,
          correlationId,
        },
      });

      await this.recordEvent(
        this.prisma,
        payment.id,
        organisationId,
        'CREATED',
        '',
        'PENDING_BALANCE_CHECK',
        actorUserId,
        { basReturnId, amountCents: totalPayableCents, requestId },
      );

      // If scheduled for later, stop here
      if (scheduledAt && scheduledAt > new Date()) {
        logger.info({ paymentId: payment.id, scheduledAt }, 'Payment scheduled for later');
        return { id: payment.id, status: payment.status, correlationId };
      }

      // 3. Check trust sub-ledger balance
      const fundsCheck = await this.trustSubLedger.checkSufficientFunds(
        organisationId,
        totalPayableCents,
      );

      if (!fundsCheck.sufficient) {
        payment = await this.prisma.outboundPayment.update({
          where: { id: payment.id },
          data: {
            status: 'FAILED',
            failedAt: new Date(),
            lastError: `Insufficient trust balance: available ${fundsCheck.availableCents}c, required ${totalPayableCents}c (shortfall ${fundsCheck.shortfallCents}c)`,
          },
        });

        await this.recordEvent(
          this.prisma,
          payment.id,
          organisationId,
          'BALANCE_CHECK_FAILED',
          'PENDING_BALANCE_CHECK',
          'FAILED',
          'SYSTEM',
          { availableCents: fundsCheck.availableCents, shortfallCents: fundsCheck.shortfallCents },
        );

        domainEvents.emit('OUTBOUND_PAYMENT_FAILED', {
          outboundPaymentId: payment.id,
          organisationId,
          basReturnId,
          amountCents: totalPayableCents,
          failureReason: 'Insufficient trust balance',
          retryable: true,
          correlationId,
        });

        return { id: payment.id, status: 'FAILED', correlationId };
      }

      // 4. Place hold on trust funds
      const hold = await this.trustSubLedger.placeHold(
        organisationId,
        payment.id,
        basReturnId,
        totalPayableCents,
      );

      payment = await this.prisma.outboundPayment.update({
        where: { id: payment.id },
        data: { status: 'HELD', heldAt: new Date() },
      });

      await this.recordEvent(
        this.prisma,
        payment.id,
        organisationId,
        'HOLD_PLACED',
        'PENDING_BALANCE_CHECK',
        'HELD',
        'SYSTEM',
        { holdId: hold.id, holdExpiresAt: hold.expiresAt.toISOString() },
      );

      // 5. Resolve ATO payment route
      let route;
      try {
        route = await this.routingService.resolveRoute(organisationId, {
          id: basReturnId,
          totalPayableCents,
          periodType,
        });
      } catch (err) {
        await this.failPayment(
          payment.id,
          organisationId,
          basReturnId,
          totalPayableCents,
          `Route resolution failed: ${(err as Error).message}`,
          false,
          correlationId,
        );
        return { id: payment.id, status: 'FAILED', correlationId };
      }

      payment = await this.prisma.outboundPayment.update({
        where: { id: payment.id },
        data: {
          paymentMethod: route.paymentMethod,
          bpayBillerCode: route.bpay?.billerCode,
          bpayCRN: route.bpay?.crn,
          nppPayeeId: route.npp?.payeeId,
          eftBSB: route.eft?.bsb,
          eftAccountNumber: route.eft?.accountNumber,
          eftAccountName: route.eft?.accountName,
          eftReference: route.eft?.reference ?? route.npp?.reference,
        },
      });

      // 6. Velocity check
      const velocityResult = await this.gateway.checkVelocity({
        organisationId,
        amountCents: totalPayableCents,
        windowHours: 24,
      });

      if (!velocityResult.allowed) {
        await this.failPayment(
          payment.id,
          organisationId,
          basReturnId,
          totalPayableCents,
          `Velocity check failed: ${velocityResult.reason}`,
          true,
          correlationId,
        );
        return { id: payment.id, status: 'FAILED', correlationId };
      }

      // SIMULATION_MODE FENCE — no real money leaves the building.
      // The balance check and trust hold above are internal bookkeeping (buffer
      // math) and run normally; here, where the funds would actually be sent to
      // the ATO via the payment gateway, we hard-block and record a clearly
      // simulated result instead. Defends the ASIC non-cash-payment-facility /
      // AUSTRAC remittance fence even if a real PaymentGateway is wired in.
      if (isSimulationMode()) {
        // Release the internal hold — nothing is being paid.
        await this.trustSubLedger.releaseHoldsForPayment(payment.id, 'MANUAL');

        payment = await this.prisma.outboundPayment.update({
          where: { id: payment.id },
          data: {
            status: 'SIMULATED',
            lastError: 'SIMULATION_MODE: outbound payment blocked — no real funds moved',
          },
        });

        await this.recordEvent(
          this.prisma,
          payment.id,
          organisationId,
          'SIMULATED',
          'HELD',
          'SIMULATED',
          'SYSTEM',
          {
            simulated: true,
            reason: 'SIMULATION_MODE enabled — outbound payment not submitted to gateway',
            wouldHavePaidCents: totalPayableCents,
            paymentMethod: route.paymentMethod,
          },
        );

        logger.warn(
          { paymentId: payment.id, amountCents: totalPayableCents, correlationId },
          'SIMULATION_MODE: outbound payment blocked at service layer (no real funds moved)',
        );

        return { id: payment.id, status: 'SIMULATED', correlationId };
      }

      // 7. Submit to PaymentGateway
      payment = await this.prisma.outboundPayment.update({
        where: { id: payment.id },
        data: { status: 'SUBMITTING' },
      });

      await this.recordEvent(
        this.prisma,
        payment.id,
        organisationId,
        'SUBMIT_ATTEMPT',
        'HELD',
        'SUBMITTING',
        'SYSTEM',
        { paymentMethod: route.paymentMethod, provider: this.gateway.provider },
      );

      try {
        const gatewayResponse = await this.gateway.initiatePayment({
          idempotencyKey,
          amountCents: totalPayableCents,
          paymentMethod: route.paymentMethod as 'BPAY' | 'NPP_DIRECT_CREDIT' | 'EFT' | 'PAYTO',
          debtorBSB: org?.trustAccountBSB ?? '',
          debtorAccountNumber: org?.trustAccountNumber ?? '',
          debtorAccountName: org?.trustAccountName ?? 'APGMS Trust',
          bpay: route.bpay,
          npp: route.npp,
          eft: route.eft,
          description: `BAS ${periodType} payment - ${basReturnId}`,
          correlationId,
        });

        // Gateway returned — update payment
        const newStatus = gatewayResponse.status === 'SETTLED' ? 'SETTLED' : 'SUBMITTED';
        const now = new Date();

        payment = await this.prisma.outboundPayment.update({
          where: { id: payment.id },
          data: {
            status: newStatus,
            externalRef: gatewayResponse.externalRef,
            externalMetadata: (gatewayResponse.metadata as never) ?? undefined,
            submittedAt: now,
            settledAt:
              newStatus === 'SETTLED' ? (gatewayResponse.estimatedSettlement ?? now) : undefined,
          },
        });

        await this.recordEvent(
          this.prisma,
          payment.id,
          organisationId,
          newStatus === 'SETTLED' ? 'SETTLED' : 'SUBMITTED',
          'SUBMITTING',
          newStatus,
          'SYSTEM',
          {
            externalRef: gatewayResponse.externalRef,
            estimatedSettlement: gatewayResponse.estimatedSettlement?.toISOString(),
          },
        );

        // If auto-settled (mock mode), release hold and update BAS
        if (newStatus === 'SETTLED') {
          await this.trustSubLedger.releaseHoldsForPayment(payment.id, 'PAYMENT_SETTLED');
          await this.updateBasReturnPaid(organisationId, basReturnId, now);

          domainEvents.emit('OUTBOUND_PAYMENT_SETTLED', {
            outboundPaymentId: payment.id,
            organisationId,
            basReturnId,
            amountCents: totalPayableCents,
            settledAt: now,
            correlationId,
          });
        } else {
          domainEvents.emit('OUTBOUND_PAYMENT_INITIATED', {
            outboundPaymentId: payment.id,
            organisationId,
            basReturnId,
            amountCents: totalPayableCents,
            paymentMethod: route.paymentMethod,
            correlationId,
          });
        }

        logger.info(
          { paymentId: payment.id, status: newStatus, externalRef: gatewayResponse.externalRef },
          'Payment submitted successfully',
        );

        return { id: payment.id, status: newStatus, correlationId };
      } catch (err) {
        await this.failPayment(
          payment.id,
          organisationId,
          basReturnId,
          totalPayableCents,
          `Gateway submission failed: ${(err as Error).message}`,
          true,
          correlationId,
        );
        return { id: payment.id, status: 'FAILED', correlationId };
      }
    });
  }

  /**
   * Handle settlement confirmation (from webhook or reconciliation polling).
   */
  async confirmSettlement(
    outboundPaymentId: string,
    externalRef: string,
    settledAt: Date,
  ): Promise<void> {
    const payment = await this.prisma.outboundPayment.findUnique({
      where: { id: outboundPaymentId },
    });

    if (!payment || payment.status === 'SETTLED') return;

    await this.prisma.outboundPayment.update({
      where: { id: outboundPaymentId },
      data: {
        status: 'SETTLED',
        externalRef,
        settledAt,
      },
    });

    await this.recordEvent(
      this.prisma,
      outboundPaymentId,
      payment.organisationId,
      'SETTLED',
      payment.status,
      'SETTLED',
      'SYSTEM',
      { externalRef, settledAt: settledAt.toISOString() },
    );

    await this.trustSubLedger.releaseHoldsForPayment(outboundPaymentId, 'PAYMENT_SETTLED');
    await this.updateBasReturnPaid(payment.organisationId, payment.basReturnId, settledAt);

    domainEvents.emit('OUTBOUND_PAYMENT_SETTLED', {
      outboundPaymentId,
      organisationId: payment.organisationId,
      basReturnId: payment.basReturnId,
      amountCents: payment.amountCents,
      settledAt,
      correlationId: payment.correlationId,
    });

    logger.info({ outboundPaymentId, externalRef }, 'Payment settlement confirmed');
  }

  /**
   * Handle payment failure with optional retry scheduling.
   */
  async handleFailure(
    outboundPaymentId: string,
    reason: string,
    retryable: boolean,
  ): Promise<void> {
    const payment = await this.prisma.outboundPayment.findUnique({
      where: { id: outboundPaymentId },
    });

    if (!payment) return;

    await this.failPayment(
      outboundPaymentId,
      payment.organisationId,
      payment.basReturnId,
      payment.amountCents,
      reason,
      retryable,
      payment.correlationId,
    );
  }

  /**
   * Retry failed payments that are due for retry.
   */
  async retryFailedPayments(): Promise<{ retried: number; skipped: number }> {
    const now = new Date();
    const failedPayments = await this.prisma.outboundPayment.findMany({
      where: {
        status: 'FAILED',
        nextRetryAt: { lte: now },
        retryCount: { lt: 3 },
      },
    });

    let retried = 0;
    let skipped = 0;

    for (const payment of failedPayments) {
      try {
        // Re-attempt the payment by re-triggering the full flow
        await this.prisma.outboundPayment.update({
          where: { id: payment.id },
          data: {
            status: 'PENDING_BALANCE_CHECK',
            retryCount: { increment: 1 },
            lastError: null,
            nextRetryAt: null,
          },
        });

        await this.recordEvent(
          this.prisma,
          payment.id,
          payment.organisationId,
          'RETRY',
          'FAILED',
          'PENDING_BALANCE_CHECK',
          'SYSTEM',
          { retryCount: payment.retryCount + 1 },
        );

        // Re-initiate
        await this.initiatePayment({
          basReturnId: payment.basReturnId,
          organisationId: payment.organisationId,
          totalPayableCents: payment.amountCents,
          paymentDueDate: null,
          periodId: payment.periodId,
          periodType: payment.timingStrategy,
          autoPayOnLodge: true,
          actorUserId: 'SYSTEM',
        });

        retried++;
      } catch (err) {
        logger.error({ paymentId: payment.id, err }, 'Payment retry failed');
        skipped++;
      }
    }

    return { retried, skipped };
  }

  /**
   * Cancel a pending/held payment.
   */
  async cancelPayment(
    outboundPaymentId: string,
    actorUserId: string,
    reason: string,
  ): Promise<void> {
    const payment = await this.prisma.outboundPayment.findUnique({
      where: { id: outboundPaymentId },
    });

    if (!payment) throw new Error('Outbound payment not found');

    const cancellableStatuses = ['PENDING_BALANCE_CHECK', 'HELD', 'FAILED'];
    if (!cancellableStatuses.includes(payment.status)) {
      throw new Error(`Cannot cancel payment in ${payment.status} status`);
    }

    await this.prisma.outboundPayment.update({
      where: { id: outboundPaymentId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        lastError: reason,
      },
    });

    await this.recordEvent(
      this.prisma,
      outboundPaymentId,
      payment.organisationId,
      'CANCELLED',
      payment.status,
      'CANCELLED',
      actorUserId,
      { reason },
    );

    // Release any active holds
    await this.trustSubLedger.releaseHoldsForPayment(outboundPaymentId, 'MANUAL');

    logger.info({ outboundPaymentId, actorUserId, reason }, 'Payment cancelled');
  }

  /**
   * Get payment with full event history.
   */
  async getPaymentWithEvents(
    organisationId: string,
    outboundPaymentId: string,
  ): Promise<{
    payment: Record<string, unknown>;
    events: Array<Record<string, unknown>>;
  } | null> {
    const payment = await this.prisma.outboundPayment.findFirst({
      where: { id: outboundPaymentId, organisationId },
    });

    if (!payment) return null;

    const events = await this.prisma.paymentEvent.findMany({
      where: { outboundPaymentId },
      orderBy: { createdAt: 'asc' },
    });

    return {
      payment: payment as unknown as Record<string, unknown>,
      events: events as unknown as Array<Record<string, unknown>>,
    };
  }

  /**
   * List outbound payments for an org.
   */
  async listPayments(
    organisationId: string,
    filters?: { status?: string; basReturnId?: string; limit?: number; offset?: number },
  ): Promise<{ payments: Array<Record<string, unknown>>; total: number }> {
    const where: Record<string, unknown> = { organisationId };
    if (filters?.status) where.status = filters.status;
    if (filters?.basReturnId) where.basReturnId = filters.basReturnId;

    const [payments, total] = await Promise.all([
      this.prisma.outboundPayment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters?.limit ?? 50,
        skip: filters?.offset ?? 0,
      }),
      this.prisma.outboundPayment.count({ where }),
    ]);

    return {
      payments: payments as unknown as Array<Record<string, unknown>>,
      total,
    };
  }

  /**
   * Get aggregate summary stats.
   */
  async getSummary(organisationId: string): Promise<{
    pending: { count: number; totalCents: number };
    submitted: { count: number; totalCents: number };
    settled: { count: number; totalCents: number };
    failed: { count: number; totalCents: number };
  }> {
    const statuses = [
      'PENDING_BALANCE_CHECK',
      'HELD',
      'SUBMITTING',
      'SUBMITTED',
      'SETTLED',
      'FAILED',
    ];
    const groups = await this.prisma.outboundPayment.groupBy({
      by: ['status'],
      where: { organisationId, status: { in: statuses } },
      _count: true,
      _sum: { amountCents: true },
    });

    const get = (statusList: string[]) => {
      const matching = groups.filter((g) => statusList.includes(g.status));
      return {
        count: matching.reduce((s, g) => s + g._count, 0),
        totalCents: matching.reduce((s, g) => s + (g._sum.amountCents ?? 0), 0),
      };
    };

    return {
      pending: get(['PENDING_BALANCE_CHECK', 'HELD', 'SUBMITTING']),
      submitted: get(['SUBMITTED']),
      settled: get(['SETTLED']),
      failed: get(['FAILED']),
    };
  }

  // =========================================================================
  // Private helpers
  // =========================================================================

  private async failPayment(
    paymentId: string,
    organisationId: string,
    basReturnId: string,
    amountCents: number,
    reason: string,
    retryable: boolean,
    correlationId: string,
  ): Promise<void> {
    const payment = await this.prisma.outboundPayment.findUnique({
      where: { id: paymentId },
      select: { status: true, retryCount: true },
    });

    if (!payment) return;

    const nextRetryAt =
      retryable && payment.retryCount < 3 ? this.calculateNextRetry(payment.retryCount) : null;

    await this.prisma.outboundPayment.update({
      where: { id: paymentId },
      data: {
        status: 'FAILED',
        failedAt: new Date(),
        lastError: reason,
        nextRetryAt,
      },
    });

    await this.recordEvent(
      this.prisma,
      paymentId,
      organisationId,
      'FAILED',
      payment.status,
      'FAILED',
      'SYSTEM',
      { reason, retryable, nextRetryAt: nextRetryAt?.toISOString() },
    );

    await this.trustSubLedger.releaseHoldsForPayment(paymentId, 'PAYMENT_FAILED');

    domainEvents.emit('OUTBOUND_PAYMENT_FAILED', {
      outboundPaymentId: paymentId,
      organisationId,
      basReturnId,
      amountCents,
      failureReason: reason,
      retryable,
      correlationId,
    });
  }

  private async recordEvent(
    prisma: PrismaClient,
    outboundPaymentId: string,
    organisationId: string,
    eventType: string,
    previousStatus: string,
    newStatus: string,
    actorUserId: string | null,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await prisma.paymentEvent.create({
      data: {
        organisationId,
        outboundPaymentId,
        eventType,
        previousStatus,
        newStatus,
        actorUserId,
        metadata: (metadata as never) ?? undefined,
      },
    });

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'OutboundPayment',
      entityId: outboundPaymentId,
      action: previousStatus ? 'UPDATE' : 'CREATE',
      actorUserId: actorUserId ?? 'SYSTEM',
      changes: previousStatus ? { status: { old: previousStatus, new: newStatus } } : undefined,
      metadata: { eventType, ...metadata },
    });
  }

  private async updateBasReturnPaid(
    organisationId: string,
    basReturnId: string,
    paidAt: Date,
  ): Promise<void> {
    await this.prisma.basReturn.updateMany({
      where: { id: basReturnId, organisationId, status: { not: 'PAID' } },
      data: { status: 'PAID', paidAt },
    });
  }

  private generateIdempotencyKey(organisationId: string, basReturnId: string): string {
    return sha256(`outbound_payment_${organisationId}_${basReturnId}`);
  }

  private generateCorrelationId(): string {
    return `OBP-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }

  private calculateNextRetry(currentRetryCount: number): Date {
    const delayMs =
      RETRY_DELAYS_MS[currentRetryCount] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]!;
    return new Date(Date.now() + delayMs);
  }
}
