// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests proving pino log redaction actually redacts (gap 4).
 *
 * These tests log through REAL pino — not a mock — using the production
 * LOG_REDACT_PATHS, and assert on the emitted JSON lines. If a path is
 * missing or misspelled here, the test fails with the secret in cleartext
 * in the captured output, which is the point.
 *
 * Known limit (documented in logRedaction.ts, not tested here because
 * pino cannot do it): a TFN typed into a free-text log MESSAGE is not
 * redacted — only object fields matched by these paths are.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import pino from 'pino';
import { Writable } from 'node:stream';
import { LOG_REDACT_PATHS, LOG_REDACT_CENSOR } from './logRedaction.js';
import { createLogger } from './logger.js';

/** Capture stream that buffers every pino JSON line as a parsed object. */
function captureStream() {
  const lines: Record<string, unknown>[] = [];
  let buf = '';
  const stream = new Writable({
    write(chunk, _enc, cb) {
      buf += chunk.toString();
      let idx: number;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (line) lines.push(JSON.parse(line) as Record<string, unknown>);
      }
      cb();
    },
  });
  return { stream, lines };
}

async function logOne(obj: Record<string, unknown>, msg = 'test event') {
  const { stream, lines } = captureStream();
  const logger = pino({ level: 'info', redact: { paths: LOG_REDACT_PATHS, censor: LOG_REDACT_CENSOR } }, stream);
  logger.info(obj, msg);
  await logger.flush();
  expect(lines).toHaveLength(1);
  return lines[0]!;
}

describe('LOG_REDACT_PATHS (real pino)', () => {
  it('redacts top-level TFN fields', async () => {
    const line = await logOne({ tfn: '123456782', tfnEncrypted: 'ENC==', taxFileNumber: '123456782' });
    expect(line.tfn).toBe(LOG_REDACT_CENSOR);
    expect(line.tfnEncrypted).toBe(LOG_REDACT_CENSOR);
    expect(line.taxFileNumber).toBe(LOG_REDACT_CENSOR);
  });

  it('redacts TFNs nested one and two levels deep', async () => {
    const line = await logOne({
      employee: { tfn: '123456782', givenName: 'Jo' },
      body: { employee: { tfn: '123456782' } },
      payload: { tfn: '123456782' },
      data: { tfnEncrypted: 'ENC==' },
    });
    const employee = line.employee as Record<string, unknown>;
    expect(employee.tfn).toBe(LOG_REDACT_CENSOR);
    expect(employee.givenName).toBe('Jo');
    const body = line.body as Record<string, unknown>;
    expect((body.employee as Record<string, unknown>).tfn).toBe(LOG_REDACT_CENSOR);
    const payload = line.payload as Record<string, unknown>;
    expect(payload.tfn).toBe(LOG_REDACT_CENSOR);
    const data = line.data as Record<string, unknown>;
    expect(data.tfnEncrypted).toBe(LOG_REDACT_CENSOR);
  });

  it('redacts bank-account fields (top-level and nested)', async () => {
    const line = await logOne({
      bsb: '064001',
      accountNumber: '12345678',
      bankAccountNumber: '87654321',
      bank: { bsb: '064001', accountNumber: '12345678', accountName: 'Operating' },
    });
    expect(line.bsb).toBe(LOG_REDACT_CENSOR);
    expect(line.accountNumber).toBe(LOG_REDACT_CENSOR);
    expect(line.bankAccountNumber).toBe(LOG_REDACT_CENSOR);
    const bank = line.bank as Record<string, unknown>;
    expect(bank.bsb).toBe(LOG_REDACT_CENSOR);
    expect(bank.accountNumber).toBe(LOG_REDACT_CENSOR);
    // An account NAME is not a secret and is left alone.
    expect(bank.accountName).toBe('Operating');
  });

  it('redacts card fields', async () => {
    const line = await logOne({ cardNumber: '4111111111111111', cardCvv: '123', cvv: '123' });
    expect(line.cardNumber).toBe(LOG_REDACT_CENSOR);
    expect(line.cardCvv).toBe(LOG_REDACT_CENSOR);
    expect(line.cvv).toBe(LOG_REDACT_CENSOR);
  });

  it('redacts passwords, tokens, hashes and other secrets', async () => {
    const line = await logOne({
      password: 'hunter2',
      passwordHash: '$2b$10$abc',
      token: 'tok_123',
      tokenHash: 'sha256:abc',
      accessToken: 'eyJhbGciOi',
      refreshToken: 'refresh_123',
      clientSecret: 'shh',
      privateKey: '-----BEGIN PRIVATE KEY-----',
      apiKey: 'sk_live_123',
      webhookSecret: 'whsec_123',
    });
    for (const field of [
      'password',
      'passwordHash',
      'token',
      'tokenHash',
      'accessToken',
      'refreshToken',
      'clientSecret',
      'privateKey',
      'apiKey',
      'webhookSecret',
    ]) {
      expect(line[field]).toBe(LOG_REDACT_CENSOR);
    }
  });

  it('redacts TFNs three levels deep (body.employee.contact.tfn)', async () => {
    const line = await logOne({
      body: { employee: { contact: { tfn: '123456782' }, givenName: 'Jo' } },
      data: { nested: { deep: { tfnEncrypted: 'ENC==' } } },
      request: { body: { tfn: '123456782' } },
    });
    const body = line.body as Record<string, unknown>;
    const employee = body.employee as Record<string, unknown>;
    expect((employee.contact as Record<string, unknown>).tfn).toBe(LOG_REDACT_CENSOR);
    expect(employee.givenName).toBe('Jo');
    const data = line.data as Record<string, unknown>;
    expect(
      ((data.nested as Record<string, unknown>).deep as Record<string, unknown>).tfnEncrypted,
    ).toBe(LOG_REDACT_CENSOR);
    const request = line.request as Record<string, unknown>;
    expect((request.body as Record<string, unknown>).tfn).toBe(LOG_REDACT_CENSOR);
  });

  it('redacts reset tokens and MFA/OTP material', async () => {
    const line = await logOne({
      resetToken: 'reset_abc123',
      passwordResetToken: 'prt_456',
      totpSecret: 'JBSWY3DPEHPK3PXP',
      otpCode: '123456',
      recoveryCode: 'rc-789',
      email: 'jo@example.com',
    });
    expect(line.resetToken).toBe(LOG_REDACT_CENSOR);
    expect(line.passwordResetToken).toBe(LOG_REDACT_CENSOR);
    expect(line.totpSecret).toBe(LOG_REDACT_CENSOR);
    expect(line.otpCode).toBe(LOG_REDACT_CENSOR);
    expect(line.recoveryCode).toBe(LOG_REDACT_CENSOR);
    expect(line.email).toBe('jo@example.com');
  });

  it('scrubSensitiveDeep redacts at arbitrary depth without mutating input', async () => {
    const { scrubSensitiveDeep } = await import('./logRedaction.js');
    const input = {
      body: { employee: { contact: { details: { tfn: '123456782' } } } },
      tfnMasked: '*** 6782',
      list: [{ token: 'tok_1' }, { name: 'Jo' }],
    };
    const out = scrubSensitiveDeep(input) as Record<string, unknown>;
    const body = out.body as Record<string, unknown>;
    const employee = body.employee as Record<string, unknown>;
    const contact = employee.contact as Record<string, unknown>;
    const details = contact.details as Record<string, unknown>;
    expect(details.tfn).toBe(LOG_REDACT_CENSOR);
    expect(out.tfnMasked).toBe('*** 6782');
    const list = out.list as Record<string, unknown>[];
    expect(list[0]!.token).toBe(LOG_REDACT_CENSOR);
    expect(list[1]!.name).toBe('Jo');
    // Input not mutated.
    expect(details).not.toBe((input.body.employee.contact as Record<string, unknown>).details);
    expect(
      ((input.body.employee.contact as Record<string, unknown>).details as Record<string, unknown>)
        .tfn,
    ).toBe('123456782');
  });

  it('redacts auth headers in Fastify request shape', async () => {
    const line = await logOne({
      req: { headers: { authorization: 'Bearer abc', cookie: 'session=xyz', 'user-agent': 'test' } },
    });
    const headers = (line.req as Record<string, unknown>).headers as Record<string, unknown>;
    expect(headers.authorization).toBe(LOG_REDACT_CENSOR);
    expect(headers.cookie).toBe(LOG_REDACT_CENSOR);
    expect(headers['user-agent']).toBe('test');
  });

  it('does NOT redact masked TFNs or ordinary fields', async () => {
    const line = await logOne({
      tfnMasked: '*** 6782',
      givenName: 'Jo',
      organisationId: 'org-123',
      grossPayCents: 500000,
    });
    expect(line.tfnMasked).toBe('*** 6782');
    expect(line.givenName).toBe('Jo');
    expect(line.organisationId).toBe('org-123');
    expect(line.grossPayCents).toBe(500000);
  });
});

describe('createLogger wiring (real pino via utils/logger.ts)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redacts TFN and bank fields through the shared service logger', async () => {
    const chunks: string[] = [];
    const writeSpy = vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: unknown) => {
      chunks.push(String(chunk));
      return true;
    }) as never);
    try {
      const logger = createLogger('redaction-wiring-test');
      logger.info({ tfn: '123456782', bsb: '064001', givenName: 'Jo' }, 'wiring check');
      await logger.flush();
      // Allow sonic-boom to deliver to the (mocked) stdout.
      await new Promise((resolve) => setTimeout(resolve, 50));
    } finally {
      writeSpy.mockRestore();
    }

    const text = chunks.join('');
    expect(text).toContain(LOG_REDACT_CENSOR);
    expect(text).not.toContain('123456782');
    expect(text).not.toContain('064001');
    expect(text).toContain('Jo');
  });
});
