#!/usr/bin/env tsx
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Xero Developer Sandbox — Connect & Sync Walkthrough (Trial)
 *
 * Drives the REAL connector pipeline against a live Xero "Demo Company"
 * sandbox, so you only have to click "Allow access" in the browser.
 *
 * It performs, against a running API instance:
 *   1. Log in (demo user) -> JWT
 *   2. Store the Xero client id/secret as an encrypted credential
 *   3. Create a Xero integration
 *   4. Start OAuth -> prints the Xero consent URL
 *   5. >>> you open the URL, consent, pick the Demo Company <<<
 *   6. After you press Enter, trigger a sync -> transactions import to the ledger
 *
 * SAFETY: read-only import. SIMULATION_MODE stays on; nothing is lodged or paid.
 *
 * Prereqes:
 *   - API running and reachable (default http://localhost:3000)
 *   - XERO_CLIENT_ID / XERO_CLIENT_SECRET set in the API's environment AND passed here
 *   - A Xero developer app whose Redirect URI EXACTLY matches XERO_REDIRECT_URI below
 *   - Personas seeded (pnpm demo:seed:personas) so the login user exists
 *
 * Usage (PowerShell example):
 *   $env:XERO_CLIENT_ID="..."; $env:XERO_CLIENT_SECRET="..."; `
 *   pnpm tsx scripts/xero-sandbox-walkthrough.ts
 *
 * Env vars (all optional except the Xero client id/secret):
 *   API_URL            default http://localhost:3000
 *   LOGIN_EMAIL        default owner@cafe.demo.clearcompliance.local
 *   LOGIN_PASSWORD     default Demo123!
 *   XERO_CLIENT_ID     (required)
 *   XERO_CLIENT_SECRET (required)
 *   XERO_REDIRECT_URI  default {API_URL}/v1/connectors/callback/xero
 */

import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { randomUUID } from 'node:crypto';

const API_URL = (process.env.API_URL || 'http://localhost:3000').replace(/\/$/, '');
const V1 = `${API_URL}/v1`;
const LOGIN_EMAIL = process.env.LOGIN_EMAIL || 'owner@cafe.demo.clearcompliance.local';
const LOGIN_PASSWORD = process.env.LOGIN_PASSWORD || 'Demo123!';
const XERO_CLIENT_ID = process.env.XERO_CLIENT_ID || '';
const XERO_CLIENT_SECRET = process.env.XERO_CLIENT_SECRET || '';
const XERO_REDIRECT_URI = process.env.XERO_REDIRECT_URI || `${API_URL}/v1/connectors/callback/xero`;
// Unique per-run suffix so re-running doesn't collide with the (organisationId, name)
// unique constraint on credentials/integrations from a previous attempt.
const RUN_TAG = Date.now().toString(36);

function die(msg: string): never {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

/** Minimal JSON fetch helper that surfaces error bodies. */
async function api<T = any>(
  method: string,
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`${V1}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      // The API requires an Idempotency-Key header on all mutating requests.
      ...(method.toUpperCase() !== 'GET' ? { 'Idempotency-Key': randomUUID() } : {}),
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) {
    die(`${method} ${path} -> ${res.status}\n${text}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

/** Pull an id out of whatever envelope the endpoint returns. */
function pickId(obj: any, ...keys: string[]): string | undefined {
  for (const k of keys) {
    if (obj?.[k]?.id) return obj[k].id;
    if (typeof obj?.[k] === 'string') return obj[k];
  }
  if (obj?.id) return obj.id;
  return undefined;
}

async function main() {
  console.log('═'.repeat(64));
  console.log('Xero Sandbox — Connect & Sync Walkthrough');
  console.log('═'.repeat(64));
  console.log(`API:           ${API_URL}`);
  console.log(`Login:         ${LOGIN_EMAIL}`);
  console.log(`Redirect URI:  ${XERO_REDIRECT_URI}`);
  console.log('');

  if (!XERO_CLIENT_ID || !XERO_CLIENT_SECRET) {
    die('Set XERO_CLIENT_ID and XERO_CLIENT_SECRET (from your Xero developer app).');
  }
  console.log(
    'NOTE: the Redirect URI above must EXACTLY match the one registered on your\n' +
      '      Xero app (developer.xero.com -> My Apps -> your app -> Configuration).\n',
  );

  // 1. Login -------------------------------------------------------------
  console.log('1/6  Logging in...');
  const login = await api<{ tokens?: { accessToken?: string }; accessToken?: string }>(
    'POST',
    '/auth/login',
    { body: { email: LOGIN_EMAIL, password: LOGIN_PASSWORD } },
  );
  const token = login.tokens?.accessToken || login.accessToken;
  if (!token) die('No access token in login response. Did you seed the personas?');
  console.log('     ✓ authenticated\n');

  // 2. Store credential --------------------------------------------------
  console.log('2/6  Storing encrypted Xero credential...');
  const cred = await api('POST', '/connectors/credentials', {
    token,
    body: {
      name: `Xero Sandbox ${RUN_TAG}`,
      // The credential endpoint expects the connector *category* enum, not the
      // registry id. Xero's category is ACCOUNTING_SOFTWARE. (The integration
      // step below uses the registry id 'XERO'.)
      connectorType: 'ACCOUNTING_SOFTWARE',
      // The authorize route JSON.parses the secret into { clientId, clientSecret }
      secret: JSON.stringify({
        clientId: XERO_CLIENT_ID,
        clientSecret: XERO_CLIENT_SECRET,
      }),
    },
  });
  const credentialId = pickId(cred, 'credential');
  if (!credentialId) die(`Could not read credential id from response: ${JSON.stringify(cred)}`);
  console.log(`     ✓ credential ${credentialId}\n`);

  // 3. Create integration ------------------------------------------------
  console.log('3/6  Creating Xero integration...');
  const integ = await api('POST', '/connectors/integrations', {
    token,
    body: {
      connectorType: 'XERO',
      displayName: `Xero Live Sandbox ${RUN_TAG}`,
      credentialId,
    },
  });
  const integrationId = pickId(integ, 'integration');
  if (!integrationId) die(`Could not read integration id from response: ${JSON.stringify(integ)}`);
  console.log(`     ✓ integration ${integrationId}\n`);

  // 4. Start OAuth -------------------------------------------------------
  console.log('4/6  Starting OAuth authorization...');
  const authz = await api<{ authorizationUrl?: string; status?: string }>(
    'POST',
    `/connectors/integrations/${integrationId}/authorize`,
    { token, body: { redirectUri: XERO_REDIRECT_URI } },
  );
  if (!authz.authorizationUrl) {
    die(
      `No authorizationUrl returned (status=${authz.status}). Response: ${JSON.stringify(authz)}`,
    );
  }

  // 5. Human consent -----------------------------------------------------
  console.log('\n' + '─'.repeat(64));
  console.log('OPEN THIS URL IN YOUR BROWSER, log in to Xero, and choose the');
  console.log('"Demo Company" organisation, then click "Allow access":');
  console.log('');
  console.log('   ' + authz.authorizationUrl);
  console.log('');
  console.log('Xero will redirect back to the API callback, which stores the tokens.');
  console.log('─'.repeat(64) + '\n');

  const rl = createInterface({ input, output });
  await rl.question('Press Enter once Xero has redirected back and shown success... ');
  rl.close();

  // 6. Sync --------------------------------------------------------------
  console.log('\n6/6  Triggering transaction sync (last 24 months)...');
  const toDate = new Date();
  const fromDate = new Date(toDate);
  fromDate.setMonth(fromDate.getMonth() - 24);
  const sync = await api<Record<string, unknown>>(
    'POST',
    `/connectors/integrations/${integrationId}/sync`,
    {
      token,
      body: { fromDate: fromDate.toISOString(), toDate: toDate.toISOString() },
    },
  );

  console.log('     ✓ sync complete\n');
  console.log('Sync result:');
  console.log(JSON.stringify(sync, null, 2));
  console.log('');
  console.log('═'.repeat(64));
  console.log('DONE — open the webapp and check the dashboard / Buffer Tracker for');
  console.log('the imported Xero Demo Company transactions.');
  console.log('═'.repeat(64));
}

main().catch((err) => die(err instanceof Error ? err.message : String(err)));
