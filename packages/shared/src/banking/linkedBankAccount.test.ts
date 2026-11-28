// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  CreateLinkedBankAccountSchema,
  assertUsableForPayments,
  isValidAccountNumber,
  isValidBsb,
  last4,
  maskAccountNumber,
  maskBsb,
} from './linkedBankAccount.js';

describe('linkedBankAccount (shared contracts)', () => {
  it('accepts a valid BSB and account number', () => {
    expect(isValidBsb('063000')).toBe(true);
    expect(isValidAccountNumber('12345678')).toBe(true);
  });

  it('rejects malformed BSB / account numbers', () => {
    expect(isValidBsb('63000')).toBe(false);
    expect(isValidBsb('063-000')).toBe(false);
    expect(isValidBsb('abcdef')).toBe(false);
    expect(isValidAccountNumber('123')).toBe(false);
    expect(isValidAccountNumber('123456789012345678901')).toBe(false);
    expect(isValidAccountNumber('12 34')).toBe(false);
  });

  it('masks account numbers to last-4 only', () => {
    expect(maskAccountNumber('12345678')).toBe('****5678');
    expect(maskAccountNumber('123')).toBe('****');
    expect(last4('12345678')).toBe('5678');
  });

  it('masks a BSB to its first three digits', () => {
    expect(maskBsb('063000')).toBe('063-***');
    expect(maskBsb('bad')).toBe('***-***');
  });

  it('requires holder legal name and purpose on creation', () => {
    const parsed = CreateLinkedBankAccountSchema.parse({
      bankName: 'ANZ',
      bsb: '013999',
      accountNumber: '12345678',
      holderLegalName: 'Greenfield Consulting Pty Ltd',
      purpose: 'TRUST',
    });
    expect(parsed.holderLegalName).toBe('Greenfield Consulting Pty Ltd');
    expect(() =>
      CreateLinkedBankAccountSchema.parse({
        bankName: 'ANZ',
        bsb: '013999',
        accountNumber: '12345678',
        holderLegalName: '',
        purpose: 'TRUST',
      }),
    ).toThrow();
  });

  it('fails closed for PENDING and non-ACTIVE accounts', () => {
    expect(() =>
      assertUsableForPayments({ status: 'ACTIVE', verificationStatus: 'PENDING' }),
    ).toThrow(/not verified/);
    expect(() =>
      assertUsableForPayments({ status: 'SUSPENDED', verificationStatus: 'VERIFIED' }),
    ).toThrow(/SUSPENDED/);
    expect(() =>
      assertUsableForPayments({ status: 'ACTIVE', verificationStatus: 'VERIFIED' }),
    ).not.toThrow();
  });
});
