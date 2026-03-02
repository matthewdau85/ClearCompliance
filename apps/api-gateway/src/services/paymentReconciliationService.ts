// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Payment Reconciliation Service
 *
 * Matches outbound payment records against banking partner settlement status.
 * Runs daily via scheduler and on-demand via API.
 *
 * 1. Queries all SUBMITTED payments
 * 2. Polls PaymentGateway for current status
 * 3. Confirms settlements or handles failures
 * 4. Flags stale payments (>24h in SUBMITTED) as alerts
 */

import type { PrismaClient } from '@prisma/client';
import { type PaymentGateway, MockPaymentGateway } from '@clearcompliance/connectors';
import { createLogger } from '../utils/logger.js';
import { OutboundPaymentService } from './outboundPaymentService.js';
import { AuditLogService } from './auditLogService.js';

const logger = createLogger('payment-reconciliation');

const STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface ReconciliationResult {
  processed: number;
  matched: number;
  failed: number;
  staleSubmitted: number;
  details: Array<{
    outboundPaymentId: string;
    organisationId: string;
    issue: string;
  }>;
}

export class PaymentReconciliationService {
  private gateway: PaymentGateway;
  private outboundPaymentService: OutboundPaymentService;
  private auditService: AuditLogService;

  constructor(
    private prisma: PrismaClient,
    gateway?: PaymentGateway,
  ) {
    this.gateway = gateway ?? new MockPaymentGateway();
    this.outboundPaymentService = new OutboundPaymentService(prisma, this.gateway);
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Daily reconciliation across all SUBMITTED payments.
   */
  async reconcileAll(): Promise<ReconciliationResult> {
    const submittedPayments = await this.prisma.outboundPayment.findMany({
      where: { status: 'SUBMITTED' },
    });

    const result: ReconciliationResult = {
      processed: submittedPayments.length,
      matched: 0,
      failed: 0,
      staleSubmitted: 0,
      details: [],
    };

    if (submittedPayments.length === 0) {
      logger.info('No submitted payments to reconcile');
      return result;
    }

    for (const payment of submittedPayments) {
      try {
        await this.reconcilePayment(payment.id);

        // Re-fetch to check new status
        const updated = await this.prisma.outboundPayment.findUnique({
          where: { id: payment.id },
          select: { status: true },
        });

        if (updated?.status === 'SETTLED') {
          result.matched++;
        } else if (updated?.status === 'FAILED') {
          result.failed++;
          result.details.push({
            outboundPaymentId: payment.id,
            organisationId: payment.organisationId,
            issue: 'Payment failed during reconciliation',
          });
        } else {
          // Still SUBMITTED — check if stale
          const submittedAge = Date.now() - (payment.submittedAt?.getTime() ?? Date.now());
          if (submittedAge > STALE_THRESHOLD_MS) {
            result.staleSubmitted++;
            result.details.push({
              outboundPaymentId: payment.id,
              organisationId: payment.organisationId,
              issue: `Stale: submitted ${Math.round(submittedAge / 3600000)}h ago`,
            });
          }
        }
      } catch (err) {
        logger.error({ paymentId: payment.id, err }, 'Reconciliation failed for payment');
        result.details.push({
          outboundPaymentId: payment.id,
          organisationId: payment.organisationId,
          issue: `Reconciliation error: ${(err as Error).message}`,
        });
      }
    }

    await this.auditService.emitAuditEvent({
      organisationId: 'SYSTEM',
      entityType: 'Reconciliation',
      entityId: `recon-${Date.now()}`,
      action: 'CREATE',
      actorUserId: 'SYSTEM',
      metadata: {
        processed: result.processed,
        matched: result.matched,
        failed: result.failed,
        staleSubmitted: result.staleSubmitted,
      },
    });

    logger.info(result, 'Reconciliation completed');
    return result;
  }

  /**
   * Reconcile a single payment by polling the gateway.
   */
  async reconcilePayment(outboundPaymentId: string): Promise<void> {
    const payment = await this.prisma.outboundPayment.findUnique({
      where: { id: outboundPaymentId },
    });

    if (!payment || !payment.externalRef) return;
    if (payment.status !== 'SUBMITTED') return;

    const gatewayStatus = await this.gateway.queryPayment({
      externalRef: payment.externalRef,
    });

    if (gatewayStatus.status === 'SETTLED') {
      await this.outboundPaymentService.confirmSettlement(
        outboundPaymentId,
        payment.externalRef,
        gatewayStatus.settledAt ?? new Date(),
      );
    } else if (gatewayStatus.status === 'FAILED' || gatewayStatus.status === 'REJECTED') {
      await this.outboundPaymentService.handleFailure(
        outboundPaymentId,
        gatewayStatus.failedReason ?? 'Payment failed at gateway',
        gatewayStatus.status === 'FAILED', // FAILED is retryable, REJECTED is not
      );
    }
    // PROCESSING / SUBMITTED — no action, wait for next reconciliation
  }
}
