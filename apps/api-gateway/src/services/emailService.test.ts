// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Email Service — notification methods tests.
 *
 * The transport is a mock (console + audit log). These tests assert the
 * messages the mock produces: recipient, subject and body content.
 * The audit-log write is allowed to fail against the bare mock prisma —
 * send() catches it — because what is under test is the message, not
 * the audit chain.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { EmailService } from './emailService.js';
import type { PrismaClient } from '@prisma/client';

describe('EmailService notification methods', () => {
  let logLines: string[];
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logLines = [];
    logSpy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      logLines.push(args.map(String).join(' '));
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
    vi.restoreAllMocks();
  });

  const service = new EmailService({} as unknown as PrismaClient);

  it('sendDueDateReminder: overdue vs due-soon subject, amount and date in body', async () => {
    await service.sendDueDateReminder(
      'owner@example.test',
      'GST_QUARTERLY',
      new Date('2099-01-28T00:00:00.000Z'),
      235900,
      'org_1',
    );
    await service.sendDueDateReminder(
      'owner@example.test',
      'PAYGW_QUARTERLY',
      new Date('2020-01-28T00:00:00.000Z'),
      185900,
      'org_1',
    );

    expect(logLines.join('\n')).toContain('To: owner@example.test');
    expect(logLines.join('\n')).toContain('Subject: Due soon: GST_QUARTERLY — 2099-01-28');
    expect(logLines.join('\n')).toContain('Subject: OVERDUE: PAYGW_QUARTERLY — 2020-01-28');
    expect(logLines.join('\n')).toContain('$2,359.00');
  });

  it('sendApprovalRequest: names the period', async () => {
    await service.sendApprovalRequest(
      'admin@example.test',
      'Q4 2025',
      'Pat Preparer',
      'org_1',
    );

    expect(logLines.join('\n')).toContain('Subject: BAS awaiting approval — Q4 2025');
    expect(logLines.join('\n')).toContain('Q4 2025');
  });

  it('sendErrorAlert: carries the context and message', async () => {
    await service.sendErrorAlert(
      'admin@example.test',
      'Due-date reminders failed',
      'obligation query blew up',
      'org_1',
    );

    expect(logLines.join('\n')).toContain('Subject: [ERROR] Due-date reminders failed');
    expect(logLines.join('\n')).toContain('obligation query blew up');
  });
});
