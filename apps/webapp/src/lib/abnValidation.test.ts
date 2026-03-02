// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { validateAbn, formatAbn, validateAcn } from './abnValidation';

describe('validateAbn', () => {
  it('should accept a valid ABN (51 824 753 556)', () => {
    expect(validateAbn('51824753556')).toEqual({ valid: true });
  });

  it('should accept a valid ABN with spaces', () => {
    expect(validateAbn('51 824 753 556')).toEqual({ valid: true });
  });

  it('should reject an ABN with wrong checksum', () => {
    const result = validateAbn('12345678901');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('checksum');
  });

  it('should reject an ABN that is too short', () => {
    const result = validateAbn('1234567890');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('11 digits');
  });

  it('should reject an ABN that is too long', () => {
    const result = validateAbn('123456789012');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('11 digits');
  });

  it('should reject non-numeric ABN', () => {
    const result = validateAbn('5182475355a');
    expect(result.valid).toBe(false);
  });

  it('should accept another known valid ABN (53 004 085 616)', () => {
    expect(validateAbn('53004085616')).toEqual({ valid: true });
  });
});

describe('formatAbn', () => {
  it('should format 11 digits as XX XXX XXX XXX', () => {
    expect(formatAbn('51824753556')).toBe('51 824 753 556');
  });

  it('should return input unchanged if not 11 digits', () => {
    expect(formatAbn('12345')).toBe('12345');
  });
});

describe('validateAcn', () => {
  it('should accept empty ACN (optional)', () => {
    expect(validateAcn('')).toEqual({ valid: true });
  });

  it('should accept a 9-digit ACN', () => {
    expect(validateAcn('004085616')).toEqual({ valid: true });
  });

  it('should reject ACN with wrong length', () => {
    const result = validateAcn('12345678');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('9 digits');
  });
});
