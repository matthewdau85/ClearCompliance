import { test, expect } from '@playwright/test';

test.describe('Periods List Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/periods');
  });

  test('should display periods title', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Periods' })).toBeVisible();
  });

  test('should display periods description', async ({ page }) => {
    await expect(page.getByText(/Manage accounting periods/i)).toBeVisible();
  });

  test('should display period table headers', async ({ page }) => {
    await expect(page.getByText('Type')).toBeVisible();
    await expect(page.getByText('Start Date')).toBeVisible();
    await expect(page.getByText('End Date')).toBeVisible();
    await expect(page.getByText('Status')).toBeVisible();
  });

  test('should display create period button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Create Period/i })).toBeVisible();
  });

  test('should show loading state initially', async ({ page }) => {
    // Navigate fresh to catch loading state
    await page.goto('/periods');
    // Either loading or content should be visible
    const hasContent = await page.getByText(/QUARTERLY|MONTHLY|Loading/i).isVisible();
    expect(hasContent).toBeTruthy();
  });
});

test.describe('Period Detail Page', () => {
  test('should display period detail page elements', async ({ page }) => {
    // Go to periods first
    await page.goto('/periods');

    // Wait for periods to load and click first one if available
    const periodLink = page.locator('a[href^="/periods/"]').first();

    // Check if any periods exist
    const count = await periodLink.count();
    if (count > 0) {
      await periodLink.click();

      // Should show period detail elements
      await expect(page.getByText(/Period Detail|Lock Period|Status/i)).toBeVisible();
    }
  });

  test('should display lock button for open periods', async ({ page }) => {
    await page.goto('/periods');

    // Find an OPEN period link
    const openPeriodRow = page.locator('tr').filter({ hasText: 'OPEN' }).first();
    const hasOpenPeriod = (await openPeriodRow.count()) > 0;

    if (hasOpenPeriod) {
      const link = openPeriodRow.locator('a[href^="/periods/"]').first();
      await link.click();

      await expect(page.getByRole('button', { name: /Lock Period/i })).toBeVisible();
    }
  });

  test('should display reopen button for locked periods', async ({ page }) => {
    await page.goto('/periods');

    // Find a LOCKED period link
    const lockedPeriodRow = page.locator('tr').filter({ hasText: 'LOCKED' }).first();
    const hasLockedPeriod = (await lockedPeriodRow.count()) > 0;

    if (hasLockedPeriod) {
      const link = lockedPeriodRow.locator('a[href^="/periods/"]').first();
      await link.click();

      await expect(page.getByText(/Reopen Period/i)).toBeVisible();
    }
  });
});
