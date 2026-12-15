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
import { sha256, sha256CanonicalJson, isSimulationMode } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';
import { SbrXmlService } from './sbrXmlService.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('sbr-submission');

/** Prefix marking every receipt/reference the sandbox simulator invents. */
export const SIMULATED_RECEIPT_PREFIX = 'SIMULATED-SBR';

/** True when a receipt/reference id was invented by the simulator. */
export function isSimulatedReceipt(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(SIMULATED_RECEIPT_PREFIX);
}

/**
 * Permanent failure: the live SBR path cannot run because a prerequisite
 * outside the code is missing (DSP production onboarding, M2M machine
 * credential, EVTE/PVT, whitelisting). Unlike a transient network error
 * this must NEVER be retried — retrying a not-yet-licensed lodgement
 * four times and then dead-lettering it would hide the real problem.
 * Callers treat this as REJECTED, not retryable.
 */
export class SbrNotAvailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SbrNotAvailableError';
  }
}

/** Result of one BAS lodgement transmission attempt (see transmitBasLodgement). */
export interface BasLodgementTransmission {
  submissionId: string;
  status: 'ACCEPTED' | 'REJECTED' | 'DEAD_LETTER' | 'QUEUED' | 'SUBMITTED';
  /** ATO receipt id. Present only on a real (non-simulated) acceptance. */
  receiptId?: string;
  /** ATO reference number. Present only on a real acceptance; a simulated
   * acceptance carries the simulated receipt on the SbrSubmission row
   * instead, and leaves this undefined so it can never be mistaken for
   * a real ATO reference on the BasReturn. */
  referenceNumber?: string;
  /** True when the acceptance came from the sandbox simulator. */
  simulated: boolean;
  isDelayed?: boolean;
  errors?: string[];
}

/**
 * The one operation BasService needs from the SBR layer: transmit a BAS
 * lodgement and report, honestly, what happened. Kept as an interface so
 * BasService can be tested with a fake and so the transmission path can
 * be replaced when the real SBR endpoint lands, without touching BAS.
 */
export interface LodgementTransmitter {
  transmitBasLodgement(
    organisationId: string,
    basReturnId: string,
    actorUserId: string,
    requestId?: string,
  ): Promise<BasLodgementTransmission>;
}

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
    /**
     * Residency status for the withholding scale (STP Phase 2).
     * Recorded so the STP event shows which scale was applied:
     * RESIDENT -> SCALE1/2, FOREIGN_RESIDENT -> SCALE3,
     * WORKING_HOLIDAY -> SCALE_WHM. The scale itself is in `scaleId`.
     */
    residencyStatus?: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY';
    /** PAYGW scale used to withhold (e.g. 'SCALE2', 'SCALE3', 'SCALE_WHM') */
    scaleId?: string;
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
  /** True when the response was invented by the sandbox simulator. */
  simulated?: boolean;
}

export class SbrSubmissionService implements LodgementTransmitter {
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Build SBR payload from a BasReturn record (5.1a).
   *
   * Serializes all BAS fields into the SBR-compliant JSON structure.
   * In production, this would be converted to SBR XML schema.
   *
   * FIELD NAMES ARE THE PRISMA COLUMN NAMES. A previous version read
   * camelCase lookalikes that do not exist on BasReturn
   * (g3OtherGstFreeSalesCents, label1aGstOnSalesCents, w1GrossWagesCents,
   * t4CalculatedAmountCents, label8aPaygiCents, ...). Because every read
   * fell back to `?? 0`, the payload silently transmitted ZEROS for most
   * labels — G3, 1A, 1B, W1–W5, T4, T9, F1, 7D, 5A/5B, 6A/6B and 8A —
   * and the old test encoded the same wrong names in its mock, so it
   * passed while the real record would have produced a wrong lodgement.
   * The test now uses real Prisma column names and asserts every label,
   * so a future rename fails loudly instead of zeroing a lodgement.
   *
   * Label mappings that are not a plain rename (confirm in EVTE/PVT
   * against the ATO SBR schema before any live lodgement):
   * - W3 "other amounts" reads w3AbnWithholdingCents (the only
   *   other-amounts-withheld column on BasReturn).
   * - W5 reads w5VoluntaryAgreementCents (voluntary-agreement amounts).
   * - 8A (PAYG instalment payable) reads t9InstalmentAmountCents: T9 is
   *   the effective instalment (T7 varied amount, else T4) — see
   *   BasService.prepareBas.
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
        g3OtherGSTFreeCents: basReturn.g3OtherGSTFreeCents ?? 0,
        g10CapitalPurchasesCents: basReturn.g10CapitalPurchasesCents ?? 0,
        g11NonCapitalPurchasesCents: basReturn.g11NonCapitalPurchasesCents ?? 0,
        label1AGSTOnSalesCents: basReturn.label1AGSTOnSalesCents ?? 0,
        label1BGSTPurchasesCents: basReturn.label1BGSTPurchasesCents ?? 0,
      },
      paygw: {
        w1TotalSalaryWagesCents: basReturn.w1TotalSalaryWagesCents ?? 0,
        w2AmountWithheldCents: basReturn.w2AmountWithheldCents ?? 0,
        w3OtherAmountsCents: basReturn.w3AbnWithholdingCents ?? 0,
        w4TotalPAYGWCents: basReturn.w4TotalPAYGWCents ?? 0,
        w5PAYGWPrepaidCents: basReturn.w5VoluntaryAgreementCents ?? 0,
      },
      paygi: {
        t1InstalmentIncomeCents: basReturn.t1InstalmentIncomeCents ?? 0,
        t2InstalmentRateBasisPts: basReturn.t2InstalmentRateBasisPts ?? 0,
        t4CalculatedAmountCents: basReturn.t4EstimatedTaxCents ?? 0,
        t7VariedAmountCents: basReturn.t7VariedAmountCents ?? 0,
        t9EffectiveAmountCents: basReturn.t9InstalmentAmountCents ?? 0,
      },
      fbt: {
        f1AtoNotifiedCents: basReturn.f1AtoInstalmentCents ?? 0,
        f2EstimatedTotalCents: basReturn.f2EstimatedTotalFBTCents ?? 0,
        f3VariedAmountCents: basReturn.f3VariedAmountCents ?? 0,
      },
      ftc: {
        label7DFuelTaxCreditCents: basReturn.label7DFuelTaxCreditCents ?? 0,
      },
      calculated: {
        label5AInstalmentCreditCents: basReturn.label5AInstalmentCreditCents ?? 0,
        label5BInstalmentDebitCents: basReturn.label5BVariationCreditCents ?? 0,
        label6AInstalmentCreditCents: basReturn.label6ADeferredInstalmentCents ?? 0,
        label6BInstalmentDebitCents: basReturn.label6BDeferredCreditCents ?? 0,
        label8APAYGInstalmentCents: basReturn.t9InstalmentAmountCents ?? 0,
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
        residencyStatus?: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY';
        scaleId?: string;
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
        // Proof of what was queued: the hash lets EVTE/PVT (and any later
        // dispute) show the payload that was transmitted is the payload
        // that was built from the BAS return, byte for byte.
        payloadSha256: sha256CanonicalJson(payload),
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
   * Transmit a BAS lodgement end to end — the one operation BasService
   * needs (see LodgementTransmitter). Builds the payload from the BAS
   * return, queues it idempotently, transmits it, and reports honestly
   * what happened.
   *
   * Idempotent replay: if a submission for this BAS was already ACCEPTED
   * (e.g. lodgeAndPay is retried after a crash between transmission and
   * the status flip), the existing acceptance is returned instead of
   * transmitting twice. A REJECTED / DEAD_LETTER submission is never
   * silently re-transmitted: the caller must inspect it and requeue it
   * deliberately via requeueDeadLetter / a new queue attempt.
   *
   * Never throws for a failed transmission: failures are returned as a
   * status (REJECTED / DEAD_LETTER / QUEUED-for-retry) with the
   * submission id, so the caller can leave the BAS unlodged and audit
   * the attempt. Only a missing BAS return or a missing submission row
   * throws.
   */
  async transmitBasLodgement(
    organisationId: string,
    basReturnId: string,
    actorUserId: string,
    requestId?: string,
  ): Promise<BasLodgementTransmission> {
    const payload = await this.buildBasPayload(organisationId, basReturnId);
    const submission = await this.queueSubmission({
      organisationId,
      type: 'BAS_LODGMENT',
      sourceEntityId: basReturnId,
      sourceEntityType: 'BasReturn',
      payload,
      actorUserId,
      requestId,
    });

    if (submission.status === 'ACCEPTED') {
      // Already transmitted and accepted — replay, do not re-transmit.
      return this.toTransmission(submission);
    }
    if (submission.status === 'REJECTED' || submission.status === 'DEAD_LETTER') {
      return {
        submissionId: submission.id,
        status: submission.status,
        simulated: submission.simulated ?? false,
        errors: [submission.lastError ?? `Submission previously ${submission.status}`],
      };
    }

    // processSubmission's return is authoritative on the outcome; the
    // re-read only supplies the receipt fields from the stored row
    // (a stale re-read must never downgrade a REJECTED to QUEUED).
    const result = await this.processSubmission(submission.id, actorUserId);
    const current = await (this.prisma as any).sbrSubmission.findUnique({
      where: { id: submission.id },
    });
    const transmission = this.toTransmission(current ?? submission);
    transmission.status = result.status as BasLodgementTransmission['status'];
    if (result.status === 'REJECTED' && result.errors) transmission.errors = result.errors;
    if (result.status === 'QUEUED') {
      transmission.errors = [
        `Transmission did not complete; submission ${submission.id} is queued for retry`,
      ];
    }
    return transmission;
  }

  /** Map a stored SbrSubmission row to a transmission result. */
  private toTransmission(submission: {
    id: string;
    status: string;
    atoReceiptId?: string | null;
    atoReferenceNumber?: string | null;
    simulated?: boolean | null;
    isDelayed?: boolean | null;
    lastError?: string | null;
  }): BasLodgementTransmission {
    const simulated = submission.simulated ?? isSimulatedReceipt(submission.atoReceiptId);
    return {
      submissionId: submission.id,
      status: submission.status as BasLodgementTransmission['status'],
      // A simulated receipt is never presented as a real ATO reference.
      receiptId: simulated ? undefined : (submission.atoReceiptId ?? undefined),
      referenceNumber: simulated ? undefined : (submission.atoReferenceNumber ?? undefined),
      simulated,
      isDelayed: submission.isDelayed ?? false,
      errors: submission.lastError ? [submission.lastError] : undefined,
    };
  }

  /**
   * Live-mode gate: the checks that must pass before a payload may leave
   * for a real ATO endpoint. Returns error strings (empty = transmittable).
   * Simulation mode never calls this — the sandbox is allowed to run with
   * the PENDING_REGISTRATION placeholder, which is exactly what it is for.
   */
  validatePayloadForTransmission(payload: SbrPayload): string[] {
    const errors: string[] = [];
    const header = (payload as { header?: Record<string, unknown> }).header ?? {};
    const softwareId = header.dspSoftwareId;
    if (!softwareId || softwareId === 'PENDING_REGISTRATION') {
      errors.push(
        'No DSP software ID registered for this organisation (dspSoftwareId is PENDING_REGISTRATION). ' +
          'Complete ATO DSP registration and store the issued software ID before any live lodgement.',
      );
    }
    if (!header.abn || String(header.abn).replace(/\s/g, '') === '') {
      errors.push('No ABN on the organisation — a live SBR lodgement requires an ABN.');
    }
    return errors;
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

    const simulated = isSimulationMode();

    // Live-mode gate: never let a payload with a placeholder software ID
    // or no ABN reach a real endpoint. This is a validation rejection
    // (permanent — no retry), recorded on the submission with the reason.
    if (!simulated) {
      const validationErrors = this.validatePayloadForTransmission(
        submission.payload as SbrPayload,
      );
      if (validationErrors.length > 0) {
        await (this.prisma as any).sbrSubmission.update({
          where: { id: submissionId },
          data: {
            status: 'REJECTED',
            lastError: validationErrors.join('; '),
            respondedAt: new Date(),
            payloadSha256: sha256CanonicalJson(submission.payload),
          },
        });
        await this.auditService.emitAuditEvent({
          organisationId: submission.organisationId,
          entityType: 'SbrSubmission',
          entityId: submissionId,
          action: 'UPDATE',
          actorUserId,
          metadata: { status: 'REJECTED', reason: 'LIVE_VALIDATION', errors: validationErrors },
        });
        return { status: 'REJECTED', errors: validationErrors };
      }
    } else if (
      (submission.payload as { header?: { dspSoftwareId?: string } }).header?.dspSoftwareId ===
      'PENDING_REGISTRATION'
    ) {
      logger.warn(
        { submissionId: submission.id, type: submission.type },
        'SIMULATION_MODE: payload carries PENDING_REGISTRATION software ID — sandbox only, never transmittable live',
      );
    }

    // The exact XML for this attempt, built from the stored payload. It is
    // recorded on the submission with every outcome below, so the evidence
    // trail shows precisely what was (or would have been) transmitted.
    const xmlService = new SbrXmlService();
    let transmittedXml: string;
    try {
      transmittedXml =
        submission.type === 'BAS_LODGMENT'
          ? xmlService.buildBasXml(submission.payload)
          : xmlService.buildStpXml(submission.payload);
    } catch (error) {
      const message = `Could not build SBR XML for submission: ${error instanceof Error ? error.message : 'Unknown error'}`;
      await (this.prisma as any).sbrSubmission.update({
        where: { id: submissionId },
        data: { status: 'REJECTED', lastError: message, respondedAt: new Date() },
      });
      return { status: 'REJECTED', errors: [message] };
    }
    const proof = {
      simulated,
      transmittedXml,
      endpoint: simulated ? 'SIMULATION' : null,
      transmittedAt: new Date(),
      payloadSha256: sha256CanonicalJson(submission.payload),
    };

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
            ...proof,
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

        return { status: 'SUBMITTED', isDelayed: true, simulated: response.simulated ?? false };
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
            ...proof,
          },
        });

        // If BAS lodgment, update BasReturn.atoReferenceNumber (5.1f) —
        // but ONLY from a real acceptance. A simulated receipt must never
        // land in atoReferenceNumber: that field is what confirmAtoLodgment
        // and every downstream reader treat as a real ATO reference, and a
        // SIMULATED-SBR-REF-* value there would manufacture false proof
        // of lodgement. The simulated receipt stays on this row.
        if (
          submission.type === 'BAS_LODGMENT' &&
          response.referenceNumber &&
          !response.simulated
        ) {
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
          metadata: {
            status: 'ACCEPTED',
            atoReceiptId: response.receiptId,
            simulated: response.simulated ?? false,
          },
        });

        return {
          status: 'ACCEPTED',
          receiptId: response.receiptId,
          simulated: response.simulated ?? false,
        };
      }

      // Rejection — no retry for validation errors
      await (this.prisma as any).sbrSubmission.update({
        where: { id: submissionId },
        data: {
          status: 'REJECTED',
          lastError: response.errors?.join('; ') ?? 'Unknown rejection',
          respondedAt: new Date(),
          ...proof,
        },
      });

      return { status: 'REJECTED', errors: response.errors };
    } catch (error) {
      if (error instanceof SbrNotAvailableError) {
        // Permanent: a prerequisite outside the code is missing (DSP
        // onboarding, credential, whitelisting). Retrying would only
        // re-record the same failure — mark REJECTED with the reason.
        // No transmission was attempted, so endpoint/transmittedAt stay
        // null even though the XML was built: nothing left the building.
        await (this.prisma as any).sbrSubmission.update({
          where: { id: submissionId },
          data: {
            status: 'REJECTED',
            lastError: error.message,
            respondedAt: new Date(),
            ...proof,
            endpoint: null,
            transmittedAt: null,
          },
        });
        await this.auditService.emitAuditEvent({
          organisationId: submission.organisationId,
          entityType: 'SbrSubmission',
          entityId: submissionId,
          action: 'UPDATE',
          actorUserId,
          metadata: { status: 'REJECTED', reason: 'LIVE_NOT_AVAILABLE', error: error.message },
        });
        return { status: 'REJECTED', errors: [error.message] };
      }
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

    const results: Array<{ id: string; atoReceiptId?: string; status: string; error?: string }> =
      [];

    for (const sub of delayed) {
      // Poll ATO for updated status. A poll that cannot reach the ATO is
      // recorded, never papered over: previously the sandbox poll always
      // returned ACCEPTED, which manufactured lodgement proof for a
      // submission the ATO had never seen.
      let pollResult: { status: string; receiptId?: string; referenceNumber?: string };
      try {
        pollResult = await this.pollSubmissionStatus(sub);
      } catch (error) {
        results.push({
          id: sub.id,
          status: 'POLL_FAILED',
          error: error instanceof Error ? error.message : 'Unknown poll error',
        });
        continue;
      }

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
        simulated: true,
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
    //
    // Until that onboarding exists this is a permanent failure, not a
    // transient one: processSubmission records it as REJECTED (never
    // retried, never dead-lettered after four futile retries) with the
    // missing prerequisites named, so the audit trail says exactly what
    // still blocks a live lodgement.
    throw new SbrNotAvailableError(
      'Live SBR lodgment is not available: ATO DSP production onboarding is not complete. ' +
        'Missing prerequisites: (1) DSP production registration and issued software ID, ' +
        '(2) a myID/RAM machine credential stored for this organisation, ' +
        '(3) EVTE/PVT sign-off for this message type, (4) ATO whitelisting of the software ID. ' +
        'Set SIMULATION_MODE=true (the default) to use the sandbox simulation.',
    );
  }

  /**
   * Poll ATO for submission status (for delayed submissions).
   *
   * In simulation mode there is no ATO to poll, so a delayed submission
   * stays delayed: the old code returned ACCEPTED unconditionally, which
   * fabricated lodgement proof. In live mode there is no poll endpoint
   * wired yet — that is a permanent gap (SbrNotAvailableError), not a
   * silent acceptance. When the real poll lands it must return ACCEPTED
   * only on a genuine ATO response carrying a real receipt.
   */
  private async pollSubmissionStatus(submission: {
    id: string;
    atoReceiptId?: string;
  }): Promise<{ status: string; receiptId?: string; referenceNumber?: string }> {
    if (isSimulationMode()) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { status: 'STILL_DELAYED' };
    }

    throw new SbrNotAvailableError(
      'Live SBR status polling is not available: ATO DSP production onboarding is not complete ' +
        '(no poll endpoint, machine credential, or whitelisting yet).',
    );
  }
}
