// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for Enum Validators (Phase D)
 */

import { describe, it, expect } from 'vitest';
import { PeriodTypeZod, PeriodStatusZod, AccountTypeZod, LedgerEntryTypeZod } from './enums.js';

describe('PeriodTypeZod', () => {
  it('should accept QUARTERLY', () => {
    const valid = 'QUARTERLY';
    expect(() => PeriodTypeZod.parse(valid)).not.toThrow();
    expect(PeriodTypeZod.parse(valid)).toBe('QUARTERLY');
  });

  it('should accept MONTHLY', () => {
    const valid = 'MONTHLY';
    expect(() => PeriodTypeZod.parse(valid)).not.toThrow();
    expect(PeriodTypeZod.parse(valid)).toBe('MONTHLY');
  });

  it('should reject YEARLY', () => {
    const invalid = 'YEARLY';
    expect(() => PeriodTypeZod.parse(invalid)).toThrow();
  });

  it('should reject lowercase', () => {
    const invalid = 'quarterly';
    expect(() => PeriodTypeZod.parse(invalid)).toThrow();
  });

  it('should reject empty string', () => {
    const invalid = '';
    expect(() => PeriodTypeZod.parse(invalid)).toThrow();
  });
});

describe('PeriodStatusZod', () => {
  it('should accept OPEN', () => {
    const valid = 'OPEN';
    expect(() => PeriodStatusZod.parse(valid)).not.toThrow();
    expect(PeriodStatusZod.parse(valid)).toBe('OPEN');
  });

  it('should accept LOCKED', () => {
    const valid = 'LOCKED';
    expect(() => PeriodStatusZod.parse(valid)).not.toThrow();
    expect(PeriodStatusZod.parse(valid)).toBe('LOCKED');
  });

  it('should reject CLOSED', () => {
    const invalid = 'CLOSED';
    expect(() => PeriodStatusZod.parse(invalid)).toThrow();
  });
});

describe('AccountTypeZod', () => {
  it('should accept all 6 account types', () => {
    const validTypes = ['OPERATING', 'TAX_OBLIGATION', 'REVENUE', 'EXPENSE', 'ASSET', 'LIABILITY'];

    validTypes.forEach((type) => {
      expect(() => AccountTypeZod.parse(type)).not.toThrow();
      expect(AccountTypeZod.parse(type)).toBe(type);
    });
  });

  it('should reject invalid account type', () => {
    const invalid = 'EQUITY';
    expect(() => AccountTypeZod.parse(invalid)).toThrow();
  });

  it('should reject lowercase', () => {
    const invalid = 'operating';
    expect(() => AccountTypeZod.parse(invalid)).toThrow();
  });
});

describe('LedgerEntryTypeZod', () => {
  it('should accept all 20 entry types', () => {
    const validTypes = [
      'FUNDING_ALLOCATED',
      'PAYROLL_GROSS',
      'PAYGW_WITHHELD',
      'GST_COLLECTED',
      'GST_PAID',
      'SUPER_CONTRIBUTED',
      'BAS_PAYMENT',
      'ADJUSTMENT',
      'REVERSAL',
      'ABN_WITHHOLDING',
      'VOLUNTARY_WITHHOLDING',
      'PAYG_INSTALMENT',
      'FBT_INSTALMENT',
      'FUEL_TAX_CREDIT',
      'WET_PAYABLE',
      'LCT_PAYABLE',
      'LCT_REFUNDABLE',
      'NON_CASH_BENEFIT',
      'PAYG_CREDIT',
      'UNCLASSIFIED',
    ];

    validTypes.forEach((type) => {
      expect(() => LedgerEntryTypeZod.parse(type)).not.toThrow();
      expect(LedgerEntryTypeZod.parse(type)).toBe(type);
    });
  });

  it('should reject invalid entry type', () => {
    const invalid = 'CREDIT';
    expect(() => LedgerEntryTypeZod.parse(invalid)).toThrow();
  });

  it('should reject lowercase', () => {
    const invalid = 'adjustment';
    expect(() => LedgerEntryTypeZod.parse(invalid)).toThrow();
  });

  it('should reject partial match', () => {
    const invalid = 'PAYROLL';
    expect(() => LedgerEntryTypeZod.parse(invalid)).toThrow();
  });
});
