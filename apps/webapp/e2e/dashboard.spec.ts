// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';

test.describe('Dashboard Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('should display dashboard title', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('should display stat cards', async ({ page }) => {
    const main = page.locator('main');
    await expect(main.getByText('Open Periods')).toBeVisible();
    await expect(main.getByText('Locked Periods')).toBeVisible();
    await expect(main.getByText('Tax Holdings')).toBeVisible();
    // 'Alerts' appears both in sidebar nav and stat card; scope to main
    await expect(main.getByText('Alerts').first()).toBeVisible();
  });

  test('should display recent periods section', async ({ page }) => {
    await expect(page.getByText('Recent Periods')).toBeVisible();
  });

  test('should display quick actions', async ({ page }) => {
    await expect(page.getByText("What's Due Next", { exact: true })).toBeVisible();
    const actions = page.getByRole('navigation', { name: 'Quick actions' });
    await expect(actions.getByRole('link', { name: 'Periods', exact: true })).toBeVisible();
    await expect(actions.getByRole('link', { name: 'BAS', exact: true })).toBeVisible();
    await expect(actions.getByRole('link', { name: 'Evidence', exact: true })).toBeVisible();
  });

  test('should navigate to periods from quick actions', async ({ page }) => {
    await page
      .getByRole('navigation', { name: 'Quick actions' })
      .getByRole('link', { name: 'Periods', exact: true })
      .click();
    await expect(page).toHaveURL(/\/periods/);
  });
});
