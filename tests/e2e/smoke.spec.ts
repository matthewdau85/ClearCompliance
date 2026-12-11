// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';
import { randomUUID } from 'crypto';

/**
 * E2E Smoke Tests for ClearCompliance API
 *
 * These tests verify the critical paths of the API are functioning.
 * They use the demo organisation for isolation.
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
    expect(response.ok(), await response.text()).toBe(true);

    const body = await response.json();
    expect(body).toEqual({ ok: true });
  });

  test('list periods returns demo periods', async ({ request }) => {
    const response = await request.get('/v1/periods', { headers });
    expect(response.ok(), await response.text()).toBe(true);

    const body = await response.json();
    expect(body.periods).toBeDefined();
    expect(Array.isArray(body.periods)).toBe(true);

    // Should have at least the demo periods
    const demoperiods = body.periods.filter((p: { id: string }) => p.id.startsWith('demo_'));
    expect(demoperiods.length).toBeGreaterThanOrEqual(2);
  });

  test('list accounts returns demo accounts', async ({ request }) => {
    const response = await request.get('/v1/accounts', { headers });
    expect(response.ok(), await response.text()).toBe(true);

    const body = await response.json();
    expect(body.accounts).toBeDefined();
    expect(Array.isArray(body.accounts)).toBe(true);

    // Should have the demo accounts
    const demoAccounts = body.accounts.filter((a: { id: string }) => a.id.startsWith('demo_'));
    expect(demoAccounts.length).toBeGreaterThanOrEqual(5);
  });

  test('get locked period returns evidence-ready state', async ({ request }) => {
    const response = await request.get('/v1/periods/demo_period_2025_q4', {
      headers,
    });
    expect(response.ok(), await response.text()).toBe(true);

    const body = await response.json();
    expect(body.period.id).toBe('demo_period_2025_q4');
    expect(body.period.status).toBe('LOCKED');
  });

  test('generate evidence pack for locked period', async ({ request }) => {
    const response = await request.get('/v1/periods/demo_period_2025_q4/evidence', {
      headers: {
        ...headers,
        'Idempotency-Key': `smoke-evidence-${randomUUID()}`,
      },
    });
    expect(response.ok(), await response.text()).toBe(true);

    const body = await response.json();
    expect(body.manifest).toBeDefined();
    expect(body.manifest.signature.algorithm).toBe('ED25519');
    expect(typeof body.files['README.txt']).toBe('string');
    expect(body.manifest.periodId).toBe('demo_period_2025_q4');
    expect(body.manifest.organisationId).toBe(DEMO_ORG_ID);
    expect(body.files['ledger_snapshot.json'].rootHash).toBeDefined();
    expect(body.files['ledger_snapshot.json'].rootHash).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex

    const verified = await request.post('/v1/evidence/verify', {
      headers: { ...headers, 'Idempotency-Key': randomUUID() },
      data: { manifest: body.manifest, files: body.files },
    });
    expect(verified.ok(), await verified.text()).toBe(true);
    expect((await verified.json()).valid).toBe(true);

    const tamperedFiles = structuredClone(body.files);
    tamperedFiles['period.json'].status = 'OPEN';
    const tampered = await request.post('/v1/evidence/verify', {
      headers: { ...headers, 'Idempotency-Key': randomUUID() },
      data: { manifest: body.manifest, files: tamperedFiles },
    });
    expect(tampered.ok()).toBe(true);
    expect((await tampered.json()).valid).toBe(false);
  });

  test('list audit logs returns entries', async ({ request }) => {
    const response = await request.get('/v1/audit/logs', { headers });
    expect(response.ok(), await response.text()).toBe(true);

    const body = await response.json();
    expect(body.auditLogs).toBeDefined();
    expect(Array.isArray(body.auditLogs)).toBe(true);
  });

  test('verify audit chain returns valid status', async ({ request }) => {
    const response = await request.get('/v1/audit/verify', { headers });
    expect(response.ok(), await response.text()).toBe(true);

    const body = await response.json();
    expect(body.valid).toBe(true);
    expect(body.totalEvents).toBeDefined();
  });
});
