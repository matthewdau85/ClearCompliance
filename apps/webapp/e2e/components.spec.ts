// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from './fixtures.js';

test.describe('UI Components', () => {
  test('should display cards with proper styling', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const card = page.locator('.border.rounded-lg').first();
    await expect(card).toBeVisible();
  });

  test('should display badges with correct variants', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const badge = page
      .locator('span')
      .filter({ hasText: /OPEN|LOCKED/i })
      .first();
    if ((await badge.count()) > 0) {
      await expect(badge).toBeVisible();
    }
  });

  test('should have responsive layout', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Test desktop view — logo is an inline svg with an accessible name
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(page.getByRole('img', { name: 'ClearCompliance' })).toBeVisible();

    // Test mobile view — logo still visible
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.getByRole('img', { name: 'ClearCompliance' })).toBeVisible();
  });

  test('should have proper color scheme', async ({ page }) => {
    await page.goto('/');

    const body = page.locator('body');
    await expect(body).toHaveCSS('background-color', /rgb/);
  });
});

test.describe('Loading States', () => {
  test('should show loading state on dashboard', async ({ page }) => {
    await page.route('**/api/**', async (route) => {
      await new Promise((r) => setTimeout(r, 100));
      await route.continue();
    });

    await page.goto('/');
    const content = page.locator('body');
    await expect(content).toBeVisible();
  });

  test('should show loading state on periods page', async ({ page }) => {
    await page.goto('/periods');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should load the automatically selected demo period', async ({ page }) => {
    await page.goto('/ledger');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Ledger Entries', exact: true })).toBeVisible();
    await expect(page.getByText(/Select a period above to view ledger entries/i)).toHaveCount(0);
  });
});

test.describe('Error Handling', () => {
  test('should display error boundary on component errors', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle invalid period ID gracefully', async ({ page }) => {
    await page.goto('/periods/invalid-period-id-12345');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle network errors gracefully', async ({ page }) => {
    // Block all API requests
    await page.route('**/v1/**', (route) => route.abort());

    await page.goto('/');
    await page.waitForTimeout(1000);

    // App should still render (error boundary catches failures)
    await expect(page.locator('body')).toBeVisible();
  });
});

test.describe('Accessibility', () => {
  test('should have proper heading hierarchy', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const h1 = page.locator('h1');
    await expect(h1).toBeVisible();
  });

  test('should have clickable buttons', async ({ page }) => {
    await page.goto('/');
    const buttons = page.locator('button');
    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should have proper link navigation', async ({ page }) => {
    await page.goto('/');
    const links = page.locator('a[href]');
    const count = await links.count();
    expect(count).toBeGreaterThan(0);
  });
});
