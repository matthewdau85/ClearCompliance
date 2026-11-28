// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import { BankEvidenceSchema, verifyBankEvidence } from './bankEvidence.js';

describe('bankEvidence — funding requires proof money moved', () => {
  const now = new Date('2026-11-29T00:00:00Z');

  it('accepts a statement line that matches the funding exactly', () => {
    const evidence = BankEvidenceSchema.parse({
      type: 'STATEMENT',
      statementId: 'ev_1',
      statementSha256: 'a'.repeat(64),
      amountCents: 50000,
      valueDate: '2026-11-28',
    });
    const verified = verifyBankEvidence(
      evidence,
      { amountCents: 50000 },
      { statementLine: { amountCents: 50000, valueDate: '2026-11-28' } },
      now,
    );
    expect(verified).toEqual({ type: 'STATEMENT', reference: 'ev_1', verifiedAt: now.toISOString() });
  });

  it('refuses a statement line with a different amount', () => {
    const evidence = BankEvidenceSchema.parse({
      type: 'STATEMENT',
      statementId: 'ev_1',
      statementSha256: 'a'.repeat(64),
      amountCents: 50000,
      valueDate: '2026-11-28',
    });
    expect(() =>
      verifyBankEvidence(
        evidence,
        { amountCents: 50001 },
        { statementLine: { amountCents: 50000, valueDate: '2026-11-28' } },
        now,
      ),
    ).toThrow(/does not equal/);
  });

  it('refuses statement evidence with no matched line supplied', () => {
    const evidence = BankEvidenceSchema.parse({
      type: 'STATEMENT',
      statementId: 'ev_1',
      statementSha256: 'a'.repeat(64),
      amountCents: 50000,
      valueDate: '2026-11-28',
    });
    expect(() => verifyBankEvidence(evidence, { amountCents: 50000 }, {}, now)).toThrow(
      /matched statement line/,
    );
  });

  it('accepts micro-deposits in either order, refuses wrong amounts and expired confirmations', () => {
    const evidence = BankEvidenceSchema.parse({
      type: 'MICRO_DEPOSIT',
      linkedBankAccountId: 'lb_1',
      depositAmountsCents: [7, 23],
    });
    const lookups = {
      microDeposit: {
        expectedCents: [23, 7] as [number, number],
        expiresAt: new Date('2026-12-29T00:00:00Z'),
      },
    };
    expect(
      verifyBankEvidence(evidence, { amountCents: 50000, linkedBankAccountId: 'lb_1' }, lookups, now)
        .type,
    ).toBe('MICRO_DEPOSIT');
    expect(() =>
      verifyBankEvidence(
        evidence,
        { amountCents: 50000, linkedBankAccountId: 'lb_1' },
        { microDeposit: { expectedCents: [23, 8] as [number, number], expiresAt: lookups.microDeposit.expiresAt } },
        now,
      ),
    ).toThrow(/do not match/);
    expect(() =>
      verifyBankEvidence(
        evidence,
        { amountCents: 50000, linkedBankAccountId: 'lb_1' },
        { microDeposit: { expectedCents: [23, 7] as [number, number], expiresAt: new Date('2026-11-01T00:00:00Z') } },
        now,
      ),
    ).toThrow(/expired/);
    expect(() =>
      verifyBankEvidence(
        evidence,
        { amountCents: 50000, linkedBankAccountId: 'lb_2' },
        lookups,
        now,
      ),
    ).toThrow(/different linked bank account/);
  });

  it('accepts a Basiq/CDR transaction match, refuses amount/date/id mismatches', () => {
    const evidence = BankEvidenceSchema.parse({
      type: 'BASIQ_CDR',
      linkedBankAccountId: 'lb_1',
      basiqTransactionId: 'tx_9',
      amountCents: 50000,
      valueDate: '2026-11-28',
    });
    const tx = { basiqTransactionId: 'tx_9', amountCents: 50000, valueDate: '2026-11-28' };
    expect(
      verifyBankEvidence(
        evidence,
        { amountCents: 50000, linkedBankAccountId: 'lb_1' },
        { basiqTransaction: tx },
        now,
      ),
    ).toEqual({ type: 'BASIQ_CDR', reference: 'tx_9', verifiedAt: now.toISOString() });
    expect(() =>
      verifyBankEvidence(
        evidence,
        { amountCents: 50000, linkedBankAccountId: 'lb_1' },
        { basiqTransaction: { ...tx, amountCents: 49999 } },
        now,
      ),
    ).toThrow(/does not equal/);
    expect(() =>
      verifyBankEvidence(
        evidence,
        { amountCents: 50000, linkedBankAccountId: 'lb_1' },
        { basiqTransaction: { ...tx, valueDate: '2026-11-27' } },
        now,
      ),
    ).toThrow(/value date/);
    expect(() =>
      verifyBankEvidence(evidence, { amountCents: 50000, linkedBankAccountId: 'lb_1' }, {}, now),
    ).toThrow(/matched bank transaction/);
  });

  it('rejects evidence with an unknown type at the schema boundary', () => {
    expect(() => BankEvidenceSchema.parse({ type: 'TRUST_ME', amountCents: 1 })).toThrow();
  });
});
