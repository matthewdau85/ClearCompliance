// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Cache Service
 *
 * Redis-based caching layer for frequently accessed data.
 * Provides cache-aside pattern with automatic TTL and invalidation.
 *
 * Usage:
 *   const data = await cache.getOrSet('key', fetchFn, { ttl: 300 });
 */

import Redis from 'ioredis';
import { createHash } from 'crypto';
import { createLogger } from '../utils/logger.js';

// Cache configuration
export interface CacheConfig {
  host: string;
  port: number;
  password?: string;
  db?: number;
  keyPrefix?: string;
  defaultTtl?: number;
  enabled?: boolean;
}

// Default configuration
const defaultConfig: CacheConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD,
  db: parseInt(process.env.REDIS_DB || '0', 10),
  keyPrefix: 'cc:',
  defaultTtl: 300, // 5 minutes
  enabled: process.env.CACHE_ENABLED !== 'false',
};

// Cache options for individual operations
export interface CacheOptions {
  ttl?: number; // TTL in seconds
  tags?: string[]; // Tags for group invalidation
}

/**
 * Cache Service class
 */
export class CacheService {
  private client: Redis | null = null;
  private config: CacheConfig;
  private connected: boolean = false;
  private logger = createLogger('cache');

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = { ...defaultConfig, ...config };
  }

  /**
   * Initialize Redis connection
   */
  async connect(): Promise<void> {
    if (!this.config.enabled) {
      this.logger.info('Cache disabled by configuration');
      return;
    }

    try {
      this.client = new Redis({
        host: this.config.host,
        port: this.config.port,
        password: this.config.password,
        db: this.config.db,
        keyPrefix: this.config.keyPrefix,
        maxRetriesPerRequest: 3,
        lazyConnect: true,
      });

      await this.client.connect();
      this.connected = true;
      this.logger.info('Cache connected to Redis');
    } catch (error) {
      this.logger.warn({ err: error }, 'Cache connection failed, running without cache');
      this.client = null;
      this.connected = false;
    }
  }

  /**
   * Disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.client = null;
      this.connected = false;
    }
  }

  /**
   * Check if cache is available
   */
  isAvailable(): boolean {
    return this.connected && this.client !== null;
  }

  /**
   * Get value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    if (!this.isAvailable()) return null;

    try {
      const value = await this.client!.get(key);
      if (value === null) return null;
      return JSON.parse(value) as T;
    } catch (error) {
      this.logger.warn({ key, err: error }, 'Cache get error');
      return null;
    }
  }

  /**
   * Set value in cache
   */
  async set<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
    if (!this.isAvailable()) return;

    const ttl = options.ttl ?? this.config.defaultTtl!;

    try {
      const serialized = JSON.stringify(value);
      await this.client!.setex(key, ttl, serialized);

      // Store tags for group invalidation
      if (options.tags && options.tags.length > 0) {
        for (const tag of options.tags) {
          await this.client!.sadd(`tag:${tag}`, key);
          await this.client!.expire(`tag:${tag}`, ttl + 60); // Tag expires slightly after keys
        }
      }
    } catch (error) {
      this.logger.warn({ key, err: error }, 'Cache set error');
    }
  }

  /**
   * Get or set pattern - fetch from cache or compute and cache
   */
  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    options: CacheOptions = {},
  ): Promise<T> {
    // Try to get from cache
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    // Compute value
    const value = await fetchFn();

    // Store in cache (don't await to avoid blocking)
    this.set(key, value, options).catch(() => {});

    return value;
  }

  /**
   * Delete a specific key
   */
  async delete(key: string): Promise<void> {
    if (!this.isAvailable()) return;

    try {
      await this.client!.del(key);
    } catch (error) {
      this.logger.warn({ key, err: error }, 'Cache delete error');
    }
  }

  /**
   * Delete all keys with a given tag
   */
  async invalidateByTag(tag: string): Promise<void> {
    if (!this.isAvailable()) return;

    try {
      const keys = await this.client!.smembers(`tag:${tag}`);
      if (keys.length > 0) {
        await this.client!.del(...keys);
        await this.client!.del(`tag:${tag}`);
      }
    } catch (error) {
      this.logger.warn({ tag, err: error }, 'Cache invalidate by tag error');
    }
  }

  /**
   * Delete all keys matching a pattern
   */
  async invalidateByPattern(pattern: string): Promise<void> {
    if (!this.isAvailable()) return;

    try {
      const keys = await this.client!.keys(pattern);
      if (keys.length > 0) {
        // Remove prefix from keys since del expects prefixed keys
        const unprefixedKeys = keys.map((k) => k.replace(this.config.keyPrefix!, ''));
        await this.client!.del(...unprefixedKeys);
      }
    } catch (error) {
      this.logger.warn({ pattern, err: error }, 'Cache invalidate by pattern error');
    }
  }

  /**
   * Generate a cache key from multiple parts
   */
  static key(...parts: (string | number | undefined)[]): string {
    return parts.filter((p) => p !== undefined).join(':');
  }

  /**
   * Generate a hash-based cache key for complex objects
   */
  static hashKey(prefix: string, data: unknown): string {
    const hash = createHash('sha256').update(JSON.stringify(data)).digest('hex').substring(0, 16);
    return `${prefix}:${hash}`;
  }
}

// Singleton instance
let cacheInstance: CacheService | null = null;

/**
 * Get or create cache service instance
 */
export function getCache(): CacheService {
  if (!cacheInstance) {
    cacheInstance = new CacheService();
  }
  return cacheInstance;
}

/**
 * Initialize cache (call during app startup)
 */
export async function initializeCache(): Promise<CacheService> {
  const cache = getCache();
  await cache.connect();
  return cache;
}

// ============================================================================
// Domain-specific cache helpers
// ============================================================================

/**
 * Cache keys for different domains
 */
export const CacheKeys = {
  period: (orgId: string, periodId: string) => CacheService.key('period', orgId, periodId),

  periodList: (orgId: string) => CacheService.key('periods', orgId),

  periodSummary: (orgId: string, periodId: string) =>
    CacheService.key('period-summary', orgId, periodId),

  accountList: (orgId: string) => CacheService.key('accounts', orgId),

  accountBalance: (orgId: string, accountId: string, periodId: string) =>
    CacheService.key('balance', orgId, accountId, periodId),

  taxCalculation: (input: unknown) => CacheService.hashKey('tax', input),

  reconciliation: (orgId: string, periodId: string) => CacheService.key('recon', orgId, periodId),
};

/**
 * Cache tags for group invalidation
 */
export const CacheTags = {
  organisation: (orgId: string) => `org:${orgId}`,
  period: (periodId: string) => `period:${periodId}`,
  accounts: (orgId: string) => `accounts:${orgId}`,
};
