// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  assertReadOnlyOperation,
  isSandboxTenant,
  matchXeroTotalsToManualBas,
  verifyAndMatchSandboxImport,
  verifySandboxConnection,
  type XeroPeriodTotals,
  type XeroSandboxClient,
  type XeroTenant,
} from './xeroSandboxService.js';

const DEMO: XeroTenant = { tenantId: 't-demo', tenantName: 'Demo Company', tenantType: 'DEMO' };
const PROD: XeroTenant = { tenantId: 't-prod', tenantName: 'Greenfield Consulting Pty Ltd', tenantType: 'ORGANISATION' };

const TOTALS: XeroPeriodTotals = {
  gstOnSalesCents: 11000,
  gstOnPurchasesCents: 5500,
  paygwCents: 25000,
  totalSalesCents: 110000,
};

function clientWith(tenants: XeroTenant[], totals: XeroPeriodTotals = TOTALS): XeroSandboxClient {
  return {
    listTenants: async () => tenants,
    fetchTotals: async () => totals,
  };
}

describe('xeroSandboxService — live sandbox match, not mock', () => {
  it('recognises the Demo Company by type or name, and refuses production orgs', () => {
    expect(isSandboxTenant(DEMO)).toBe(true);
    expect(isSandboxTenant({ tenantId: 'x', tenantName: 'Demo Company (AU)', tenantType: 'ORGANISATION' })).toBe(true);
    expect(isSandboxTenant(PROD)).toBe(false);
  });

  it('verifies a live connection and selects the Demo Company tenant', async () => {
    const result = await verifySandboxConnection(clientWith([PROD, DEMO]), {
      authFlow: 'oauth-authorization-code',
      hasAccessToken: true,
      hasRefreshToken: true,
      tokenExpiresAt: new Date(Date.now() + 3600_000),
    });
    expect(result.tenant.tenantId).toBe('t-demo');
    expect(result.authFlow).toBe('oauth-authorization-code');
  });

  it('refuses when there is no access token', async () => {
    await expect(
      verifySandboxConnection(clientWith([DEMO]), {
        authFlow: 'unknown',
        hasAccessToken: false,
        hasRefreshToken: false,
        tokenExpiresAt: null,
      }),
    ).rejects.toThrow(/No Xero access token/);
  });

  it('refuses when no Demo Company tenant is visible (production-only connection)', async () => {
    await expect(
      verifySandboxConnection(clientWith([PROD]), {
        authFlow: 'client-credentials',
        hasAccessToken: true,
        hasRefreshToken: false,
        tokenExpiresAt: null,
      }),
    ).rejects.toThrow(/no Demo Company tenant is visible/);
  });

  it('refuses ambiguous tenant selection instead of silently taking the first', async () => {
    const secondDemo: XeroTenant = { tenantId: 't-demo2', tenantName: 'Demo Company (AU)', tenantType: 'DEMO' };
    await expect(
      verifySandboxConnection(clientWith([DEMO, secondDemo]), {
        authFlow: 'oauth-authorization-code',
        hasAccessToken: true,
        hasRefreshToken: false,
        tokenExpiresAt: null,
      }),
    ).rejects.toThrow(/ambiguous/);
  });

  it('refuses an expired token with no refresh path', async () => {
    await expect(
      verifySandboxConnection(clientWith([DEMO]), {
        authFlow: 'client-credentials',
        hasAccessToken: true,
        hasRefreshToken: false,
        tokenExpiresAt: new Date(Date.now() - 1000),
      }),
    ).rejects.toThrow(/expired and cannot be refreshed/);
  });

  it('fails closed when the live tenant list call throws', async () => {
    const failing: XeroSandboxClient = {
      listTenants: async () => {
        throw new Error('401 Unauthorized');
      },
      fetchTotals: async () => TOTALS,
    };
    await expect(
      verifySandboxConnection(failing, {
        authFlow: 'oauth-authorization-code',
        hasAccessToken: true,
        hasRefreshToken: true,
        tokenExpiresAt: null,
      }),
    ).rejects.toThrow(/Live Xero sandbox check failed/);
  });

  it('matches Xero totals to the manual BAS calculation line by line', () => {
    const report = matchXeroTotalsToManualBas(
      DEMO,
      { fromDate: '2026-10-01', toDate: '2026-12-31' },
      TOTALS,
      TOTALS,
    );
    expect(report.matched).toBe(true);
    expect(report.environment).toBe('sandbox');
    expect(report.lines).toHaveLength(4);
    expect(report.summary).toMatch(/match the manual BAS calculation exactly/);
  });

  it('names every mismatching line and marks the report unmatched', () => {
    const report = matchXeroTotalsToManualBas(
      DEMO,
      { fromDate: '2026-10-01', toDate: '2026-12-31' },
      TOTALS,
      { ...TOTALS, paygwCents: 24900 },
    );
    expect(report.matched).toBe(false);
    const w2 = report.lines.find((l) => l.label.includes('W2'));
    expect(w2?.differenceCents).toBe(100);
    expect(report.summary).toMatch(/W2 PAYG withholding differs by 100c/);
  });

  it('verifyAndMatchSandboxImport refuses import on mismatch', async () => {
    const { report } = await verifyAndMatchSandboxImport({
      client: clientWith([DEMO], { ...TOTALS, gstOnSalesCents: 10999 }),
      connection: {
        authFlow: 'client-credentials',
        hasAccessToken: true,
        hasRefreshToken: false,
        tokenExpiresAt: null,
      },
      period: { fromDate: '2026-10-01', toDate: '2026-12-31' },
      manualTotals: TOTALS,
    });
    expect(report.matched).toBe(false);
  });

  it('allows only read-only Xero operations', () => {
    expect(() => assertReadOnlyOperation('listBankTransactions')).not.toThrow();
    expect(() => assertReadOnlyOperation('createInvoice')).toThrow(/not in the read-only allowlist/);
    expect(() => assertReadOnlyOperation('pushJournal')).toThrow(/never writes to Xero/);
  });
});
