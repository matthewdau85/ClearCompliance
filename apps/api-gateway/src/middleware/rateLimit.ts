// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Rate Limiting Middleware (Phase N + Redis upgrade)
 *
 * Pluggable rate limiter with two backends:
 * - In-memory (default): For single-instance and development
 * - Redis (when REDIS_URL is set): For distributed multi-instance production
 *
 * Limits per endpoint category:
 * - auth: 20/min
 * - regulator: 60/min
 * - evidence: 30/min
 * - verify (public): 30/min
 * - default: 100/min
 */

import type { FastifyRequest, FastifyReply } from 'fastify';

// ============================================================================
// Rate Limit Store Interface
// ============================================================================

export interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitStore {
  /** Increment counter and return updated entry */
  increment(key: string, windowMs: number): Promise<RateLimitEntry>;
  /** Get current status for a key */
  get(key: string): Promise<RateLimitEntry | undefined>;
  /** Clear all entries */
  clear(): Promise<void>;
  /** Stop any background tasks */
  shutdown(): void;
}

// ============================================================================
// In-Memory Store (default)
// ============================================================================

export class InMemoryRateLimitStore implements RateLimitStore {
  private store = new Map<string, RateLimitEntry>();
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.cleanupTimer = setInterval(() => this.cleanup(), 60000);
  }

  async increment(key: string, windowMs: number): Promise<RateLimitEntry> {
    const now = Date.now();
    let entry = this.store.get(key);

    if (!entry || entry.resetAt < now) {
      entry = { count: 0, resetAt: now + windowMs };
      this.store.set(key, entry);
    }

    entry.count++;
    return entry;
  }

  async get(key: string): Promise<RateLimitEntry | undefined> {
    return this.store.get(key);
  }

  async clear(): Promise<void> {
    this.store.clear();
  }

  shutdown(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.resetAt < now) {
        this.store.delete(key);
      }
    }
  }
}

// ============================================================================
// Redis Store (when REDIS_URL is configured)
// ============================================================================

export class RedisRateLimitStore implements RateLimitStore {
  private client: import('ioredis').default | null = null;
  private prefix: string;

  constructor(redisUrl: string, prefix = 'rl:') {
    this.prefix = prefix;
    this.initClient(redisUrl);
  }

  private async initClient(redisUrl: string): Promise<void> {
    try {
      const Redis = (await import('ioredis')).default;
      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 1,
        enableReadyCheck: false,
        lazyConnect: true,
      });
      await this.client.connect();
    } catch {
      // Redis unavailable — silently fall back to in-memory store
      this.client = null;
    }
  }

  async increment(key: string, windowMs: number): Promise<RateLimitEntry> {
    if (!this.client) {
      // Fallback: treat as first request
      return { count: 1, resetAt: Date.now() + windowMs };
    }

    const redisKey = `${this.prefix}${key}`;

    const multi = this.client.multi();
    multi.incr(redisKey);
    multi.pttl(redisKey);
    const results = await multi.exec();

    const count = (results?.[0]?.[1] as number) ?? 1;
    const pttl = (results?.[1]?.[1] as number) ?? -1;

    // Set expiry on first increment (pttl = -1 means no expiry set)
    if (pttl === -1) {
      await this.client.pexpire(redisKey, windowMs);
    }

    const resetAt = Date.now() + (pttl > 0 ? pttl : windowMs);
    return { count, resetAt };
  }

  async get(key: string): Promise<RateLimitEntry | undefined> {
    if (!this.client) return undefined;

    const redisKey = `${this.prefix}${key}`;
    const [countStr, pttl] = await Promise.all([
      this.client.get(redisKey),
      this.client.pttl(redisKey),
    ]);

    if (!countStr) return undefined;

    return {
      count: parseInt(countStr, 10),
      resetAt: Date.now() + Math.max(0, pttl),
    };
  }

  async clear(): Promise<void> {
    if (!this.client) return;
    const keys = await this.client.keys(`${this.prefix}*`);
    if (keys.length > 0) {
      await this.client.del(...keys);
    }
  }

  shutdown(): void {
    this.client?.disconnect();
    this.client = null;
  }
}

// ============================================================================
// Rate Limit Configuration
// ============================================================================

export const RATE_LIMITS = {
  auth: { requests: 20, windowMs: 60000 }, // 20/min
  regulator: { requests: 60, windowMs: 60000 }, // 60/min
  evidence: { requests: 30, windowMs: 60000 }, // 30/min
  verify: { requests: 30, windowMs: 60000 }, // 30/min — public unauthenticated endpoints
  default: { requests: 100, windowMs: 60000 }, // 100/min
} as const;

type RateLimitCategory = keyof typeof RATE_LIMITS;

// ============================================================================
// Active Store (auto-selects based on REDIS_URL)
// ============================================================================

let activeStore: RateLimitStore = new InMemoryRateLimitStore();

/** Initialize the rate limit store. Called once at startup. */
export function initRateLimitStore(redisUrl?: string): void {
  activeStore.shutdown();
  if (redisUrl) {
    activeStore = new RedisRateLimitStore(redisUrl);
  } else {
    activeStore = new InMemoryRateLimitStore();
  }
}

/** Get the active store (for testing) */
export function getActiveStore(): RateLimitStore {
  return activeStore;
}

// ============================================================================
// Helpers
// ============================================================================

function getCategory(url: string): RateLimitCategory {
  // Strip /v1/ prefix for category matching (routes are registered under /v1/)
  const path = url.startsWith('/v1/') ? url.slice(3) : url;
  if (path.startsWith('/learn/certificates/verify')) return 'verify';
  if (path.startsWith('/regulator')) return 'regulator';
  if (path.includes('/evidence')) return 'evidence';
  if (path.startsWith('/auth')) return 'auth';
  return 'default';
}

function getClientIp(request: FastifyRequest): string {
  // Use request.ip which respects Fastify's trustProxy setting:
  // - When trustProxy is enabled, request.ip is derived from X-Forwarded-For
  //   using Fastify's trusted proxy chain logic (not raw header spoofing).
  // - When trustProxy is disabled (default), request.ip is the socket address.
  // NEVER read X-Forwarded-For directly — it is trivially spoofable.
  return request.ip || request.socket.remoteAddress || 'unknown';
}

function getKey(request: FastifyRequest, category: RateLimitCategory): string {
  // Per-user rate limiting for authenticated requests;
  // IP-based for unauthenticated (login, signup, etc.)
  const userId = (request as any).auth?.userId as string | undefined;
  if (userId) {
    return `user:${userId}:${category}`;
  }
  const clientIp = getClientIp(request);
  return `${clientIp}:${category}`;
}

// ============================================================================
// Middleware
// ============================================================================

/**
 * Rate limit middleware
 *
 * Returns 429 Too Many Requests if limit exceeded.
 * Adds rate limit headers to response.
 */
export async function rateLimitMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (request.url === '/health') {
    return;
  }

  const category = getCategory(request.url);
  const config = RATE_LIMITS[category];
  const key = getKey(request, category);
  const now = Date.now();

  const entry = await activeStore.increment(key, config.windowMs);

  const remaining = Math.max(0, config.requests - entry.count);
  const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);

  reply.header('X-RateLimit-Limit', config.requests);
  reply.header('X-RateLimit-Remaining', remaining);
  reply.header('X-RateLimit-Reset', resetSeconds);

  if (entry.count > config.requests) {
    reply.header('Retry-After', resetSeconds);
    return reply.status(429).send({
      error: 'Too Many Requests',
      message: `Rate limit exceeded. Try again in ${resetSeconds} seconds.`,
      retryAfter: resetSeconds,
    });
  }
}

// ============================================================================
// Backward-compatible exports
// ============================================================================

export function startRateLimitCleanup(): void {
  // No-op: cleanup is managed internally by the store
}

export function stopRateLimitCleanup(): void {
  activeStore.shutdown();
}

export function getRateLimitStatus(key: string): Promise<RateLimitEntry | undefined> {
  return activeStore.get(key);
}

export async function clearRateLimitStore(): Promise<void> {
  return activeStore.clear();
}
