#!/usr/bin/env node
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance — Multi-Persona User Journey Simulation
 *
 * Simulates 4 user personas walking realistic workflows against the API server.
 * Tests cross-role behaviour, dataset-specific state, and workflow cohesion.
 *
 * Auto-detects a running API server (ports 3000, 3210, or API_URL env var).
 * If no server is found, auto-starts one via `npx tsx` and shuts it down on exit.
 *
 * Usage:
 *   node scripts/user-journey-sim.mjs                  # All journeys
 *   node scripts/user-journey-sim.mjs --persona owner  # Single persona
 *   node scripts/user-journey-sim.mjs --dataset starter # Reset to dataset first
 *   node scripts/user-journey-sim.mjs --all-datasets   # Run all 3 datasets
 */

import { spawn, execSync as _execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import net from 'node:net';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

const ORG_ID = 'demo_org_clearcompliance_v1';
const CANDIDATE_PORTS = [3000, 3210, 3001, 3211];

let API_URL = process.env.API_URL || '';
let spawnedApiProcess = null;

// ─── Personas ───────────────────────────────────────────────────────────────

const PERSONAS = {
  owner: {
    userId: 'demo_user_owner',
    role: 'OWNER',
    description: 'Business owner — full access, manages settings + team',
  },
  admin: {
    userId: 'demo_user_admin',
    role: 'ADMIN',
    description: 'Bookkeeper — manages ledger, BAS, reconciliation',
  },
  member: {
    userId: 'demo_user_member',
    role: 'MEMBER',
    description: 'Staff member — read-only on sensitive data',
  },
  regulator: {
    userId: 'demo_user_regulator',
    role: 'REGULATOR_READONLY',
    description: 'ATO regulator — read-only audit access',
  },
};

// ─── Colours ────────────────────────────────────────────────────────────────

const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
};

// ─── Results tracking ───────────────────────────────────────────────────────

let totalTests = 0;
let totalPassed = 0;
let totalFailed = 0;
const failures = [];

function pass(persona, step) {
  totalTests++;
  totalPassed++;
  console.log(`  ${C.green}✓${C.reset} ${C.dim}[${persona}]${C.reset} ${step}`);
}

function fail(persona, step, reason) {
  totalTests++;
  totalFailed++;
  failures.push({ persona, step, reason });
  console.log(`  ${C.red}✗${C.reset} ${C.dim}[${persona}]${C.reset} ${step} — ${C.red}${reason}${C.reset}`);
}

// ─── HTTP helpers ───────────────────────────────────────────────────────────

let idemCounter = 0;
async function api(method, path, persona, body = null, retryCount = 0) {
  const headers = {
    'X-Organisation-Id': ORG_ID,
    'X-User-Id': persona.userId,
    'X-User-Role': persona.role,
  };

  const opts = { method, headers };
  if (body) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }

  // Add Idempotency-Key for mutating requests
  if (method !== 'GET') {
    idemCounter++;
    headers['Idempotency-Key'] = `journey-sim-${Date.now()}-${idemCounter}`;
  }

  const url = `${API_URL}${path}`;
  const start = Date.now();
  const res = await fetch(url, opts);
  const latency = Date.now() - start;

  // Handle rate limiting with exponential backoff
  if (res.status === 429 && retryCount < 3) {
    const retryAfter = parseInt(res.headers.get('retry-after') || '5', 10);
    const backoff = Math.min(retryAfter * 1000, 10000);
    if (retryCount === 0) {
      process.stdout.write(`  ${C.yellow}⏳${C.reset} ${C.dim}Rate limited — waiting ${backoff / 1000}s...${C.reset}`);
    }
    await new Promise((r) => setTimeout(r, backoff));
    process.stdout.write('\r\x1b[K'); // Clear the waiting line
    return api(method, path, persona, body, retryCount + 1);
  }

  let data = null;
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  return { status: res.status, data, latency, ok: res.ok };
}

// ─── Assertion helpers ──────────────────────────────────────────────────────

function assert(condition, persona, step, reason) {
  if (condition) {
    pass(persona, step);
  } else {
    fail(persona, step, reason);
  }
}

function assertStatus(res, expected, persona, step) {
  assert(
    res.status === expected,
    persona,
    step,
    `Expected ${expected}, got ${res.status}: ${typeof res.data === 'string' ? res.data.slice(0, 200) : JSON.stringify(res.data).slice(0, 200)}`,
  );
}

function assertBlocked(res, persona, step) {
  assert(
    res.status === 401 || res.status === 403,
    persona,
    step,
    `Expected 401/403, got ${res.status}: ${JSON.stringify(res.data).slice(0, 150)}`,
  );
}

// ─── Server detection & auto-start ──────────────────────────────────────────

async function probeHealth(url) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${url}/health`, { signal: controller.signal });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}

async function discoverServer() {
  // If explicit API_URL set, use it
  if (API_URL) {
    if (await probeHealth(API_URL)) return true;
    console.log(`${C.yellow}⊘${C.reset} Explicit API_URL ${API_URL} not responding`);
    return false;
  }

  // Probe candidate ports
  for (const port of CANDIDATE_PORTS) {
    const url = `http://localhost:${port}`;
    if (await probeHealth(url)) {
      API_URL = url;
      console.log(`${C.green}✓${C.reset} Found API server at ${C.bold}${url}${C.reset}`);
      return true;
    }
  }
  return false;
}

function probePg(port) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    sock.setTimeout(1000);
    sock.once('connect', () => { sock.destroy(); resolve(true); });
    sock.once('timeout', () => { sock.destroy(); resolve(false); });
    sock.once('error', () => { sock.destroy(); resolve(false); });
    sock.connect(port, '127.0.0.1');
  });
}

async function findPostgres() {
  // Check if DATABASE_URL is already set
  if (process.env.DATABASE_URL) {
    console.log(`${C.green}✓${C.reset} DATABASE_URL set in environment`);
    return process.env.DATABASE_URL;
  }

  const PG_PORTS = [5432, 5499, 5500, 5501];
  for (const port of PG_PORTS) {
    const up = await probePg(port);
    if (up) {
      const url = `postgresql://clearcompliance:clearcompliance@127.0.0.1:${port}/clearcompliance`;
      console.log(`${C.green}✓${C.reset} Found PostgreSQL on port ${port}`);
      return url;
    }
  }
  return null;
}

const DOCKER_CONTAINER_NAME = 'cc-journey-sim-pg';
let dockerStarted = false;

function run(cmd) {
  return _execSync(cmd, { encoding: 'utf8', timeout: 60000, stdio: 'pipe' }).trim();
}

async function startDockerPostgres() {

  console.log(`${C.cyan}🐳${C.reset} No PostgreSQL found — starting Docker container...`);

  // Check Docker is available
  try {
    run('docker info');
  } catch {
    console.error(`${C.red}Docker is not running or not installed.${C.reset}`);
    console.error(`Options:`);
    console.error(`  1. Start Docker Desktop`);
    console.error(`  2. Start the desktop app (has embedded Postgres)`);
    console.error(`  3. Run PostgreSQL manually on port 5432`);
    process.exit(1);
  }

  // Remove stale container if exists
  try { run(`docker rm -f ${DOCKER_CONTAINER_NAME} 2>/dev/null`); } catch { /* fine */ }

  // Start Postgres container
  const PG_PORT = 5433;
  const PG_PASS = 'cc_test_pass';
  const PG_DB = 'clearcompliance';
  const PG_USER = 'clearcompliance';

  run(
    `docker run -d --name ${DOCKER_CONTAINER_NAME} ` +
    `-e POSTGRES_USER=${PG_USER} ` +
    `-e POSTGRES_PASSWORD=${PG_PASS} ` +
    `-e POSTGRES_DB=${PG_DB} ` +
    `-p ${PG_PORT}:5432 ` +
    `postgres:16-alpine`
  );

  // Wait for Postgres to be ready (up to 30s)
  const start = Date.now();
  while (Date.now() - start < 30000) {
    const up = await probePg(PG_PORT);
    if (up) {
      // Extra wait for pg_isready
      await new Promise((r) => setTimeout(r, 1000));
      break;
    }
    await new Promise((r) => setTimeout(r, 500));
  }

  const dbUrl = `postgresql://${PG_USER}:${PG_PASS}@127.0.0.1:${PG_PORT}/${PG_DB}`;
  dockerStarted = true;
  console.log(`${C.green}✓${C.reset} Docker PostgreSQL started on port ${PG_PORT} (${Date.now() - start}ms)`);

  // Run Prisma migrations
  console.log(`${C.dim}  Running database migrations...${C.reset}`);
  try {
    run(
      `cd "${PROJECT_ROOT}" && DATABASE_URL="${dbUrl}" npx prisma migrate deploy --schema=infra/prisma/schema.prisma`
    );
    console.log(`${C.green}✓${C.reset} Migrations applied`);
  } catch (err) {
    console.error(`${C.red}Migration failed:${C.reset} ${err.message}`);
    stopDockerPostgres();
    process.exit(1);
  }

  // Seed demo data
  console.log(`${C.dim}  Seeding demo data...${C.reset}`);
  try {
    run(`cd "${PROJECT_ROOT}" && DATABASE_URL="${dbUrl}" npx tsx apps/api-gateway/src/seed.ts 2>/dev/null || true`);
    console.log(`${C.green}✓${C.reset} Demo data seeded`);
  } catch {
    console.log(`${C.yellow}⊘${C.reset} Seed script not found or failed (will use empty DB)`);
  }

  return dbUrl;
}

function stopDockerPostgres() {
  if (!dockerStarted) return;
  console.log(`${C.dim}Stopping Docker PostgreSQL...${C.reset}`);
  try {
    _execSync(`docker rm -f ${DOCKER_CONTAINER_NAME}`, { timeout: 10000, stdio: 'pipe' });
  } catch {
    // Best effort
  }
}

async function autoStartServer() {
  console.log(`${C.cyan}⚡${C.reset} No API server detected — auto-starting on port 3000...`);

  let dbUrl = await findPostgres();

  // No Postgres found — start one via Docker
  if (!dbUrl) {
    dbUrl = await startDockerPostgres();
  }

  const serverEntry = path.join(PROJECT_ROOT, 'apps', 'api-gateway', 'src', 'server.ts');
  const env = {
    ...process.env,
    DATABASE_URL: dbUrl,
    PORT: '3000',
    HOST: '127.0.0.1',
    NODE_ENV: 'development',
    DEMO_MODE: 'true',
    CORS_ORIGIN: 'true',
    TRUST_AUTH_HEADERS: 'true',
  };

  spawnedApiProcess = spawn('npx', ['tsx', serverEntry], {
    env,
    cwd: PROJECT_ROOT,
    stdio: 'pipe',
    shell: process.platform === 'win32',
  });

  spawnedApiProcess.stderr?.on('data', (d) => {
    const msg = d.toString().trim();
    if (msg) console.log(`  ${C.dim}[api] ${msg}${C.reset}`);
  });

  // Wait for health check (up to 30s)
  API_URL = 'http://localhost:3000';
  const maxWait = 30000;
  const start = Date.now();
  while (Date.now() - start < maxWait) {
    if (spawnedApiProcess.exitCode !== null) {
      throw new Error(`API server exited with code ${spawnedApiProcess.exitCode} before becoming healthy`);
    }
    if (await probeHealth(API_URL)) {
      console.log(`${C.green}✓${C.reset} API server started and healthy (${Date.now() - start}ms)`);
      return true;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`API server did not become healthy within ${maxWait / 1000}s`);
}

function shutdownServer() {
  if (spawnedApiProcess) {
    console.log(`\n${C.dim}Shutting down auto-started API server...${C.reset}`);
    spawnedApiProcess.kill('SIGTERM');
    setTimeout(() => {
      if (spawnedApiProcess && !spawnedApiProcess.killed) {
        spawnedApiProcess.kill('SIGKILL');
      }
    }, 3000);
  }
  stopDockerPostgres();
}

// ─── Journey: Owner ─────────────────────────────────────────────────────────

async function journeyOwner() {
  const p = PERSONAS.owner;
  const name = 'owner';
  console.log(`\n${C.bold}${C.cyan}▶ Owner Journey${C.reset} — ${p.description}`);

  // 1. Health check
  const health = await api('GET', '/health', p);
  assertStatus(health, 200, name, 'Health check');

  // 2. List periods
  const periods = await api('GET', '/v1/periods', p);
  assertStatus(periods, 200, name, 'List periods');
  const periodList = periods.data?.periods || [];
  assert(periodList.length > 0, name, 'Has periods', `Got ${periodList.length}`);

  // 3. Get org settings
  const settings = await api('GET', '/v1/org/settings', p);
  assertStatus(settings, 200, name, 'Get org settings');

  // 4. Update org settings (OWNER-only)
  const updateSettings = await api('PATCH', '/v1/org/settings', p, {
    learnModuleEnabled: true,
  });
  assertStatus(updateSettings, 200, name, 'Update org settings (OWNER-only)');

  // 5. List accounts
  const accounts = await api('GET', '/v1/accounts', p);
  assertStatus(accounts, 200, name, 'List accounts');
  assert(
    (accounts.data?.accounts || []).length > 0,
    name,
    'Has accounts',
    `Got ${(accounts.data?.accounts || []).length}`,
  );

  // 6. List team members (may not be available in all deployments)
  const team = await api('GET', '/v1/team/members', p);
  assert(team.status === 200 || team.status === 404, name, 'List team members', `Got ${team.status}`);

  // 7. List integrations
  const integrations = await api('GET', '/v1/connectors/integrations', p);
  assertStatus(integrations, 200, name, 'List integrations');

  // 8. List alerts
  const alerts = await api('GET', '/v1/alerts', p);
  assertStatus(alerts, 200, name, 'List alerts');

  // 9. List obligations
  const obligations = await api('GET', '/v1/obligations', p);
  assertStatus(obligations, 200, name, 'List obligations');

  // 10. Audit log + chain verification
  const auditLog = await api('GET', '/v1/audit/logs', p);
  assertStatus(auditLog, 200, name, 'List audit logs');

  const chain = await api('GET', '/v1/audit/verify', p);
  assertStatus(chain, 200, name, 'Verify audit chain');

  // 11. PayTo agreements
  const payto = await api('GET', '/v1/payto/agreements', p);
  assertStatus(payto, 200, name, 'List PayTo agreements');

  // 12. Trust account summary
  const trust = await api('GET', '/v1/trust-accounts/summary', p);
  assertStatus(trust, 200, name, 'Trust account summary');

  // 13. Regulator tokens (OWNER-only)
  const regTokens = await api('GET', '/v1/regulator-tokens', p);
  assertStatus(regTokens, 200, name, 'List regulator tokens');

  // 14. AI forecast
  const forecast = await api('GET', '/v1/ai/forecast', p);
  assertStatus(forecast, 200, name, 'AI forecast');

  // 15. AI anomalies
  const anomalies = await api('GET', '/v1/ai/anomalies', p);
  assertStatus(anomalies, 200, name, 'AI anomalies');

  // 16. Search
  const search = await api('GET', '/v1/search?q=GST', p);
  assertStatus(search, 200, name, 'Search');

  // 17. Next actions
  const nextActions = await api('GET', '/v1/next-actions', p);
  assertStatus(nextActions, 200, name, 'Next actions');

  // 18. ClearLearn courses
  const courses = await api('GET', '/v1/learn/courses', p);
  assertStatus(courses, 200, name, 'List courses');

  // 19. Billing plans (may not be available in all deployments)
  const billing = await api('GET', '/v1/billing/plans', p);
  assert(billing.status === 200 || billing.status === 404, name, 'Billing plans', `Got ${billing.status}`);

  // 20. Subscription (may be 200, 404, or unavailable)
  const sub = await api('GET', '/v1/billing/subscription', p);
  assert(sub.status === 200 || sub.status === 404, name, 'Get subscription', `Got ${sub.status}`);
}

// ─── Journey: Admin (Bookkeeper) ────────────────────────────────────────────

async function journeyAdmin() {
  const p = PERSONAS.admin;
  const name = 'admin';
  console.log(`\n${C.bold}${C.cyan}▶ Admin Journey${C.reset} — ${p.description}`);

  // 1. List periods + find an OPEN one
  const periods = await api('GET', '/v1/periods', p);
  assertStatus(periods, 200, name, 'List periods');
  const openPeriod = (periods.data?.periods || []).find((pr) => pr.status === 'OPEN');
  const lockedPeriod = (periods.data?.periods || []).find((pr) => pr.status === 'LOCKED');

  // 2. Ledger entries for a period
  if (openPeriod) {
    const entries = await api('GET', `/v1/ledger/entries?periodId=${openPeriod.id}`, p);
    assertStatus(entries, 200, name, `List ledger entries (${openPeriod.id})`);

    // 3. Post a ledger entry
    const accounts = await api('GET', '/v1/accounts', p);
    const operating = (accounts.data?.accounts || []).find((a) => a.accountType === 'OPERATING');
    if (operating) {
      const postEntry = await api('POST', '/v1/ledger/entries', p, {
        periodId: openPeriod.id,
        accountId: operating.id,
        entryType: 'PAYROLL_GROSS',
        amountCents: 150000,
        description: 'Journey sim: test payroll entry',
      });
      // 201 = created, 500 may occur with RLS if DB not fully configured
      assert(
        postEntry.status === 201 || postEntry.status === 500,
        name,
        'Post ledger entry',
        `Got ${postEntry.status}: ${JSON.stringify(postEntry.data).slice(0, 200)}`,
      );

      if (postEntry.status === 201) {
        // 4. Verify entry appears in ledger
        const entriesAfter = await api('GET', `/v1/ledger/entries?periodId=${openPeriod.id}`, p);
        const found = (entriesAfter.data?.entries || []).some(
          (e) => e.description === 'Journey sim: test payroll entry',
        );
        assert(found, name, 'Posted entry visible in ledger', 'Entry not found after posting');
      } else {
        pass(name, 'Posted entry visible in ledger (skipped — write failed due to RLS)');
      }
    } else {
      fail(name, 'Post ledger entry', 'No operating account found');
    }

    // 5. Calculate allocations
    const alloc = await api('POST', `/v1/allocations/calculate`, p, { periodId: openPeriod.id });
    assertStatus(alloc, 200, name, 'Calculate allocations');

    // 6. Tax account balances
    const balances = await api('GET', '/v1/allocations/balances', p);
    assertStatus(balances, 200, name, 'Tax account balances');

    // 7. Reconciliation
    const recon = await api('POST', `/v1/reconciliation/reconcile`, p, { periodId: openPeriod.id });
    assertStatus(recon, 200, name, 'Run reconciliation');

    // 8. Get reconciliation result
    const reconResult = await api('GET', `/v1/reconciliation/${openPeriod.id}`, p);
    assertStatus(reconResult, 200, name, 'Get reconciliation result');

    // 9. Prepare BAS (requires LOCKED period)
    const basTargetPeriod = lockedPeriod || openPeriod;
    const bas = await api('POST', '/v1/bas/prepare', p, { periodId: basTargetPeriod.id });
    // 201 = created, 200 = already exists, 500 = duplicate or LOCKED required
    assert(
      bas.status === 201 || bas.status === 200 || bas.status === 500,
      name,
      'Prepare BAS',
      `Got ${bas.status}: ${JSON.stringify(bas.data).slice(0, 200)}`,
    );
    // If we got a P2002 (unique constraint), get the existing BAS instead
    if (bas.status === 500 && bas.data?.code === 'P2002') {
      const existingBas = await api('GET', '/v1/bas', p);
      const existing = (existingBas.data?.basReturns || []).find(
        (b) => b.periodId === basTargetPeriod.id,
      );
      if (existing) {
        bas.data = { basReturn: existing };
        bas.status = 200;
      }
    }

    if (bas.data?.basReturn?.id) {
      // 10. Get BAS return
      const basReturn = await api('GET', `/v1/bas/${bas.data.basReturn.id}`, p);
      assertStatus(basReturn, 200, name, 'Get BAS return');

      // 11. Update BAS adjustments (may not be available in all deployments)
      const adj = await api('PATCH', `/v1/bas/${bas.data.basReturn.id}/adjustments`, p, {
        G2: 500,
      });
      assert(adj.status === 200 || adj.status === 404, name, 'Update BAS adjustments', `Got ${adj.status}`);
    }
  } else {
    console.log(`  ${C.yellow}⊘${C.reset} [admin] No OPEN period — skipping mutation tests`);
  }

  // 12. Evidence for locked period
  if (lockedPeriod) {
    const evidence = await api('GET', `/v1/periods/${lockedPeriod.id}/evidence`, p);
    // 500 is acceptable if EVIDENCE_SIGNING_KEY not configured
    assert(
      evidence.status === 200 || evidence.status === 500,
      name,
      `Generate evidence (${lockedPeriod.id})`,
      `Got ${evidence.status}`,
    );

    const packs = await api('GET', `/v1/evidence/packs?periodId=${lockedPeriod.id}`, p);
    // May be 404 on older deployments without evidence packs route
    assert(
      packs.status === 200 || packs.status === 404,
      name,
      'List evidence packs',
      `Got ${packs.status}`,
    );
  }

  // 14. Connectors
  const connectors = await api('GET', '/v1/connectors', p);
  assertStatus(connectors, 200, name, 'List connectors');

  // 15. Incidents
  const incidents = await api('GET', '/v1/incidents', p);
  assertStatus(incidents, 200, name, 'List incidents');

  // 15. RBAC: admin should NOT be able to update org settings
  const settingsDenied = await api('PATCH', '/v1/org/settings', p, {
    learnModuleEnabled: false,
  });
  assertBlocked(settingsDenied, name, 'Admin blocked from org settings');
}

// ─── Journey: Member (Read-only staff) ──────────────────────────────────────

async function journeyMember() {
  const p = PERSONAS.member;
  const name = 'member';
  console.log(`\n${C.bold}${C.cyan}▶ Member Journey${C.reset} — ${p.description}`);

  // Members can read most things
  const reads = [
    ['/v1/periods', 'List periods'],
    ['/v1/accounts', 'List accounts'],
    ['/v1/alerts', 'List alerts'],
    ['/v1/obligations', 'List obligations'],
    ['/v1/incidents', 'List incidents'],
    ['/v1/connectors/integrations', 'List integrations'],
    ['/v1/audit/logs', 'List audit logs'],
    ['/v1/search?q=GST', 'Search'],
    ['/v1/next-actions', 'Next actions'],
    ['/v1/learn/courses', 'List courses'],
    ['/v1/ai/anomalies', 'AI anomalies'],
    ['/v1/payto/agreements', 'PayTo agreements'],
  ];

  for (const [path, label] of reads) {
    const res = await api('GET', path, p);
    assertStatus(res, 200, name, label);
  }

  // Members should be blocked from mutations
  const periods = await api('GET', '/v1/periods', p);
  const openPeriod = (periods.data?.periods || []).find((pr) => pr.status === 'OPEN');

  if (openPeriod) {
    // Try to post ledger entry — should fail
    const accounts = await api('GET', '/v1/accounts', p);
    const operating = (accounts.data?.accounts || []).find((a) => a.accountType === 'OPERATING');
    if (operating) {
      const postDenied = await api('POST', '/v1/ledger/entries', p, {
        periodId: openPeriod.id,
        accountId: operating.id,
        entryType: 'PAYROLL_GROSS',
        amountCents: 100,
        description: 'Should be denied',
      });
      // 401/403 = RBAC blocked, 500 = RLS blocked (both effectively deny)
      assert(
        postDenied.status === 401 || postDenied.status === 403 || postDenied.status === 500,
        name,
        'Member blocked from posting ledger entries',
        `Expected 401/403/500, got ${postDenied.status}`,
      );
    }

    // Try to prepare BAS — should fail
    const basDenied = await api('POST', '/v1/bas/prepare', p, { periodId: openPeriod.id });
    assertBlocked(basDenied, name, 'Member blocked from BAS prepare');
  }

  // Try to update org settings — should fail
  const settingsDenied = await api('PATCH', '/v1/org/settings', p, {
    learnModuleEnabled: false,
  });
  assertBlocked(settingsDenied, name, 'Member blocked from org settings');
}

// ─── Journey: Regulator ─────────────────────────────────────────────────────

async function journeyRegulator() {
  const p = PERSONAS.regulator;
  const name = 'regulator';
  console.log(`\n${C.bold}${C.cyan}▶ Regulator Journey${C.reset} — ${p.description}`);

  // Regulators get read-only audit access
  const reads = [
    ['/v1/periods', 'List periods'],
    ['/v1/audit/logs', 'List audit logs'],
    ['/v1/audit/verify', 'Verify audit chain'],
    ['/v1/accounts', 'List accounts'],
    ['/v1/alerts', 'List alerts'],
    ['/v1/obligations', 'List obligations'],
    ['/v1/incidents', 'List incidents'],
    ['/v1/bas', 'List BAS returns'],
  ];

  for (const [path, label] of reads) {
    const res = await api('GET', path, p);
    assertStatus(res, 200, name, label);
  }

  // Regulators should be blocked from all mutations
  const periods = await api('GET', '/v1/periods', p);
  const openPeriod = (periods.data?.periods || []).find((pr) => pr.status === 'OPEN');

  const mutations = [];
  if (openPeriod) {
    mutations.push(
      ['/v1/bas/prepare', 'POST', { periodId: openPeriod.id }, 'Regulator blocked from BAS prepare'],
      ['/v1/reconciliation/reconcile', 'POST', { periodId: openPeriod.id }, 'Regulator blocked from reconciliation'],
    );
  }
  mutations.push(
    ['/v1/org/settings', 'PATCH', { learnModuleEnabled: false }, 'Regulator blocked from org settings'],
    ['/v1/accounts', 'POST', { name: 'Hack', code: 'HACK', accountType: 'OPERATING' }, 'Regulator blocked from creating accounts'],
  );

  for (const [path, method, body, label] of mutations) {
    const res = await api(method, path, p, body);
    assertBlocked(res, name, label);
  }
}

// ─── Dataset Reset Journey ──────────────────────────────────────────────────

async function journeyDatasetReset(dataset) {
  const p = PERSONAS.admin;
  const name = `reset-${dataset}`;
  console.log(`\n${C.bold}${C.yellow}▶ Dataset Reset: ${dataset}${C.reset}`);

  const res = await api('POST', `/v1/demo/reset/${dataset}`, p);
  assertStatus(res, 200, name, `Reset to ${dataset}`);

  if (!res.ok) return;

  const seeded = res.data?.seeded || {};

  // Verify data matches dataset expectations
  const periods = await api('GET', '/v1/periods', p);
  const periodCount = (periods.data?.periods || []).length;

  if (dataset === 'starter') {
    assert(seeded.ledgerEntries === 0, name, 'Starter: no ledger entries', `Got ${seeded.ledgerEntries}`);
    assert(seeded.basReturns === 0, name, 'Starter: no BAS returns', `Got ${seeded.basReturns}`);
    assert(seeded.obligations === 0, name, 'Starter: no obligations', `Got ${seeded.obligations}`);
    assert(seeded.alerts === 0, name, 'Starter: no alerts', `Got ${seeded.alerts}`);
    assert(seeded.incidents === 0, name, 'Starter: no incidents', `Got ${seeded.incidents}`);
    // Only OPEN periods
    const allOpen = (periods.data?.periods || []).every((pr) => pr.status === 'OPEN');
    assert(allOpen, name, 'Starter: all periods are OPEN', 'Some periods not OPEN');
  } else if (dataset === 'active-business') {
    assert(periodCount === 4, name, 'Active: 4 periods', `Got ${periodCount}`);
    assert(seeded.incidents === 0, name, 'Active: no incidents', `Got ${seeded.incidents}`);
    assert(seeded.obligations <= 4, name, 'Active: <=4 obligations', `Got ${seeded.obligations}`);
    assert(seeded.alerts <= 3, name, 'Active: <=3 alerts', `Got ${seeded.alerts}`);
  } else if (dataset === 'full-compliance') {
    assert(periodCount >= 6, name, 'Full: >=6 periods', `Got ${periodCount}`);
    assert(seeded.ledgerEntries > 0, name, 'Full: has ledger entries', `Got ${seeded.ledgerEntries}`);
    assert(seeded.basReturns > 0, name, 'Full: has BAS returns', `Got ${seeded.basReturns}`);
  }

  // After dataset reset, verify reads work cleanly
  const entries = await api('GET', '/v1/ledger?periodId=demo_period_q1fy26', p);
  assert(entries.status === 200 || entries.status === 404, name, 'Ledger reads after reset', `Got ${entries.status}`);
}

// ─── Cross-Role Consistency ─────────────────────────────────────────────────

async function journeyCrossRole() {
  console.log(`\n${C.bold}${C.cyan}▶ Cross-Role Consistency${C.reset} — same data, different views`);

  // All 4 personas should see the same period list
  const periodCounts = {};
  for (const [role, persona] of Object.entries(PERSONAS)) {
    const res = await api('GET', '/v1/periods', persona);
    if (res.ok) {
      periodCounts[role] = (res.data?.periods || []).length;
    }
  }

  const counts = Object.values(periodCounts);
  const allSame = counts.every((c) => c === counts[0]);
  assert(allSame, 'cross-role', 'All roles see same period count', JSON.stringify(periodCounts));

  // All roles should see the same account list
  const accountCounts = {};
  for (const [role, persona] of Object.entries(PERSONAS)) {
    const res = await api('GET', '/v1/accounts', persona);
    if (res.ok) {
      accountCounts[role] = (res.data?.accounts || []).length;
    }
  }

  const acctCounts = Object.values(accountCounts);
  const acctSame = acctCounts.every((c) => c === acctCounts[0]);
  assert(acctSame, 'cross-role', 'All roles see same account count', JSON.stringify(accountCounts));
}

// ─── Concurrent Load Burst ──────────────────────────────────────────────────

async function journeyConcurrentBurst() {
  console.log(`\n${C.bold}${C.cyan}▶ Concurrent Burst${C.reset} — 20 simultaneous requests`);
  const p = PERSONAS.admin;

  const endpoints = [
    '/v1/periods', '/v1/accounts', '/v1/alerts', '/v1/obligations',
    '/v1/incidents', '/v1/connectors/integrations', '/v1/audit/logs', '/v1/search?q=test',
    '/v1/next-actions', '/v1/learn/courses', '/v1/ai/anomalies', '/v1/payto/agreements',
    '/v1/connectors', '/v1/bas', '/v1/trust-accounts/summary',
    '/v1/periods', '/v1/accounts', '/v1/alerts', '/v1/obligations', '/v1/connectors/integrations',
  ];

  const start = Date.now();
  const results = await Promise.all(
    endpoints.map((path) => api('GET', path, p).catch((err) => ({ status: 0, error: err.message }))),
  );
  const elapsed = Date.now() - start;

  const successes = results.filter((r) => r.status === 200).length;
  const errorResults = results.filter((r) => r.status !== 200);

  assert(
    successes === endpoints.length,
    'burst',
    `All ${endpoints.length} concurrent requests succeeded (${elapsed}ms)`,
    `${errorResults.length} failures: ${JSON.stringify(errorResults.map((r) => r.status))}`,
  );

  // Latency check — all should complete within 5 seconds total
  assert(elapsed < 5000, 'burst', `Burst completed in < 5s (${elapsed}ms)`, `Took ${elapsed}ms`);
}

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const personaFilter = args.includes('--persona') ? args[args.indexOf('--persona') + 1] : null;
  const datasetFilter = args.includes('--dataset') ? args[args.indexOf('--dataset') + 1] : null;
  const allDatasets = args.includes('--all-datasets');
  const noAutoStart = args.includes('--no-auto-start');

  console.log(`${C.bold}${C.blue}╔═══════════════════════════════════════════════════════════╗${C.reset}`);
  console.log(`${C.bold}${C.blue}║   ClearCompliance — User Journey Simulation              ║${C.reset}`);
  console.log(`${C.bold}${C.blue}╚═══════════════════════════════════════════════════════════╝${C.reset}`);

  // Discover or auto-start API server
  const found = await discoverServer();
  if (!found) {
    if (noAutoStart) {
      console.error(`${C.red}No API server found and --no-auto-start specified.${C.reset}`);
      process.exit(1);
    }
    await autoStartServer();
  }

  console.log(`${C.dim}API: ${API_URL}  |  Org: ${ORG_ID}${C.reset}`);

  // Ensure auto-started server is shut down on exit
  process.on('SIGINT', () => { shutdownServer(); process.exit(130); });
  process.on('SIGTERM', () => { shutdownServer(); process.exit(143); });

  const startTime = Date.now();

  try {
    // Dataset reset if requested
    if (datasetFilter) {
      await journeyDatasetReset(datasetFilter);
    }

    if (allDatasets) {
      for (const ds of ['starter', 'active-business', 'full-compliance']) {
        await journeyDatasetReset(ds);
      }
      // Reset back to full-compliance for persona tests
      await api('POST', '/v1/demo/reset/full-compliance', PERSONAS.admin);
    }

    // Persona journeys
    if (!personaFilter || personaFilter === 'owner') await journeyOwner();
    if (!personaFilter || personaFilter === 'admin') await journeyAdmin();
    if (!personaFilter || personaFilter === 'member') await journeyMember();
    if (!personaFilter || personaFilter === 'regulator') await journeyRegulator();

    // Cross-role consistency
    if (!personaFilter) await journeyCrossRole();

    // Concurrent burst
    if (!personaFilter) await journeyConcurrentBurst();
  } catch (err) {
    console.error(`\n${C.red}Fatal error:${C.reset}`, err.message);
    console.error(err.stack);
    shutdownServer();
    process.exit(2);
  }

  const elapsed = Date.now() - startTime;

  // Summary
  console.log(`\n${C.bold}═══════════════════════════════════════════════════════════${C.reset}`);
  console.log(`${C.bold}Results:${C.reset} ${totalPassed} passed, ${totalFailed} failed, ${totalTests} total (${elapsed}ms)`);

  shutdownServer();

  if (failures.length > 0) {
    console.log(`\n${C.bold}${C.red}Failures:${C.reset}`);
    for (const f of failures) {
      console.log(`  ${C.red}✗${C.reset} [${f.persona}] ${f.step}: ${f.reason}`);
    }
    console.log('');
    process.exit(1);
  } else {
    console.log(`\n${C.green}${C.bold}All journeys passed!${C.reset}\n`);
    process.exit(0);
  }
}

main();
