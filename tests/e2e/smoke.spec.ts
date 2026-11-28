// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';
import { randomUUID } from 'crypto';

/**
 * E2E Smoke Tests for ClearCompliance API
 *
 * These tests verify the critical paths of the API are functioning.
 * They use the demo organisation for isolation.
 *
 * NOTE — same filename, different suite: `apps/webapp/e2e/smoke.spec.ts`
 * tests the UI in a browser (webapp Playwright config); this file tests
 * the API over HTTP (root Playwright config, `pnpm test:e2e:smoke`).
 * Both suites are needed — do not merge or delete either.
 *
 * Prerequisites:
 * - Database migrated
 * - API gateway running
 * - Demo seed executed (pnpm demo:seed)
 */

const DEMO_ORG_ID = 'demo_org_clearcompliance_v1';
const DEMO_USER_ID = 'demo_user_admin';

const headers = {
  'X-Organisation-Id': DEMO_ORG_ID,
  'X-User-Id': DEMO_USER_ID,
};

test.describe('Smoke Tests', () => {
  test('health check returns ok', async ({ request }) => {
    const response = await request.get('/health');
    expect(response.ok()).toBe(true);

    const body = await response.json();
    expect(body).toEqual({ ok: true });
  });

  test('list periods returns demo periods', async ({ request }) => {
    const response = await request.get('/periods', { headers });
    expect(response.ok()).toBe(true);

    const body = await response.json();
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data)).toBe(true);

    // Should have at least the demo periods
    const demoperiods = body.data.filter((p: { id: string }) => p.id.startsWith('demo_'));
    expect(demoperiods.length).toBeGreaterThanOrEqual(2);
  });

  test('list accounts returns demo accounts', async ({ request }) => {
    const response = await request.get('/accounts', { headers });
    expect(response.ok()).toBe(true);

    const body = await response.json();
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data)).toBe(true);

    // Should have the demo accounts
    const demoAccounts = body.data.filter((a: { id: string }) => a.id.startsWith('demo_'));
    expect(demoAccounts.length).toBeGreaterThanOrEqual(5);
  });

  test('get locked period returns evidence-ready state', async ({ request }) => {
    const response = await request.get('/periods/demo_period_2025_q4', {
      headers,
    });
    expect(response.ok()).toBe(true);

    const body = await response.json();
    expect(body.id).toBe('demo_period_2025_q4');
    expect(body.status).toBe('LOCKED');
  });

  test('generate evidence pack for locked period', async ({ request }) => {
    const response = await request.get('/periods/demo_period_2025_q4/evidence', {
      headers: {
        ...headers,
        'X-Idempotency-Key': `smoke-evidence-${randomUUID()}`,
      },
    });
    expect(response.ok()).toBe(true);

    const body = await response.json();
    expect(body.manifest).toBeDefined();
    expect(body.manifest.periodId).toBe('demo_period_2025_q4');
    expect(body.manifest.organisationId).toBe(DEMO_ORG_ID);
    expect(body.rootHash).toBeDefined();
    expect(body.rootHash).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex
  });

  test('list audit logs returns entries', async ({ request }) => {
    const response = await request.get('/audit/logs', { headers });
    expect(response.ok()).toBe(true);

    const body = await response.json();
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('verify audit chain returns valid status', async ({ request }) => {
    const response = await request.get('/audit/verify', { headers });
    expect(response.ok()).toBe(true);

    const body = await response.json();
    expect(body.valid).toBe(true);
    expect(body.chainLength).toBeDefined();
  });
});
