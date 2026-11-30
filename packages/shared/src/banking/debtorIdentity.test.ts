// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import { isForbiddenDebtorName, requireRealDebtorIdentity } from './debtorIdentity.js';

describe('debtorIdentity — no invented defaults', () => {
  it('accepts a real legal name with BSB and account', () => {
    expect(
      requireRealDebtorIdentity({
        debtorName: 'Greenfield Consulting Pty Ltd',
        debtorBSB: '063000',
        debtorAccountNumber: '12345678',
      }),
    ).toEqual({
      debtorName: 'Greenfield Consulting Pty Ltd',
      debtorBSB: '063000',
      debtorAccountNumber: '12345678',
    });
  });

  it('refuses a missing debtor name instead of inventing one', () => {
    expect(() =>
      requireRealDebtorIdentity({ debtorBSB: '063000', debtorAccountNumber: '12345678' }),
    ).toThrow(/Debtor name is required/);
    expect(() =>
      requireRealDebtorIdentity({
        debtorName: '   ',
        debtorBSB: '063000',
        debtorAccountNumber: '12345678',
      }),
    ).toThrow(/Debtor name is required/);
  });

  it('refuses the invented "APGMS Trust" default and its variants', () => {
    for (const name of ['APGMS Trust', 'apgms trust', '  APGMS Trust  ', 'APGMS', 'Trust Account', 'Test']) {
      expect(isForbiddenDebtorName(name)).toBe(true);
      expect(() =>
        requireRealDebtorIdentity({
          debtorName: name,
          debtorBSB: '063000',
          debtorAccountNumber: '12345678',
        }),
      ).toThrow(/placeholder/);
    }
  });

  it('refuses malformed BSB / account even with a real name', () => {
    expect(() =>
      requireRealDebtorIdentity({
        debtorName: 'Greenfield Consulting Pty Ltd',
        debtorBSB: '63000',
        debtorAccountNumber: '12345678',
      }),
    ).toThrow(/BSB/);
    expect(() =>
      requireRealDebtorIdentity({
        debtorName: 'Greenfield Consulting Pty Ltd',
        debtorBSB: '063000',
        debtorAccountNumber: '12',
      }),
    ).toThrow(/account number/);
  });

  it('normalises extra whitespace in a real name', () => {
    expect(
      requireRealDebtorIdentity({
        debtorName: '  Greenfield   Consulting  Pty Ltd ',
        debtorBSB: '063000',
        debtorAccountNumber: '12345678',
      }).debtorName,
    ).toBe('Greenfield Consulting Pty Ltd');
  });
});
