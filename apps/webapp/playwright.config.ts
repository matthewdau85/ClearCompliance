import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E Test Configuration
 *
 * Prerequisites:
 * 1. Install browser: pnpm test:e2e:setup
 * 2. Start API: (from repo root) pnpm --filter api-gateway dev
 * 3. Start webapp: (from repo root) pnpm --filter webapp dev
 * 4. Run tests: pnpm --filter webapp test:e2e
 *
 * Note: The webServer config will auto-start the webapp dev server,
 * but the API gateway must be running separately for full E2E tests.
 *
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1, // Retry once locally to handle flaky network
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  timeout: 60000, // 60s per test for slow CI environments
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
