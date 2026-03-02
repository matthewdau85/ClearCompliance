// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * k6 Production Load Test
 *
 * Tests system behaviour under production-scale load (1000 VUs).
 * Includes read and write operations with realistic workload distribution.
 *
 * Usage:
 *   k6 run tests/load/production-load.js
 *   K6_AUTH_MODE=jwt k6 run tests/load/production-load.js
 *   K6_BASE_URL=https://api.clearcompliance.com.au k6 run tests/load/production-load.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { config } from './config.js';
import { getAuthHeaders, setupAuth } from './helpers/auth.js';

// Custom metrics
const errorRate = new Rate('errors');
const readOps = new Counter('read_operations');
const writeOps = new Counter('write_operations');

// Latency trends by operation type
const latencyTrends = {
  reads: new Trend('latency_reads'),
  writes: new Trend('latency_writes'),
  periods: new Trend('latency_periods'),
  ledger: new Trend('latency_ledger'),
  reconciliation: new Trend('latency_reconciliation'),
  tax: new Trend('latency_tax'),
};

// Production load profile: ramp to 1000 VUs
export const options = {
  stages: [
    { duration: '1m', target: 100 },    // Warm up
    { duration: '2m', target: 500 },    // Ramp to 500
    { duration: '3m', target: 1000 },   // Ramp to 1000
    { duration: '10m', target: 1000 },  // Sustained peak
    { duration: '2m', target: 0 },      // Cool down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<2000'],
    http_req_failed: ['rate<0.005'],
    errors: ['rate<0.005'],
  },
};

// Lifecycle: setup
export function setup() {
  setupAuth();
  return {};
}

// Weighted scenario selection (80% reads, 20% writes)
const scenarios = [
  { weight: 25, fn: listPeriods },
  { weight: 20, fn: getLedgerEntries },
  { weight: 15, fn: getAccounts },
  { weight: 10, fn: getReconciliation },
  { weight: 10, fn: calculateTax },
  { weight: 5, fn: createPeriod },
  { weight: 5, fn: postLedgerEntry },
  { weight: 5, fn: runReconciliation },
  { weight: 5, fn: getDashboard },
];

export default function () {
  const random = Math.random() * 100;
  let cumulative = 0;

  for (const scenario of scenarios) {
    cumulative += scenario.weight;
    if (random < cumulative) {
      scenario.fn();
      break;
    }
  }

  sleep(0.5 + Math.random() * 1.5);
}

// -- Read Operations --

function listPeriods() {
  group('List Periods', () => {
    const res = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getAuthHeaders(),
    });
    latencyTrends.periods.add(res.timings.duration);
    latencyTrends.reads.add(res.timings.duration);
    readOps.add(1);
    check(res, { 'periods 200': (r) => r.status === 200 }) || errorRate.add(1);
  });
}

function getLedgerEntries() {
  group('Get Ledger Entries', () => {
    const periodsRes = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getAuthHeaders(),
    });
    const periods = periodsRes.json();
    if (!Array.isArray(periods) || periods.length === 0) return;

    const periodId = periods[Math.floor(Math.random() * periods.length)].id;
    const res = http.get(`${config.baseUrl}/v1/ledger/entries?periodId=${periodId}`, {
      headers: getAuthHeaders(),
    });
    latencyTrends.ledger.add(res.timings.duration);
    latencyTrends.reads.add(res.timings.duration);
    readOps.add(1);
    check(res, { 'ledger 200': (r) => r.status === 200 }) || errorRate.add(1);
  });
}

function getAccounts() {
  group('Get Accounts', () => {
    const res = http.get(`${config.baseUrl}/v1/accounts`, {
      headers: getAuthHeaders(),
    });
    latencyTrends.reads.add(res.timings.duration);
    readOps.add(1);
    check(res, { 'accounts 200': (r) => r.status === 200 }) || errorRate.add(1);
  });
}

function getReconciliation() {
  group('Get Reconciliation', () => {
    const periodsRes = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getAuthHeaders(),
    });
    const periods = periodsRes.json();
    if (!Array.isArray(periods) || periods.length === 0) return;

    const periodId = periods[0].id;
    const res = http.get(`${config.baseUrl}/v1/reconciliation/${periodId}`, {
      headers: getAuthHeaders(),
    });
    latencyTrends.reconciliation.add(res.timings.duration);
    latencyTrends.reads.add(res.timings.duration);
    readOps.add(1);
    check(res, { 'recon ok': (r) => r.status === 200 || r.status === 404 }) || errorRate.add(1);
  });
}

function calculateTax() {
  group('Calculate Tax', () => {
    const payload = JSON.stringify({
      grossIncome: 75000 + Math.random() * 100000,
      taxYear: '2024-25',
    });
    const res = http.post(`${config.baseUrl}/v1/tax/paygw/calculate`, payload, {
      headers: getAuthHeaders(),
    });
    latencyTrends.tax.add(res.timings.duration);
    latencyTrends.reads.add(res.timings.duration);
    readOps.add(1);
    check(res, { 'tax 200': (r) => r.status === 200 }) || errorRate.add(1);
  });
}

function getDashboard() {
  group('Get Dashboard', () => {
    const res = http.get(`${config.baseUrl}/v1/dashboard`, {
      headers: getAuthHeaders(),
    });
    latencyTrends.reads.add(res.timings.duration);
    readOps.add(1);
    check(res, { 'dashboard ok': (r) => r.status === 200 || r.status === 404 }) || errorRate.add(1);
  });
}

// -- Write Operations --

function createPeriod() {
  group('Create Period', () => {
    const now = new Date();
    const year = now.getFullYear();
    const quarter = Math.floor(now.getMonth() / 3) + 1;
    const startDate = `${year}-${String((quarter - 1) * 3 + 1).padStart(2, '0')}-01`;
    const endMonth = quarter * 3;
    const endDate = `${year}-${String(endMonth).padStart(2, '0')}-${endMonth === 6 || endMonth === 9 ? '30' : '31'}`;

    const payload = JSON.stringify({
      label: `Load Test Q${quarter} ${year} ${Date.now()}`,
      type: 'QUARTERLY',
      startDate,
      endDate,
    });

    const res = http.post(`${config.baseUrl}/v1/periods`, payload, {
      headers: getAuthHeaders(),
    });
    latencyTrends.writes.add(res.timings.duration);
    writeOps.add(1);
    check(res, { 'period created': (r) => r.status === 201 || r.status === 200 || r.status === 409 }) || errorRate.add(1);
  });
}

function postLedgerEntry() {
  group('Post Ledger Entry', () => {
    const periodsRes = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getAuthHeaders(),
    });
    const periods = periodsRes.json();
    if (!Array.isArray(periods) || periods.length === 0) return;

    // Find an OPEN period
    const openPeriod = periods.find((p) => p.status === 'OPEN');
    if (!openPeriod) return;

    const payload = JSON.stringify({
      periodId: openPeriod.id,
      type: 'PAYGW_WITHHELD',
      amountCents: Math.floor(1000 + Math.random() * 50000),
      description: `Load test entry ${Date.now()}`,
      idempotencyKey: `load-test-${__VU}-${__ITER}-${Date.now()}`,
    });

    const res = http.post(`${config.baseUrl}/v1/ledger/entries`, payload, {
      headers: getAuthHeaders(),
    });
    latencyTrends.writes.add(res.timings.duration);
    writeOps.add(1);
    check(res, { 'entry posted': (r) => r.status === 201 || r.status === 200 || r.status === 409 }) || errorRate.add(1);
  });
}

function runReconciliation() {
  group('Run Reconciliation', () => {
    const periodsRes = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getAuthHeaders(),
    });
    const periods = periodsRes.json();
    if (!Array.isArray(periods) || periods.length === 0) return;

    const periodId = periods[0].id;
    const res = http.post(`${config.baseUrl}/v1/reconciliation/${periodId}`, null, {
      headers: getAuthHeaders(),
    });
    latencyTrends.writes.add(res.timings.duration);
    writeOps.add(1);
    check(res, { 'recon ok': (r) => r.status === 200 || r.status === 404 }) || errorRate.add(1);
  });
}

// -- Summary Report --

export function handleSummary(data) {
  return {
    stdout: generateReport(data),
    'tests/load/results/production-load-summary.json': JSON.stringify(data, null, 2),
  };
}

function generateReport(data) {
  const m = data.metrics;
  return `
================================================================================
                    PRODUCTION LOAD TEST REPORT (1000 VUs)
================================================================================

Test Profile:
-------------
  Peak Virtual Users:   1000
  Test Duration:        ~18 minutes
  Auth Mode:            ${__ENV.K6_AUTH_MODE || 'header'}

Results Summary:
----------------
  Total Requests:       ${m.http_reqs?.values?.count || 0}
  Avg Request Rate:     ${(m.http_reqs?.values?.rate || 0).toFixed(2)}/s
  Failed Requests:      ${((m.http_req_failed?.values?.rate || 0) * 100).toFixed(3)}%

  Read Operations:      ${m.read_operations?.values?.count || 0}
  Write Operations:     ${m.write_operations?.values?.count || 0}

Response Time (ms):
-------------------
  p50:   ${(m.http_req_duration?.values?.['p(50)'] || 0).toFixed(2)}ms
  p95:   ${(m.http_req_duration?.values?.['p(95)'] || 0).toFixed(2)}ms  ${(m.http_req_duration?.values?.['p(95)'] || 0) < 500 ? '✓ PASS' : '✗ FAIL'} (SLA: <500ms)
  p99:   ${(m.http_req_duration?.values?.['p(99)'] || 0).toFixed(2)}ms  ${(m.http_req_duration?.values?.['p(99)'] || 0) < 2000 ? '✓ PASS' : '✗ FAIL'} (SLA: <2000ms)

  Reads avg:   ${(m.latency_reads?.values?.avg || 0).toFixed(2)}ms
  Writes avg:  ${(m.latency_writes?.values?.avg || 0).toFixed(2)}ms

Error Rate:
-----------
  HTTP failures:  ${((m.http_req_failed?.values?.rate || 0) * 100).toFixed(3)}%  ${(m.http_req_failed?.values?.rate || 0) < 0.005 ? '✓ PASS' : '✗ FAIL'} (SLA: <0.5%)

SLA Summary:
------------
  p95 < 500ms:     ${(m.http_req_duration?.values?.['p(95)'] || 0) < 500 ? '✓ PASS' : '✗ FAIL'}
  p99 < 2000ms:    ${(m.http_req_duration?.values?.['p(99)'] || 0) < 2000 ? '✓ PASS' : '✗ FAIL'}
  Error < 0.5%:    ${(m.http_req_failed?.values?.rate || 0) < 0.005 ? '✓ PASS' : '✗ FAIL'}

================================================================================
`;
}
