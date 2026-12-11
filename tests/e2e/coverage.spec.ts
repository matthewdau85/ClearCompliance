// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';
import { randomUUID } from 'crypto';

/**
 * Live API E2E Coverage Tests
 *
 * Tests verify fixes for identified weaknesses and cover all major API flows:
 * - Tax calculation with validation error details (weakness 3)
 * - Ledger entry audit events (weakness 1)
 * - Demo reset immutability bypass (weakness 2)
 * - Audit hash chain concurrency (weakness 4)
 * - PayTo lifecycle
 * - Trust accounts
 * - BAS lifecycle
 *
 * Prerequisites:
 * - PostgreSQL running with migrations applied
 * - API gateway running on localhost:3000
 * - Demo seed executed (full-compliance dataset)
 */

const DEMO_ORG_ID = 'demo_org_clearcompliance_v1';
const DEMO_OWNER_ID = 'demo_user_owner';
const DEMO_ADMIN_ID = 'demo_user_admin';

const ownerHeaders = {
  'X-Organisation-Id': DEMO_ORG_ID,
  'X-User-Id': DEMO_OWNER_ID,
};

const adminHeaders = {
  'X-Organisation-Id': DEMO_ORG_ID,
  'X-User-Id': DEMO_ADMIN_ID,
};

// ============================================================================
// TAX CALCULATION (weakness 3 verification)
// ============================================================================

test.describe('Tax Calculation', () => {
  test('should calculate PAYGW tax with valid schema', async ({ request }) => {
    const response = await request.post('/v1/tax/calculate', {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-tax-paygw-${randomUUID()}`,
      },
      data: {
        taxType: 'PAYGW',
        amountCents: 8500000,
        effectiveDate: '2026-01-15T00:00:00.000Z',
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.calculation).toBeDefined();
    expect(body.calculation.taxAmountCents).toBeDefined();
    expect(typeof body.calculation.taxAmountCents).toBe('number');
  });

  test('should calculate GST correctly', async ({ request }) => {
    const response = await request.post('/v1/tax/calculate', {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-tax-gst-${randomUUID()}`,
      },
      data: {
        taxType: 'GST',
        amountCents: 1100000,
        effectiveDate: '2026-01-15T00:00:00.000Z',
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.calculation).toBeDefined();
    expect(body.calculation.taxAmountCents).toBeDefined();
  });

  test('should calculate SUPER correctly', async ({ request }) => {
    const response = await request.post('/v1/tax/calculate', {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-tax-super-${randomUUID()}`,
      },
      data: {
        taxType: 'SUPER',
        amountCents: 8500000,
        effectiveDate: '2026-01-15T00:00:00.000Z',
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.calculation).toBeDefined();
    expect(body.calculation.taxAmountCents).toBeDefined();
  });

  test('should return 400 with validation details for invalid schema', async ({ request }) => {
    const response = await request.post('/v1/tax/calculate', {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-tax-invalid-${randomUUID()}`,
      },
      data: {
        annualSalary: 120000,
      },
    });

    expect(response.status()).toBe(400);
    const body = await response.json();
    // Fastify schema validation returns structured error
    expect(body.statusCode).toBe(400);
    expect(body.message).toBeDefined();
  });

  test('should return 400 with details for missing required fields', async ({ request }) => {
    const response = await request.post('/v1/tax/calculate', {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-tax-missing-${randomUUID()}`,
      },
      data: {
        taxType: 'PAYGW',
        // missing amountCents and effectiveDate
      },
    });

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.statusCode).toBe(400);
    expect(body.message).toBeDefined();
  });
});

// ============================================================================
// LEDGER + AUDIT (weakness 1 verification)
// ============================================================================

test.describe('Ledger Audit Events', () => {
  let createdEntryId: string;

  test('should create a ledger entry and emit audit event', async ({ request }) => {
    const response = await request.post('/v1/ledger/entries', {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-ledger-${randomUUID()}`,
      },
      data: {
        accountId: 'demo_acc_operating',
        periodId: 'demo_period_2026_q1',
        entryType: 'FUNDING_ALLOCATED',
        amountCents: 50000,
        description: 'E2E test entry — audit verification',
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    createdEntryId = body.entry?.id;
    expect(createdEntryId).toBeDefined();
  });

  test('should find audit event for the created ledger entry', async ({ request }) => {
    const response = await request.get('/v1/audit/logs', {
      headers: adminHeaders,
      params: {
        entityType: 'LedgerEntry',
        entityId: createdEntryId,
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.auditLogs).toBeDefined();

    const ledgerAuditEvents = body.auditLogs.filter(
      (e: { entityType: string; entityId: string }) =>
        e.entityType === 'LedgerEntry' && e.entityId === createdEntryId,
    );
    expect(ledgerAuditEvents.length).toBeGreaterThanOrEqual(1);
    expect(ledgerAuditEvents[0].action).toBe('CREATE');
  });

  test('should maintain valid audit hash chain after ledger entry', async ({ request }) => {
    const response = await request.get('/v1/audit/verify', {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.valid).toBe(true);
    expect(body.totalEvents).toBeGreaterThan(0);
  });
});

// ============================================================================
// DEMO RESET (weakness 2 verification)
// ============================================================================

test.describe('Demo Reset', () => {
  test('should reset demo data without immutability error', async ({ request }) => {
    const response = await request.post('/v1/demo/reset', {
      headers: {
        ...ownerHeaders,
        'Idempotency-Key': `e2e-reset-${randomUUID()}`,
      },
      data: {
        dataset: 'full-compliance',
      },
    });

    // The key assertion: this should NOT return 500 (immutability violation)
    expect(response.status()).not.toBe(500);
    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.cleaned).toBe(true);
    expect(body.dataset).toBe('full-compliance');
  });

  test('should have fresh demo data after reset', async ({ request }) => {
    const response = await request.get('/v1/periods', {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.periods).toBeDefined();
    expect(body.periods.length).toBeGreaterThanOrEqual(2);
  });

  test('should have fresh audit trail after reset', async ({ request }) => {
    const response = await request.get('/v1/audit/verify', {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.valid).toBe(true);
  });
});

// ============================================================================
// PAYTO LIFECYCLE
// ============================================================================

test.describe('PayTo Lifecycle', () => {
  let agreementId: string;

  test('should create a PayTo agreement', async ({ request }) => {
    const response = await request.post('/v1/payto/agreements', {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-payto-create-${randomUUID()}`,
      },
      data: {
        provider: 'MOCK',
        debtorName: 'E2E Test Business',
        debtorBSB: '013456',
        debtorAccountNumber: '123456789',
        maxAmountCents: 5000000,
        frequency: 'QUARTERLY',
      },
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.agreement).toBeDefined();
    expect(body.agreement.status).toBe('ACTIVE'); // MOCK mode auto-activates
    expect(body.agreement.mandateId).toMatch(/^PAYTO-MOCK-/);
    agreementId = body.agreement.id;
  });

  test('should list PayTo agreements', async ({ request }) => {
    const response = await request.get('/v1/payto/agreements', {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.agreements).toBeDefined();
    expect(body.agreements.length).toBeGreaterThanOrEqual(1);
  });

  test('should get a specific PayTo agreement', async ({ request }) => {
    const response = await request.get(`/v1/payto/agreements/${agreementId}`, {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.agreement).toBeDefined();
    expect(body.agreement.id).toBe(agreementId);
    expect(body.agreement.debtorAccountNumber).toMatch(/\*+/); // Masked
  });

  test('should submit a PayTo payment', async ({ request }) => {
    // First get a BAS return to pay against
    const basResponse = await request.get('/v1/bas', {
      headers: adminHeaders,
    });

    const basBody = await basResponse.json();
    const basReturn = basBody.basReturns?.[0];

    if (basReturn) {
      const response = await request.post(`/v1/payto/agreements/${agreementId}/pay`, {
        headers: {
          ...adminHeaders,
          'Idempotency-Key': `e2e-payto-pay-${randomUUID()}`,
        },
        data: {
          basReturnId: basReturn.id,
          amountCents: 100000,
        },
      });

      expect(response.status()).toBe(201);
      const body = await response.json();
      expect(body.payment).toBeDefined();
      expect(body.payment.status).toBe('SETTLED'); // MOCK mode auto-settles
      expect(body.payment.paymentRef).toMatch(/^PAY-/);
    }
  });

  test('should list PayTo payments', async ({ request }) => {
    const response = await request.get('/v1/payto/payments', {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.payments).toBeDefined();
  });

  test('should suspend a PayTo agreement', async ({ request }) => {
    const response = await request.patch(`/v1/payto/agreements/${agreementId}`, {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-payto-suspend-${randomUUID()}`,
      },
      data: { status: 'SUSPENDED' },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.agreement.status).toBe('SUSPENDED');
  });

  test('should revoke a suspended PayTo agreement', async ({ request }) => {
    const response = await request.patch(`/v1/payto/agreements/${agreementId}`, {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-payto-revoke-${randomUUID()}`,
      },
      data: { status: 'REVOKED' },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.agreement.status).toBe('REVOKED');
  });
});

// ============================================================================
// TRUST ACCOUNTS
// ============================================================================

test.describe('Trust Accounts', () => {
  test('should list trust accounts', async ({ request }) => {
    const response = await request.get('/v1/trust-accounts', {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.trustAccounts).toBeDefined();
    expect(Array.isArray(body.trustAccounts)).toBe(true);
  });

  test('should get trust account summary', async ({ request }) => {
    const response = await request.get('/v1/trust-accounts/summary', {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.summary).toBeDefined();
    expect(body.summary.totalBalanceCents).toBeDefined();
    expect(typeof body.summary.totalBalanceCents).toBe('number');
  });

  test('should fund a trust account', async ({ request }) => {
    // Get a designated tax account first
    const accountsResponse = await request.get('/v1/accounts', {
      headers: adminHeaders,
    });

    const accountsBody = await accountsResponse.json();
    const taxAccount = accountsBody.accounts?.find(
      (a: { isDesignatedTaxAccount: boolean }) => a.isDesignatedTaxAccount,
    );

    if (taxAccount) {
      const response = await request.post('/v1/trust-accounts/fund', {
        headers: {
          ...adminHeaders,
          'Idempotency-Key': `e2e-fund-${randomUUID()}`,
        },
        data: {
          accountId: taxAccount.id,
          amountCents: 100000,
          periodId: 'demo_period_2026_q1',
          description: 'E2E test funding',
        },
      });

      expect(response.ok(), await response.text()).toBe(true);
      const body = await response.json();
      expect(body.entry).toBeDefined();
      expect(body.entry.entryType).toBe('FUNDING_ALLOCATED');
      expect(body.entry.amountCents).toBe(100000);
    }
  });
});

// ============================================================================
// BAS LIFECYCLE
// ============================================================================

test.describe.serial('BAS Lifecycle', () => {
  let basReturnId: string;

  test('should prepare a BAS return from locked period', async ({ request }, testInfo) => {
    const year = 2040 + testInfo.retry;
    const created = await request.post('/v1/periods', {
      headers: { ...adminHeaders, 'Idempotency-Key': randomUUID() },
      data: {
        periodType: 'MONTHLY',
        startDate: `${year}-01-01T00:00:00.000Z`,
        endDate: `${year}-01-31T23:59:59.999Z`,
      },
    });
    expect(created.ok(), await created.text()).toBe(true);
    const { period } = await created.json();
    const locked = await request.post(`/v1/periods/${period.id}/lock`, {
      headers: { ...adminHeaders, 'Idempotency-Key': randomUUID() },
    });
    expect(locked.ok(), await locked.text()).toBe(true);
    const response = await request.post('/v1/bas/prepare', {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-bas-prepare-${randomUUID()}`,
      },
      data: {
        periodId: period.id,
        autoPayOnLodge: false,
      },
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.basReturn).toBeDefined();
    expect(body.basReturn.status).toBe('DRAFT');
    expect(body.basReturn.w1TotalSalaryWagesCents).toBeDefined();
    expect(body.basReturn.w2AmountWithheldCents).toBeDefined();
    basReturnId = body.basReturn.id;
  });

  test('should lodge a BAS return', async ({ request }) => {
    expect(basReturnId).toBeTruthy();

    const response = await request.post(`/v1/bas/${basReturnId}/lodge`, {
      headers: {
        ...adminHeaders,
        'Idempotency-Key': `e2e-bas-lodge-${randomUUID()}`,
      },
      data: {},
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.basReturn).toBeDefined();
    expect(['LODGED', 'PAID']).toContain(body.basReturn.status);
  });

  test('should list BAS returns', async ({ request }) => {
    const response = await request.get('/v1/bas', {
      headers: adminHeaders,
    });

    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json();
    expect(body.basReturns).toBeDefined();
    expect(body.basReturns.length).toBeGreaterThanOrEqual(1);
  });
});

// ============================================================================
// CONCURRENT AUDIT EVENTS (weakness 4 verification)
// ============================================================================

test.describe('Audit Chain Concurrency', () => {
  test('should maintain valid hash chain after concurrent ledger writes', async ({ request }) => {
    // Submit 5 concurrent ledger entries
    const promises = Array.from({ length: 5 }, (_, i) =>
      request.post('/v1/ledger/entries', {
        headers: {
          ...adminHeaders,
          'Idempotency-Key': `e2e-concurrent-${randomUUID()}`,
        },
        data: {
          accountId: 'demo_acc_operating',
          periodId: 'demo_period_2026_q1',
          entryType: 'FUNDING_ALLOCATED',
          amountCents: 10000 + i * 1000,
          description: `E2E concurrent write #${i + 1}`,
        },
      }),
    );

    const responses = await Promise.all(promises);

    // All should succeed
    for (const res of responses) {
      expect(res.ok()).toBe(true);
    }

    // Verify hash chain is still valid (no forks from concurrent writes)
    const verifyResponse = await request.get('/v1/audit/verify', {
      headers: adminHeaders,
    });

    expect(verifyResponse.ok()).toBe(true);
    const body = await verifyResponse.json();
    expect(body.valid).toBe(true);
    expect(body.totalEvents).toBeGreaterThan(5);
  });
});
