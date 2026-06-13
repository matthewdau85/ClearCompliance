// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Callback & Status Polling Service
 *
 * Handles:
 *   - Webhook signature verification (HMAC-SHA256)
 *   - ATO callback payload parsing
 *   - Submission status updates from ATO responses
 *   - Status polling for delayed/submitted items
 *
 * ATO callback flow:
 *   1. ATO processes submission
 *   2. ATO POSTs to registered callback URL with signed payload
 *   3. ClearCompliance verifies signature
 *   4. Updates SbrSubmission status
 */

import * as crypto from 'crypto';
import type { PrismaClient } from '@prisma/client';
import { AuditLogService } from './auditLogService.js';

/** ATO callback payload structure */
export interface AtoCallbackPayload {
  submissionId: string;
  receiptId: string;
  referenceNumber?: string;
  status: 'ACCEPTED' | 'REJECTED' | 'ERROR';
  errors?: Array<{
    code: string;
    message: string;
    field?: string;
    severity: 'ERROR' | 'WARNING';
  }>;
  processedAt: string;
  messageType: string;
}

/** Verification result */
export interface CallbackVerificationResult {
  verified: boolean;
  error?: string;
  payload?: AtoCallbackPayload;
}

/** Polling result for a submission */
export interface PollingResult {
  submissionId: string;
  status: string;
  receiptId?: string;
  referenceNumber?: string;
  isResolved: boolean;
}

export class AtoCallbackService {
  private auditService: AuditLogService;

  constructor(private readonly prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Get the webhook signing secret from environment.
   */
  private get signingSecret(): string | null {
    return process.env.ATO_WEBHOOK_SECRET ?? null;
  }

  /**
   * Verify an ATO webhook signature.
   *
   * ATO signs callbacks with HMAC-SHA256 using the shared webhook secret.
   * Signature is sent in the X-ATO-Signature header as hex.
   */
  verifySignature(rawBody: string, signature: string): boolean {
    const secret = this.signingSecret;
    if (!secret) return false;

    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    // Constant-time comparison to prevent timing attacks
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
  }

  /**
   * Process an ATO callback: verify signature, parse payload, update submission.
   */
  async processCallback(
    rawBody: string,
    signature: string,
    actorUserId: string,
  ): Promise<CallbackVerificationResult> {
    // Verify signature
    if (!this.verifySignature(rawBody, signature)) {
      return { verified: false, error: 'Invalid webhook signature' };
    }

    // Parse payload
    let payload: AtoCallbackPayload;
    try {
      payload = JSON.parse(rawBody) as AtoCallbackPayload;
    } catch {
      return { verified: false, error: 'Invalid JSON payload' };
    }

    // Validate required fields
    if (!payload.submissionId || !payload.receiptId || !payload.status) {
      return { verified: false, error: 'Missing required fields' };
    }

    // Find the submission by receipt ID
    const submission = await (this.prisma as any).sbrSubmission.findFirst({
      where: { atoReceiptId: payload.receiptId },
    });

    if (!submission) {
      return { verified: true, error: 'Submission not found for receipt ID', payload };
    }

    // Idempotency: once a submission has reached a terminal status, a repeat callback
    // for the same receipt is a duplicate delivery — do not re-apply side effects
    // (BasReturn update, audit event).
    if (submission.status === 'ACCEPTED' || submission.status === 'REJECTED') {
      return { verified: true, payload };
    }

    // Update submission status
    const updateData: Record<string, unknown> = {
      respondedAt: new Date(payload.processedAt),
    };

    if (payload.status === 'ACCEPTED') {
      updateData.status = 'ACCEPTED';
      updateData.atoReferenceNumber = payload.referenceNumber;
      updateData.isDelayed = false;
    } else if (payload.status === 'REJECTED') {
      updateData.status = 'REJECTED';
      updateData.lastError = payload.errors?.map((e) => `${e.code}: ${e.message}`).join('; ');
    } else {
      updateData.status = 'REJECTED';
      updateData.lastError = 'ATO processing error';
    }

    await (this.prisma as any).sbrSubmission.update({
      where: { id: submission.id },
      data: updateData,
    });

    // If BAS lodgment accepted, update BasReturn
    if (
      submission.type === 'BAS_LODGMENT' &&
      payload.status === 'ACCEPTED' &&
      payload.referenceNumber
    ) {
      await (this.prisma as any).basReturn.update({
        where: { id: submission.sourceEntityId },
        data: { atoReferenceNumber: payload.referenceNumber },
      });
    }

    // Audit callback processing
    await this.auditService.emitAuditEvent({
      organisationId: submission.organisationId,
      entityType: 'SbrSubmission',
      entityId: submission.id,
      action: 'UPDATE',
      actorUserId,
      metadata: {
        source: 'ATO_CALLBACK',
        atoStatus: payload.status,
        receiptId: payload.receiptId,
        referenceNumber: payload.referenceNumber,
        errorCount: payload.errors?.length ?? 0,
      },
    });

    return { verified: true, payload };
  }

  /**
   * Poll for status of submitted/delayed submissions.
   * Returns list of submissions that were checked and their updated status.
   */
  async pollPendingSubmissions(organisationId: string): Promise<PollingResult[]> {
    const pending = await (this.prisma as any).sbrSubmission.findMany({
      where: {
        organisationId,
        status: { in: ['SUBMITTED', 'SUBMITTING'] },
      },
      orderBy: { submittedAt: 'asc' },
    });

    const results: PollingResult[] = [];

    for (const sub of pending) {
      // Check if submission has been sitting too long (stale detection)
      const submittedAt = sub.submittedAt ? new Date(sub.submittedAt) : null;
      const ageMs = submittedAt ? Date.now() - submittedAt.getTime() : 0;
      const isStale = ageMs > 24 * 60 * 60 * 1000; // 24 hours

      if (isStale && !sub.isDelayed) {
        // Mark as delayed if stale
        await (this.prisma as any).sbrSubmission.update({
          where: { id: sub.id },
          data: { isDelayed: true, delayReason: 'No response after 24 hours' },
        });
      }

      results.push({
        submissionId: sub.id,
        status: sub.status,
        receiptId: sub.atoReceiptId,
        referenceNumber: sub.atoReferenceNumber,
        isResolved: sub.status === 'ACCEPTED' || sub.status === 'REJECTED',
      });
    }

    return results;
  }

  /**
   * Check if webhook verification is configured.
   */
  isWebhookConfigured(): boolean {
    return this.signingSecret !== null && this.signingSecret.length >= 32;
  }

  /**
   * Generate a test webhook signature for development.
   */
  generateTestSignature(payload: string): string | null {
    const secret = this.signingSecret;
    if (!secret) return null;
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }
}
