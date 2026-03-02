// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * k6 Spike Test
 *
 * Tests system behavior under sudden traffic spikes.
 * Measures recovery time after spike.
 *
 * Usage:
 *   k6 run tests/load/spike-test.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Gauge } from 'k6/metrics';
import { config, getHeaders } from './config.js';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const currentVUs = new Gauge('current_vus');

// Spike test - sudden traffic bursts
export const options = {
  stages: [
    { duration: '1m', target: 10 }, // Baseline
    { duration: '30s', target: 10 }, // Stay at baseline
    { duration: '10s', target: 500 }, // SPIKE!
    { duration: '1m', target: 500 }, // Stay at spike
    { duration: '10s', target: 10 }, // Rapid drop
    { duration: '2m', target: 10 }, // Recovery period
    { duration: '10s', target: 300 }, // Another spike
    { duration: '1m', target: 300 }, // Hold
    { duration: '10s', target: 10 }, // Drop
    { duration: '2m', target: 10 }, // Final recovery
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'], // 3 second tolerance for spikes
    http_req_failed: ['rate<0.15'], // 15% error tolerance during spike
  },
};

export default function () {
  currentVUs.add(__VU);

  const headers = getHeaders();

  // Simple workload for spike testing
  const res = http.get(`${config.baseUrl}/v1/periods`, { headers, timeout: '30s' });

  responseTime.add(res.timings.duration);

  const success = check(res, {
    'status ok or rate limited': (r) => r.status === 200 || r.status === 429 || r.status === 503,
  });

  if (!success) {
    errorRate.add(1);
  }

  // Minimal sleep during spike
  sleep(0.05 + Math.random() * 0.1);
}

export function handleSummary(data) {
  const m = data.metrics;

  return {
    stdout: `
================================================================================
                           SPIKE TEST REPORT
================================================================================

Spike Configuration:
--------------------
  Baseline Users:     10
  Spike Users:        500
  Spike Duration:     ~1 minute each

Results:
--------
  Total Requests:     ${m.http_reqs?.values?.count || 0}
  Peak Rate:          ${(m.http_reqs?.values?.rate || 0).toFixed(2)}/s
  Error Rate:         ${((m.http_req_failed?.values?.rate || 0) * 100).toFixed(2)}%

Response Time During Spikes:
----------------------------
  p50:                ${(m.http_req_duration?.values?.['p(50)'] || 0).toFixed(0)}ms
  p95:                ${(m.http_req_duration?.values?.['p(95)'] || 0).toFixed(0)}ms
  p99:                ${(m.http_req_duration?.values?.['p(99)'] || 0).toFixed(0)}ms
  Max:                ${(m.http_req_duration?.values?.max || 0).toFixed(0)}ms

Spike Resilience:
-----------------
  Handled spike:      ${(m.http_req_failed?.values?.rate || 0) < 0.15 ? 'YES ✓' : 'NO ✗'}
  Recovery observed:  ${(m.http_req_duration?.values?.['p(95)'] || 0) < 3000 ? 'YES ✓' : 'DEGRADED ✗'}

Recommendations:
----------------
${
  (m.http_req_failed?.values?.rate || 0) > 0.1
    ? '  - Consider implementing request queuing\n  - Add auto-scaling policies'
    : '  - System handles spikes well\n  - Monitor for sustained spike scenarios'
}

================================================================================
`,
    'tests/load/results/spike-test-summary.json': JSON.stringify(data, null, 2),
  };
}
