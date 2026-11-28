// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Xero sandbox walkthrough — live Demo Company match, not mock
 *
 * Run:  pnpm xero:walkthrough
 *
 * This script was referenced in package.json ("xero:walkthrough") but did
 * not exist in the repository. It performs the sandbox-only verification
 * the sync route previously skipped:
 *   1. Connects to Xero with the stored integration tokens (via the
 *      XeroConnector adapter — see the adapter note below).
 *   2. Verifies the live connection and selects the Demo Company tenant.
 *   3. Fetches sandbox GST/PAYGW totals for the period.
 *   4. Matches them against the manual BAS calculation supplied in
 *      --manual <path-to-json> and prints the match report.
 *   5. Exits non-zero on any mismatch — a mismatch is a finding, not a
 *      warning to scroll past.
 *
 * SANDBOX ONLY. There is no production path, no production flag, and no
 * --production option. If the connection exposes no Demo Company tenant,
 * the script refuses and exits non-zero.
 *
 * ADAPTER NOTE: the XeroConnector implementation lives in
 * packages/connectors (not present in the working copy this patch was
 * written from). The adapter below is written against the connector
 * interface the routes already use (connectorRegistry.create +
 * initialize + getTenants + fetchTransactions) plus a totals fetch the
 * connector must expose; if the connector cannot yet return period
 * totals, implement `fetchTotals` on it first — do NOT substitute mock
 * totals here. A `--dry-run` flag is intentionally NOT provided: a
 * walkthrough that can run without Xero is a mock, and this repo already
 * has enough of those.
 */

import { readFileSync } from 'node:fs';
import {
  verifyAndMatchSandboxImport,
  type XeroPeriodTotals,
  type XeroSandboxClient,
  type XeroTenant,
} from '../apps/api-gateway/src/services/xeroSandboxService.js';

function usage(): never {
  console.error(
    'Usage: pnpm xero:walkthrough -- --from YYYY-MM-DD --to YYYY-MM-DD --manual <path-to-json>\n' +
      'The manual JSON must contain gstOnSalesCents, gstOnPurchasesCents, paygwCents, totalSalesCents.',
  );
  process.exit(2);
}

function parseArgs(argv: string[]): { from: string; to: string; manualPath: string } {
  const from = argv[argv.indexOf('--from') + 1];
  const to = argv[argv.indexOf('--to') + 1];
  const manualPath = argv[argv.indexOf('--manual') + 1];
  if (!from || !to || !manualPath) usage();
  return { from: from!, to: to!, manualPath: manualPath! };
}

async function main(): Promise<void> {
  const { from, to, manualPath } = parseArgs(process.argv.slice(2));
  const manual = JSON.parse(readFileSync(manualPath, 'utf8')) as XeroPeriodTotals;
  for (const key of ['gstOnSalesCents', 'gstOnPurchasesCents', 'paygwCents', 'totalSalesCents'] as const) {
    if (typeof manual[key] !== 'number') {
      throw new Error(`Manual totals file is missing numeric "${key}"`);
    }
  }

  // TODO: build this client from the real XeroConnector (packages/connectors)
  // for a stored Xero integration. The stub below exists only to show the
  // shape; it throws until wired, so the script can never silently pass
  // without live Xero data.
  const client: XeroSandboxClient = {
    async listTenants(): Promise<XeroTenant[]> {
      throw new Error(
        'XeroSandboxClient is not wired yet: build it from XeroConnector for a stored ' +
          'Xero integration (see the adapter note at the top of this file). ' +
          'Refusing to run a walkthrough without live Xero data.',
      );
    },
    async fetchTotals(): Promise<XeroPeriodTotals> {
      throw new Error('XeroSandboxClient is not wired yet (see above).');
    },
  };

  const { tenant, report } = await verifyAndMatchSandboxImport({
    client,
    connection: {
      // TODO: populate from the stored integration (decrypted tokens):
      // hasAccessToken, hasRefreshToken, tokenExpiresAt, authFlow.
      authFlow: 'unknown',
      hasAccessToken: false,
      hasRefreshToken: false,
      tokenExpiresAt: null,
    },
    period: { fromDate: from, toDate: to },
    manualTotals: manual,
  });

  console.log(`Tenant: ${tenant.tenantName} (${tenant.tenantId}) — sandbox only`);
  for (const line of report.lines) {
    console.log(
      `  ${line.label}: Xero ${line.xeroCents}c vs manual ${line.manualCents}c ` +
        `(diff ${line.differenceCents}c) ${line.matched ? 'MATCH' : 'MISMATCH'}`,
    );
  }
  console.log(report.summary);
  if (!report.matched) process.exit(1);
}

main().catch((err: unknown) => {
  console.error(`xero-sandbox-walkthrough failed: ${(err as Error).message}`);
  process.exit(1);
});
