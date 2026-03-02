// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for Common Validators (Phase D)
 */

import { describe, it, expect } from 'vitest';
import { IsoUtcZod, CuidZod, MoneyAmountZod, AccountCodeZod } from './common.js';

describe('IsoUtcZod', () => {
  it('should accept valid ISO-8601 UTC timestamp', () => {
    const valid = '2024-01-15T10:30:00.000Z';
    expect(() => IsoUtcZod.parse(valid)).not.toThrow();
  });

  it('should accept midnight timestamp', () => {
    const valid = '2024-01-01T00:00:00.000Z';
    expect(() => IsoUtcZod.parse(valid)).not.toThrow();
  });

  it('should reject timestamp without Z', () => {
    const invalid = '2024-01-15T10:30:00.000';
    expect(() => IsoUtcZod.parse(invalid)).toThrow('Must be ISO-8601 UTC timestamp ending with Z');
  });

  it('should reject date without time', () => {
    const invalid = '2024-01-15';
    expect(() => IsoUtcZod.parse(invalid)).toThrow();
  });

  it('should reject timestamp with timezone offset', () => {
    const invalid = '2024-01-15T10:30:00.000+10:00';
    expect(() => IsoUtcZod.parse(invalid)).toThrow();
  });

  it('should reject invalid date format', () => {
    const invalid = '15-01-2024T10:30:00.000Z';
    expect(() => IsoUtcZod.parse(invalid)).toThrow();
  });
});

describe('CuidZod', () => {
  it('should accept valid CUID', () => {
    const valid = 'clq1234567890abcdefgh';
    expect(() => CuidZod.parse(valid)).not.toThrow();
  });

  it('should accept readable IDs (demo fixtures use non-CUID strings)', () => {
    const readable = 'demo_user_owner';
    expect(() => CuidZod.parse(readable)).not.toThrow();
  });

  it('should reject empty string', () => {
    const invalid = '';
    expect(() => CuidZod.parse(invalid)).toThrow();
  });

  it('should reject number', () => {
    const invalid = 123;
    expect(() => CuidZod.parse(invalid)).toThrow();
  });
});

describe('MoneyAmountZod', () => {
  it('should accept positive integer cents', () => {
    const valid = 100000; // $1,000.00
    expect(() => MoneyAmountZod.parse(valid)).not.toThrow();
  });

  it('should accept negative integer cents', () => {
    const valid = -50000; // -$500.00
    expect(() => MoneyAmountZod.parse(valid)).not.toThrow();
  });

  it('should accept zero', () => {
    const valid = 0;
    expect(() => MoneyAmountZod.parse(valid)).not.toThrow();
  });

  it('should reject float with decimal places', () => {
    const invalid = 100.5; // Invalid: must be integer cents
    expect(() => MoneyAmountZod.parse(invalid)).toThrow('Amount must be integer cents');
  });

  it('should reject string', () => {
    const invalid = '100';
    expect(() => MoneyAmountZod.parse(invalid)).toThrow();
  });
});

describe('AccountCodeZod', () => {
  it('should accept uppercase alphanumeric with hyphens', () => {
    const valid = 'PAYGW-HOLDING';
    expect(() => AccountCodeZod.parse(valid)).not.toThrow();
  });

  it('should accept code with numbers', () => {
    const valid = 'ACCOUNT-1000';
    expect(() => AccountCodeZod.parse(valid)).not.toThrow();
  });

  it('should accept code without hyphens', () => {
    const valid = 'OPERATING';
    expect(() => AccountCodeZod.parse(valid)).not.toThrow();
  });

  it('should reject lowercase letters', () => {
    const invalid = 'paygw-holding';
    expect(() => AccountCodeZod.parse(invalid)).toThrow(
      'Account code must be uppercase alphanumeric with hyphens',
    );
  });

  it('should reject spaces', () => {
    const invalid = 'PAYGW HOLDING';
    expect(() => AccountCodeZod.parse(invalid)).toThrow();
  });

  it('should reject special characters', () => {
    const invalid = 'PAYGW_HOLDING';
    expect(() => AccountCodeZod.parse(invalid)).toThrow();
  });
});
