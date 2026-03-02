// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * k6 Baseline Performance Test
 *
 * Establishes baseline performance metrics with minimal load.
 * Run this first to understand system behavior under light load.
 *
 * Usage:
 *   k6 run tests/load/baseline.js
 *   K6_BASE_URL=https://staging.example.com k6 run tests/load/baseline.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { config, getHeaders } from './config.js';

// Custom metrics
const errorRate = new Rate('errors');
const periodsLatency = new Trend('periods_latency');
const ledgerLatency = new Trend('ledger_latency');
const healthLatency = new Trend('health_latency');

// Test configuration - light load for baseline
export const options = {
  vus: 5, // 5 virtual users
  duration: '2m', // 2 minutes
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.05'],
    errors: ['rate<0.05'],
  },
};

export default function () {
  const headers = getHeaders();
  const baseUrl = config.baseUrl;

  // Health check
  let res = http.get(`${baseUrl}/health`);
  healthLatency.add(res.timings.duration);
  check(res, {
    'health status 200': (r) => r.status === 200,
    'health response ok': (r) => r.json().ok === true,
  }) || errorRate.add(1);

  sleep(0.5);

  // List periods
  res = http.get(`${baseUrl}/v1/periods`, { headers });
  periodsLatency.add(res.timings.duration);
  check(res, {
    'periods status 200': (r) => r.status === 200,
    'periods is array': (r) => Array.isArray(r.json()),
    'periods latency < 200ms': (r) => r.timings.duration < 200,
  }) || errorRate.add(1);

  sleep(0.5);

  // Get accounts
  res = http.get(`${baseUrl}/v1/accounts`, { headers });
  check(res, {
    'accounts status 200': (r) => r.status === 200,
    'accounts is array': (r) => Array.isArray(r.json()),
  }) || errorRate.add(1);

  sleep(0.5);

  // Get ledger entries (if periods exist)
  const periods = http.get(`${baseUrl}/v1/periods`, { headers }).json();
  if (Array.isArray(periods) && periods.length > 0) {
    const periodId = periods[0].id;

    res = http.get(`${baseUrl}/v1/ledger/entries?periodId=${periodId}`, {
      headers,
    });
    ledgerLatency.add(res.timings.duration);
    check(res, {
      'ledger status 200': (r) => r.status === 200,
      'ledger latency < 300ms': (r) => r.timings.duration < 300,
    }) || errorRate.add(1);
  }

  sleep(1);
}

export function handleSummary(data) {
  return {
    stdout: generateReport(data),
    'tests/load/results/baseline-summary.json': JSON.stringify(data, null, 2),
  };
}

function generateReport(data) {
  const metrics = data.metrics;

  return `
================================================================================
                        BASELINE PERFORMANCE REPORT
================================================================================

Test Duration: ${data.state.testRunDurationMs / 1000}s
Virtual Users: ${options.vus}

HTTP Request Metrics:
---------------------
  Total Requests:     ${metrics.http_reqs?.values?.count || 0}
  Request Rate:       ${(metrics.http_reqs?.values?.rate || 0).toFixed(2)}/s
  Failed Requests:    ${(metrics.http_req_failed?.values?.rate * 100 || 0).toFixed(2)}%

Response Time (ms):
-------------------
  Average:            ${(metrics.http_req_duration?.values?.avg || 0).toFixed(2)}
  Median (p50):       ${(metrics.http_req_duration?.values?.['p(50)'] || 0).toFixed(2)}
  95th Percentile:    ${(metrics.http_req_duration?.values?.['p(95)'] || 0).toFixed(2)}
  99th Percentile:    ${(metrics.http_req_duration?.values?.['p(99)'] || 0).toFixed(2)}
  Max:                ${(metrics.http_req_duration?.values?.max || 0).toFixed(2)}

Endpoint Latency (ms):
----------------------
  Health Check:       ${(metrics.health_latency?.values?.avg || 0).toFixed(2)} avg
  Periods List:       ${(metrics.periods_latency?.values?.avg || 0).toFixed(2)} avg
  Ledger Entries:     ${(metrics.ledger_latency?.values?.avg || 0).toFixed(2)} avg

Thresholds:
-----------
  p(95) < 500ms:      ${metrics.http_req_duration?.values?.['p(95)'] < 500 ? '✓ PASS' : '✗ FAIL'}
  Error Rate < 5%:    ${(metrics.http_req_failed?.values?.rate || 0) < 0.05 ? '✓ PASS' : '✗ FAIL'}

================================================================================
`;
}
