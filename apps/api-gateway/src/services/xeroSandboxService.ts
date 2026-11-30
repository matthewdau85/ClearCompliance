// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Xero sandbox service — live-sandbox match, not mock
 *
 * WHY THIS EXISTS
 * ---------------
 * The Xero connector (packages/connectors, XeroConnector) and the OAuth
 * flow around it (POST /connectors/integrations/:id/authorize stores a
 * PKCE code_verifier; GET /connectors/callback/:type exchanges the code,
 * stores encrypted tokens, and takes tenants[0] with only a warn log;
 * POST /connectors/integrations/:id/sync then syncs whatever integration
 * is CONNECTED) were built as if "connected" meant "correct". Nothing in
 * that path ever checked:
 *   1. WHICH Xero organisation was connected — a production org and the
 *      Demo Company look identical to the sync route, so a misclick could
 *      import live client data into a trial, or trial data into a live org.
 *   2. Whether the connection actually works — tokens are stored without
 *      a single live call proving they are valid, unexpired, and scoped.
 *   3. Whether the imported numbers agree with the manual calculation —
 *      import ran straight into ledger entries with no reconciliation
 *      against the BAS figures a human would compute.
 *   4. That the connector is read-only — nothing stopped a future
 *      write-back (push-back of journals) from touching a live Xero org.
 *
 * This service is the gate that sits in front of sync for Xero:
 * sandbox-only (Demo Company), read-only, connection verified live, and
 * import matched against the manual BAS calculation before anything is
 * accepted. It deliberately does NOT claim production Xero approval:
 * there is no production path here at all, and enabling one is a separate,
 * external decision (Xero app certification / production approval).
 *
 * It is also deliberately independent of the XeroConnector implementation
 * (packages/connectors was not available in the working copy used to write
 * this patch): the caller supplies a minimal `XeroSandboxClient` adapter
 * (listTenants / getConnection / fetchTotals), so the guard logic is
 * testable and reviewable on its own, and the wiring patch
 * (04-connectors-xero-sandbox-guard.patch) shows exactly where it plugs
 * into the existing sync route.
 *
 * NOTE ON THE PRIOR BRIEF: the brief said Xero OAuth "broke June 2026
 * (CX0018313398), now Client-Credentials-only". That could NOT be verified
 * in the code available here: config still carries XERO_CLIENT_ID /
 * XERO_CLIENT_SECRET (OAuth app credentials) and the routes still perform
 * user OAuth with PKCE. This service therefore verifies whichever
 * connection the integration actually holds (OAuth tokens OR a
 * client-credentials token) and refuses to assert which flow Xero
 * currently allows. If Xero has in fact moved the app to
 * client-credentials-only, the user-OAuth authorize route must be disabled
 * for Xero separately — see README "what remains / external".
 */

export type XeroEnvironment = 'sandbox' | 'production';

/** A Xero organisation (tenant) as reported by the Xero API. */
export interface XeroTenant {
  tenantId: string;
  tenantName: string;
  /** Xero tenantType, e.g. 'ORGANISATION', 'PRACTICE', 'DEMO'. */
  tenantType: string;
}

/**
 * The live connection as the integration holds it. `authFlow` records
 * what was actually used, so a report never misstates it.
 */
export interface XeroConnectionState {
  authFlow: 'oauth-authorization-code' | 'client-credentials' | 'unknown';
  /** True when an access token is present (decrypted) for this integration. */
  hasAccessToken: boolean;
  /** True when a refresh token is present (OAuth flow only). */
  hasRefreshToken: boolean;
  /** When the access token expires, if known. */
  tokenExpiresAt: Date | null;
  /** Tenants the live API reports for this connection. */
  tenants: XeroTenant[];
}

/** The one tenant this service will ever touch. */
export const XERO_SANDBOX_TENANT_NAMES = ['Demo Company', 'Demo Company (AU)'] as const;

/**
 * A tenant is the sandbox Demo Company when Xero says it is a demo tenant
 * or its name is the Demo Company. Both signals are accepted because
 * different Xero API surfaces report the demo org differently; a tenant
 * is refused unless at least one signal says "demo".
 */
export function isSandboxTenant(tenant: XeroTenant): boolean {
  if (tenant.tenantType.toUpperCase() === 'DEMO') return true;
  return (XERO_SANDBOX_TENANT_NAMES as readonly string[]).includes(tenant.tenantName);
}

/** Operations this service will ever allow against Xero. Read-only, by design. */
export const XERO_READ_ONLY_OPERATIONS = [
  'listTenants',
  'getOrganisation',
  'listAccounts',
  'listBankTransactions',
  'listInvoices',
  'listJournals',
  'getTotals',
] as const;
export type XeroReadOnlyOperation = (typeof XERO_READ_ONLY_OPERATIONS)[number];

export function assertReadOnlyOperation(operation: string): void {
  if (!(XERO_READ_ONLY_OPERATIONS as readonly string[]).includes(operation)) {
    throw new Error(
      `Refused: Xero operation "${operation}" is not in the read-only allowlist. ` +
        'This service never writes to Xero.',
    );
  }
}

export interface XeroSandboxClient {
  /** Live call: list the tenants this connection can see. */
  listTenants(): Promise<XeroTenant[]>;
  /** Live call: fetch GST/PAYGW totals for a period (cents). */
  fetchTotals(input: {
    tenantId: string;
    fromDate: string;
    toDate: string;
  }): Promise<XeroPeriodTotals>;
}

/** GST/PAYGW totals for one period, in cents, as Xero reports them. */
export interface XeroPeriodTotals {
  /** GST on sales (BAS label 1A), cents. */
  gstOnSalesCents: number;
  /** GST on purchases (BAS label 1B), cents. */
  gstOnPurchasesCents: number;
  /** PAYG withholding (BAS label W2), cents. */
  paygwCents: number;
  /** Total sales (BAS label G1), cents. */
  totalSalesCents: number;
}

/**
 * Verify a Xero connection against the LIVE sandbox, and select the Demo
 * Company tenant. This is the "restore/verify" step the old flow lacked:
 * it proves the stored tokens work, right now, against the real Xero API.
 *
 * @throws Error when there is no usable token, the live call fails, no
 *   tenant is the Demo Company, or more than one demo tenant is visible
 *   (ambiguous — a human must choose; the old code silently took [0]).
 */
export async function verifySandboxConnection(
  client: XeroSandboxClient,
  connection: Omit<XeroConnectionState, 'tenants'>,
): Promise<{ tenant: XeroTenant; authFlow: XeroConnectionState['authFlow'] }> {
  if (!connection.hasAccessToken) {
    throw new Error(
      'No Xero access token is stored for this integration; re-authorise before syncing',
    );
  }
  if (
    connection.tokenExpiresAt !== null &&
    connection.tokenExpiresAt.getTime() <= Date.now()
  ) {
    if (connection.authFlow !== 'oauth-authorization-code' || !connection.hasRefreshToken) {
      throw new Error(
        'Xero access token has expired and cannot be refreshed; re-authorise before syncing',
      );
    }
    // OAuth + refresh token present: the connector's refresh path may renew
    // it. The live listTenants() call below is the proof — if refresh
    // fails, it throws there and verification fails closed.
  }

  let tenants: XeroTenant[];
  try {
    tenants = await client.listTenants();
  } catch (err) {
    throw new Error(
      `Live Xero sandbox check failed: could not list tenants ` +
        `(${(err as Error).message}); the connection is not verified`,
    );
  }

  const demoTenants = tenants.filter(isSandboxTenant);
  if (demoTenants.length === 0) {
    throw new Error(
      'Refused: no Demo Company tenant is visible to this Xero connection. ' +
        'Only the Xero sandbox (Demo Company) may be synced; production ' +
        'organisations are never synced by this service.',
    );
  }
  if (demoTenants.length > 1) {
    throw new Error(
      `Refused: ${demoTenants.length} Demo Company tenants are visible; ` +
        'tenant selection is ambiguous — select one explicitly instead of taking the first',
    );
  }
  return { tenant: demoTenants[0]!, authFlow: connection.authFlow };
}

/** One line of the import-vs-manual match report. */
export interface BasMatchLine {
  label: string;
  xeroCents: number;
  manualCents: number;
  differenceCents: number;
  matched: boolean;
}

export interface BasMatchReport {
  tenantId: string;
  tenantName: string;
  /** 'sandbox' always — this report never describes production. */
  environment: 'sandbox';
  period: { fromDate: string; toDate: string };
  lines: BasMatchLine[];
  matched: boolean;
  /** Human-readable summary, e.g. for the sync log. */
  summary: string;
}

/**
 * Match live Xero sandbox totals against the manual BAS calculation.
 * A line matches when the difference is within `toleranceCents` (default
 * 0 — exact to the cent; pass 1 only if a documented rounding rule
 * justifies it). The report names every line, matched or not, so a
 * mismatch is evidence, not a silent drift.
 *
 * Nothing is imported on a mismatch: the caller must refuse the import
 * (or import as UNMATCHED for review, never as verified) when
 * `matched` is false.
 */
export function matchXeroTotalsToManualBas(
  tenant: XeroTenant,
  period: { fromDate: string; toDate: string },
  xero: XeroPeriodTotals,
  manual: XeroPeriodTotals,
  toleranceCents = 0,
): BasMatchReport {
  const defs: Array<{ label: string; key: keyof XeroPeriodTotals }> = [
    { label: 'G1 Total sales', key: 'totalSalesCents' },
    { label: '1A GST on sales', key: 'gstOnSalesCents' },
    { label: '1B GST on purchases', key: 'gstOnPurchasesCents' },
    { label: 'W2 PAYG withholding', key: 'paygwCents' },
  ];
  const lines: BasMatchLine[] = defs.map(({ label, key }) => {
    const differenceCents = xero[key] - manual[key];
    return {
      label,
      xeroCents: xero[key],
      manualCents: manual[key],
      differenceCents,
      matched: Math.abs(differenceCents) <= toleranceCents,
    };
  });
  const matched = lines.every((l) => l.matched);
  const mismatched = lines.filter((l) => !l.matched);
  return {
    tenantId: tenant.tenantId,
    tenantName: tenant.tenantName,
    environment: 'sandbox',
    period,
    lines,
    matched,
    summary: matched
      ? `Xero sandbox totals for ${tenant.tenantName} match the manual BAS calculation ` +
        `exactly (${period.fromDate} to ${period.toDate}).`
      : `Xero sandbox totals DO NOT match the manual BAS calculation for ` +
        `${tenant.tenantName}: ` +
        mismatched
          .map((l) => `${l.label} differs by ${l.differenceCents}c (Xero ${l.xeroCents}c vs manual ${l.manualCents}c)`)
          .join('; '),
  };
}

/**
 * Full sandbox sync gate: verify the live connection, fetch sandbox
 * totals, and match them against the manual calculation. Returns the
 * tenant and the match report; the caller imports only when
 * `report.matched` is true.
 */
export async function verifyAndMatchSandboxImport(input: {
  client: XeroSandboxClient;
  connection: Omit<XeroConnectionState, 'tenants'>;
  period: { fromDate: string; toDate: string };
  manualTotals: XeroPeriodTotals;
  toleranceCents?: number;
}): Promise<{ tenant: XeroTenant; report: BasMatchReport }> {
  const { tenant, authFlow } = await verifySandboxConnection(input.client, input.connection);
  void authFlow;
  const xeroTotals = await input.client.fetchTotals({
    tenantId: tenant.tenantId,
    fromDate: input.period.fromDate,
    toDate: input.period.toDate,
  });
  const report = matchXeroTotalsToManualBas(
    tenant,
    input.period,
    xeroTotals,
    input.manualTotals,
    input.toleranceCents ?? 0,
  );
  return { tenant, report };
}
