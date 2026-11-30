// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Login-lockout store tests (security hardening, Nov 2026).
 *
 * Lockout state used to live in a module-level in-memory Map — lost on
 * restart and invisible to other instances. These tests pin the new store
 * abstraction: the in-memory store behaves exactly like the old map, and
 * the store factory picks Redis when REDIS_URL is set.
 */

import { describe, it, expect, afterEach } from 'vitest';
import {
  InMemoryLoginLockoutStore,
  RedisLoginLockoutStore,
  createLoginLockoutStore,
} from './authService.js';

describe('InMemoryLoginLockoutStore', () => {
  const stores: { shutdown(): void }[] = [];

  afterEach(() => {
    for (const s of stores.splice(0)) s.shutdown();
  });

  it('locks the account after 5 consecutive failures', async () => {
    const store = new InMemoryLoginLockoutStore();
    stores.push(store);
    for (let i = 0; i < 4; i++) {
      const entry = await store.recordFailure('a@example.com');
      expect(entry.lockedUntil).toBeNull();
    }
    const locked = await store.recordFailure('a@example.com');
    expect(locked.count).toBe(5);
    expect(locked.lockedUntil).not.toBeNull();
    expect(locked.lockedUntil!).toBeGreaterThan(Date.now());
    expect((await store.get('a@example.com'))?.count).toBe(5);
  });

  it('resets on success (clears count and lockout)', async () => {
    const store = new InMemoryLoginLockoutStore();
    stores.push(store);
    for (let i = 0; i < 5; i++) await store.recordFailure('b@example.com');
    expect((await store.get('b@example.com'))?.lockedUntil).not.toBeNull();
    await store.reset('b@example.com');
    expect(await store.get('b@example.com')).toBeUndefined();
  });

  it('tracks different emails independently', async () => {
    const store = new InMemoryLoginLockoutStore();
    stores.push(store);
    await store.recordFailure('c@example.com');
    expect(await store.get('d@example.com')).toBeUndefined();
  });
});

describe('createLoginLockoutStore', () => {
  it('returns the in-memory store when REDIS_URL is unset', () => {
    delete process.env.REDIS_URL;
    const store = createLoginLockoutStore();
    expect(store).toBeInstanceOf(InMemoryLoginLockoutStore);
    (store as InMemoryLoginLockoutStore).shutdown();
  });

  it('returns the Redis store when REDIS_URL is set', () => {
    // Constructor only — no Redis calls are made, so no server is needed.
    const store = createLoginLockoutStore('redis://127.0.0.1:6399');
    expect(store).toBeInstanceOf(RedisLoginLockoutStore);
    (store as RedisLoginLockoutStore).shutdown();
  });
});
