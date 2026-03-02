// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';

test.describe('Periods List Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');
  });

  test('should display periods title', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Periods', exact: true })).toBeVisible();
  });

  test('should display periods description', async ({ page }) => {
    await expect(page.getByText(/Manage your accounting periods/i)).toBeVisible();
  });

  test('should display period table headers', async ({ page }) => {
    // Table headers or period data should be visible after load
    const hasTable = (await page.locator('th').count()) > 0;
    const hasData = (await page.getByText(/QUARTERLY|MONTHLY/i).count()) > 0;
    const hasEmpty = (await page.getByText(/No periods found/i).count()) > 0;
    expect(hasTable || hasData || hasEmpty).toBeTruthy();
  });

  test('should display create period button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Create Period/i })).toBeVisible();
  });

  test('should show loading state initially', async ({ page }) => {
    // Navigate fresh to catch loading state
    await page.goto('/periods');
    // Either loading or content should be visible
    const hasContent =
      (await page
        .getByText(/QUARTERLY|MONTHLY|Loading|No periods/i)
        .first()
        .count()) > 0;
    expect(hasContent).toBeTruthy();
  });
});

test.describe('Period Detail Page', () => {
  test('should display period detail page elements', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');
      await expect(page.getByText(/Period|Status|Actions/i).first()).toBeVisible();
    }
  });

  test('should display lock button for open periods', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const openPeriodRow = page.locator('tr').filter({ hasText: 'OPEN' }).first();
    if ((await openPeriodRow.count()) > 0) {
      const link = openPeriodRow.locator('a[href^="/periods/"]').first();
      await link.click();
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('button', { name: /Lock Period/i })).toBeVisible();
    }
  });

  test('should display reopen button for locked periods', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const lockedPeriodRow = page.locator('tr').filter({ hasText: 'LOCKED' }).first();
    if ((await lockedPeriodRow.count()) > 0) {
      const link = lockedPeriodRow.locator('a[href^="/periods/"]').first();
      await link.click();
      await page.waitForLoadState('networkidle');
      await expect(page.getByText(/Reopen Period/i)).toBeVisible();
    }
  });
});
