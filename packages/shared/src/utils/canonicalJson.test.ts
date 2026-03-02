// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for Canonical JSON Serialization
 */

import { describe, it, expect } from 'vitest';
import { canonicalJson, parseCanonicalJson, CanonicalJsonError } from './canonicalJson.js';

describe('canonicalJson', () => {
  it('should serialize primitives', () => {
    expect(canonicalJson(null)).toBe('null');
    expect(canonicalJson(undefined)).toBe('null');
    expect(canonicalJson(true)).toBe('true');
    expect(canonicalJson(false)).toBe('false');
    expect(canonicalJson(42)).toBe('42');
    expect(canonicalJson(0)).toBe('0');
    expect(canonicalJson(-1)).toBe('-1');
    expect(canonicalJson('hello')).toBe('"hello"');
    expect(canonicalJson('')).toBe('""');
  });

  it('should serialize arrays in order', () => {
    expect(canonicalJson([1, 2, 3])).toBe('[1,2,3]');
    expect(canonicalJson(['a', 'b', 'c'])).toBe('["a","b","c"]');
    expect(canonicalJson([true, null, 42])).toBe('[true,null,42]');
  });

  it('should serialize objects with sorted keys', () => {
    const obj = { z: 1, a: 2, m: 3 };
    expect(canonicalJson(obj)).toBe('{"a":2,"m":3,"z":1}');
  });

  it('should serialize nested objects with sorted keys', () => {
    const nested = {
      zebra: { z: 1, a: 2 },
      apple: { m: 3, b: 4 },
    };
    expect(canonicalJson(nested)).toBe('{"apple":{"b":4,"m":3},"zebra":{"a":2,"z":1}}');
  });

  it('should serialize Dates as ISO-8601 UTC strings', () => {
    const date = new Date('2024-01-15T10:30:00.000Z');
    expect(canonicalJson(date)).toBe('"2024-01-15T10:30:00.000Z"');
  });

  it('should serialize Dates in objects', () => {
    const obj = {
      timestamp: new Date('2024-01-15T10:30:00.000Z'),
      name: 'test',
    };
    expect(canonicalJson(obj)).toBe('{"name":"test","timestamp":"2024-01-15T10:30:00.000Z"}');
  });

  it('should throw on NaN', () => {
    expect(() => canonicalJson(NaN)).toThrow(CanonicalJsonError);
    expect(() => canonicalJson(NaN)).toThrow('Cannot canonicalize non-finite number');
  });

  it('should throw on Infinity', () => {
    expect(() => canonicalJson(Infinity)).toThrow(CanonicalJsonError);
    expect(() => canonicalJson(-Infinity)).toThrow(CanonicalJsonError);
  });

  it('should throw on invalid Date', () => {
    const invalidDate = new Date('invalid');
    expect(() => canonicalJson(invalidDate)).toThrow(CanonicalJsonError);
    expect(() => canonicalJson(invalidDate)).toThrow('Cannot canonicalize invalid Date');
  });

  it('should skip undefined values in objects', () => {
    const obj = { a: 1, b: undefined, c: 3 };
    expect(canonicalJson(obj)).toBe('{"a":1,"c":3}');
  });

  it('should convert undefined in arrays to null', () => {
    const arr = [1, undefined, 3];
    expect(canonicalJson(arr)).toBe('[1,null,3]');
  });

  it('should produce deterministic output for same input', () => {
    const obj = { z: 1, a: 2, m: 3 };
    const result1 = canonicalJson(obj);
    const result2 = canonicalJson(obj);
    expect(result1).toBe(result2);
  });

  it('should produce same output regardless of key insertion order', () => {
    const obj1 = { z: 1, a: 2, m: 3 };
    const obj2 = { a: 2, m: 3, z: 1 };
    const obj3 = { m: 3, z: 1, a: 2 };
    expect(canonicalJson(obj1)).toBe(canonicalJson(obj2));
    expect(canonicalJson(obj2)).toBe(canonicalJson(obj3));
  });

  it('should serialize complex nested structures', () => {
    const complex = {
      users: [
        { name: 'Alice', age: 30 },
        { name: 'Bob', age: 25 },
      ],
      metadata: {
        version: 1,
        timestamp: new Date('2024-01-15T00:00:00.000Z'),
      },
    };
    expect(canonicalJson(complex)).toBe(
      '{"metadata":{"timestamp":"2024-01-15T00:00:00.000Z","version":1},"users":[{"age":30,"name":"Alice"},{"age":25,"name":"Bob"}]}',
    );
  });
});

describe('parseCanonicalJson', () => {
  it('should parse valid JSON', () => {
    const json = '{"a":1,"b":2}';
    expect(parseCanonicalJson(json)).toEqual({ a: 1, b: 2 });
  });

  it('should round-trip simple objects', () => {
    const obj = { name: 'test', value: 42 };
    const serialized = canonicalJson(obj);
    const deserialized = parseCanonicalJson(serialized);
    expect(deserialized).toEqual({ name: 'test', value: 42 });
  });
});
