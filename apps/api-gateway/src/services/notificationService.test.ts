// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Notification Service Tests
 *
 * Verifies the notification plumbing with a capturing fake email sender
 * (no real emails, no real Prisma): due-date reminders go to active
 * OWNER/ADMIN users only, only for obligations due within 7 days,
 * per-org failures alert that org and do not stop the others, approval
 * requests resolve the period label and the requester, and error alerts
 * are best effort.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi } from 'vitest';

import {
  NotificationService,
  formatPeriodLabel,
  type NotificationEmailSender,
} from './notificationService.js';
import type { PrismaClient } from '@prisma/client';

const NOW = new Date('2026-01-20T00:00:00.000Z');
// Horizon: NOW + 7 days = 2026-01-27
const DUE_SOON = new Date('2026-01-23T00:00:00.000Z');
const OVERDUE = new Date('2026-01-15T00:00:00.000Z');
const DUE_LATER = new Date('2026-02-19T00:00:00.000Z');

function capturingSender(): NotificationEmailSender & {
  dueDateReminders: Array<Record<string, unknown>>;
  approvalRequests: Array<Record<string, unknown>>;
  errorAlerts: Array<Record<string, unknown>>;
} {
  const sender = {
    dueDateReminders: [] as Array<Record<string, unknown>>,
    approvalRequests: [] as Array<Record<string, unknown>>,
    errorAlerts: [] as Array<Record<string, unknown>>,
    sendDueDateReminder: vi.fn(async (email: string, obligationType: string, dueDate: Date | string, amountCents: number, organisationId: string) => {
      sender.dueDateReminders.push({ email, obligationType, dueDate, amountCents, organisationId });
    }),
    sendApprovalRequest: vi.fn(async (email: string, periodLabel: string, requestedByName: string | null, organisationId: string) => {
      sender.approvalRequests.push({ email, periodLabel, requestedByName, organisationId });
    }),
    sendErrorAlert: vi.fn(async (email: string, context: string, errorMessage: string, organisationId: string) => {
      sender.errorAlerts.push({ email, context, errorMessage, organisationId });
    }),
  };
  return sender;
}

function createMockPrisma(overrides: Record<string, any> = {}) {
  const prisma: Record<string, any> = {
    organisation: {
      findMany:
        overrides.organisation?.findMany ??
        vi.fn().mockResolvedValue([
          { id: 'org_1', name: 'Org One' },
          { id: 'org_2', name: 'Org Two' },
        ]),
    },
    obligation: {
      findMany:
        overrides.obligation?.findMany ??
        vi.fn().mockImplementation(async (args: any) => {
          if (args.where.organisationId === 'org_1') {
            return [
              { obligationType: 'GST_QUARTERLY', dueDate: DUE_SOON, amountCents: 235900 },
              { obligationType: 'PAYGW_QUARTERLY', dueDate: OVERDUE, amountCents: 185900 },
            ];
          }
          return [];
        }),
    },
    user: {
      findMany:
        overrides.user?.findMany ??
        vi.fn().mockImplementation(async (args: any) => {
          if (args.where.organisationId === 'org_1') {
            return [
              { email: 'owner@org1.example' },
              { email: 'admin@org1.example' },
            ];
          }
          return [{ email: 'owner@org2.example' }];
        }),
      findUnique:
        overrides.user?.findUnique ??
        vi.fn().mockResolvedValue({ name: 'Pat Preparer' }),
    },
    basReturn: {
      findFirst:
        overrides.basReturn?.findFirst ??
        vi.fn().mockResolvedValue({ id: 'bas_1', organisationId: 'org_1', periodId: 'period_q4' }),
    },
    period: {
      findFirst:
        overrides.period?.findFirst ??
        vi.fn().mockResolvedValue({
          id: 'period_q4',
          organisationId: 'org_1',
          periodType: 'QUARTERLY',
          startDate: new Date('2025-10-01T00:00:00.000Z'),
          endDate: new Date('2025-12-31T00:00:00.000Z'),
        }),
    },
  };
  return prisma as unknown as PrismaClient;
}

describe('NotificationService.sendDueDateReminders', () => {
  it('reminds active OWNER/ADMIN users about obligations due within 7 days only', async () => {
    const sender = capturingSender();
    const prisma = createMockPrisma();
    const service = new NotificationService(prisma, sender);

    const result = await service.sendDueDateReminders(NOW);

    expect(result).toEqual({
      organisationsChecked: 2,
      obligationsDue: 2,
      remindersSent: 4, // 2 obligations x 2 recipients (org_1); org_2 has none
      failedOrganisations: [],
    });
    expect(sender.dueDateReminders).toHaveLength(4);
    expect(sender.dueDateReminders.map((r) => r.email)).toEqual([
      'owner@org1.example',
      'admin@org1.example',
      'owner@org1.example',
      'admin@org1.example',
    ]);
    // Overdue obligation is included; nothing for the org with no obligations
    expect(sender.dueDateReminders.map((r) => r.obligationType)).toContain('PAYGW_QUARTERLY');

    // The query window is now + 7 days
    const obligationQuery = (prisma as any).obligation.findMany.mock.calls[0][0];
    expect(obligationQuery.where.status).toBe('PENDING');
    expect(obligationQuery.where.dueDate.lte).toEqual(new Date('2026-01-27T00:00:00.000Z'));

    // Recipients are active OWNER/ADMIN only (MEMBER and inactive excluded)
    const userQuery = (prisma as any).user.findMany.mock.calls[0][0];
    expect(userQuery.where.role).toEqual({ in: ['OWNER', 'ADMIN'] });
    expect(userQuery.where.isActive).toBe(true);
  });

  it('does not remind for obligations due beyond the 7-day window', async () => {
    const sender = capturingSender();
    const prisma = createMockPrisma({
      obligation: {
        findMany: vi.fn().mockImplementation(async (args: any) => {
          // Simulate the DB honouring the lte filter: only DUE_SOON matches
          expect(args.where.dueDate.lte).toEqual(new Date('2026-01-27T00:00:00.000Z'));
          return args.where.organisationId === 'org_1'
            ? [{ obligationType: 'GST_QUARTERLY', dueDate: DUE_SOON, amountCents: 100 }]
            : [];
        }),
      },
    });
    const service = new NotificationService(prisma, sender);

    const result = await service.sendDueDateReminders(NOW);

    expect(result.obligationsDue).toBe(1);
    expect(result.remindersSent).toBe(2);
    expect(sender.dueDateReminders[0]?.dueDate).toEqual(DUE_SOON);
    expect(DUE_LATER.getTime()).toBeGreaterThan(new Date('2026-01-27T00:00:00.000Z').getTime());
  });

  it('sends nothing when an org has no admin recipients', async () => {
    const sender = capturingSender();
    const prisma = createMockPrisma({
      user: { findMany: vi.fn().mockResolvedValue([]) },
    });
    const service = new NotificationService(prisma, sender);

    const result = await service.sendDueDateReminders(NOW);

    expect(result.remindersSent).toBe(0);
    expect(result.failedOrganisations).toEqual([]);
  });

  it('alerts the failing org and continues with the others', async () => {
    const sender = capturingSender();
    const prisma = createMockPrisma({
      obligation: {
        findMany: vi.fn().mockImplementation(async (args: any) => {
          if (args.where.organisationId === 'org_1') {
            throw new Error('obligation query blew up');
          }
          return [];
        }),
      },
    });
    const service = new NotificationService(prisma, sender);

    const result = await service.sendDueDateReminders(NOW);

    expect(result.failedOrganisations).toEqual(['org_1']);
    // Error alert attempted to org_1's admins (2 recipients from the default mock)
    expect(sender.errorAlerts).toHaveLength(2);
    expect(sender.errorAlerts[0]?.context).toBe('Due-date reminders failed');
    expect(sender.errorAlerts[0]?.organisationId).toBe('org_1');
    // org_2 was still processed (checked, no obligations)
    expect(result.organisationsChecked).toBe(2);
  });
});

describe('NotificationService.sendApprovalRequest', () => {
  it('emails admins with the period label and requester name', async () => {
    const sender = capturingSender();
    const prisma = createMockPrisma();
    const service = new NotificationService(prisma, sender);

    const result = await service.sendApprovalRequest('org_1', 'bas_1', 'user_preparer');

    expect(result).toEqual({ sent: 2, periodLabel: 'Q4 2025' });
    expect(sender.approvalRequests).toHaveLength(2);
    expect(sender.approvalRequests[0]).toEqual({
      email: 'owner@org1.example',
      periodLabel: 'Q4 2025',
      requestedByName: 'Pat Preparer',
      organisationId: 'org_1',
    });
  });

  it('throws when the BAS return does not exist', async () => {
    const sender = capturingSender();
    const prisma = createMockPrisma({
      basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
    });
    const service = new NotificationService(prisma, sender);

    await expect(service.sendApprovalRequest('org_1', 'missing', 'user_preparer')).rejects.toThrow(
      'BAS return not found',
    );
    expect(sender.approvalRequests).toHaveLength(0);
  });
});

describe('NotificationService.sendErrorAlert', () => {
  it('emails admins and reports how many were sent', async () => {
    const sender = capturingSender();
    const prisma = createMockPrisma();
    const service = new NotificationService(prisma, sender);

    const result = await service.sendErrorAlert('org_1', 'Payment retry failed', 'gateway timeout');

    expect(result).toEqual({ sent: 2 });
    expect(sender.errorAlerts).toHaveLength(2);
    expect(sender.errorAlerts[0]?.context).toBe('Payment retry failed');
  });

  it('is best effort: one failing recipient does not block the others', async () => {
    const sender = capturingSender();
    sender.sendErrorAlert.mockRejectedValueOnce(new Error('send failed'));
    const prisma = createMockPrisma();
    const service = new NotificationService(prisma, sender);

    const result = await service.sendErrorAlert('org_1', 'ctx', 'boom');

    expect(result.sent).toBe(1);
  });
});

describe('formatPeriodLabel', () => {
  it('builds quarterly and monthly labels', () => {
    expect(formatPeriodLabel('QUARTERLY', new Date('2025-10-01T00:00:00.000Z'))).toBe('Q4 2025');
    expect(formatPeriodLabel('MONTHLY', new Date('2025-10-01T00:00:00.000Z'))).toBe('Oct 2025');
  });
});
