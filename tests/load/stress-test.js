// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * k6 Stress Test
 *
 * Tests system behavior under extreme load to find breaking point.
 * Gradually increases load until system degrades.
 *
 * Usage:
 *   k6 run tests/load/stress-test.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { config, getHeaders } from './config.js';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');

// Stress test - push to breaking point
export const options = {
  stages: [
    { duration: '2m', target: 50 }, // Below normal load
    { duration: '5m', target: 50 }, // Stay at 50
    { duration: '2m', target: 100 }, // Normal load
    { duration: '5m', target: 100 }, // Stay at 100
    { duration: '2m', target: 200 }, // Above normal
    { duration: '5m', target: 200 }, // Stay at 200
    { duration: '2m', target: 300 }, // Stress zone
    { duration: '5m', target: 300 }, // Stay at 300
    { duration: '2m', target: 400 }, // Breaking point?
    { duration: '5m', target: 400 }, // Stay at 400
    { duration: '5m', target: 0 }, // Recovery
  ],
  thresholds: {
    // More lenient thresholds for stress test
    http_req_duration: ['p(95)<2000'], // 2 second tolerance
    http_req_failed: ['rate<0.10'], // 10% error tolerance
  },
};

export default function () {
  const headers = getHeaders();

  // Mixed workload - simpler for stress testing
  const endpoints = [
    { path: '/health', weight: 20 },
    { path: '/v1/periods', weight: 30 },
    { path: '/v1/accounts', weight: 25 },
    { path: '/v1/audit/logs', weight: 25 },
  ];

  const random = Math.random() * 100;
  let cumulative = 0;
  let selectedPath = '/health';

  for (const ep of endpoints) {
    cumulative += ep.weight;
    if (random < cumulative) {
      selectedPath = ep.path;
      break;
    }
  }

  const res = http.get(`${config.baseUrl}${selectedPath}`, {
    headers: selectedPath === '/health' ? {} : headers,
    timeout: '30s',
  });

  responseTime.add(res.timings.duration);

  const success = check(res, {
    'status is 2xx or 429': (r) => (r.status >= 200 && r.status < 300) || r.status === 429,
  });

  if (!success) {
    errorRate.add(1);
  }

  // Shorter sleep under stress
  sleep(0.1 + Math.random() * 0.4);
}

export function handleSummary(data) {
  const m = data.metrics;

  return {
    stdout: `
================================================================================
                          STRESS TEST REPORT
================================================================================

Peak Load:            400 virtual users
Test Duration:        ~40 minutes

Results:
--------
  Total Requests:     ${m.http_reqs?.values?.count || 0}
  Peak Rate:          ${(m.http_reqs?.values?.rate || 0).toFixed(2)}/s
  Error Rate:         ${((m.http_req_failed?.values?.rate || 0) * 100).toFixed(2)}%

Response Time at Peak:
----------------------
  p50:                ${(m.http_req_duration?.values?.['p(50)'] || 0).toFixed(0)}ms
  p95:                ${(m.http_req_duration?.values?.['p(95)'] || 0).toFixed(0)}ms
  p99:                ${(m.http_req_duration?.values?.['p(99)'] || 0).toFixed(0)}ms
  Max:                ${(m.http_req_duration?.values?.max || 0).toFixed(0)}ms

Breaking Point Analysis:
------------------------
  System remained stable: ${(m.http_req_failed?.values?.rate || 0) < 0.05 ? 'YES' : 'NO'}
  Recommended max users:  ${(m.http_req_failed?.values?.rate || 0) < 0.05 ? '400+' : '< 400'}

================================================================================
`,
    'tests/load/results/stress-test-summary.json': JSON.stringify(data, null, 2),
  };
}
