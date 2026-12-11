// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';
import { randomUUID } from 'crypto';

/**
 * E2E API Tests for ClearCompliance
 *
 * These tests verify the full API workflows including:
 * - Period lifecycle (create, lock, reopen)
 * - Ledger entries
 * - Regulator token flow
 */

const DEMO_ORG_ID = 'demo_org_clearcompliance_v1';
const DEMO_USER_ID = 'demo_user_admin';

const headers = {
  'X-Organisation-Id': DEMO_ORG_ID,
  'X-User-Id': DEMO_USER_ID,
};

test.describe.serial('Period Lifecycle', () => {
  let testPeriodId: string;

  test('create a new period', async ({ request }, testInfo) => {
    const year = 2030 + testInfo.retry;
    const response = await request.post('/v1/periods', {
      headers: {
        ...headers,
        'X-User-Id': 'demo_user_owner',
        'Idempotency-Key': `create-period-${randomUUID()}`,
      },
      data: {
        periodType: 'QUARTERLY',
        startDate: `${year}-01-01T00:00:00.000Z`,
        endDate: `${year}-03-31T23:59:59.999Z`,
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    testPeriodId = body.period.id;
    expect(testPeriodId).toBeTruthy();
    expect(body.period.status).toBe('OPEN');
    expect(body.period.version).toBe(1);
  });

  test('lock the period', async ({ request }) => {
    const response = await request.post(`/v1/periods/${testPeriodId}/lock`, {
      headers: {
        ...headers,
        'X-User-Id': 'demo_user_owner',
        'Idempotency-Key': `lock-period-${testPeriodId}`,
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.period.status).toBe('LOCKED');
    expect(body.snapshot.version).toBe(1);
    expect(typeof body.snapshot.canonicalJson).toBe('string');
    expect(JSON.parse(body.snapshot.canonicalJson).version).toBe(1);
    expect(body.period.version).toBe(2);
  });

  test('reopen the period bumps version', async ({ request }) => {
    const response = await request.post(`/v1/periods/${testPeriodId}/reopen`, {
      headers: {
        ...headers,
        'X-User-Id': 'demo_user_owner',
        'Idempotency-Key': `reopen-period-${testPeriodId}`,
      },
      data: { reason: 'Synthetic CI lifecycle verification' },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.period.status).toBe('OPEN');
    expect(body.period.version).toBe(3);
  });

  test('archives the test period after locking it again', async ({ request }) => {
    const rejected = await request.post(`/v1/periods/${testPeriodId}/archive`, {
      headers: { ...headers, 'X-User-Id': 'demo_user_owner', 'Idempotency-Key': randomUUID() },
    });
    expect(rejected.status()).toBe(400);
    const locked = await request.post(`/v1/periods/${testPeriodId}/lock`, {
      headers: { ...headers, 'X-User-Id': 'demo_user_owner', 'Idempotency-Key': randomUUID() },
    });
    expect(locked.ok(), await locked.text()).toBe(true);
    expect((await locked.json()).period.version).toBe(4);
    const archived = await request.post(`/v1/periods/${testPeriodId}/archive`, {
      headers: { ...headers, 'X-User-Id': 'demo_user_owner', 'Idempotency-Key': randomUUID() },
    });
    expect(archived.ok(), await archived.text()).toBe(true);
    expect((await archived.json()).period).toMatchObject({ status: 'ARCHIVED', version: 5 });
  });
});

test.describe.serial('Regulator Token Flow', () => {
  let tokenValue: string;
  let tokenId: string;

  test('missing or invalid regulator tokens are rejected', async ({ request }) => {
    expect((await request.get('/v1/regulator/periods')).status()).toBe(401);
    const invalid = await request.get('/v1/regulator/periods', {
      headers: { Authorization: 'Bearer rgtr_invalid' },
    });
    expect(invalid.status()).toBe(401);
  });

  test('admin cannot issue a regulator token', async ({ request }) => {
    const response = await request.post('/v1/regulator-tokens', {
      headers: { ...headers, 'Idempotency-Key': randomUUID() },
      data: { name: 'Denied admin token', expiryDays: 7 },
    });
    expect(response.status()).toBe(403);
  });

  test('issue a regulator token', async ({ request }) => {
    const response = await request.post('/v1/regulator-tokens', {
      headers: {
        ...headers,
        'X-User-Id': 'demo_user_owner',
        'Idempotency-Key': `issue-token-${randomUUID()}`,
      },
      data: {
        name: 'Smoke Test Token',
        expiryDays: 7,
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.token).toBeDefined();
    expect(body.token.plaintext).toMatch(/^rgtr_[a-zA-Z0-9_-]+$/);
    expect(body.token.id).toBeDefined();

    tokenValue = body.token.plaintext;
    tokenId = body.token.id;
  });

  test('use token to access regulator periods', async ({ request }) => {
    const response = await request.get('/v1/regulator/periods', {
      headers: {
        Authorization: `Bearer ${tokenValue}`,
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.periods).toBeDefined();
    expect(Array.isArray(body.periods)).toBe(true);
  });

  test('use token to access regulator evidence', async ({ request }) => {
    const response = await request.get('/v1/regulator/periods/demo_period_2025_q4/evidence', {
      headers: {
        Authorization: `Bearer ${tokenValue}`,
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.manifest).toBeDefined();
    expect(body.files['ledger_snapshot.json'].rootHash).toMatch(/^[a-f0-9]{64}$/);
    expect(body.manifest.signature.algorithm).toBe('ED25519');
    expect(typeof body.files['README.txt']).toBe('string');
  });

  test('regulator tokens cannot authenticate ordinary user endpoints', async ({ request }) => {
    const response = await request.get('/v1/periods', {
      headers: { Authorization: `Bearer ${tokenValue}` },
    });
    expect(response.status()).toBe(401);
  });

  test('list regulator tokens shows our token', async ({ request }) => {
    const response = await request.get('/v1/regulator-tokens', {
      headers: { ...headers, 'X-User-Id': 'demo_user_owner' },
    });
    expect(response.ok(), await response.text()).toBe(true);

    const body = await response.json();
    expect(body.tokens).toBeDefined();

    const ourToken = body.tokens.find((t: { id: string }) => t.id === tokenId);
    expect(ourToken).toBeDefined();
    expect(ourToken.name).toBe('Smoke Test Token');
    expect(ourToken).not.toHaveProperty('plaintext');
  });

  test('revoke the regulator token', async ({ request }) => {
    const response = await request.delete(`/v1/regulator-tokens/${tokenId}`, {
      headers: {
        ...headers,
        'X-User-Id': 'demo_user_owner',
        'Idempotency-Key': `revoke-token-${tokenId}`,
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
  });

  test('revoked token cannot access regulator endpoints', async ({ request }) => {
    const response = await request.get('/v1/regulator/periods', {
      headers: {
        Authorization: `Bearer ${tokenValue}`,
      },
    });

    expect(response.status()).toBe(401);
  });
});

test.describe('Ledger Operations', () => {
  test('post ledger entry to open period', async ({ request }) => {
    const entryId = `demo_ledger_test_${Date.now()}`;
    const response = await request.post('/v1/ledger/entries', {
      headers: {
        ...headers,
        'Idempotency-Key': `ledger-entry-${entryId}`,
      },
      data: {
        periodId: 'demo_period_2026_q1',
        accountId: 'demo_acc_operating',
        entryType: 'FUNDING_ALLOCATED',
        amountCents: 10000,
        description: 'Smoke test entry',
        postedAt: '2026-02-15T00:00:00.000Z',
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.entry.id).toBeTruthy();
    expect(body.entry.amountCents).toBe(10000);
  });

  test('list ledger entries', async ({ request }) => {
    const response = await request.get('/v1/ledger/entries', {
      headers,
      params: {
        periodId: 'demo_period_2026_q1',
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.entries).toBeDefined();
    expect(Array.isArray(body.entries)).toBe(true);
  });
});

test.describe('Error Handling', () => {
  test('missing auth headers returns 401', async ({ request }) => {
    const response = await request.get('/v1/periods');
    expect(response.status()).toBe(401);
  });

  test('invalid organisation returns 404', async ({ request }) => {
    const response = await request.get('/v1/periods', {
      headers: {
        'X-Organisation-Id': 'nonexistent_org',
        'X-User-Id': DEMO_USER_ID,
      },
    });

    expect(response.status()).toBe(404);
  });

  test('invalid period returns 404', async ({ request }) => {
    const response = await request.get('/v1/periods/nonexistent_period', {
      headers,
    });

    expect(response.status()).toBe(404);
  });

  test('cannot lock already locked period', async ({ request }) => {
    const response = await request.post('/v1/periods/demo_period_2025_q4/lock', {
      headers: {
        ...headers,
        'Idempotency-Key': `lock-locked-${randomUUID()}`,
      },
    });

    expect(response.status()).toBe(400);
  });

  test('cannot generate evidence for open period', async ({ request }) => {
    const response = await request.get('/v1/periods/demo_period_2026_q1/evidence', {
      headers: {
        ...headers,
        'Idempotency-Key': `evidence-open-${randomUUID()}`,
      },
    });

    expect(response.status()).toBe(400);
  });
});
