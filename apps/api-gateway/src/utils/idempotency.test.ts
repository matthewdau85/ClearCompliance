// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for Idempotency Utilities (Phase C)
 */

import { describe, it, expect } from 'vitest';
import { computeRequestFingerprint, redactResponse } from './idempotency.js';

describe('computeRequestFingerprint', () => {
  it('should produce deterministic fingerprint for same input', () => {
    const fp1 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {
      accountId: 'acc-1',
      amountCents: 100,
    });
    const fp2 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {
      accountId: 'acc-1',
      amountCents: 100,
    });
    expect(fp1.fingerprint).toBe(fp2.fingerprint);
    expect(fp1.fingerprint).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex
  });

  it('should handle key order independence (canonical JSON)', () => {
    const fp1 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {
      accountId: 'acc-1',
      amountCents: 100,
      description: 'test',
    });
    const fp2 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {
      description: 'test',
      amountCents: 100,
      accountId: 'acc-1',
    });
    expect(fp1.fingerprint).toBe(fp2.fingerprint);
  });

  it('should produce different fingerprints for different orgs', () => {
    const fp1 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {});
    const fp2 = computeRequestFingerprint('org-2', 'POST', '/ledger/entries', {});
    expect(fp1.fingerprint).not.toBe(fp2.fingerprint);
  });

  it('should produce different fingerprints for different endpoints', () => {
    const fp1 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {
      accountId: 'acc-1',
    });
    const fp2 = computeRequestFingerprint('org-1', 'POST', '/periods', {
      accountId: 'acc-1',
    });
    expect(fp1.fingerprint).not.toBe(fp2.fingerprint);
  });

  it('should produce different fingerprints for different methods', () => {
    const fp1 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {});
    const fp2 = computeRequestFingerprint('org-1', 'PUT', '/ledger/entries', {});
    expect(fp1.fingerprint).not.toBe(fp2.fingerprint);
  });

  it('should produce different fingerprints for different bodies', () => {
    const fp1 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {
      accountId: 'acc-1',
    });
    const fp2 = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {
      accountId: 'acc-2',
    });
    expect(fp1.fingerprint).not.toBe(fp2.fingerprint);
  });

  it('should include endpoint in result', () => {
    const fp = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {});
    expect(fp.endpoint).toBe('POST /ledger/entries');
  });

  it('should handle empty body', () => {
    const fp = computeRequestFingerprint('org-1', 'POST', '/ledger/entries', {});
    expect(fp.fingerprint).toBeDefined();
    expect(fp.fingerprint.length).toBe(64); // SHA-256 hex string length
  });
});

describe('redactResponse', () => {
  it('should redact entry.metadata', () => {
    const response = {
      entry: {
        id: 'entry-1',
        accountId: 'acc-1',
        amountCents: 100,
        metadata: '{"reversesEntryId":"entry-0"}',
      },
    };
    const redacted = redactResponse(response) as any;
    expect(redacted.entry.metadata).toBe('[REDACTED]');
    expect(redacted.entry.id).toBe('entry-1');
    expect(redacted.entry.accountId).toBe('acc-1');
    expect(redacted.entry.amountCents).toBe(100);
  });

  it('should not modify response without sensitive fields', () => {
    const response = {
      entry: {
        id: 'entry-1',
        accountId: 'acc-1',
        amountCents: 100,
      },
    };
    const redacted = redactResponse(response) as any;
    expect(redacted.entry.id).toBe('entry-1');
    expect(redacted.entry.accountId).toBe('acc-1');
    expect(redacted.entry.amountCents).toBe(100);
    expect(redacted.entry.metadata).toBeUndefined();
  });

  it('should handle non-object responses', () => {
    expect(redactResponse(null)).toBe(null);
    expect(redactResponse('string')).toBe('string');
    expect(redactResponse(123)).toBe(123);
    expect(redactResponse(undefined)).toBe(undefined);
  });

  it('should handle response without entry field', () => {
    const response = { success: true, count: 5 };
    const redacted = redactResponse(response);
    expect(redacted).toEqual({ success: true, count: 5 });
  });

  it('should handle entry without metadata', () => {
    const response = {
      entry: {
        id: 'entry-1',
      },
    };
    const redacted = redactResponse(response) as any;
    expect(redacted.entry.id).toBe('entry-1');
    expect(redacted.entry.metadata).toBeUndefined();
  });
});
