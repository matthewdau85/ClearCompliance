// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * EmailService redaction tests (security hardening, Nov 2026).
 *
 * The old EmailService logged every email via console.log — which bypasses
 * pino redaction entirely — including the full body of password-reset
 * emails, i.e. the reset token in plaintext on stdout. These tests prove
 * the service no longer uses console.log at all and that a reset token
 * never reaches stdout.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { EmailService } from './emailService.js';

// Minimal Prisma stub: AuditLogService.emitAuditEvent runs inside a
// $transaction and needs $executeRaw + auditLog.findFirst/create on the tx.
function createMockPrisma() {
  const tx = {
    $executeRaw: vi.fn().mockResolvedValue(0),
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'audit_1' }),
    },
  };
  return {
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(tx)),
    $executeRaw: vi.fn().mockResolvedValue(0),
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'audit_1' }),
    },
  };
}

describe('EmailService redaction', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('never uses console.log (which bypasses pino redaction)', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const service = new EmailService(createMockPrisma() as never);
      await service.sendPasswordReset('jo@example.com', 'RESET-TOKEN-SECRET-123', 'org-1');
      await service.sendWelcome('jo@example.com', 'Jo', 'org-1');
      expect(logSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      logSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('never writes a password-reset token to stdout', async () => {
    const chunks: string[] = [];
    const writeSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation(((chunk: unknown) => {
        chunks.push(String(chunk));
        return true;
      }) as never);
    try {
      const service = new EmailService(createMockPrisma() as never);
      await service.sendPasswordReset('jo@example.com', 'RESET-TOKEN-SECRET-123', 'org-1');
      // Allow pino's async writer to deliver to the (mocked) stdout.
      await new Promise((resolve) => setTimeout(resolve, 100));
    } finally {
      writeSpy.mockRestore();
    }
    const text = chunks.join('');
    expect(text).not.toContain('RESET-TOKEN-SECRET-123');
  });
});
