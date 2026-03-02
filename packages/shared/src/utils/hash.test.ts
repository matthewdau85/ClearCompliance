// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for Hash Utilities
 */

import { describe, it, expect } from 'vitest';
import { sha256, sha256CanonicalJson, computeEventHash } from './hash.js';

describe('sha256', () => {
  it('should compute SHA-256 hash of string', () => {
    const hash = sha256('hello');
    expect(hash).toBe('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  });

  it('should produce consistent hashes', () => {
    const hash1 = sha256('test');
    const hash2 = sha256('test');
    expect(hash1).toBe(hash2);
  });

  it('should produce different hashes for different inputs', () => {
    const hash1 = sha256('test1');
    const hash2 = sha256('test2');
    expect(hash1).not.toBe(hash2);
  });

  it('should handle empty string', () => {
    const hash = sha256('');
    expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('should handle UTF-8', () => {
    const hash = sha256('你好');
    expect(hash).toBeTruthy();
    expect(hash).toHaveLength(64);
  });
});

describe('sha256CanonicalJson', () => {
  it('should hash canonical JSON representation', () => {
    const obj = { name: 'test', value: 42 };
    const hash = sha256CanonicalJson(obj);
    expect(hash).toBeTruthy();
    expect(hash).toHaveLength(64);
  });

  it('should produce same hash for objects with different key order', () => {
    const obj1 = { z: 1, a: 2 };
    const obj2 = { a: 2, z: 1 };
    expect(sha256CanonicalJson(obj1)).toBe(sha256CanonicalJson(obj2));
  });

  it('should produce different hashes for different objects', () => {
    const obj1 = { a: 1 };
    const obj2 = { a: 2 };
    expect(sha256CanonicalJson(obj1)).not.toBe(sha256CanonicalJson(obj2));
  });

  it('should handle dates consistently', () => {
    const obj1 = { timestamp: new Date('2024-01-15T00:00:00.000Z') };
    const obj2 = { timestamp: new Date('2024-01-15T00:00:00.000Z') };
    expect(sha256CanonicalJson(obj1)).toBe(sha256CanonicalJson(obj2));
  });
});

describe('computeEventHash', () => {
  it('should compute event hash with prevHash', () => {
    const eventFields = { action: 'PERIOD_LOCKED', resourceId: '123' };
    const prevHash = 'abc123def456abc123def456abc123def456abc123def456abc123def456abc1';
    const hash = computeEventHash(eventFields, prevHash);
    expect(hash).toBeTruthy();
    expect(hash).toHaveLength(64);
  });

  it('should compute event hash with null prevHash', () => {
    const eventFields = { action: 'PERIOD_CREATED', resourceId: '123' };
    const hash = computeEventHash(eventFields, null);
    expect(hash).toBeTruthy();
    expect(hash).toHaveLength(64);
  });

  it('should produce different hashes for different events', () => {
    const event1 = { action: 'PERIOD_LOCKED', resourceId: '123' };
    const event2 = { action: 'PERIOD_REOPENED', resourceId: '123' };
    const prevHash = null;
    const hash1 = computeEventHash(event1, prevHash);
    const hash2 = computeEventHash(event2, prevHash);
    expect(hash1).not.toBe(hash2);
  });

  it('should produce different hashes for different prevHash', () => {
    const eventFields = { action: 'PERIOD_LOCKED', resourceId: '123' };
    const hash1 = computeEventHash(eventFields, null);
    const hash2 = computeEventHash(eventFields, 'prev123');
    expect(hash1).not.toBe(hash2);
  });

  it('should form a valid hash chain', () => {
    const event1 = { action: 'EVENT_1' };
    const event2 = { action: 'EVENT_2' };
    const event3 = { action: 'EVENT_3' };

    const hash1 = computeEventHash(event1, null);
    const hash2 = computeEventHash(event2, hash1);
    const hash3 = computeEventHash(event3, hash2);

    expect(hash1).toHaveLength(64);
    expect(hash2).toHaveLength(64);
    expect(hash3).toHaveLength(64);
    expect(hash1).not.toBe(hash2);
    expect(hash2).not.toBe(hash3);
  });
});
