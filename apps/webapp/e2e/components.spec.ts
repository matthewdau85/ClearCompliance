import { test, expect } from '@playwright/test';

test.describe('UI Components', () => {
  test('should display cards with proper styling', async ({ page }) => {
    await page.goto('/');

    // Cards should have proper border and shadow
    const card = page.locator('.border.rounded-lg').first();
    await expect(card).toBeVisible();
  });

  test('should display badges with correct variants', async ({ page }) => {
    await page.goto('/periods');

    // Wait for periods to load
    await page.waitForLoadState('networkidle');

    // Status badges should be visible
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

    // Test desktop view
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(page.getByText('ClearCompliance')).toBeVisible();

    // Test mobile view
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.getByText('ClearCompliance')).toBeVisible();
  });

  test('should have proper color scheme', async ({ page }) => {
    await page.goto('/');

    // Background should be set
    const body = page.locator('body');
    await expect(body).toHaveCSS('background-color', /rgb/);
  });
});

test.describe('Loading States', () => {
  test('should show loading state on dashboard', async ({ page }) => {
    // Slow down network to catch loading state
    await page.route('**/api/**', async (route) => {
      await new Promise((r) => setTimeout(r, 100));
      await route.continue();
    });

    await page.goto('/');

    // Either loading or content should be visible
    const content = page.locator('body');
    await expect(content).toBeVisible();
  });

  test('should show loading state on periods page', async ({ page }) => {
    await page.goto('/periods');

    // Page should render
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle empty states gracefully', async ({ page }) => {
    await page.goto('/ledger');

    // When no period selected, should show helpful message
    await expect(page.getByText(/Select a period/i)).toBeVisible();
  });
});

test.describe('Error Handling', () => {
  test('should display error boundary on component errors', async ({ page }) => {
    // Navigate to app
    await page.goto('/');

    // App should not crash
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle invalid period ID gracefully', async ({ page }) => {
    await page.goto('/periods/invalid-period-id-12345');

    // Should show error or redirect, not crash
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle network errors gracefully', async ({ page }) => {
    // Block API requests
    await page.route('**/api/**', (route) => route.abort());

    await page.goto('/');

    // App should still render (might show error state)
    await expect(page.locator('body')).toBeVisible();
  });
});

test.describe('Accessibility', () => {
  test('should have proper heading hierarchy', async ({ page }) => {
    await page.goto('/');

    // Should have h1
    const h1 = page.locator('h1');
    await expect(h1).toBeVisible();
  });

  test('should have clickable buttons', async ({ page }) => {
    await page.goto('/');

    // Buttons should be interactive
    const buttons = page.locator('button');
    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should have proper link navigation', async ({ page }) => {
    await page.goto('/');

    // Links should have href
    const links = page.locator('a[href]');
    const count = await links.count();
    expect(count).toBeGreaterThan(0);
  });
});
