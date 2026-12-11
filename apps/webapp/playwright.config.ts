// Proprietary and confidential. Unauthorized copying is prohibited.

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  // A failed run stays red; stop after three final failures to expose diagnostics sooner.
  // A passing run must still execute the entire suite.
  maxFailures: process.env.CI ? 3 : 0,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev',
    // Browser tests exercise the existing synthetic demo; production auth stays unchanged.
    env: { VITE_DEMO_MODE: 'true' },
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
});
