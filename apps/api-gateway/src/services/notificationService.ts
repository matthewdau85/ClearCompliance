// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Notification Service
 *
 * The plumbing between events in the system and the people who need to
 * know about them, built on EmailService (mock transport: console +
 * audit log — see emailService.ts; swap send() for SES/SendGrid for
 * real delivery).
 *
 * Three notification types:
 * - Due-date reminders: daily scheduler task; PENDING obligations due
 *   within 7 days (or already overdue) → OWNER/ADMIN users.
 * - Approval requests: a BAS submitted for client approval → OWNER/ADMIN
 *   users. The method is complete and tested; the call site is a
 *   follow-up — on main there is no approval flow yet (PR #128 adds
 *   BasService.requestApproval; wire it there with
 *   `new NotificationService(prisma)` once that merges).
 * - Error alerts: failures scoped to one organisation → that org's
 *   OWNER/ADMIN users (best effort; a failed alert is logged, never
 *   thrown, so alerting can never break the operation it reports on).
 *
 * Recipients are always the organisation's active OWNER and ADMIN users
 * — the people who can act on the notification. MEMBER users and
 * inactive accounts never receive them.
 *
 * No notification is ever sent to a real person by this service as it
 * stands: EmailService is a mock. When a real sender is wired in, the
 * same recipient rules apply.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { EmailService } from './emailService.js';

/** The EmailService methods this service uses — structural, so tests can
 * substitute a capturing fake without a real Prisma client. */
export interface NotificationEmailSender {
  sendDueDateReminder(
    email: string,
    obligationType: string,
    dueDate: Date | string,
    amountCents: number,
    organisationId: string,
  ): Promise<void>;
  sendApprovalRequest(
    email: string,
    periodLabel: string,
    requestedByName: string | null,
    organisationId: string,
  ): Promise<void>;
  sendErrorAlert(
    email: string,
    context: string,
    errorMessage: string,
    organisationId: string,
  ): Promise<void>;
}

export interface DueDateReminderResult {
  organisationsChecked: number;
  obligationsDue: number;
  remindersSent: number;
  /** Organisation IDs whose reminders failed (error alert attempted). */
  failedOrganisations: string[];
}

/** Remind about obligations due within this many days (incl. overdue). */
export const DUE_DATE_REMINDER_WINDOW_DAYS = 7;

export class NotificationService {
  private readonly email: NotificationEmailSender;

  constructor(
    private prisma: PrismaClient,
    emailService?: NotificationEmailSender,
  ) {
    this.email = emailService ?? new EmailService(prisma);
  }

  /**
   * Active OWNER/ADMIN users of an organisation — the notification
   * recipients. MEMBER users cannot approve a BAS or act on an
   * obligation, so they are not notified.
   */
  async getAdminRecipients(organisationId: string): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: {
        organisationId,
        role: { in: ['OWNER', 'ADMIN'] },
        isActive: true,
      },
      select: { email: true },
    });
    return users.map((u: { email: string }) => u.email);
  }

  /**
   * Send due-date reminders for every organisation.
   *
   * For each org: PENDING obligations with dueDate <= now + 7 days
   * (this includes overdue ones) → one reminder per obligation per
   * admin recipient. A failure for one org never stops the others: the
   * org's admins get an error alert (best effort) and the org is listed
   * in `failedOrganisations`.
   *
   * Runs daily (scheduler task `send-due-date-reminders`), so an
   * obligation due within 7 days produces at most one reminder per day.
   * Per-obligation dedup beyond that (a NotificationLog) is a follow-up.
   */
  async sendDueDateReminders(now: Date = new Date()): Promise<DueDateReminderResult> {
    const horizon = new Date(now.getTime() + DUE_DATE_REMINDER_WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const organisations = await this.prisma.organisation.findMany({
      select: { id: true, name: true },
    });

    const result: DueDateReminderResult = {
      organisationsChecked: organisations.length,
      obligationsDue: 0,
      remindersSent: 0,
      failedOrganisations: [],
    };

    for (const org of organisations as Array<{ id: string; name: string }>) {
      try {
        const obligations = await this.prisma.obligation.findMany({
          where: {
            organisationId: org.id,
            status: 'PENDING',
            dueDate: { lte: horizon },
          },
          orderBy: { dueDate: 'asc' },
        });
        if (obligations.length === 0) continue;

        const recipients = await this.getAdminRecipients(org.id);
        if (recipients.length === 0) continue;

        result.obligationsDue += obligations.length;
        for (const obligation of obligations as Array<{
          obligationType: string;
          dueDate: Date;
          amountCents: number;
        }>) {
          for (const email of recipients) {
            await this.email.sendDueDateReminder(
              email,
              obligation.obligationType,
              obligation.dueDate,
              obligation.amountCents,
              org.id,
            );
            result.remindersSent += 1;
          }
        }
      } catch (err) {
        result.failedOrganisations.push(org.id);
        // Best-effort error alert to the same org's admins; never throw.
        try {
          const recipients = await this.getAdminRecipients(org.id).catch(() => []);
          for (const email of recipients) {
            await this.email.sendErrorAlert(
              email,
              'Due-date reminders failed',
              `Due-date reminders for ${org.name ?? org.id} could not be sent: ${(err as Error).message}`,
              org.id,
            );
          }
        } catch {
          // Alerting failed too — the caller logs the failure list.
        }
      }
    }

    return result;
  }

  /**
   * Notify an organisation's admins that a BAS is awaiting approval.
   *
   * Call this from BasService.requestApproval once PR #128 merges.
   * Returns how many admins were emailed (0 when the org has no active
   * OWNER/ADMIN users — not an error).
   */
  async sendApprovalRequest(
    organisationId: string,
    basReturnId: string,
    requestedByUserId: string,
  ): Promise<{ sent: number; periodLabel: string }> {
    const basReturn = await this.prisma.basReturn.findFirst({
      where: { id: basReturnId, organisationId },
    });
    if (!basReturn) {
      throw new Error('BAS return not found');
    }

    const period = await this.prisma.period.findFirst({
      where: { id: (basReturn as { periodId: string }).periodId, organisationId },
    });
    const periodLabel = period
      ? formatPeriodLabel(period.periodType as string, period.startDate as Date)
      : basReturnId;

    const requester = await this.prisma.user.findUnique({
      where: { id: requestedByUserId },
      select: { name: true },
    });

    const recipients = await this.getAdminRecipients(organisationId);
    for (const email of recipients) {
      await this.email.sendApprovalRequest(
        email,
        periodLabel,
        (requester as { name: string | null } | null)?.name ?? null,
        organisationId,
      );
    }
    return { sent: recipients.length, periodLabel };
  }

  /**
   * Send an error alert to an organisation's admins.
   *
   * Best effort: a failure to send is swallowed — alerting must never
   * break the operation it reports on. Returns how many admins were
   * emailed.
   */
  async sendErrorAlert(
    organisationId: string,
    context: string,
    errorMessage: string,
  ): Promise<{ sent: number }> {
    const recipients = await this.getAdminRecipients(organisationId);
    let sent = 0;
    for (const email of recipients) {
      try {
        await this.email.sendErrorAlert(email, context, errorMessage, organisationId);
        sent += 1;
      } catch {
        // One failed recipient must not block the others.
      }
    }
    return { sent };
  }
}

/** Q4 2025 for quarterly periods, "Oct 2025" for monthly — same rule as
 * the evidence PDF route and the BAS working-paper service. */
export function formatPeriodLabel(periodType: string, startDate: Date): string {
  const quarter = Math.ceil((startDate.getMonth() + 1) / 3);
  const year = startDate.getFullYear();
  return periodType === 'QUARTERLY'
    ? `Q${quarter} ${year}`
    : `${startDate.toLocaleString('en-AU', { month: 'short' })} ${year}`;
}
