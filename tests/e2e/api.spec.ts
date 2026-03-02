// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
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

test.describe('Period Lifecycle', () => {
  const testPeriodId = `demo_test_period_${Date.now()}`;

  test('create a new period', async ({ request }) => {
    const response = await request.post('/periods', {
      headers: {
        ...headers,
        'X-Idempotency-Key': `create-period-${testPeriodId}`,
      },
      data: {
        id: testPeriodId,
        periodType: 'QUARTERLY',
        startDate: '2027-01-01T00:00:00.000Z',
        endDate: '2027-03-31T23:59:59.999Z',
      },
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.id).toBe(testPeriodId);
    expect(body.status).toBe('OPEN');
  });

  test('lock the period', async ({ request }) => {
    const response = await request.post(`/periods/${testPeriodId}/lock`, {
      headers: {
        ...headers,
        'X-Idempotency-Key': `lock-period-${testPeriodId}`,
      },
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.status).toBe('LOCKED');
    expect(body.version).toBe(1);
  });

  test('reopen the period bumps version', async ({ request }) => {
    const response = await request.post(`/periods/${testPeriodId}/reopen`, {
      headers: {
        ...headers,
        'X-Idempotency-Key': `reopen-period-${testPeriodId}`,
      },
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.status).toBe('OPEN');
    expect(body.version).toBe(2);
  });

  test('delete the test period', async ({ request }) => {
    const response = await request.delete(`/periods/${testPeriodId}`, {
      headers: {
        ...headers,
        'X-Idempotency-Key': `delete-period-${testPeriodId}`,
      },
    });

    expect(response.ok()).toBe(true);
  });
});

test.describe('Regulator Token Flow', () => {
  let tokenValue: string;
  let tokenId: string;

  test('issue a regulator token', async ({ request }) => {
    const response = await request.post('/regulator-tokens', {
      headers: {
        ...headers,
        'X-Idempotency-Key': `issue-token-${randomUUID()}`,
      },
      data: {
        name: 'Smoke Test Token',
        expiresInDays: 7,
      },
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.token).toBeDefined();
    expect(body.token).toMatch(/^reg_[a-zA-Z0-9]+$/);
    expect(body.id).toBeDefined();

    tokenValue = body.token;
    tokenId = body.id;
  });

  test('use token to access regulator periods', async ({ request }) => {
    const response = await request.get('/regulator/periods', {
      headers: {
        Authorization: `Bearer ${tokenValue}`,
      },
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('use token to access regulator evidence', async ({ request }) => {
    const response = await request.get('/regulator/periods/demo_period_2025_q4/evidence', {
      headers: {
        Authorization: `Bearer ${tokenValue}`,
      },
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.manifest).toBeDefined();
    expect(body.rootHash).toBeDefined();
  });

  test('list regulator tokens shows our token', async ({ request }) => {
    const response = await request.get('/regulator-tokens', { headers });
    expect(response.ok()).toBe(true);

    const body = await response.json();
    expect(body.data).toBeDefined();

    const ourToken = body.data.find((t: { id: string }) => t.id === tokenId);
    expect(ourToken).toBeDefined();
    expect(ourToken.name).toBe('Smoke Test Token');
  });

  test('revoke the regulator token', async ({ request }) => {
    const response = await request.delete(`/regulator-tokens/${tokenId}`, {
      headers: {
        ...headers,
        'X-Idempotency-Key': `revoke-token-${tokenId}`,
      },
    });

    expect(response.ok()).toBe(true);
  });

  test('revoked token cannot access regulator endpoints', async ({ request }) => {
    const response = await request.get('/regulator/periods', {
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
    const response = await request.post('/ledger/entries', {
      headers: {
        ...headers,
        'X-Idempotency-Key': `ledger-entry-${entryId}`,
      },
      data: {
        id: entryId,
        periodId: 'demo_period_2026_q1',
        accountId: 'demo_acc_operating',
        entryType: 'DEBIT',
        amountCents: 10000,
        description: 'Smoke test entry',
        effectiveDate: '2026-02-15T00:00:00.000Z',
      },
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.id).toBe(entryId);
    expect(body.amountCents).toBe(10000);
  });

  test('list ledger entries', async ({ request }) => {
    const response = await request.get('/ledger/entries', {
      headers,
      params: {
        periodId: 'demo_period_2026_q1',
      },
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data)).toBe(true);
  });
});

test.describe('Error Handling', () => {
  test('missing auth headers returns 401', async ({ request }) => {
    const response = await request.get('/periods');
    expect(response.status()).toBe(401);
  });

  test('invalid organisation returns 404', async ({ request }) => {
    const response = await request.get('/periods', {
      headers: {
        'X-Organisation-Id': 'nonexistent_org',
        'X-User-Id': DEMO_USER_ID,
      },
    });

    expect(response.status()).toBe(404);
  });

  test('invalid period returns 404', async ({ request }) => {
    const response = await request.get('/periods/nonexistent_period', {
      headers,
    });

    expect(response.status()).toBe(404);
  });

  test('cannot lock already locked period', async ({ request }) => {
    const response = await request.post('/periods/demo_period_2025_q4/lock', {
      headers: {
        ...headers,
        'X-Idempotency-Key': `lock-locked-${randomUUID()}`,
      },
    });

    expect(response.status()).toBe(400);
  });

  test('cannot generate evidence for open period', async ({ request }) => {
    const response = await request.get('/periods/demo_period_2026_q1/evidence', {
      headers: {
        ...headers,
        'X-Idempotency-Key': `evidence-open-${randomUUID()}`,
      },
    });

    expect(response.status()).toBe(400);
  });
});
