// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AI sanitiser tests (security hardening, Nov 2026).
 *
 * A TFN typed into free text must never reach the US AI provider. These
 * tests pin the masking rules: checksum-gated 9-digit masking, labelled
 * TFNs always masked, ordinary numbers and ABNs left alone, structured
 * values sanitised without touching numbers.
 */

import { describe, it, expect } from 'vitest';
import { sanitizeText, sanitizeForAi, passesTfnChecksum, TFN_REDACTED } from './aiSanitize.js';

// 123 456 782 is a valid TFN (check digit passes) — same fixture as tfnService.test.ts.
const VALID_TFN = '123 456 782';
const VALID_TFN_PLAIN = '123456782';

describe('passesTfnChecksum', () => {
  it('passes for a valid TFN', () => {
    expect(passesTfnChecksum(VALID_TFN_PLAIN)).toBe(true);
  });

  it('fails for a random 9-digit run', () => {
    expect(passesTfnChecksum('123456789')).toBe(false);
  });
});

describe('sanitizeText', () => {
  it('masks a valid TFN with spaces and without', () => {
    expect(sanitizeText(`my TFN is ${VALID_TFN} please help`).text).toContain(TFN_REDACTED);
    expect(sanitizeText(`my TFN is ${VALID_TFN} please help`).text).not.toContain('123 456 782');
    const plain = sanitizeText(`number ${VALID_TFN_PLAIN} here`);
    expect(plain.text).toContain(TFN_REDACTED);
    expect(plain.redactedCount).toBe(1);
  });

  it('masks a labelled TFN even when the checksum does not pass', () => {
    const out = sanitizeText('TFN: 111 222 333');
    expect(out.text).toContain(TFN_REDACTED);
    expect(out.text).not.toContain('111 222 333');
    const out2 = sanitizeText('tax file number 12345678');
    expect(out2.text).toContain(TFN_REDACTED);
  });

  it('does NOT mask ordinary 9-digit numbers that fail the checksum', () => {
    const out = sanitizeText('invoice 123456789 total $1,234.56');
    expect(out.text).toBe('invoice 123456789 total $1,234.56');
    expect(out.redactedCount).toBe(0);
  });

  it('does NOT mask ABNs (public identifier) or amounts', () => {
    const out = sanitizeText('ABN 51 824 753 556, amount 1234567 cents');
    expect(out.text).toBe('ABN 51 824 753 556, amount 1234567 cents');
    expect(out.redactedCount).toBe(0);
  });

  it('counts multiple TFNs', () => {
    const out = sanitizeText(`${VALID_TFN} and ${VALID_TFN_PLAIN}`);
    expect(out.redactedCount).toBe(2);
    expect(out.text).not.toContain('123');
  });

  it('leaves text without TFNs untouched', () => {
    const text = 'What is my PAYGW for the March quarter?';
    expect(sanitizeText(text)).toEqual({ text, redactedCount: 0 });
  });
});

describe('sanitizeForAi', () => {
  it('sanitises strings inside objects without touching numbers', () => {
    const transaction = {
      description: `Payment for ${VALID_TFN}`,
      amountCents: 123456789,
      date: '2026-03-01',
      reference: 'INV-001',
    };
    const { value, redactedCount } = sanitizeForAi(transaction);
    const out = value as typeof transaction;
    expect(out.description).toContain(TFN_REDACTED);
    expect(out.description).not.toContain('123 456 782');
    expect(out.amountCents).toBe(123456789);
    expect(out.date).toBe('2026-03-01');
    expect(redactedCount).toBe(1);
  });

  it('sanitises arrays and nested objects', () => {
    const { value, redactedCount } = sanitizeForAi({
      messages: [{ role: 'user', content: `hi ${VALID_TFN_PLAIN}` }],
    });
    const out = value as { messages: { content: string }[] };
    expect(out.messages[0]!.content).toContain(TFN_REDACTED);
    expect(redactedCount).toBe(1);
  });

  it('does not mutate its input', () => {
    const input = { description: VALID_TFN };
    sanitizeForAi(input);
    expect(input.description).toBe(VALID_TFN);
  });
});
