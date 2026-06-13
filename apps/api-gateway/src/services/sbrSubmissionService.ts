// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * SBR Submission Service
 *
 * Manages the Standard Business Reporting submission lifecycle:
 * - Payload building (XML/JSON from BasReturn or STP event)
 * - Submission queue with idempotency
 * - Retry with exponential backoff (4 attempts, then dead-letter)
 * - ATO receipt capture → BasReturn.atoReferenceNumber
 * - Outage handling: "accepted but delayed" + catch-up processing
 * - STP Phase 2 event submission
 *
 * Items: 5.1a, 5.1d, 5.1e, 5.1g, 5.1h
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { sha256, isSimulationMode } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('sbr-submission');

/** SBR submission status */
export type SbrStatusType =
  | 'QUEUED'
  | 'SUBMITTING'
  | 'SUBMITTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'DEAD_LETTER';

/** SBR submission type */
export type SbrTypeType = 'BAS_LODGMENT' | 'STP_PAYROLL' | 'STP_FINALISATION' | 'STP_UPDATE';

/** Retry backoff schedule in ms: 5min, 15min, 60min, 240min */
const RETRY_DELAYS_MS = [5 * 60_000, 15 * 60_000, 60 * 60_000, 240 * 60_000];

/** Maximum retries before dead-lettering */
const MAX_RETRIES = 4;

/** BAS field mapping for SBR XML payload */
interface SbrBasPayload {
  messageType: 'BAS_LODGMENT';
  header: {
    dspSoftwareId: string;
    abn: string;
    periodStart: string;
    periodEnd: string;
    periodType: string;
    lodgmentDate: string;
  };
  gst: {
    g1TotalSalesCents: number;
    g2ExportSalesCents: number;
    g3OtherGSTFreeCents: number;
    g10CapitalPurchasesCents: number;
    g11NonCapitalPurchasesCents: number;
    label1AGSTOnSalesCents: number;
    label1BGSTPurchasesCents: number;
  };
  paygw: {
    w1TotalSalaryWagesCents: number;
    w2AmountWithheldCents: number;
    w3OtherAmountsCents: number;
    w4TotalPAYGWCents: number;
    w5PAYGWPrepaidCents: number;
  };
  paygi: {
    t1InstalmentIncomeCents: number;
    t2InstalmentRateBasisPts: number;
    t4CalculatedAmountCents: number;
    t7VariedAmountCents: number;
    t9EffectiveAmountCents: number;
  };
  fbt: {
    f1AtoNotifiedCents: number;
    f2EstimatedTotalCents: number;
    f3VariedAmountCents: number;
  };
  ftc: {
    label7DFuelTaxCreditCents: number;
  };
  calculated: {
    label5AInstalmentCreditCents: number;
    label5BInstalmentDebitCents: number;
    label6AInstalmentCreditCents: number;
    label6BInstalmentDebitCents: number;
    label8APAYGInstalmentCents: number;
    label9TotalPayableCents: number;
  };
}

/** STP event payload for SBR submission */
interface SbrStpPayload {
  messageType: 'STP_PAYROLL' | 'STP_FINALISATION' | 'STP_UPDATE';
  header: {
    dspSoftwareId: string;
    abn: string;
    payPeriodStart: string;
    payPeriodEnd: string;
    paymentDate: string;
  };
  employees: Array<{
    tfn: string;
    firstName: string;
    surname: string;
    grossCents: number;
    paygwWithheldCents: number;
    superCents: number;
    ytdGrossCents: number;
    ytdPaygwCents: number;
    ytdSuperCents: number;
    isFinalised?: boolean;
  }>;
}

export type SbrPayload = SbrBasPayload | SbrStpPayload;

/** Queue submission request */
export interface QueueSubmissionRequest {
  organisationId: string;
  type: SbrTypeType;
  sourceEntityId: string;
  sourceEntityType: string;
  payload: SbrPayload;
  actorUserId: string;
  requestId?: string;
}

/** SBR endpoint response (simulated for sandbox) */
interface SbrEndpointResponse {
  success: boolean;
  receiptId?: string;
  referenceNumber?: string;
  isDelayed?: boolean;
  delayReason?: string;
  errors?: string[];
}

export class SbrSubmissionService {
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Build SBR payload from a BasReturn record (5.1a).
   *
   * Serializes all BAS fields into the SBR-compliant JSON structure.
   * In production, this would be converted to SBR XML schema.
   */
  async buildBasPayload(organisationId: string, basReturnId: string): Promise<SbrBasPayload> {
    const basReturn = await (this.prisma as any).basReturn.findFirst({
      where: { id: basReturnId, organisationId },
      include: { period: true, organisation: true },
    });

    if (!basReturn) throw new Error('BAS return not found');

    const org = basReturn.organisation;

    return {
      messageType: 'BAS_LODGMENT',
      header: {
        dspSoftwareId: org.dspSoftwareId ?? 'PENDING_REGISTRATION',
        abn: org.abn ?? '',
        periodStart: basReturn.period.startDate.toISOString().split('T')[0] ?? '',
        periodEnd: basReturn.period.endDate.toISOString().split('T')[0] ?? '',
        periodType: basReturn.period.type,
        lodgmentDate: new Date().toISOString().split('T')[0] ?? '',
      },
      gst: {
        g1TotalSalesCents: basReturn.g1TotalSalesCents ?? 0,
        g2ExportSalesCents: basReturn.g2ExportSalesCents ?? 0,
        g3OtherGSTFreeCents: basReturn.g3OtherGstFreeSalesCents ?? 0,
        g10CapitalPurchasesCents: basReturn.g10CapitalPurchasesCents ?? 0,
        g11NonCapitalPurchasesCents: basReturn.g11NonCapitalPurchasesCents ?? 0,
        label1AGSTOnSalesCents: basReturn.label1aGstOnSalesCents ?? 0,
        label1BGSTPurchasesCents: basReturn.label1bGstOnPurchasesCents ?? 0,
      },
      paygw: {
        w1TotalSalaryWagesCents: basReturn.w1GrossWagesCents ?? 0,
        w2AmountWithheldCents: basReturn.w2WithheldCents ?? 0,
        w3OtherAmountsCents: basReturn.w3OtherWithheldCents ?? 0,
        w4TotalPAYGWCents: basReturn.w4TotalPaygwCents ?? 0,
        w5PAYGWPrepaidCents: basReturn.w5PrepaidCents ?? 0,
      },
      paygi: {
        t1InstalmentIncomeCents: basReturn.t1InstalmentIncomeCents ?? 0,
        t2InstalmentRateBasisPts: basReturn.t2InstalmentRateBasisPts ?? 0,
        t4CalculatedAmountCents: basReturn.t4CalculatedAmountCents ?? 0,
        t7VariedAmountCents: basReturn.t7VariedAmountCents ?? 0,
        t9EffectiveAmountCents: basReturn.t9EffectiveAmountCents ?? 0,
      },
      fbt: {
        f1AtoNotifiedCents: basReturn.f1AtoNotifiedFbtCents ?? 0,
        f2EstimatedTotalCents: basReturn.f2EstimatedTotalFBTCents ?? 0,
        f3VariedAmountCents: basReturn.f3VariedAmountCents ?? 0,
      },
      ftc: {
        label7DFuelTaxCreditCents: basReturn.label7cFuelTaxCreditCents ?? 0,
      },
      calculated: {
        label5AInstalmentCreditCents: basReturn.label5aInstalmentCreditCents ?? 0,
        label5BInstalmentDebitCents: basReturn.label5bInstalmentDebitCents ?? 0,
        label6AInstalmentCreditCents: basReturn.label6aFbtInstalmentCreditCents ?? 0,
        label6BInstalmentDebitCents: basReturn.label6bFbtInstalmentDebitCents ?? 0,
        label8APAYGInstalmentCents: basReturn.label8aPaygiCents ?? 0,
        label9TotalPayableCents: basReturn.totalPayableCents ?? 0,
      },
    };
  }

  /**
   * Build SBR payload from an STP payroll event (5.1h).
   */
  buildStpPayload(
    dspSoftwareId: string,
    abn: string,
    event: {
      eventType: 'STP_PAYROLL' | 'STP_FINALISATION' | 'STP_UPDATE';
      payPeriodStart: string;
      payPeriodEnd: string;
      paymentDate: string;
      employees: Array<{
        tfn: string;
        firstName: string;
        surname: string;
        grossCents: number;
        paygwWithheldCents: number;
        superCents: number;
        ytdGrossCents: number;
        ytdPaygwCents: number;
        ytdSuperCents: number;
        isFinalised?: boolean;
      }>;
    },
  ): SbrStpPayload {
    return {
      messageType: event.eventType,
      header: {
        dspSoftwareId,
        abn,
        payPeriodStart: event.payPeriodStart,
        payPeriodEnd: event.payPeriodEnd,
        paymentDate: event.paymentDate,
      },
      employees: event.employees,
    };
  }

  /**
   * Queue a submission for SBR processing (5.1d).
   *
   * Creates a submission record with idempotency key to prevent
   * duplicate submissions of the same BAS/STP event.
   */
  async queueSubmission(request: QueueSubmissionRequest) {
    const {
      organisationId,
      type,
      sourceEntityId,
      sourceEntityType,
      payload,
      actorUserId,
      requestId,
    } = request;

    // Generate idempotency key from org + source entity + type
    const idempotencyKey = sha256(`${organisationId}:${type}:${sourceEntityId}`);

    // Check for existing submission with same key
    const existing = await (this.prisma as any).sbrSubmission.findUnique({
      where: { idempotencyKey },
    });

    if (existing) {
      // Return existing submission (idempotent)
      return existing;
    }

    const submission = await (this.prisma as any).sbrSubmission.create({
      data: {
        organisationId,
        type,
        status: 'QUEUED',
        idempotencyKey,
        sourceEntityId,
        sourceEntityType,
        payload: payload as any,
        retryCount: 0,
        maxRetries: MAX_RETRIES,
        queuedAt: new Date(),
      },
    });

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'SbrSubmission',
      entityId: submission.id,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: { type, sourceEntityId, sourceEntityType },
    });

    return submission;
  }

  /**
   * Process a queued submission — send to ATO SBR endpoint (5.1b wiring).
   *
   * In sandbox mode, simulates ATO response. In production, this would
   * make the real HTTP call to the ATO SBR gateway.
   */
  async processSubmission(submissionId: string, actorUserId: string) {
    const submission = await (this.prisma as any).sbrSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) throw new Error('Submission not found');
    if (submission.status !== 'QUEUED' && submission.status !== 'SUBMITTING') {
      throw new Error(`Cannot process submission in status: ${submission.status}`);
    }

    // Mark as SUBMITTING
    await (this.prisma as any).sbrSubmission.update({
      where: { id: submissionId },
      data: { status: 'SUBMITTING', submittedAt: new Date() },
    });

    try {
      // Call SBR endpoint (sandbox simulation)
      const response = await this.callSbrEndpoint(submission);

      if (response.isDelayed) {
        // Outage handling (5.1g): ATO accepted but processing is delayed
        await (this.prisma as any).sbrSubmission.update({
          where: { id: submissionId },
          data: {
            status: 'SUBMITTED',
            isDelayed: true,
            delayReason: response.delayReason ?? 'ATO processing delay',
            atoReceiptId: response.receiptId,
          },
        });

        await this.auditService.emitAuditEvent({
          organisationId: submission.organisationId,
          entityType: 'SbrSubmission',
          entityId: submissionId,
          action: 'UPDATE',
          actorUserId,
          metadata: { status: 'SUBMITTED', isDelayed: true, delayReason: response.delayReason },
        });

        return { status: 'SUBMITTED', isDelayed: true };
      }

      if (response.success) {
        // Success — capture receipt ID (5.1f wiring)
        await (this.prisma as any).sbrSubmission.update({
          where: { id: submissionId },
          data: {
            status: 'ACCEPTED',
            atoReceiptId: response.receiptId,
            atoReferenceNumber: response.referenceNumber,
            respondedAt: new Date(),
            isDelayed: false,
          },
        });

        // If BAS lodgment, update BasReturn.atoReferenceNumber (5.1f)
        if (submission.type === 'BAS_LODGMENT' && response.referenceNumber) {
          await (this.prisma as any).basReturn.update({
            where: { id: submission.sourceEntityId },
            data: { atoReferenceNumber: response.referenceNumber },
          });
        }

        await this.auditService.emitAuditEvent({
          organisationId: submission.organisationId,
          entityType: 'SbrSubmission',
          entityId: submissionId,
          action: 'UPDATE',
          actorUserId,
          metadata: { status: 'ACCEPTED', atoReceiptId: response.receiptId },
        });

        return { status: 'ACCEPTED', receiptId: response.receiptId };
      }

      // Rejection — no retry for validation errors
      await (this.prisma as any).sbrSubmission.update({
        where: { id: submissionId },
        data: {
          status: 'REJECTED',
          lastError: response.errors?.join('; ') ?? 'Unknown rejection',
          respondedAt: new Date(),
        },
      });

      return { status: 'REJECTED', errors: response.errors };
    } catch (error) {
      // Transient error — schedule retry (5.1e)
      return this.scheduleRetry(
        submissionId,
        error instanceof Error ? error.message : 'Unknown error',
        actorUserId,
      );
    }
  }

  /**
   * Schedule retry with exponential backoff (5.1e).
   * After MAX_RETRIES, moves to dead-letter queue.
   */
  private async scheduleRetry(submissionId: string, errorMessage: string, actorUserId: string) {
    const submission = await (this.prisma as any).sbrSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) throw new Error('Submission not found');

    const newRetryCount = (submission.retryCount ?? 0) + 1;

    if (newRetryCount > MAX_RETRIES) {
      // Dead-letter (5.1e)
      await (this.prisma as any).sbrSubmission.update({
        where: { id: submissionId },
        data: {
          status: 'DEAD_LETTER',
          lastError: errorMessage,
          retryCount: newRetryCount,
          deadLetteredAt: new Date(),
        },
      });

      await this.auditService.emitAuditEvent({
        organisationId: submission.organisationId,
        entityType: 'SbrSubmission',
        entityId: submissionId,
        action: 'UPDATE',
        actorUserId,
        metadata: { status: 'DEAD_LETTER', retryCount: newRetryCount, lastError: errorMessage },
      });

      return { status: 'DEAD_LETTER', retryCount: newRetryCount };
    }

    // Calculate next retry time with exponential backoff
    const delayMs =
      RETRY_DELAYS_MS[Math.min(newRetryCount - 1, RETRY_DELAYS_MS.length - 1)] ??
      RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]!;
    const nextRetryAt = new Date(Date.now() + delayMs);

    await (this.prisma as any).sbrSubmission.update({
      where: { id: submissionId },
      data: {
        status: 'QUEUED',
        lastError: errorMessage,
        retryCount: newRetryCount,
        nextRetryAt,
      },
    });

    return { status: 'QUEUED', retryCount: newRetryCount, nextRetryAt };
  }

  /**
   * Process retryable submissions whose nextRetryAt has passed (5.1e catch-up).
   * Called by a scheduled job.
   */
  async processRetryQueue(actorUserId: string) {
    const retryable = await (this.prisma as any).sbrSubmission.findMany({
      where: {
        status: 'QUEUED',
        nextRetryAt: { lte: new Date() },
        retryCount: { gt: 0 },
      },
      orderBy: { nextRetryAt: 'asc' },
      take: 10,
    });

    const results: Array<{ id: string; result: { status: string } }> = [];

    for (const sub of retryable) {
      const result = await this.processSubmission(sub.id, actorUserId);
      results.push({ id: sub.id, result });
    }

    return results;
  }

  /**
   * Process delayed submissions — catch-up for ATO outages (5.1g).
   * Called when ATO comes back online.
   */
  async processDelayedCatchUp(_actorUserId: string) {
    const delayed = await (this.prisma as any).sbrSubmission.findMany({
      where: {
        status: 'SUBMITTED',
        isDelayed: true,
      },
    });

    const results: Array<{ id: string; atoReceiptId?: string; status: string }> = [];

    for (const sub of delayed) {
      // Poll ATO for updated status (simulated in sandbox)
      const pollResult = await this.pollSubmissionStatus(sub);

      if (pollResult.status === 'ACCEPTED') {
        await (this.prisma as any).sbrSubmission.update({
          where: { id: sub.id },
          data: {
            status: 'ACCEPTED',
            atoReceiptId: pollResult.receiptId,
            atoReferenceNumber: pollResult.referenceNumber,
            respondedAt: new Date(),
            isDelayed: false,
          },
        });

        results.push({ id: sub.id, atoReceiptId: pollResult.receiptId, status: 'ACCEPTED' });
      } else {
        results.push({ id: sub.id, status: 'STILL_DELAYED' });
      }
    }

    return results;
  }

  /**
   * Get submission by ID.
   */
  async getSubmission(organisationId: string, submissionId: string) {
    return (this.prisma as any).sbrSubmission.findFirst({
      where: { id: submissionId, organisationId },
    });
  }

  /**
   * List submissions for an organisation.
   */
  async listSubmissions(
    organisationId: string,
    filters?: { status?: SbrStatusType; type?: SbrTypeType; sourceEntityId?: string },
  ) {
    const where: Record<string, unknown> = { organisationId };
    if (filters?.status) where.status = filters.status;
    if (filters?.type) where.type = filters.type;
    if (filters?.sourceEntityId) where.sourceEntityId = filters.sourceEntityId;

    return (this.prisma as any).sbrSubmission.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get dead-letter queue items for review.
   */
  async getDeadLetterQueue(organisationId: string) {
    return (this.prisma as any).sbrSubmission.findMany({
      where: { organisationId, status: 'DEAD_LETTER' },
      orderBy: { deadLetteredAt: 'desc' },
    });
  }

  /**
   * Requeue a dead-lettered submission for retry.
   */
  async requeueDeadLetter(submissionId: string, actorUserId: string) {
    const submission = await (this.prisma as any).sbrSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) throw new Error('Submission not found');
    if (submission.status !== 'DEAD_LETTER') {
      throw new Error('Only dead-lettered submissions can be requeued');
    }

    await (this.prisma as any).sbrSubmission.update({
      where: { id: submissionId },
      data: {
        status: 'QUEUED',
        retryCount: 0,
        nextRetryAt: null,
        deadLetteredAt: null,
        lastError: null,
      },
    });

    await this.auditService.emitAuditEvent({
      organisationId: submission.organisationId,
      entityType: 'SbrSubmission',
      entityId: submissionId,
      action: 'UPDATE',
      actorUserId,
      metadata: { action: 'REQUEUE_FROM_DLQ' },
    });

    return { status: 'QUEUED' };
  }

  // -----------------------------------------------------------------------
  // Private: SBR endpoint communication (sandbox simulation)
  // -----------------------------------------------------------------------

  /**
   * Call ATO SBR endpoint.
   *
   * In sandbox: returns simulated response.
   * In production: would make real HTTP POST to ATO SBR gateway
   * using M2M credentials and signed XML payload.
   */
  private async callSbrEndpoint(submission: {
    id: string;
    type: string;
    payload: unknown;
    organisationId: string;
  }): Promise<SbrEndpointResponse> {
    // SIMULATION_MODE FENCE — no live lodgment to ATO production.
    // While the legal fence is on, lodgment is hard-blocked from ever reaching a
    // real ATO/SBR production endpoint. The product is not yet a production-
    // onboarded DSP (no real myID/RAM machine credential), so any "live" path is
    // refused and a clearly simulated sandbox receipt is returned and logged.
    if (isSimulationMode()) {
      logger.warn(
        { submissionId: submission.id, type: submission.type },
        'SIMULATION_MODE: SBR lodgment simulated — NOT transmitted to ATO production',
      );

      // Simulate network delay
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Sandbox always succeeds with a clearly-marked simulated receipt
      return {
        success: true,
        receiptId: `SIMULATED-SBR-RCV-${submission.id.slice(-8)}`,
        referenceNumber: `SIMULATED-SBR-REF-${Date.now()}`,
        isDelayed: false,
      };
    }

    // Real implementation (gated until ATO DSP production onboarding completes):
    // 1. Load M2M credential from ConnectorCredential store
    // 2. Sign payload with machine credential
    // 3. POST to https://sbr.ato.gov.au/submit (or sandbox URL)
    // 4. Parse ATO response
    //
    // This path must not be reachable in the trial. SIMULATION_MODE defaults ON
    // (fail-closed); to lodge for real, the operator must explicitly disable it
    // AND complete ATO DSP production onboarding first.
    throw new Error(
      'Live SBR lodgment is not available: ATO DSP production onboarding is not complete. ' +
        'Set SIMULATION_MODE=true (the default) to use the sandbox simulation.',
    );
  }

  /**
   * Poll ATO for submission status (for delayed submissions).
   */
  private async pollSubmissionStatus(submission: {
    id: string;
    atoReceiptId?: string;
  }): Promise<{ status: string; receiptId?: string; referenceNumber?: string }> {
    // Sandbox: delayed submissions resolve after creation
    await new Promise((resolve) => setTimeout(resolve, 10));

    return {
      status: 'ACCEPTED',
      receiptId: submission.atoReceiptId ?? `SBR-RCV-${submission.id.slice(-8)}`,
      referenceNumber: `SBR-REF-${Date.now()}`,
    };
  }
}
