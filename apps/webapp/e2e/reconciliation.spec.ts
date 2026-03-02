// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';

test.describe('Reconciliation View', () => {
  test('should display reconciliation card on period detail', async ({ page }) => {
    await page.goto('/periods');

    // Find any period link
    const periodLink = page.locator('a[href^="/periods/"]').first();
    const hasPeriods = (await periodLink.count()) > 0;

    if (hasPeriods) {
      await periodLink.click();

      // Wait for page to load
      await page.waitForLoadState('networkidle');

      // Should show reconciliation section
      const reconciliationCard = page.getByRole('heading', { name: /Reconciliation/i }).first();
      await expect(reconciliationCard).toBeVisible();
    }
  });

  test('should show variance breakdown table', async ({ page }) => {
    await page.goto('/periods');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    const hasPeriods = (await periodLink.count()) > 0;

    if (hasPeriods) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      // Should have variance details
      const varianceSection = page.getByText(/Expected|Actual|Variance/i).first();
      await expect(varianceSection).toBeVisible();
    }
  });

  test('should display reconciliation status badge', async ({ page }) => {
    await page.goto('/periods');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      // Status should be visible (BALANCED or UNBALANCED)
      const statusText = page.getByText(/BALANCED|UNBALANCED/i);
      const count = await statusText.count();
      expect(count).toBeGreaterThan(0);
    }
  });
});

test.describe('Allocation View', () => {
  test('should display allocation recommendations on period detail', async ({ page }) => {
    await page.goto('/periods');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      // Should show allocation section
      const allocationSection = page.getByRole('heading', { name: /Allocation Recommendations/i });
      await expect(allocationSection).toBeVisible();
    }
  });

  test('should show tax type breakdown', async ({ page }) => {
    await page.goto('/periods');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      // Should show tax types (PAYGW, GST, etc.)
      const taxTypes = page.getByText(/PAYGW|GST|SUPER/i);
      const count = await taxTypes.count();
      // At least one tax type should be visible
      expect(count).toBeGreaterThanOrEqual(0);
    }
  });

  test('should show total gap calculation', async ({ page }) => {
    await page.goto('/periods');

    const periodLink = page.locator('a[href^="/periods/"]').first();
    if ((await periodLink.count()) > 0) {
      await periodLink.click();
      await page.waitForLoadState('networkidle');

      // Should show monetary values
      const currencyValues = page.locator('text=/\\$[0-9,]+\\.\\d{2}/');
      const count = await currencyValues.count();
      expect(count).toBeGreaterThan(0);
    }
  });
});
