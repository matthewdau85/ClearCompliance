// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * k6 Load Test
 *
 * Tests system behavior under sustained load with gradual ramp-up.
 * Simulates realistic user patterns with mixed workload.
 *
 * Usage:
 *   k6 run tests/load/load-test.js
 *   k6 run --out json=results.json tests/load/load-test.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { config, getHeaders, targets } from './config.js';

// Custom metrics
const errorRate = new Rate('errors');
const periodsOps = new Counter('periods_operations');
const ledgerOps = new Counter('ledger_operations');
const taxOps = new Counter('tax_operations');

// Latency trends by endpoint
const latencyTrends = {
  periods: new Trend('latency_periods'),
  ledger: new Trend('latency_ledger'),
  accounts: new Trend('latency_accounts'),
  tax: new Trend('latency_tax'),
  reconciliation: new Trend('latency_reconciliation'),
};

// Load test configuration - gradual ramp up
export const options = {
  stages: [
    { duration: '1m', target: 20 }, // Ramp up to 20 users
    { duration: '3m', target: 50 }, // Ramp up to 50 users
    { duration: '5m', target: 50 }, // Stay at 50 users
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 0 }, // Ramp down
  ],
  thresholds: {
    http_req_duration: [
      `p(50)<${targets.api.p50}`,
      `p(95)<${targets.api.p95}`,
      `p(99)<${targets.api.p99}`,
    ],
    http_req_failed: [`rate<${targets.errorRate.max}`],
    errors: ['rate<0.01'],
  },
};

// Weighted scenario selection (realistic workload distribution)
const scenarios = [
  { weight: 30, fn: listPeriods },
  { weight: 25, fn: getLedgerEntries },
  { weight: 15, fn: getAccounts },
  { weight: 10, fn: calculateTax },
  { weight: 10, fn: getReconciliation },
  { weight: 10, fn: getAllocations },
];

export default function () {
  // Select scenario based on weight
  const random = Math.random() * 100;
  let cumulative = 0;

  for (const scenario of scenarios) {
    cumulative += scenario.weight;
    if (random < cumulative) {
      scenario.fn();
      break;
    }
  }

  // Random sleep between 0.5 and 2 seconds
  sleep(0.5 + Math.random() * 1.5);
}

function listPeriods() {
  group('List Periods', function () {
    const res = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getHeaders(),
    });

    latencyTrends.periods.add(res.timings.duration);
    periodsOps.add(1);

    const success = check(res, {
      'periods status 200': (r) => r.status === 200,
      'periods has data': (r) => Array.isArray(r.json()),
      'periods latency ok': (r) => r.timings.duration < targets.api.p95,
    });

    if (!success) errorRate.add(1);
  });
}

function getLedgerEntries() {
  group('Get Ledger Entries', function () {
    // First get periods to find a valid periodId
    const periodsRes = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getHeaders(),
    });

    const periods = periodsRes.json();
    if (!Array.isArray(periods) || periods.length === 0) {
      return;
    }

    const periodId = periods[Math.floor(Math.random() * periods.length)].id;

    const res = http.get(`${config.baseUrl}/v1/ledger/entries?periodId=${periodId}`, {
      headers: getHeaders(),
    });

    latencyTrends.ledger.add(res.timings.duration);
    ledgerOps.add(1);

    const success = check(res, {
      'ledger status 200': (r) => r.status === 200,
      'ledger latency ok': (r) => r.timings.duration < targets.api.p95,
    });

    if (!success) errorRate.add(1);
  });
}

function getAccounts() {
  group('Get Accounts', function () {
    const res = http.get(`${config.baseUrl}/v1/accounts`, {
      headers: getHeaders(),
    });

    latencyTrends.accounts.add(res.timings.duration);

    const success = check(res, {
      'accounts status 200': (r) => r.status === 200,
      'accounts has data': (r) => Array.isArray(r.json()),
    });

    if (!success) errorRate.add(1);
  });
}

function calculateTax() {
  group('Calculate Tax', function () {
    // PAYGW calculation
    const payload = JSON.stringify({
      grossIncome: 75000 + Math.random() * 100000,
      taxYear: '2024-25',
    });

    const res = http.post(`${config.baseUrl}/v1/tax/paygw/calculate`, payload, {
      headers: getHeaders(),
    });

    latencyTrends.tax.add(res.timings.duration);
    taxOps.add(1);

    const success = check(res, {
      'tax calc status 200': (r) => r.status === 200,
      'tax has result': (r) => r.json().taxWithheld !== undefined,
    });

    if (!success) errorRate.add(1);
  });
}

function getReconciliation() {
  group('Get Reconciliation', function () {
    const periodsRes = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getHeaders(),
    });

    const periods = periodsRes.json();
    if (!Array.isArray(periods) || periods.length === 0) {
      return;
    }

    const periodId = periods[0].id;

    const res = http.get(`${config.baseUrl}/v1/reconciliation/${periodId}`, {
      headers: getHeaders(),
    });

    latencyTrends.reconciliation.add(res.timings.duration);

    check(res, {
      'reconciliation status ok': (r) => r.status === 200 || r.status === 404,
    }) || errorRate.add(1);
  });
}

function getAllocations() {
  group('Get Allocations', function () {
    const periodsRes = http.get(`${config.baseUrl}/v1/periods`, {
      headers: getHeaders(),
    });

    const periods = periodsRes.json();
    if (!Array.isArray(periods) || periods.length === 0) {
      return;
    }

    const periodId = periods[0].id;

    const res = http.get(`${config.baseUrl}/v1/allocations/${periodId}`, {
      headers: getHeaders(),
    });

    check(res, {
      'allocations status ok': (r) => r.status === 200 || r.status === 404,
    }) || errorRate.add(1);
  });
}

export function handleSummary(data) {
  return {
    stdout: generateLoadReport(data),
    'tests/load/results/load-test-summary.json': JSON.stringify(data, null, 2),
  };
}

function generateLoadReport(data) {
  const m = data.metrics;

  return `
================================================================================
                           LOAD TEST REPORT
================================================================================

Test Configuration:
-------------------
  Max Virtual Users:  100
  Test Duration:      ~18 minutes
  Target Throughput:  ${targets.throughput.min} req/s

Results Summary:
----------------
  Total Requests:     ${m.http_reqs?.values?.count || 0}
  Avg Request Rate:   ${(m.http_reqs?.values?.rate || 0).toFixed(2)}/s
  Failed Requests:    ${((m.http_req_failed?.values?.rate || 0) * 100).toFixed(3)}%

Response Time (ms):
-------------------
  Target p50:         < ${targets.api.p50}ms
  Actual p50:         ${(m.http_req_duration?.values?.['p(50)'] || 0).toFixed(2)}ms ${m.http_req_duration?.values?.['p(50)'] < targets.api.p50 ? '✓' : '✗'}

  Target p95:         < ${targets.api.p95}ms
  Actual p95:         ${(m.http_req_duration?.values?.['p(95)'] || 0).toFixed(2)}ms ${m.http_req_duration?.values?.['p(95)'] < targets.api.p95 ? '✓' : '✗'}

  Target p99:         < ${targets.api.p99}ms
  Actual p99:         ${(m.http_req_duration?.values?.['p(99)'] || 0).toFixed(2)}ms ${m.http_req_duration?.values?.['p(99)'] < targets.api.p99 ? '✓' : '✗'}

Endpoint Latency (avg ms):
--------------------------
  Periods:            ${(m.latency_periods?.values?.avg || 0).toFixed(2)}
  Ledger:             ${(m.latency_ledger?.values?.avg || 0).toFixed(2)}
  Accounts:           ${(m.latency_accounts?.values?.avg || 0).toFixed(2)}
  Tax:                ${(m.latency_tax?.values?.avg || 0).toFixed(2)}
  Reconciliation:     ${(m.latency_reconciliation?.values?.avg || 0).toFixed(2)}

Operations Count:
-----------------
  Periods:            ${m.periods_operations?.values?.count || 0}
  Ledger:             ${m.ledger_operations?.values?.count || 0}
  Tax:                ${m.tax_operations?.values?.count || 0}

Threshold Results:
------------------
  p(50) < ${targets.api.p50}ms:      ${m.http_req_duration?.values?.['p(50)'] < targets.api.p50 ? '✓ PASS' : '✗ FAIL'}
  p(95) < ${targets.api.p95}ms:     ${m.http_req_duration?.values?.['p(95)'] < targets.api.p95 ? '✓ PASS' : '✗ FAIL'}
  p(99) < ${targets.api.p99}ms:    ${m.http_req_duration?.values?.['p(99)'] < targets.api.p99 ? '✓ PASS' : '✗ FAIL'}
  Error Rate < 0.1%:   ${(m.http_req_failed?.values?.rate || 0) < 0.001 ? '✓ PASS' : '✗ FAIL'}

================================================================================
`;
}
