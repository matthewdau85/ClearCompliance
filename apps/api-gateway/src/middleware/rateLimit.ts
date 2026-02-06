/**
 * Rate Limiting Middleware (Phase N)
 *
 * In-memory rate limiting for MVP. Production should use Redis.
 *
 * Limits per endpoint category:
 * - auth: 20/min
 * - regulator: 60/min
 * - evidence: 30/min
 * - default: 100/min
 */

import type { FastifyRequest, FastifyReply } from 'fastify';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// In-memory store (production should use Redis)
const store = new Map<string, RateLimitEntry>();

// Rate limit configurations
export const RATE_LIMITS = {
  auth: { requests: 20, windowMs: 60000 }, // 20/min
  regulator: { requests: 60, windowMs: 60000 }, // 60/min
  evidence: { requests: 30, windowMs: 60000 }, // 30/min
  default: { requests: 100, windowMs: 60000 }, // 100/min
} as const;

type RateLimitCategory = keyof typeof RATE_LIMITS;

/**
 * Get rate limit category for a request
 */
function getCategory(url: string): RateLimitCategory {
  if (url.startsWith('/regulator')) return 'regulator';
  if (url.includes('/evidence')) return 'evidence';
  if (url.startsWith('/auth')) return 'auth';
  return 'default';
}

/**
 * Get rate limit key (IP + category for MVP)
 */
function getKey(request: FastifyRequest, category: RateLimitCategory): string {
  // Use X-Forwarded-For in production behind proxy
  const ip = request.headers['x-forwarded-for'] || request.ip || 'unknown';
  const clientIp = Array.isArray(ip) ? ip[0] : ip.split(',')[0]?.trim() || 'unknown';
  return `${clientIp}:${category}`;
}

/**
 * Clean up expired entries periodically
 */
function cleanup(): void {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt < now) {
      store.delete(key);
    }
  }
}

// Cleanup timer — managed lifecycle for clean shutdown
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

/** Start periodic cleanup of expired rate limit entries */
export function startRateLimitCleanup(): void {
  if (!cleanupTimer) {
    cleanupTimer = setInterval(cleanup, 60000);
  }
}

/** Stop periodic cleanup — call on server shutdown to prevent process hang */
export function stopRateLimitCleanup(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
}

// Auto-start cleanup on module load
startRateLimitCleanup();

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
  // Skip rate limiting for health checks
  if (request.url === '/health') {
    return;
  }

  const category = getCategory(request.url);
  const config = RATE_LIMITS[category];
  const key = getKey(request, category);
  const now = Date.now();

  let entry = store.get(key);

  // Create new entry if none exists or window expired
  if (!entry || entry.resetAt < now) {
    entry = {
      count: 0,
      resetAt: now + config.windowMs,
    };
    store.set(key, entry);
  }

  entry.count++;

  // Set rate limit headers
  const remaining = Math.max(0, config.requests - entry.count);
  const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);

  reply.header('X-RateLimit-Limit', config.requests);
  reply.header('X-RateLimit-Remaining', remaining);
  reply.header('X-RateLimit-Reset', resetSeconds);

  // Check if rate limit exceeded
  if (entry.count > config.requests) {
    reply.header('Retry-After', resetSeconds);
    return reply.status(429).send({
      error: 'Too Many Requests',
      message: `Rate limit exceeded. Try again in ${resetSeconds} seconds.`,
      retryAfter: resetSeconds,
    });
  }
}

/**
 * Get current rate limit status for a key (for testing)
 */
export function getRateLimitStatus(key: string): RateLimitEntry | undefined {
  return store.get(key);
}

/**
 * Clear rate limit store (for testing)
 */
export function clearRateLimitStore(): void {
  store.clear();
}
