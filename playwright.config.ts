// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { defineConfig } from '@playwright/test';

/**
 * Playwright configuration for E2E smoke tests.
 *
 * These tests verify the API gateway is functioning correctly
 * with real database interactions.
 *
 * Prerequisites:
 * - Database must be running and migrated
 * - API gateway must be running on PORT (default 3000)
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  expect: {
    timeout: 5000,
  },
  fullyParallel: false, // Run tests sequentially to avoid race conditions
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Single worker for sequential execution
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.API_URL || 'http://localhost:3000',
    extraHTTPHeaders: {
      'Content-Type': 'application/json',
    },
  },
  projects: [
    {
      name: 'smoke',
      testMatch: /smoke\.spec\.ts/,
    },
    {
      name: 'api',
      testMatch: /api\.spec\.ts/,
    },
    {
      name: 'coverage',
      testMatch: /coverage\.spec\.ts/,
    },
  ],
  // Automatically start the server before tests
  webServer: process.env.CI
    ? undefined
    : {
        command: 'pnpm dev',
        url: 'http://localhost:3000/health',
        reuseExistingServer: !process.env.CI,
        timeout: 60000,
      },
});
