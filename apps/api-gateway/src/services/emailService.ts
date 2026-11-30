// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Email Service
 *
 * Mock email service that logs emails to console and creates audit log entries.
 * In production, swap the send() implementation for SES/SendGrid.
 */

import type { PrismaClient } from '@prisma/client';
import { AuditLogService } from './auditLogService.js';
import { createLogger } from '../utils/logger.js';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  textContent?: string;
}

export class EmailService {
  private auditLogService: AuditLogService;
  private readonly logger = createLogger('email');

  constructor(prisma: PrismaClient) {
    this.auditLogService = new AuditLogService(prisma);
  }

  /**
   * Send an email message.
   *
   * In dev/mock mode: logs to console with [EMAIL] prefix.
   * In production: replace this implementation with SES/SendGrid.
   */
  async send(msg: EmailMessage, organisationId: string, actorUserId?: string): Promise<void> {
    // Structured log via pino (NOT console.log — console bypasses pino
    // redaction entirely). Log recipient + subject + body LENGTH only.
    // NEVER log the body: password-reset emails carry the reset token in
    // plaintext, and the old console.log call wrote it straight to stdout.
    this.logger.info(
      {
        to: msg.to,
        subject: msg.subject,
        bodyLength: (msg.textContent ?? msg.html ?? '').length,
      },
      '[EMAIL] Sending email',
    );

    // Create AuditLog entry
    try {
      await this.auditLogService.emitAuditEvent({
        organisationId,
        entityType: 'EMAIL',
        entityId: msg.to,
        action: 'CREATE',
        actorUserId: actorUserId ?? null,
        metadata: {
          subject: msg.subject,
          recipient: msg.to,
        },
      });
    } catch {
      // Audit failure should not block email sending
      this.logger.warn('[EMAIL] Failed to create audit log entry for email');
    }
  }

  /**
   * Send a welcome email to a new user.
   */
  async sendWelcome(
    email: string,
    name: string,
    organisationId: string,
    actorUserId?: string,
  ): Promise<void> {
    await this.send(
      {
        to: email,
        subject: 'Welcome to ClearCompliance',
        html: `
          <h1>Welcome to ClearCompliance, ${name}!</h1>
          <p>Your account has been created. You can now log in and start managing your tax compliance.</p>
          <p>If you have any questions, please contact your organisation administrator.</p>
        `,
        textContent: `Welcome to ClearCompliance, ${name}! Your account has been created. You can now log in and start managing your tax compliance.`,
      },
      organisationId,
      actorUserId,
    );
  }

  /**
   * Send a team invitation email.
   */
  async sendTeamInvite(
    email: string,
    orgName: string,
    inviterName: string,
    role: string,
    organisationId: string,
    actorUserId?: string,
  ): Promise<void> {
    await this.send(
      {
        to: email,
        subject: `You've been invited to ${orgName} on ClearCompliance`,
        html: `
          <h1>You've been invited to join ${orgName}</h1>
          <p>${inviterName} has invited you to join <strong>${orgName}</strong> as a <strong>${role}</strong> on ClearCompliance.</p>
          <p>Log in to your account to get started with tax compliance management.</p>
        `,
        textContent: `${inviterName} has invited you to join ${orgName} as a ${role} on ClearCompliance. Log in to your account to get started.`,
      },
      organisationId,
      actorUserId,
    );
  }

  /**
   * Send a password reset email.
   */
  async sendPasswordReset(
    email: string,
    resetToken: string,
    organisationId: string,
  ): Promise<void> {
    await this.send(
      {
        to: email,
        subject: 'Password Reset - ClearCompliance',
        html: `
          <h1>Password Reset Request</h1>
          <p>A password reset was requested for your ClearCompliance account.</p>
          <p>Your reset token is: <code>${resetToken}</code></p>
          <p>If you did not request this reset, please ignore this email.</p>
        `,
        textContent: `A password reset was requested for your ClearCompliance account. Your reset token is: ${resetToken}. If you did not request this reset, please ignore this email.`,
      },
      organisationId,
    );
  }

  /**
   * Send a BAS lodgment notification email.
   */
  async sendBasLodged(
    email: string,
    periodLabel: string,
    amount: number,
    organisationId: string,
  ): Promise<void> {
    const formattedAmount = (amount / 100).toLocaleString('en-AU', {
      style: 'currency',
      currency: 'AUD',
    });

    await this.send(
      {
        to: email,
        subject: `BAS Lodged - ${periodLabel}`,
        html: `
          <h1>BAS Successfully Lodged</h1>
          <p>Your Business Activity Statement for <strong>${periodLabel}</strong> has been lodged.</p>
          <p>Total payable: <strong>${formattedAmount}</strong></p>
          <p>Visit ClearCompliance to view the full details and payment status.</p>
        `,
        textContent: `Your BAS for ${periodLabel} has been lodged. Total payable: ${formattedAmount}. Visit ClearCompliance for full details.`,
      },
      organisationId,
    );
  }

  /**
   * Send a compliance alert notification email.
   */
  async sendComplianceAlert(
    email: string,
    alertTitle: string,
    severity: string,
    organisationId: string,
  ): Promise<void> {
    const severityColor =
      severity === 'CRITICAL'
        ? '#dc2626'
        : severity === 'ERROR'
          ? '#ea580c'
          : severity === 'WARNING'
            ? '#ca8a04'
            : '#2563eb';

    await this.send(
      {
        to: email,
        subject: `[${severity}] Compliance Alert: ${alertTitle}`,
        html: `
          <h1 style="color: ${severityColor};">${severity}: ${alertTitle}</h1>
          <p>A compliance alert has been raised in your ClearCompliance account.</p>
          <p>Please log in to review the alert and take appropriate action.</p>
        `,
        textContent: `[${severity}] Compliance Alert: ${alertTitle}. Please log in to ClearCompliance to review the alert.`,
      },
      organisationId,
    );
  }
}
