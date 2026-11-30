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

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  textContent?: string;
}

export class EmailService {
  private auditLogService: AuditLogService;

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
    // Log to console with [EMAIL] prefix
    console.log(`[EMAIL] To: ${msg.to}`);
    console.log(`[EMAIL] Subject: ${msg.subject}`);
    console.log(`[EMAIL] Body: ${msg.textContent || '(HTML only)'}`);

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
      console.warn('[EMAIL] Failed to create audit log entry for email');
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

  /**
   * Send a due-date reminder for a pending obligation.
   *
   * Used by the daily `send-due-date-reminders` scheduler task (see
   * NotificationService): obligations due within 7 days, or already
   * overdue and still PENDING. Same mock transport as everything else
   * in this service — console + audit log until send() is swapped for
   * SES/SendGrid.
   */
  async sendDueDateReminder(
    email: string,
    obligationType: string,
    dueDate: Date | string,
    amountCents: number,
    organisationId: string,
  ): Promise<void> {
    const due = dueDate instanceof Date ? dueDate : new Date(dueDate);
    const dueLabel = due.toISOString().slice(0, 10);
    const formattedAmount = (amountCents / 100).toLocaleString('en-AU', {
      style: 'currency',
      currency: 'AUD',
    });
    const overdue = due.getTime() < Date.now();

    await this.send(
      {
        to: email,
        subject: `${overdue ? 'OVERDUE' : 'Due soon'}: ${obligationType} — ${dueLabel}`,
        html: `
          <h1>${overdue ? 'Overdue obligation' : 'Obligation due soon'}</h1>
          <p>Your <strong>${obligationType}</strong> obligation of <strong>${formattedAmount}</strong> is due <strong>${dueLabel}</strong>${overdue ? ' and is still outstanding' : ''}.</p>
          <p>Please log in to ClearCompliance to review it and lodge or pay before the due date to avoid penalties and interest.</p>
        `,
        textContent: `${overdue ? 'Overdue' : 'Due soon'}: ${obligationType} ${formattedAmount} due ${dueLabel}. Please log in to ClearCompliance to review it.`,
      },
      organisationId,
    );
  }

  /**
   * Send a client-approval request for a BAS return.
   *
   * Sent to the organisation's OWNER/ADMIN users when a BAS is submitted
   * for approval (see NotificationService.sendApprovalRequest). The call
   * site in BasService is wired when PR #128 (client approval) merges —
   * on main there is no approval flow to hook into yet.
   */
  async sendApprovalRequest(
    email: string,
    periodLabel: string,
    requestedByName: string | null,
    organisationId: string,
  ): Promise<void> {
    await this.send(
      {
        to: email,
        subject: `BAS awaiting approval — ${periodLabel}`,
        html: `
          <h1>BAS awaiting your approval</h1>
          <p>The BAS for <strong>${periodLabel}</strong> has been prepared${requestedByName ? ` by ${requestedByName}` : ''} and is awaiting client approval before it can be lodged.</p>
          <p>Please log in to ClearCompliance to review the figures and approve or reject it.</p>
        `,
        textContent: `The BAS for ${periodLabel} is awaiting your approval before it can be lodged. Please log in to ClearCompliance to review it.`,
      },
      organisationId,
    );
  }

  /**
   * Send an error alert to organisation administrators.
   *
   * For failures scoped to one organisation (e.g. that organisation's
   * due-date reminders could not be sent). System-wide scheduler
   * failures have no single organisation to notify and are logged
   * instead (see SchedulerService).
   */
  async sendErrorAlert(
    email: string,
    context: string,
    errorMessage: string,
    organisationId: string,
  ): Promise<void> {
    await this.send(
      {
        to: email,
        subject: `[ERROR] ${context}`,
        html: `
          <h1 style="color: #dc2626;">Error: ${context}</h1>
          <p>Something went wrong in your ClearCompliance account:</p>
          <p>${errorMessage}</p>
          <p>Please log in to review it, or contact support if the problem continues.</p>
        `,
        textContent: `[ERROR] ${context}: ${errorMessage}`,
      },
      organisationId,
    );
  }
}
