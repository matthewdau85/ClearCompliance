// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from './fixtures.js';

test.describe('Navigation', () => {
  test('should display navbar with logo', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('img', { name: 'ClearCompliance' })).toBeVisible();
  });

  test('should have working navigation links', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Sidebar links (visible on desktop) — scope to aside to avoid duplicate matches
    const sidebar = page.locator('aside');
    await sidebar.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page).toHaveURL('/dashboard');

    await sidebar.getByRole('link', { name: 'Periods' }).click();
    await expect(page).toHaveURL('/periods');

    await sidebar.getByRole('link', { name: 'Transactions' }).click();
    await expect(page).toHaveURL('/ledger');

    await sidebar.getByRole('link', { name: 'Evidence' }).click();
    await expect(page).toHaveURL('/evidence');
  });

  test('should highlight active navigation item', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');
    const activeLink = page.locator('aside').getByRole('link', { name: 'Periods' });
    await expect(activeLink).toHaveClass(/bg-primary/);
  });

  test('should handle 404 for unknown routes', async ({ page }) => {
    await page.goto('/unknown-route');
    await expect(page.getByText(/not found/i)).toBeVisible();
  });
});
