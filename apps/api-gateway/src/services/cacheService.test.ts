// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import { CacheService, CacheKeys, CacheTags } from './cacheService';

describe('CacheService', () => {
  let cache: CacheService;

  beforeEach(() => {
    // Create cache with disabled mode for unit tests
    cache = new CacheService({ enabled: false });
  });

  describe('when disabled', () => {
    it('should return null for get', async () => {
      const result = await cache.get('test-key');
      expect(result).toBeNull();
    });

    it('should not throw on set', async () => {
      await expect(cache.set('test-key', { data: 'test' })).resolves.not.toThrow();
    });

    it('should call fetchFn for getOrSet', async () => {
      const fetchFn = vi.fn().mockResolvedValue({ data: 'computed' });

      const result = await cache.getOrSet('test-key', fetchFn);

      expect(fetchFn).toHaveBeenCalled();
      expect(result).toEqual({ data: 'computed' });
    });

    it('should report not available', () => {
      expect(cache.isAvailable()).toBe(false);
    });
  });

  describe('CacheService.key', () => {
    it('should join parts with colon', () => {
      expect(CacheService.key('a', 'b', 'c')).toBe('a:b:c');
    });

    it('should filter undefined values', () => {
      expect(CacheService.key('a', undefined, 'c')).toBe('a:c');
    });

    it('should handle numbers', () => {
      expect(CacheService.key('prefix', 123)).toBe('prefix:123');
    });
  });

  describe('CacheService.hashKey', () => {
    it('should generate consistent hash for same input', () => {
      const input = { foo: 'bar', num: 123 };
      const key1 = CacheService.hashKey('test', input);
      const key2 = CacheService.hashKey('test', input);

      expect(key1).toBe(key2);
    });

    it('should generate different hash for different input', () => {
      const key1 = CacheService.hashKey('test', { a: 1 });
      const key2 = CacheService.hashKey('test', { a: 2 });

      expect(key1).not.toBe(key2);
    });

    it('should include prefix', () => {
      const key = CacheService.hashKey('myprefix', { data: true });
      expect(key).toMatch(/^myprefix:/);
    });
  });
});

describe('CacheKeys', () => {
  it('should generate period key', () => {
    expect(CacheKeys.period('org-1', 'period-1')).toBe('period:org-1:period-1');
  });

  it('should generate periodList key', () => {
    expect(CacheKeys.periodList('org-1')).toBe('periods:org-1');
  });

  it('should generate accountBalance key', () => {
    expect(CacheKeys.accountBalance('org-1', 'acc-1', 'period-1')).toBe(
      'balance:org-1:acc-1:period-1',
    );
  });

  it('should generate taxCalculation hash key', () => {
    const key = CacheKeys.taxCalculation({ income: 75000, year: '2024-25' });
    expect(key).toMatch(/^tax:[a-f0-9]+$/);
  });
});

describe('CacheTags', () => {
  it('should generate organisation tag', () => {
    expect(CacheTags.organisation('org-1')).toBe('org:org-1');
  });

  it('should generate period tag', () => {
    expect(CacheTags.period('period-1')).toBe('period:period-1');
  });
});
