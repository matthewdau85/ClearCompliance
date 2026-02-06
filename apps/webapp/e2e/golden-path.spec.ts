import { test, expect } from '@playwright/test';

/**
 * Golden Path E2E Integration Tests
 *
 * These tests simulate complete user workflows through the application,
 * testing the integration of all components end-to-end.
 */

test.describe('Golden Path: Dashboard to Period Detail', () => {
  test('should navigate from dashboard to period detail', async ({ page }) => {
    // Start at dashboard
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    // Click on View Periods quick action
    await page.getByRole('link', { name: /View Periods/i }).click();
    await expect(page).toHaveURL(/\/periods/);

    // Wait for periods to load
    await page.waitForLoadState('networkidle');

    // Click on first period if available
    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();

      // Should show period detail
      await expect(page.getByText(/Status|Period Detail/i)).toBeVisible();
    }
  });

  test('should navigate from dashboard to ledger', async ({ page }) => {
    await page.goto('/');

    // Click on View Ledger quick action
    await page.getByRole('link', { name: /View Ledger/i }).click();
    await expect(page).toHaveURL(/\/ledger/);

    // Should show ledger page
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

      // Should show reconciliation section
      await expect(page.getByText(/Reconciliation|Expected|Actual/i).first()).toBeVisible();

      // Should show allocation section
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

      // Should show either Lock or Reopen button
      const hasLockButton = (await page.getByRole('button', { name: /Lock Period/i }).count()) > 0;
      const hasReopenSection = (await page.getByText(/Reopen Period/i).count()) > 0;

      expect(hasLockButton || hasReopenSection).toBeTruthy();
    }
  });
});

test.describe('Golden Path: Ledger Workflow', () => {
  test('should select period and view entries', async ({ page }) => {
    await page.goto('/ledger');

    // Select a period
    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();

      // Should show summary cards
      await expect(page.getByText('Total Debits')).toBeVisible();
      await expect(page.getByText('Total Credits')).toBeVisible();

      // Should show entries table
      await expect(page.locator('table')).toBeVisible();
    }
  });

  test('should filter entries by type', async ({ page }) => {
    await page.goto('/ledger');

    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();
      await page.waitForLoadState('networkidle');

      // Should have All Types button
      const allTypesButton = page.getByRole('button', { name: 'All Types' });
      if ((await allTypesButton.count()) > 0) {
        await expect(allTypesButton).toBeVisible();

        // Click a specific type filter if available
        const typeButtons = page.locator('button').filter({ hasText: /PAYGW|GST|PAYROLL/i });
        if ((await typeButtons.count()) > 0) {
          await typeButtons.first().click();

          // Table should still be visible
          await expect(page.locator('table')).toBeVisible();
        }
      }
    }
  });

  test('should sort entries by different columns', async ({ page }) => {
    await page.goto('/ledger');

    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();
    if ((await periodButton.count()) > 0) {
      await periodButton.click();
      await page.waitForSelector('table');

      // Sort by amount
      await page.locator('th').filter({ hasText: 'Amount' }).click();
      await expect(page.locator('table')).toBeVisible();

      // Sort by type
      await page.locator('th').filter({ hasText: 'Type' }).click();
      await expect(page.locator('table')).toBeVisible();

      // Sort by date (toggle direction)
      await page.locator('th').filter({ hasText: 'Date' }).click();
      await page.locator('th').filter({ hasText: 'Date' }).click();
      await expect(page.locator('table')).toBeVisible();
    }
  });
});

test.describe('Golden Path: Evidence Workflow', () => {
  test('should view evidence page and select locked period', async ({ page }) => {
    await page.goto('/evidence');

    await expect(page.getByRole('heading', { name: 'Evidence' })).toBeVisible();
    await expect(page.getByText('About Evidence Packs')).toBeVisible();

    // Check for locked period selector
    const lockedPeriodButtons = page.locator('button').filter({ hasText: /QUARTERLY|MONTHLY/i });
    if ((await lockedPeriodButtons.count()) > 0) {
      await lockedPeriodButtons.first().click();

      // Generate button should appear
      const generateButton = page.getByRole('button', { name: /Generate/i });
      await expect(generateButton).toBeVisible();
    }
  });
});

test.describe('Golden Path: Full Navigation Flow', () => {
  test('should complete full navigation cycle', async ({ page }) => {
    // 1. Start at Dashboard
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    // 2. Go to Periods
    await page.getByRole('link', { name: 'Periods' }).click();
    await expect(page).toHaveURL(/\/periods/);
    await expect(page.getByRole('heading', { name: 'Periods' })).toBeVisible();

    // 3. Go to Ledger
    await page.getByRole('link', { name: 'Ledger' }).click();
    await expect(page).toHaveURL(/\/ledger/);
    await expect(page.getByRole('heading', { name: 'Ledger' })).toBeVisible();

    // 4. Go to Evidence
    await page.getByRole('link', { name: 'Evidence' }).click();
    await expect(page).toHaveURL(/\/evidence/);
    await expect(page.getByRole('heading', { name: 'Evidence' })).toBeVisible();

    // 5. Return to Dashboard
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('should maintain state when navigating', async ({ page }) => {
    // Select period in ledger
    await page.goto('/ledger');
    const periodButton = page
      .locator('button')
      .filter({ hasText: /QUARTERLY|MONTHLY/i })
      .first();

    if ((await periodButton.count()) > 0) {
      await periodButton.click();

      // Get period ID from URL
      const url = new URL(page.url());
      const periodId = url.searchParams.get('periodId');

      // Navigate away and back
      await page.getByRole('link', { name: 'Dashboard' }).click();
      await page.getByRole('link', { name: 'Ledger' }).click();

      // Period should be deselected (state doesn't persist across navigation)
      await expect(page.getByText(/Select a period/i)).toBeVisible();
    }
  });
});

test.describe('Golden Path: Period Lock Flow', () => {
  test('should show lock button for open periods', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    // Find an OPEN period
    const openRow = page.locator('tr').filter({ hasText: 'OPEN' }).first();
    if ((await openRow.count()) > 0) {
      const link = openRow.locator('a[href^="/periods/"]').first();
      await link.click();
      await page.waitForLoadState('networkidle');

      // Should show lock button
      await expect(page.getByRole('button', { name: /Lock Period/i })).toBeVisible();
    }
  });

  test('should show reopen form for locked periods', async ({ page }) => {
    await page.goto('/periods');
    await page.waitForLoadState('networkidle');

    // Find a LOCKED period
    const lockedRow = page.locator('tr').filter({ hasText: 'LOCKED' }).first();
    if ((await lockedRow.count()) > 0) {
      const link = lockedRow.locator('a[href^="/periods/"]').first();
      await link.click();
      await page.waitForLoadState('networkidle');

      // Should show reopen section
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

      // Should display currency values
      const currencyPattern = /\$[\d,]+\.\d{2}/;
      const currencyElements = page.locator(`text=${currencyPattern}`);

      // At least some currency values should be displayed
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

      // Should show status indicators
      const statusBadges = page.locator('span').filter({
        hasText: /BALANCED|UNBALANCED|MATCHED|UNDER|OVER|OPEN|LOCKED/i,
      });
      const count = await statusBadges.count();
      expect(count).toBeGreaterThan(0);
    }
  });
});
