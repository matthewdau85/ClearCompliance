// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  InMemoryLinkedBankAccountStore,
  LinkedBankAccountService,
} from './linkedBankAccountService.js';

// 32-byte test key (hex). NEVER a real key; tests only.
const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function makeService() {
  return new LinkedBankAccountService(new InMemoryLinkedBankAccountStore(), TEST_KEY);
}

describe('linkedBankAccountService — encrypted at rest, masked on read', () => {
  it('creates an account as PENDING and never returns full numbers', async () => {
    const svc = makeService();
    const created = await svc.create('org_1', {
      bankName: 'ANZ',
      bsb: '013999',
      accountNumber: '12345678',
      holderLegalName: 'Greenfield Consulting Pty Ltd',
      purpose: 'TRUST',
    });
    expect(created.verificationStatus).toBe('PENDING');
    expect(created.maskedLast4).toBe('****5678');
    expect(created.bsbMasked).toBe('013-***');
    expect(JSON.stringify(created)).not.toContain('12345678');
    expect(JSON.stringify(created)).not.toContain('013999');
  });

  it('records a statement verification and then allows payment use', async () => {
    const svc = makeService();
    const created = await svc.create('org_1', {
      bankName: 'ANZ',
      bsb: '013999',
      accountNumber: '12345678',
      holderLegalName: 'Greenfield Consulting Pty Ltd',
      purpose: 'TRUST',
    });
    const verified = await svc.recordVerification('org_1', created.id, {
      method: 'STATEMENT',
      verified: true,
      notes: 'Statement Dec 2026 matched name/BSB/last-4',
    });
    expect(verified.verificationStatus).toBe('VERIFIED');
    expect(verified.verificationMethod).toBe('STATEMENT');
    expect(verified.verifiedAt).not.toBeNull();
    const usable = await svc.requireUsableForPayments('org_1', created.id);
    expect(usable.bsb).toBe('013999');
    expect(usable.accountNumber).toBe('12345678');
  });

  it('refuses payment use while PENDING', async () => {
    const svc = makeService();
    const created = await svc.create('org_1', {
      bankName: 'ANZ',
      bsb: '013999',
      accountNumber: '12345678',
      holderLegalName: 'Greenfield Consulting Pty Ltd',
      purpose: 'TRUST',
    });
    await expect(svc.requireUsableForPayments('org_1', created.id)).rejects.toThrow(/not verified/);
  });

  it('requires a note for manual verification', async () => {
    const svc = makeService();
    const created = await svc.create('org_1', {
      bankName: 'ANZ',
      bsb: '013999',
      accountNumber: '12345678',
      holderLegalName: 'Greenfield Consulting Pty Ltd',
      purpose: 'OPERATING',
    });
    await expect(
      svc.recordVerification('org_1', created.id, { method: 'MANUAL', verified: true }),
    ).rejects.toThrow(/requires a note/);
  });

  it('isolates accounts by organisation', async () => {
    const svc = makeService();
    const created = await svc.create('org_1', {
      bankName: 'ANZ',
      bsb: '013999',
      accountNumber: '12345678',
      holderLegalName: 'Greenfield Consulting Pty Ltd',
      purpose: 'TRUST',
    });
    await expect(svc.get('org_2', created.id)).rejects.toThrow(/not found/);
    expect(await svc.list('org_2')).toEqual([]);
    expect(await svc.list('org_1')).toHaveLength(1);
  });

  it('decrypts BSB for a verification attempt without requiring VERIFIED first', async () => {
    const svc = makeService();
    const created = await svc.create('org_1', {
      bankName: 'ANZ',
      bsb: '013999',
      accountNumber: '12345678',
      holderLegalName: 'Greenfield Consulting Pty Ltd',
      purpose: 'TRUST',
    });
    const attempt = await svc.getDecryptedForVerification('org_1', created.id);
    expect(attempt.bsb).toBe('013999');
    expect(attempt.response.verificationStatus).toBe('PENDING');
  });
});
