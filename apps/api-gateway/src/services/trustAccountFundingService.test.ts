// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it, vi } from 'vitest';
import { TrustAccountFundingService } from './trustAccountFundingService.js';
import {
  InMemoryLinkedBankAccountStore,
  LinkedBankAccountService,
} from './linkedBankAccountService.js';

// 32-byte test key (hex). NEVER a real key; tests only.
const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

async function verifiedAccount() {
  const accounts = new LinkedBankAccountService(new InMemoryLinkedBankAccountStore(), TEST_KEY);
  const created = await accounts.create('org_1', {
    bankName: 'ANZ',
    bsb: '013999',
    accountNumber: '12345678',
    holderLegalName: 'Greenfield Consulting Pty Ltd',
    purpose: 'TRUST',
  });
  await accounts.recordVerification('org_1', created.id, {
    method: 'STATEMENT',
    verified: true,
    notes: 'verified',
  });
  return { accounts, id: created.id };
}

describe('trustAccountFundingService — no evidence, no funding', () => {
  it('funds with matching statement evidence and records the evidence reference', async () => {
    const { accounts, id } = await verifiedAccount();
    let postedInput: {
      organisationId: string;
      accountId: string;
      periodId: string;
      amountCents: number;
      description?: string;
      evidenceReference: string;
    } | undefined;
    const postLedgerEntry = vi.fn(async (input: {
      organisationId: string;
      accountId: string;
      periodId: string;
      amountCents: number;
      description?: string;
      evidenceReference: string;
    }) => {
      postedInput = input;
      return { ledgerEntryId: 'le_1' };
    });
    const svc = new TrustAccountFundingService(accounts, postLedgerEntry);
    const result = await svc.fund({
      organisationId: 'org_1',
      accountId: 'acct_trust',
      amountCents: 50000,
      periodId: 'per_1',
      linkedBankAccountId: id,
      bankEvidence: {
        type: 'STATEMENT',
        statementId: 'ev_1',
        statementSha256: 'a'.repeat(64),
        amountCents: 50000,
        valueDate: '2026-11-28',
      },
      lookups: { statementLine: { amountCents: 50000, valueDate: '2026-11-28' } },
    });
    expect(result.ledgerEntryId).toBe('le_1');
    expect(result.verifiedEvidence).toEqual({
      type: 'STATEMENT',
      reference: 'ev_1',
      verifiedAt: expect.any(String),
    });
    expect(postLedgerEntry).toHaveBeenCalledOnce();
    expect(postedInput?.evidenceReference).toBe('STATEMENT:ev_1');
  });

  it('refuses funding with no bank evidence and posts nothing', async () => {
    const { accounts, id } = await verifiedAccount();
    const postLedgerEntry = vi.fn(async () => ({ ledgerEntryId: 'le_1' }));
    const svc = new TrustAccountFundingService(accounts, postLedgerEntry);
    await expect(
      svc.fund({
        organisationId: 'org_1',
        accountId: 'acct_trust',
        amountCents: 50000,
        periodId: 'per_1',
        linkedBankAccountId: id,
        // @ts-expect-error — deliberately missing evidence: the old call shape
        bankEvidence: undefined,
        lookups: {},
      }),
    ).rejects.toThrow(/Bank evidence is required/);
    expect(postLedgerEntry).not.toHaveBeenCalled();
  });

  it('refuses funding when evidence does not match the amount, and posts nothing', async () => {
    const { accounts, id } = await verifiedAccount();
    const postLedgerEntry = vi.fn(async () => ({ ledgerEntryId: 'le_1' }));
    const svc = new TrustAccountFundingService(accounts, postLedgerEntry);
    await expect(
      svc.fund({
        organisationId: 'org_1',
        accountId: 'acct_trust',
        amountCents: 50001,
        periodId: 'per_1',
        linkedBankAccountId: id,
        bankEvidence: {
          type: 'STATEMENT',
          statementId: 'ev_1',
          statementSha256: 'a'.repeat(64),
          amountCents: 50000,
          valueDate: '2026-11-28',
        },
        lookups: { statementLine: { amountCents: 50000, valueDate: '2026-11-28' } },
      }),
    ).rejects.toThrow(/does not equal/);
    expect(postLedgerEntry).not.toHaveBeenCalled();
  });

  it('refuses funding from an unverified linked account, and posts nothing', async () => {
    const accounts = new LinkedBankAccountService(new InMemoryLinkedBankAccountStore(), TEST_KEY);
    const created = await accounts.create('org_1', {
      bankName: 'ANZ',
      bsb: '013999',
      accountNumber: '12345678',
      holderLegalName: 'Greenfield Consulting Pty Ltd',
      purpose: 'TRUST',
    });
    const postLedgerEntry = vi.fn(async () => ({ ledgerEntryId: 'le_1' }));
    const svc = new TrustAccountFundingService(accounts, postLedgerEntry);
    await expect(
      svc.fund({
        organisationId: 'org_1',
        accountId: 'acct_trust',
        amountCents: 50000,
        periodId: 'per_1',
        linkedBankAccountId: created.id,
        bankEvidence: {
          type: 'STATEMENT',
          statementId: 'ev_1',
          statementSha256: 'a'.repeat(64),
          amountCents: 50000,
          valueDate: '2026-11-28',
        },
        lookups: { statementLine: { amountCents: 50000, valueDate: '2026-11-28' } },
      }),
    ).rejects.toThrow(/not verified/);
    expect(postLedgerEntry).not.toHaveBeenCalled();
  });

  it('funds with a Basiq/CDR transaction match', async () => {
    const { accounts, id } = await verifiedAccount();
    const postLedgerEntry = vi.fn(async () => ({ ledgerEntryId: 'le_2' }));
    const svc = new TrustAccountFundingService(accounts, postLedgerEntry);
    const result = await svc.fund({
      organisationId: 'org_1',
      accountId: 'acct_trust',
      amountCents: 50000,
      periodId: 'per_1',
      linkedBankAccountId: id,
      bankEvidence: {
        type: 'BASIQ_CDR',
        linkedBankAccountId: id,
        basiqTransactionId: 'tx_9',
        amountCents: 50000,
        valueDate: '2026-11-28',
      },
      lookups: {
        basiqTransaction: { basiqTransactionId: 'tx_9', amountCents: 50000, valueDate: '2026-11-28' },
      },
    });
    expect(result.verifiedEvidence.type).toBe('BASIQ_CDR');
    expect(postLedgerEntry).toHaveBeenCalledOnce();
  });
});
