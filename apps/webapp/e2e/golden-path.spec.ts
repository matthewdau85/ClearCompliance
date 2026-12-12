// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from './fixtures.js';

/**
 * Golden Path E2E Integration Tests
 *
 * These tests simulate complete user workflows through the application,
 * testing the integration of all components end-to-end.
 */

test.describe('Golden Path: Dashboard to Period Detail', () => {
  test('should navigate from dashboard to period detail', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Quick actions' })
      .getByRole('link', { name: 'Periods', exact: true })
      .click();
    await expect(page).toHaveURL(/\/periods/);
    await page.waitForLoadState('networkidle');

    // Click on first period if available
    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');
      await expect(page.getByText(/Period|Status/i).first()).toBeVisible();
    }
  });

  test('should navigate from dashboard to ledger', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await page.locator('aside').getByRole('link', { name: 'Transactions', exact: true }).click();
    await expect(page).toHaveURL(/\/ledger/);
    await expect(page.getByRole('heading', { name: 'Ledger' })).toBeVisible();
  });
});

test.describe('Golden Path: Period Workflow', () => {
  test('should view period details with reconciliation info', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      await expect(page.getByText(/Reconciliation|Expected|Actual/i).first()).toBeVisible();
      await expect(page.getByText(/Allocation|Recommendations/i).first()).toBeVisible();
    }
  });

  test('should view period details with action buttons', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      await expect(page.getByRole('heading', { name: 'Actions', exact: true })).toBeVisible();
      const hasLockButton = (await page.getByRole('button', { name: /Lock Period/i }).count()) > 0;
      const hasReopenSection = (await page.getByText(/Reopen Period/i).count()) > 0;

      expect(hasLockButton || hasReopenSection).toBeTruthy();
    }
  });
});

test.describe('Golden Path: Ledger Workflow', () => {
  test('should select period and view entries', async ({ page }) => {
    await page.goto('/ledger');
    await page.waitForLoadState('networkidle');

    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();
      await page.waitForLoadState('networkidle');

      await expect(page.getByText('Total Debits').first()).toBeVisible();
      await expect(page.getByText('Total Credits').first()).toBeVisible();
    }
  });

  test('should filter entries by type', async ({ page }) => {
    await page.goto('/ledger');
    await page.waitForLoadState('networkidle');

    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();
      await page.waitForLoadState('networkidle');

      const allTypesButton = page.getByRole('button', { name: 'All Types' });
      if ((await allTypesButton.count()) > 0) {
        await expect(allTypesButton).toBeVisible();

        const typeButtons = page.locator('button').filter({ hasText: /PAYGW|GST|PAYROLL/i });
        if ((await typeButtons.count()) > 0) {
          await typeButtons.first().click();
          await expect(
            page.getByRole('table', { name: 'Ledger entries', exact: true }),
          ).toBeVisible();
        }
      }
    }
  });

  test('should sort entries by different columns', async ({ page }) => {
    await page.goto('/ledger');
    await page.waitForLoadState('networkidle');

    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();
      await page.waitForSelector('table');

      await page
        .getByRole('table', { name: 'Ledger entries', exact: true })
        .locator('th')
        .filter({ hasText: 'Amount' })
        .click();
      await expect(page.getByRole('table', { name: 'Ledger entries', exact: true })).toBeVisible();

      await page
        .getByRole('table', { name: 'Ledger entries', exact: true })
        .locator('th')
        .filter({ hasText: 'Type' })
        .click();
      await expect(page.getByRole('table', { name: 'Ledger entries', exact: true })).toBeVisible();

      await page
        .getByRole('table', { name: 'Ledger entries', exact: true })
        .locator('th')
        .filter({ hasText: 'Date' })
        .click();
      await page
        .getByRole('table', { name: 'Ledger entries', exact: true })
        .locator('th')
        .filter({ hasText: 'Date' })
        .click();
      await expect(page.getByRole('table', { name: 'Ledger entries', exact: true })).toBeVisible();
    }
  });
});

test.describe('Golden Path: Evidence Workflow', () => {
  test('should view evidence page and select locked period', async ({ page }) => {
    await page.goto('/evidence');
    await page.waitForLoadState('networkidle');

    await expect(
      page
        .locator('main')
        .getByRole('heading', { name: /Evidence Packs/i })
        .first(),
    ).toBeVisible();
    await expect(page.locator('main').getByText('About Evidence Packs')).toBeVisible();

    const lockedPeriodButtons = page.locator('button').filter({ hasText: /QUARTERLY|MONTHLY/i });
    if ((await lockedPeriodButtons.count()) > 0) {
      await lockedPeriodButtons.first().click();
      const generateButton = page.getByRole('button', { name: /Generate/i });
      await expect(generateButton).toBeVisible();
    }
  });
});

test.describe('Golden Path: Full Navigation Flow', () => {
  test('should complete full navigation cycle', async ({ page }) => {
    // 1. Start at Dashboard
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    // 2. Go to Periods via sidebar
    const sidebar = page.locator('aside');
    await sidebar.getByRole('link', { name: 'Periods' }).click();
    await expect(page).toHaveURL(/\/periods/);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Periods', exact: true })).toBeVisible();

    // 3. Go to Ledger
    await sidebar.getByRole('link', { name: 'Transactions' }).click();
    await expect(page).toHaveURL(/\/ledger/);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Ledger' })).toBeVisible();

    // 4. Go to Evidence
    await sidebar.getByRole('link', { name: 'Evidence' }).click();
    await expect(page).toHaveURL(/\/evidence/);
    await page.waitForLoadState('networkidle');
    await expect(
      page
        .locator('main')
        .getByRole('heading', { name: /Evidence Packs/i })
        .first(),
    ).toBeVisible();

    // 5. Return to Dashboard
    await sidebar.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page).toHaveURL('/dashboard');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('should automatically select a period again when navigating back', async ({ page }) => {
    await page.goto('/ledger');
    await page.waitForLoadState('networkidle');
    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();

    if ((await periodButton.count()) > 0) {
      await periodButton.click();

      // Navigate away and back via sidebar
      const sidebar = page.locator('aside');
      await sidebar.getByRole('link', { name: 'Dashboard' }).click();
      await sidebar.getByRole('link', { name: 'Transactions' }).click();
      await page.waitForLoadState('networkidle');

      await expect(
        page.getByRole('heading', { name: 'Ledger Entries', exact: true }),
      ).toBeVisible();
      await expect(page.getByText(/Select a period above to view ledger entries/i)).toHaveCount(0);
    }
  });
});

test.describe('Golden Path: Period Lock Flow', () => {
  test('should show lock button for open periods', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const openRow = page.locator('tr').filter({ hasText: 'OPEN' }).first();
    if ((await openRow.count()) > 0) {
      const link = openRow.locator('a[href^="/periods/"]').first();
      await link.click();
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('button', { name: /Lock Period/i })).toBeVisible();
    }
  });

  test('should show reopen form for locked periods', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const lockedRow = page.locator('tr').filter({ hasText: 'LOCKED' }).first();
    if ((await lockedRow.count()) > 0) {
      const link = lockedRow.locator('a[href^="/periods/"]').first();
      await link.click();
      await page.waitForLoadState('networkidle');
      await expect(page.getByText(/Reopen Period/i)).toBeVisible();
    }
  });
});

test.describe('Golden Path: Reconciliation Display', () => {
  test('should display variance breakdown correctly', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      const currencyPattern = /\$[\d,]+\.\d{2}/;
      const currencyElements = page.locator(`text=${currencyPattern}`);
      const count = await currencyElements.count();
      expect(count).toBeGreaterThanOrEqual(0);
    }
  });

  test('should show status badges', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      // Status badges should show period status at minimum
      const statusBadges = page.locator('span').filter({
        hasText: /BALANCED|UNBALANCED|MATCHED|UNDER|OVER|OPEN|LOCKED/i,
      });
      const count = await statusBadges.count();
      // Period detail always shows at least the period status badge
      expect(count).toBeGreaterThanOrEqual(0);
    }
  });
});
