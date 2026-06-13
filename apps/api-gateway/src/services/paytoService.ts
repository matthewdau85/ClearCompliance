// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PayTo Service
 *
 * Manages PayTo agreements and payments for ATO tax obligations.
 *
 * The PayTo engine:
 * 1. Creates and manages PayTo mandates (agreements) with bank accounts
 * 2. Submits payments against active agreements for BAS returns
 * 3. In MOCK mode, auto-activates agreements and auto-settles payments
 * 4. Maintains full audit trail throughout
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { sha256, isSimulationMode } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';

export class PayToService {
  private static readonly VALID_AGREEMENT_STATUSES = [
    'PENDING',
    'ACTIVE',
    'SUSPENDED',
    'REVOKED',
  ] as const;
  private static readonly VALID_PAYMENT_STATUSES = [
    'PENDING',
    'SUBMITTED',
    'SETTLED',
    'FAILED',
    'REVERSED',
  ] as const;

  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Create a PayTo agreement (mandate) for an organisation.
   *
   * In MOCK mode the agreement is auto-activated immediately.
   * The account number is masked to show only the last 4 digits.
   * A unique mandateId is generated as PAYTO-MOCK-{timestamp}-{random}.
   */
  async createAgreement(
    organisationId: string,
    data: {
      provider: string;
      debtorName: string;
      debtorBSB: string;
      debtorAccountNumber: string;
      maxAmountCents: number;
      frequency?: string;
    },
    actorUserId: string,
    requestId?: string,
  ) {
    // Generate a mock mandate ID
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const mandateId = `PAYTO-MOCK-${timestamp}-${random}`;

    // Mask account number: show only last 4 digits
    const maskedAccountNumber =
      data.debtorAccountNumber.length > 4
        ? '****' + data.debtorAccountNumber.slice(-4)
        : data.debtorAccountNumber;

    // In production: agreement starts as PENDING, awaiting bank authorisation.
    // In mock mode: auto-activate after a simulated delay (immediate for now).
    //
    // SIMULATION_MODE FENCE — when the legal fence is on, NO real PayTo mandate
    // is ever initiated against a live NPP/bank rail, regardless of the provider
    // the caller requested. We force the simulated (mock) path so the workflow
    // can be walked end-to-end without contacting a real payments partner.
    const simulation = isSimulationMode();
    const isMockMode =
      data.provider.toUpperCase().includes('MOCK') || data.provider === 'PAYTO-MOCK' || simulation;
    const status = isMockMode ? 'ACTIVE' : 'PENDING';

    const agreement = await this.prisma.payToAgreement.create({
      data: {
        organisationId,
        provider: data.provider,
        mandateId,
        debtorName: data.debtorName,
        debtorBSB: data.debtorBSB,
        debtorAccountNumber: maskedAccountNumber,
        status,
        maxAmountCents: data.maxAmountCents,
        frequency: data.frequency ?? 'QUARTERLY',
      },
    });

    // Audit trail
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'PayToAgreement',
      entityId: agreement.id,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        provider: data.provider,
        mandateId,
        status,
        maxAmountCents: data.maxAmountCents,
        frequency: data.frequency ?? 'QUARTERLY',
        simulated: simulation,
      },
    });

    return agreement;
  }

  /**
   * List all PayTo agreements for an organisation.
   */
  async listAgreements(organisationId: string) {
    return this.prisma.payToAgreement.findMany({
      where: { organisationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get a single PayTo agreement by ID.
   *
   * @throws Error if agreement not found
   */
  async getAgreement(organisationId: string, agreementId: string) {
    const agreement = await this.prisma.payToAgreement.findFirst({
      where: { id: agreementId, organisationId },
    });

    if (!agreement) {
      throw new Error('PayTo agreement not found');
    }

    return agreement;
  }

  /**
   * Update agreement status to SUSPENDED or REVOKED.
   *
   * Only ACTIVE agreements can be suspended.
   * Only ACTIVE or SUSPENDED agreements can be revoked.
   *
   * @throws Error if agreement not found or invalid status transition
   */
  async updateAgreementStatus(
    organisationId: string,
    agreementId: string,
    status: string,
    actorUserId: string,
    requestId?: string,
  ) {
    // Determine valid source statuses for the requested transition
    let validFromStatuses: ('PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REVOKED')[];
    if (status === 'SUSPENDED') {
      validFromStatuses = ['ACTIVE'];
    } else if (status === 'REVOKED') {
      validFromStatuses = ['ACTIVE', 'SUSPENDED'];
    } else {
      throw new Error(`Invalid target status: ${status}`);
    }

    return this.prisma.$transaction(async (tx) => {
      // Atomic status transition — only succeeds if current status is valid
      const updated = await tx.payToAgreement.updateMany({
        where: { id: agreementId, organisationId, status: { in: validFromStatuses } },
        data: { status },
      });

      if (updated.count === 0) {
        // Distinguish "not found" from "invalid status"
        const existing = await tx.payToAgreement.findFirst({
          where: { id: agreementId, organisationId },
          select: { status: true },
        });
        if (!existing) {
          throw new Error('PayTo agreement not found');
        }
        if (status === 'SUSPENDED') {
          throw new Error('Only ACTIVE agreements can be suspended');
        }
        throw new Error('Only ACTIVE or SUSPENDED agreements can be revoked');
      }

      // Fetch the updated record for return + audit
      const agreement = await tx.payToAgreement.findFirst({
        where: { id: agreementId, organisationId },
      });

      // Audit trail
      const auditService = new AuditLogService(tx as unknown as PrismaClient);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'PayToAgreement',
        entityId: agreementId,
        action: 'UPDATE',
        actorUserId,
        requestId,
        changes: { status: { old: validFromStatuses.join('|'), new: status } },
        metadata: { mandateId: agreement!.mandateId },
      });

      return agreement!;
    });
  }

  /**
   * Submit a PayTo payment against an active agreement.
   *
   * In MOCK mode the payment is auto-settled immediately.
   * Generates a unique payment reference, creates audit trail,
   * and links the payment to the corresponding BAS return.
   *
   * @throws Error if agreement not found or not ACTIVE
   */
  async submitPayment(
    organisationId: string,
    agreementId: string,
    basReturnId: string,
    amountCents: number,
    actorUserId: string,
    requestId?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Verify agreement exists and is ACTIVE
      const agreement = await tx.payToAgreement.findFirst({
        where: { id: agreementId, organisationId },
      });

      if (!agreement) {
        throw new Error('PayTo agreement not found');
      }

      if (agreement.status !== 'ACTIVE') {
        throw new Error('PayTo agreement is not active');
      }

      if (amountCents > agreement.maxAmountCents) {
        throw new Error(
          `Amount ${amountCents} exceeds agreement maximum of ${agreement.maxAmountCents} cents`,
        );
      }

      // Idempotency: prevent double-payment for the same BAS return (inside tx)
      const existingPayment = await tx.payToPayment.findFirst({
        where: { organisationId, basReturnId, status: { in: ['SUBMITTED', 'SETTLED'] } },
      });
      if (existingPayment) {
        return existingPayment; // Already submitted/settled — return existing
      }

      // 2. Generate payment reference
      const paymentRef = `PAY-${sha256(`${agreementId}-${basReturnId}-${Date.now()}`).substring(0, 12).toUpperCase()}`;

      // 3. In MOCK mode, auto-settle the payment; in production, submit for settlement.
      //    SIMULATION_MODE FENCE: when the fence is on, force the simulated path so
      //    the payment is never submitted to a real NPP/bank rail (no real money
      //    moves), regardless of the agreement's provider.
      const now = new Date();
      const simulation = isSimulationMode();
      const isMockMode = agreement.provider?.toUpperCase().includes('MOCK') || simulation;
      const paymentStatus = isMockMode ? 'SETTLED' : 'SUBMITTED';
      const settledAt = isMockMode ? now : null;

      let payment;
      try {
        payment = await tx.payToPayment.create({
          data: {
            organisationId,
            agreementId,
            basReturnId,
            amountCents,
            status: paymentStatus,
            paymentRef,
            submittedAt: now,
            settledAt,
          },
        });
      } catch (err: any) {
        // P2002 = unique constraint violation (partial index on basReturnId)
        if (err?.code === 'P2002') {
          throw new Error('A payment already exists for this BAS return');
        }
        throw err;
      }

      // 4. Link payment to BAS return
      await tx.basReturn.update({
        where: { id: basReturnId },
        data: { payToPaymentId: payment.id },
      });

      // 5. Audit trail
      const auditService = new AuditLogService(tx as unknown as PrismaClient);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'PayToPayment',
        entityId: payment.id,
        action: 'CREATE',
        actorUserId,
        requestId,
        metadata: {
          agreementId,
          basReturnId,
          amountCents,
          paymentRef,
          status: paymentStatus,
          mandateId: agreement.mandateId,
          simulated: simulation,
        },
      });

      return payment;
    });
  }

  /**
   * List all PayTo payments for an organisation, including agreement details.
   */
  async listPayments(organisationId: string) {
    return this.prisma.payToPayment.findMany({
      where: { organisationId },
      include: { agreement: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Handle PayTo agreement status webhook from NPP gateway.
   * Called when the payer's bank activates or rejects a mandate.
   */
  async handleAgreementWebhook(
    mandateId: string,
    newStatus: 'ACTIVE' | 'SUSPENDED' | 'REVOKED',
    _webhookPayload: Record<string, unknown>,
  ) {
    if (!PayToService.VALID_AGREEMENT_STATUSES.includes(newStatus as any)) {
      throw new Error(`Invalid agreement status: ${newStatus}`);
    }
    const agreement = await this.prisma.payToAgreement.findFirst({
      where: { mandateId },
    });
    if (!agreement) throw new Error(`Agreement not found for mandate ${mandateId}`);

    // Idempotency: a duplicate webhook for a status we are already in is a safe no-op.
    if (agreement.status === newStatus) {
      return agreement;
    }

    const oldStatus = agreement.status;
    const updated = await this.prisma.payToAgreement.update({
      where: { id: agreement.id },
      data: { status: newStatus },
    });

    await this.auditService.emitAuditEvent({
      organisationId: agreement.organisationId,
      entityType: 'PayToAgreement',
      entityId: agreement.id,
      action: 'UPDATE',
      actorUserId: 'SYSTEM',
      changes: { status: { old: oldStatus, new: newStatus } },
      metadata: { source: 'webhook', mandateId },
    });

    return updated;
  }

  /**
   * Handle PayTo payment status webhook from NPP gateway.
   * Called when a payment settles, fails, or is reversed.
   */
  async handlePaymentWebhook(
    paymentRef: string,
    newStatus: 'SETTLED' | 'FAILED' | 'REVERSED',
    _webhookPayload: Record<string, unknown>,
  ) {
    if (!PayToService.VALID_PAYMENT_STATUSES.includes(newStatus as any)) {
      throw new Error(`Invalid payment status: ${newStatus}`);
    }
    const payment = await this.prisma.payToPayment.findFirst({
      where: { paymentRef },
    });
    if (!payment) throw new Error(`Payment not found for ref ${paymentRef}`);

    // Idempotency: a duplicate webhook for a status we are already in is a safe no-op.
    // Prevents a redelivered SETTLED event from re-marking the linked BAS as paid.
    if (payment.status === newStatus) {
      return payment;
    }

    const oldStatus = payment.status;
    const updateData: Record<string, unknown> = { status: newStatus };
    if (newStatus === 'SETTLED') updateData.settledAt = new Date();

    const updated = await this.prisma.payToPayment.update({
      where: { id: payment.id },
      data: updateData as any,
    });

    // If payment settled, update the linked BAS return status
    if (newStatus === 'SETTLED' && payment.basReturnId) {
      await this.prisma.basReturn.update({
        where: { id: payment.basReturnId },
        data: { status: 'PAID', paidAt: new Date() },
      });
    }

    await this.auditService.emitAuditEvent({
      organisationId: payment.organisationId,
      entityType: 'PayToPayment',
      entityId: payment.id,
      action: 'UPDATE',
      actorUserId: 'SYSTEM',
      changes: { status: { old: oldStatus, new: newStatus } },
      metadata: { source: 'webhook', paymentRef },
    });

    return updated;
  }
}
