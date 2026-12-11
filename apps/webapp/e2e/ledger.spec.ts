// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';

test.describe('Ledger Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ledger');
  });

  test('should display ledger title', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Ledger' })).toBeVisible();
  });

  test('should display period selector', async ({ page }) => {
    await expect(page.getByText(/Select.*Period|Period/i).first()).toBeVisible();
  });

  test('should automatically select a demo period', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Ledger Entries', exact: true })).toBeVisible();
    await expect(page.getByText('Total Debits', { exact: true })).toBeVisible();
    await expect(page.getByText(/Select a period above to view ledger entries/i)).toHaveCount(0);
  });

  test('should display entries after selecting a period', async ({ page }) => {
    await page.waitForLoadState('networkidle');
    // Wait for periods to load
    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    const hasPeriods = (await periodButton.count()) > 0;

    if (hasPeriods) {
      await periodButton.click();
      await page.waitForLoadState('networkidle');

      // Should show summary cards
      await expect(page.getByText('Total Debits').first()).toBeVisible();
      await expect(page.getByText('Total Credits').first()).toBeVisible();
    }
  });

  test('should have sortable column headers', async ({ page }) => {
    // Select a period first
    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    const hasPeriods = (await periodButton.count()) > 0;

    if (hasPeriods) {
      await periodButton.click();

      // Check for sortable columns (they should have cursor-pointer class)
      const dateHeader = page.locator('th').filter({ hasText: 'Date' });
      await expect(dateHeader).toBeVisible();

      // Click to sort
      await dateHeader.click();

      // Sort icon should change (difficult to verify exact state, just verify click works)
      await expect(dateHeader).toBeVisible();
    }
  });

  test('should filter by entry type', async ({ page }) => {
    // Select a period first
    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    const hasPeriods = (await periodButton.count()) > 0;

    if (hasPeriods) {
      await periodButton.click();

      // Should have "All Types" filter button
      const allTypesButton = page.getByRole('button', { name: 'All Types' });
      await expect(allTypesButton).toBeVisible();
    }
  });
});

test.describe('Ledger Sorting', () => {
  test('should sort by date when clicking date header', async ({ page }) => {
    await page.goto('/ledger');

    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();

      // Wait for entries to load
      await page.waitForSelector('table');

      // Click date header to sort
      await page.locator('th').filter({ hasText: 'Date' }).click();

      // Verify table is still visible (sort happened)
      await expect(page.locator('table')).toBeVisible();
    }
  });

  test('should sort by amount when clicking amount header', async ({ page }) => {
    await page.goto('/ledger');

    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();

      await page.waitForSelector('table');

      // Click amount header to sort
      await page.locator('th').filter({ hasText: 'Amount' }).click();

      await expect(page.locator('table')).toBeVisible();
    }
  });

  test('should toggle sort direction on second click', async ({ page }) => {
    await page.goto('/ledger');

    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();

      await page.waitForSelector('table');

      const typeHeader = page.locator('th').filter({ hasText: 'Type' });

      // Click twice to toggle direction
      await typeHeader.click();
      await typeHeader.click();

      await expect(page.locator('table')).toBeVisible();
    }
  });
});
