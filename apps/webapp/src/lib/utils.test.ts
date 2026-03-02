// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Utils Tests
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect } from 'vitest';
import { cn, formatCurrency, formatDate, formatPercent } from './utils';

describe('cn', () => {
  it('should merge class names', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('should handle conditional classes', () => {
    expect(cn('foo', false && 'bar', 'baz')).toBe('foo baz');
  });

  it('should merge tailwind classes correctly', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4');
  });
});

describe('formatCurrency', () => {
  it('should format cents as AUD currency', () => {
    expect(formatCurrency(10000)).toBe('$100.00');
    expect(formatCurrency(12345)).toBe('$123.45');
    expect(formatCurrency(0)).toBe('$0.00');
  });

  it('should handle negative amounts', () => {
    expect(formatCurrency(-5000)).toBe('-$50.00');
  });
});

describe('formatDate', () => {
  it('should format date string', () => {
    const result = formatDate('2024-08-15');
    expect(result).toContain('Aug');
    expect(result).toContain('2024');
  });

  it('should format Date object', () => {
    const result = formatDate(new Date('2024-08-15'));
    expect(result).toContain('Aug');
    expect(result).toContain('2024');
  });
});

describe('formatPercent', () => {
  it('should format decimal as percentage', () => {
    expect(formatPercent(0.5)).toBe('50.0%');
    expect(formatPercent(0.123)).toBe('12.3%');
    expect(formatPercent(1)).toBe('100.0%');
  });

  it('should handle zero', () => {
    expect(formatPercent(0)).toBe('0.0%');
  });
});
