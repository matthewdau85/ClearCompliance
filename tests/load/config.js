// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * k6 Load Test Configuration
 *
 * Shared configuration for all load test scenarios.
 */

// Environment configuration
export const config = {
  // Base URL (can be overridden via K6_BASE_URL env var)
  baseUrl: __ENV.K6_BASE_URL || 'http://localhost:3000',

  // Test organisation and user IDs
  organisationId: __ENV.K6_ORG_ID || 'demo_org_clearcompliance_v1',
  userId: __ENV.K6_USER_ID || 'demo_user_admin',

  // Auth mode: 'header' (X-headers, default) or 'jwt' (Bearer token)
  authMode: __ENV.K6_AUTH_MODE || 'header',

  // Thresholds
  thresholds: {
    // Response time targets
    http_req_duration: ['p(50)<100', 'p(95)<500', 'p(99)<1000'],
    // Error rate target
    http_req_failed: ['rate<0.01'],
    // Throughput (requests per second)
    http_reqs: ['rate>50'],
  },
};

// Common headers for authenticated requests
export function getHeaders() {
  return {
    'Content-Type': 'application/json',
    'X-Organisation-Id': config.organisationId,
    'X-User-Id': config.userId,
  };
}

// Performance targets documentation
export const targets = {
  api: {
    p50: 100, // 50th percentile < 100ms
    p95: 500, // 95th percentile < 500ms
    p99: 1000, // 99th percentile < 1000ms
  },
  throughput: {
    min: 100, // Minimum 100 req/s sustained
  },
  errorRate: {
    max: 0.001, // Maximum 0.1% error rate
  },
  database: {
    queryAvg: 50, // Average query time < 50ms
  },
};
