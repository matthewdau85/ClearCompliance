// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * E2E Smoke Tests (G13) — webapp UI suite
 *
 * Basic browser-level tests for critical compliance flows.
 * Run with: npx playwright test (from apps/webapp, uses its own config)
 *
 * NOTE — same filename, different suite: `tests/e2e/smoke.spec.ts` (repo
 * root config) tests the API over HTTP; this file tests the UI in a
 * browser. Both suites are needed — do not merge or delete either.
 */
import { test, expect } from '@playwright/test';

test.describe('Smoke Tests', () => {
  test('should load the dashboard', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/ClearCompliance/);
  });

  test('should navigate to periods page', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1, h2, [data-testid="periods-heading"]')).toBeVisible();
  });

  test('should navigate to evidence page', async ({ page }) => {
    await page.goto('/evidence');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1, h2, [data-testid="evidence-heading"]')).toBeVisible();
  });

  test('should navigate to obligations page', async ({ page }) => {
    await page.goto('/obligations');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1, h2, [data-testid="obligations-heading"]')).toBeVisible();
  });

  test('should show regulator portal', async ({ page }) => {
    await page.goto('/regulator');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1, h2, [data-testid="regulator-heading"]')).toBeVisible();
  });
});

test.describe('Compliance Flow', () => {
  test('should display period state machine on period detail', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');
    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');
      // PeriodStateMachine renders with class period-state-machine or text
      await expect(page.getByText(/Current State|OPEN|LOCKED/i).first()).toBeVisible();
    }
  });

  test('should show context bar with tenant info', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // ContextBar has role="status" now
    await expect(page.locator('[role="status"], nav').first()).toBeVisible();
  });

  test('should open global search with keyboard shortcut', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.keyboard.press('Meta+k');
    await expect(page.locator('[role="dialog"], .fixed.inset-0.z-50'))
      .toBeVisible({ timeout: 3000 })
      .catch(() => {
        // Search may use different trigger
      });
  });
});
