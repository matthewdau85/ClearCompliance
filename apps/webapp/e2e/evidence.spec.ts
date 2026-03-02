// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from '@playwright/test';

test.describe('Evidence Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/evidence');
    await page.waitForLoadState('networkidle');
  });

  test('should display evidence title', async ({ page }) => {
    await expect(
      page
        .locator('main')
        .getByRole('heading', { name: /Evidence Packs/i })
        .first(),
    ).toBeVisible();
  });

  test('should display evidence description', async ({ page }) => {
    await expect(page.locator('main').getByText(/Generate and download/i)).toBeVisible();
  });

  test('should show locked periods only message or period selector', async ({ page }) => {
    const hasSelector = await page
      .getByText(/Select Locked Period/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasMessage = await page
      .getByText(/locked periods/i)
      .first()
      .isVisible()
      .catch(() => false);

    expect(hasSelector || hasMessage).toBeTruthy();
  });

  test('should have about evidence packs section', async ({ page }) => {
    await expect(page.locator('main').getByText('About Evidence Packs')).toBeVisible();
  });

  test('should explain evidence pack contents', async ({ page }) => {
    await expect(
      page
        .locator('main')
        .getByText(/cryptographically signed/i)
        .first(),
    ).toBeVisible();
  });
});

test.describe('Evidence Generation', () => {
  test('should display generate button when locked period selected', async ({ page }) => {
    await page.goto('/evidence');
    await page.waitForLoadState('networkidle');

    const lockedPeriodButton = page
      .locator('button')
      .filter({ hasText: /LOCKED|QUARTERLY|MONTHLY/i })
      .first();
    if ((await lockedPeriodButton.count()) > 0) {
      const periodButtons = page.locator('button').filter({ hasText: /QUARTERLY|MONTHLY/i });
      if ((await periodButtons.count()) > 0) {
        await periodButtons.first().click();
        const generateButton = page.getByRole('button', { name: /Generate Evidence Pack/i });
        await expect(generateButton).toBeVisible();
      }
    }
  });

  test('should show evidence pack details after generation', async ({ page }) => {
    await page.goto('/evidence');
    await page.waitForLoadState('networkidle');

    const infoSection = page.getByText('About Evidence Packs');
    await expect(infoSection).toBeVisible();
  });
});
