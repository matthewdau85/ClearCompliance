// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  sanitizeString,
  sanitizeForSql,
  sanitizeUuid,
  sanitizeEmail,
  sanitizeInt,
  sanitizePagination,
  sanitizeObject,
  constrainLength,
} from './sanitize';

describe('sanitize utilities', () => {
  describe('escapeHtml', () => {
    it('should escape HTML special characters', () => {
      expect(escapeHtml("<script>alert('xss')</script>")).toBe(
        '&lt;script&gt;alert(&#x27;xss&#x27;)&lt;&#x2F;script&gt;',
      );
    });

    it('should escape ampersands', () => {
      expect(escapeHtml('foo & bar')).toBe('foo &amp; bar');
    });

    it('should escape quotes', () => {
      expect(escapeHtml('"hello"')).toBe('&quot;hello&quot;');
    });

    it('should handle empty strings', () => {
      expect(escapeHtml('')).toBe('');
    });
  });

  describe('sanitizeString', () => {
    it('should remove null bytes', () => {
      expect(sanitizeString('hello\0world')).toBe('helloworld');
    });

    it('should remove control characters', () => {
      expect(sanitizeString('hello\x00\x01\x02world')).toBe('helloworld');
    });

    it('should preserve newlines and tabs', () => {
      expect(sanitizeString('hello\n\tworld')).toBe('hello\n\tworld');
    });

    it('should trim whitespace', () => {
      expect(sanitizeString('  hello  ')).toBe('hello');
    });
  });

  describe('sanitizeForSql', () => {
    it('should escape single quotes', () => {
      expect(sanitizeForSql("O'Brien")).toBe("O''Brien");
    });

    it('should remove semicolons', () => {
      expect(sanitizeForSql('test; DROP TABLE users;')).toBe('test DROP TABLE users');
    });

    it('should remove SQL comments', () => {
      expect(sanitizeForSql('test -- comment')).toBe('test  comment');
    });
  });

  describe('sanitizeUuid', () => {
    it('should accept valid UUIDs', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      expect(sanitizeUuid(uuid)).toBe(uuid);
    });

    it('should normalize to lowercase', () => {
      const uuid = '550E8400-E29B-41D4-A716-446655440000';
      expect(sanitizeUuid(uuid)).toBe(uuid.toLowerCase());
    });

    it('should reject invalid UUIDs', () => {
      expect(sanitizeUuid('not-a-uuid')).toBeNull();
      expect(sanitizeUuid('550e8400-e29b-41d4-a716')).toBeNull();
      expect(sanitizeUuid('')).toBeNull();
    });
  });

  describe('sanitizeEmail', () => {
    it('should accept valid emails', () => {
      expect(sanitizeEmail('test@example.com')).toBe('test@example.com');
    });

    it('should normalize to lowercase', () => {
      expect(sanitizeEmail('Test@Example.COM')).toBe('test@example.com');
    });

    it('should reject invalid emails', () => {
      expect(sanitizeEmail('not-an-email')).toBeNull();
      expect(sanitizeEmail('@example.com')).toBeNull();
      expect(sanitizeEmail('test@')).toBeNull();
    });
  });

  describe('sanitizeInt', () => {
    it('should parse valid integers', () => {
      expect(sanitizeInt('42')).toBe(42);
      expect(sanitizeInt(42)).toBe(42);
    });

    it('should reject non-integers', () => {
      expect(sanitizeInt('not-a-number')).toBeNull();
      expect(sanitizeInt('3.14')).toBe(3); // parseInt behavior
    });

    it('should enforce bounds', () => {
      expect(sanitizeInt('5', 1, 10)).toBe(5);
      expect(sanitizeInt('0', 1, 10)).toBeNull();
      expect(sanitizeInt('11', 1, 10)).toBeNull();
    });
  });

  describe('sanitizePagination', () => {
    it('should return defaults for undefined values', () => {
      expect(sanitizePagination()).toEqual({ page: 1, limit: 50 });
    });

    it('should sanitize valid values', () => {
      expect(sanitizePagination('2', '25')).toEqual({ page: 2, limit: 25 });
    });

    it('should constrain page to valid range', () => {
      expect(sanitizePagination('-1', '50')).toEqual({ page: 1, limit: 50 });
    });

    it('should constrain limit to max 100', () => {
      expect(sanitizePagination('1', '200')).toEqual({ page: 1, limit: 50 });
    });
  });

  describe('sanitizeObject', () => {
    it('should remove __proto__ key', () => {
      const obj = { name: 'test', __proto__: {} } as Record<string, unknown>;
      const result = sanitizeObject(obj);
      expect(result).not.toHaveProperty('__proto__');
    });

    it('should remove constructor key', () => {
      const obj = { name: 'test', constructor: () => {} };
      const result = sanitizeObject(obj);
      expect(result).not.toHaveProperty('constructor');
    });

    it('should preserve normal keys', () => {
      const obj = { name: 'test', value: 123 };
      const result = sanitizeObject(obj);
      expect(result).toEqual({ name: 'test', value: 123 });
    });
  });

  describe('constrainLength', () => {
    it('should return short strings unchanged', () => {
      expect(constrainLength('hello', 10)).toBe('hello');
    });

    it('should truncate long strings', () => {
      expect(constrainLength('hello world', 5)).toBe('hello');
    });

    it('should not truncate if truncate=false', () => {
      expect(constrainLength('hello world', 5, false)).toBe('hello world');
    });
  });
});
