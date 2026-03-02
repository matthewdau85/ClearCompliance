// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * k6 Auth Helper
 *
 * Provides JWT authentication for load tests.
 * Set K6_AUTH_MODE=jwt to use JWT auth (default: header).
 */

import http from 'k6/http';
import { config } from '../config.js';

const authMode = __ENV.K6_AUTH_MODE || 'header';
const testEmail = __ENV.K6_TEST_EMAIL || 'loadtest@example.com';
const testPassword = __ENV.K6_TEST_PASSWORD || 'LoadTest123!';

let cachedToken = null;
let tokenExpiry = 0;

/**
 * Get auth headers based on configured auth mode.
 * In 'jwt' mode, performs login and caches the Bearer token.
 * In 'header' mode (default), uses X-Organisation-Id / X-User-Id headers.
 */
export function getAuthHeaders() {
  if (authMode === 'header') {
    return {
      'Content-Type': 'application/json',
      'X-Organisation-Id': config.organisationId,
      'X-User-Id': config.userId,
    };
  }

  // JWT mode
  if (cachedToken && Date.now() < tokenExpiry) {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cachedToken}`,
    };
  }

  // Login to get a fresh token
  const loginRes = http.post(
    `${config.baseUrl}/v1/auth/login`,
    JSON.stringify({ email: testEmail, password: testPassword }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  if (loginRes.status === 200) {
    const body = loginRes.json();
    cachedToken = body.accessToken;
    // Refresh 1 minute before expiry (tokens are 15 min)
    tokenExpiry = Date.now() + 14 * 60 * 1000;
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cachedToken}`,
  };
}

/**
 * Setup function for JWT mode -- creates test user if needed.
 * Call from test setup() lifecycle hook.
 */
export function setupAuth() {
  if (authMode !== 'jwt') return;

  // Try to signup (ignore 409 if user exists)
  http.post(
    `${config.baseUrl}/v1/auth/signup`,
    JSON.stringify({
      email: testEmail,
      password: testPassword,
      name: 'Load Test User',
      organisationName: 'Load Test Org',
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
}
