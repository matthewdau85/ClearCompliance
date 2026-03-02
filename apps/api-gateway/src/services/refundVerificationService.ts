// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Refund Verification Service
 *
 * Implements a 6-state machine for tracking ATO refund verification
 * per TAA 1953 s 8AAZLGA. When a BAS return has a negative Label 9
 * (i.e. the ATO owes a refund), this service manages the lifecycle
 * from REFUND_EXPECTED through to RELEASED or OFFSET.
 *
 * States:
 *   REFUND_EXPECTED  — BAS lodged with negative totalPayableCents
 *   REFUND_NOTIFIED  — ATO has acknowledged the refund claim
 *   INFO_REQUESTED   — ATO has requested additional information
 *   UNDER_REVIEW     — ATO is actively reviewing the refund claim
 *   RELEASED         — Refund has been released to the taxpayer
 *   OFFSET           — Refund has been offset against other tax debts
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { AuditLogService } from './auditLogService.js';

/** Refund verification status values (mirrors Prisma enum) */
export type RefundVerificationStatusType =
  | 'REFUND_EXPECTED'
  | 'REFUND_NOTIFIED'
  | 'INFO_REQUESTED'
  | 'UNDER_REVIEW'
  | 'RELEASED'
  | 'OFFSET';

/** Valid state transitions — key is current state, value is allowed target states */
const VALID_TRANSITIONS: Record<RefundVerificationStatusType, RefundVerificationStatusType[]> = {
  REFUND_EXPECTED: ['REFUND_NOTIFIED', 'INFO_REQUESTED', 'RELEASED', 'OFFSET'],
  REFUND_NOTIFIED: ['INFO_REQUESTED', 'UNDER_REVIEW', 'RELEASED', 'OFFSET'],
  INFO_REQUESTED: ['UNDER_REVIEW', 'RELEASED', 'OFFSET'],
  UNDER_REVIEW: ['INFO_REQUESTED', 'RELEASED', 'OFFSET'],
  RELEASED: [], // Terminal
  OFFSET: [], // Terminal
};

/** Default evidence checklist items for a refund verification */
const DEFAULT_EVIDENCE_CHECKLIST = [
  { id: 'bas_copy', label: 'Copy of lodged BAS return', checked: false },
  { id: 'bank_statement', label: 'Bank statement showing tax payments', checked: false },
  { id: 'source_documents', label: 'Source documents for claimed credits', checked: false },
  { id: 'gst_invoices', label: 'Tax invoices for GST credits claimed', checked: false },
  { id: 'payroll_records', label: 'Payroll records for PAYGW credits', checked: false },
  { id: 'activity_statement', label: 'Previous activity statement history', checked: false },
];

/** Secure messaging templates for ATO refund communication */
export const REFUND_MESSAGING_TEMPLATES = {
  INFO_RESPONSE: {
    id: 'info_response',
    subject: 'Response to ATO Information Request — Refund Verification',
    body: `Dear ATO Officer,

We refer to your information request dated {{infoRequestDate}} regarding the refund claim of {{expectedAmount}} on BAS return {{basReturnId}} for the period ending {{periodEnd}}.

Please find attached the requested documentation:
{{attachmentList}}

Should you require any further information, please do not hesitate to contact us.

Kind regards,
{{orgName}}
ABN: {{abn}}`,
  },
  OBJECTION: {
    id: 'objection',
    subject: 'Formal Objection — Refund Offset/Retention',
    body: `Dear Commissioner of Taxation,

We hereby lodge a formal objection under Part IVC of the Taxation Administration Act 1953 regarding the offset/retention of our refund of {{expectedAmount}} on BAS return {{basReturnId}}.

Grounds for objection:
1. {{objectionGrounds}}

We request that the full refund amount be released within the statutory timeframe.

Kind regards,
{{orgName}}
ABN: {{abn}}`,
  },
  FOLLOW_UP: {
    id: 'follow_up',
    subject: 'Follow-up — Outstanding BAS Refund',
    body: `Dear ATO Officer,

We are writing to follow up on our BAS refund claim of {{expectedAmount}} lodged on {{lodgedDate}} (BAS return {{basReturnId}}).

It has been {{daysElapsed}} days since lodgment. Under the ATO Service Commitment, refunds are typically processed within 14 business days.

Could you please provide an update on the status of this refund?

Kind regards,
{{orgName}}
ABN: {{abn}}`,
  },
};

export interface RefundVerificationTransition {
  newStatus: RefundVerificationStatusType;
  atoNoticeDate?: Date;
  infoRequestDate?: Date;
  releaseDate?: Date;
  retainedAmountCents?: number;
  offsetAmountCents?: number;
  notes?: string;
  evidenceChecklist?: Array<{ id: string; label: string; checked: boolean }>;
}

export interface SlaCheckResult {
  day14Due: boolean;
  day30Due: boolean;
  day60Due: boolean;
  daysElapsed: number;
  nextSlaDate: Date | null;
  nextSlaLabel: string | null;
}

export class RefundVerificationService {
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Create a refund verification record for a BAS return with negative total.
   * Called automatically when a BAS is lodged with totalPayableCents < 0.
   */
  async create(
    organisationId: string,
    basReturnId: string,
    expectedAmountCents: number,
    actorUserId: string,
    requestId?: string,
  ) {
    const verification = await (this.prisma as any).refundVerification.create({
      data: {
        organisationId,
        basReturnId,
        expectedAmountCents: Math.abs(expectedAmountCents),
        status: 'REFUND_EXPECTED',
        evidenceChecklist: DEFAULT_EVIDENCE_CHECKLIST,
      },
    });

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'RefundVerification',
      entityId: verification.id,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        basReturnId,
        expectedAmountCents: Math.abs(expectedAmountCents),
        status: 'REFUND_EXPECTED',
      },
    });

    return verification;
  }

  /**
   * Get the refund verification for a BAS return.
   */
  async getByBasReturnId(organisationId: string, basReturnId: string) {
    return (this.prisma as any).refundVerification.findFirst({
      where: { organisationId, basReturnId },
    });
  }

  /**
   * Transition the refund verification to a new state.
   * Validates the transition against the state machine.
   */
  async transition(
    organisationId: string,
    basReturnId: string,
    input: RefundVerificationTransition,
    actorUserId: string,
    requestId?: string,
  ) {
    const existing = await (this.prisma as any).refundVerification.findFirst({
      where: { organisationId, basReturnId },
    });

    if (!existing) {
      throw new Error('Refund verification not found');
    }

    // Validate transition
    const allowed = VALID_TRANSITIONS[existing.status as RefundVerificationStatusType] ?? [];
    if (!allowed.includes(input.newStatus)) {
      throw new Error(
        `Invalid transition: ${existing.status} → ${input.newStatus}. ` +
          `Allowed: ${allowed.join(', ') || 'none (terminal state)'}`,
      );
    }

    // Build update data
    const updateData: Record<string, unknown> = {
      status: input.newStatus,
    };

    if (input.atoNoticeDate) updateData.atoNoticeDate = input.atoNoticeDate;
    if (input.infoRequestDate) updateData.infoRequestDate = input.infoRequestDate;
    if (input.releaseDate) updateData.releaseDate = input.releaseDate;
    if (input.retainedAmountCents !== undefined)
      updateData.retainedAmountCents = input.retainedAmountCents;
    if (input.offsetAmountCents !== undefined)
      updateData.offsetAmountCents = input.offsetAmountCents;
    if (input.notes !== undefined) updateData.notes = input.notes;
    if (input.evidenceChecklist) updateData.evidenceChecklist = input.evidenceChecklist;

    const updated = await (this.prisma as any).refundVerification.update({
      where: { id: existing.id },
      data: updateData,
    });

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'RefundVerification',
      entityId: existing.id,
      action: 'UPDATE',
      actorUserId,
      requestId,
      metadata: {
        previousStatus: existing.status,
        newStatus: input.newStatus,
        basReturnId,
      },
    });

    return updated;
  }

  /**
   * Check SLA timers for a refund verification.
   *
   * ATO Service Commitment:
   * - Day 14: Standard processing time for electronic lodgment
   * - Day 30: Extended review notification expected
   * - Day 60: Taxpayer may lodge formal objection
   */
  checkSla(createdAt: Date, asAt: Date = new Date()): SlaCheckResult {
    const msPerDay = 24 * 60 * 60 * 1000;
    const daysElapsed = Math.floor((asAt.getTime() - createdAt.getTime()) / msPerDay);

    const day14Due = daysElapsed >= 14;
    const day30Due = daysElapsed >= 30;
    const day60Due = daysElapsed >= 60;

    let nextSlaDate: Date | null = null;
    let nextSlaLabel: string | null = null;

    if (!day14Due) {
      nextSlaDate = new Date(createdAt.getTime() + 14 * msPerDay);
      nextSlaLabel = 'Standard processing (14 days)';
    } else if (!day30Due) {
      nextSlaDate = new Date(createdAt.getTime() + 30 * msPerDay);
      nextSlaLabel = 'Extended review notification (30 days)';
    } else if (!day60Due) {
      nextSlaDate = new Date(createdAt.getTime() + 60 * msPerDay);
      nextSlaLabel = 'Objection window (60 days)';
    }

    return { day14Due, day30Due, day60Due, daysElapsed, nextSlaDate, nextSlaLabel };
  }

  /**
   * Update SLA alert flags on a refund verification.
   * Should be called periodically (e.g., daily scheduled job).
   */
  async updateSlaAlerts(organisationId: string) {
    const pending = await (this.prisma as any).refundVerification.findMany({
      where: {
        organisationId,
        status: { in: ['REFUND_EXPECTED', 'REFUND_NOTIFIED', 'INFO_REQUESTED', 'UNDER_REVIEW'] },
      },
    });

    const results: Array<{ id: string; sla: SlaCheckResult; updated: boolean }> = [];

    for (const v of pending) {
      const sla = this.checkSla(v.createdAt);
      let needsUpdate = false;
      const data: Record<string, boolean> = {};

      if (sla.day14Due && !v.slaDay14Alert) {
        data.slaDay14Alert = true;
        needsUpdate = true;
      }
      if (sla.day30Due && !v.slaDay30Alert) {
        data.slaDay30Alert = true;
        needsUpdate = true;
      }
      if (sla.day60Due && !v.slaDay60Alert) {
        data.slaDay60Alert = true;
        needsUpdate = true;
      }

      if (needsUpdate) {
        await (this.prisma as any).refundVerification.update({
          where: { id: v.id },
          data,
        });
      }

      results.push({ id: v.id, sla, updated: needsUpdate });
    }

    return results;
  }

  /**
   * Get evidence checklist for a refund verification.
   */
  async getEvidenceChecklist(organisationId: string, basReturnId: string) {
    const v = await (this.prisma as any).refundVerification.findFirst({
      where: { organisationId, basReturnId },
      select: { evidenceChecklist: true },
    });

    if (!v) throw new Error('Refund verification not found');
    return (
      (v.evidenceChecklist as Array<{ id: string; label: string; checked: boolean }>) ??
      DEFAULT_EVIDENCE_CHECKLIST
    );
  }

  /**
   * Get a messaging template with placeholder values populated.
   */
  getMessagingTemplate(
    templateId: keyof typeof REFUND_MESSAGING_TEMPLATES,
    values: Record<string, string>,
  ) {
    const template = REFUND_MESSAGING_TEMPLATES[templateId];
    if (!template) throw new Error(`Unknown template: ${templateId}`);

    let subject = template.subject;
    let body = template.body;

    for (const [key, value] of Object.entries(values)) {
      const placeholder = `{{${key}}}`;
      subject = subject.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value);
      body = body.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value);
    }

    return { id: template.id, subject, body };
  }
}
