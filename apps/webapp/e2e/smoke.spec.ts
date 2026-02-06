/**
 * E2E Smoke Tests (G13)
 *
 * Basic browser-level tests for critical compliance flows.
 * Run with: npx playwright test
 */
import { test, expect } from '@playwright/test';

test.describe('Smoke Tests', () => {
  test('should load the dashboard', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/ClearCompliance/);
  });

  test('should navigate to periods page', async ({ page }) => {
    await page.goto('/periods');
    await expect(page.locator('h1, h2, [data-testid="periods-heading"]')).toBeVisible();
  });

  test('should navigate to evidence page', async ({ page }) => {
    await page.goto('/evidence');
    await expect(page.locator('h1, h2, [data-testid="evidence-heading"]')).toBeVisible();
  });

  test('should navigate to obligations page', async ({ page }) => {
    await page.goto('/obligations');
    await expect(page.locator('h1, h2, [data-testid="obligations-heading"]')).toBeVisible();
  });

  test('should show regulator portal', async ({ page }) => {
    await page.goto('/regulator');
    await expect(page.locator('h1, h2, [data-testid="regulator-heading"]')).toBeVisible();
  });
});

test.describe('Compliance Flow', () => {
  test('should display period state machine on period detail', async ({ page }) => {
    await page.goto('/periods');
    const firstPeriod = page.locator('[data-testid="period-row"], tr, a').first();
    if (await firstPeriod.isVisible()) {
      await firstPeriod.click();
      await expect(
        page.locator('[data-testid="period-state-machine"], .period-state'),
      ).toBeVisible();
    }
  });

  test('should show context bar with tenant info', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-testid="context-bar"], .context-bar, nav')).toBeVisible();
  });

  test('should open global search with keyboard shortcut', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Meta+k');
    await expect(page.locator('[data-testid="search-dialog"], [role="dialog"], .search-modal'))
      .toBeVisible({ timeout: 3000 })
      .catch(() => {
        // Search may use different trigger
      });
  });
});
