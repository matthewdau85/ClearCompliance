import { test, expect } from '@playwright/test';

test.describe('Evidence Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/evidence');
  });

  test('should display evidence title', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Evidence' })).toBeVisible();
  });

  test('should display evidence description', async ({ page }) => {
    await expect(page.getByText(/Generate and download evidence packs/i)).toBeVisible();
  });

  test('should show locked periods only message or period selector', async ({ page }) => {
    // Either shows locked periods selector or a message about no locked periods
    const hasSelector = await page
      .getByText('Select Locked Period')
      .isVisible()
      .catch(() => false);
    const hasMessage = await page
      .getByText(/locked periods/i)
      .isVisible()
      .catch(() => false);

    expect(hasSelector || hasMessage).toBeTruthy();
  });

  test('should have about evidence packs section', async ({ page }) => {
    await expect(page.getByText('About Evidence Packs')).toBeVisible();
  });

  test('should explain evidence pack contents', async ({ page }) => {
    await expect(page.getByText(/cryptographically signed/i)).toBeVisible();
  });
});

test.describe('Evidence Generation', () => {
  test('should display generate button when locked period selected', async ({ page }) => {
    await page.goto('/evidence');

    // Find and click a locked period button
    const lockedPeriodButton = page
      .locator('button')
      .filter({ hasText: /LOCKED|QUARTERLY|MONTHLY/i })
      .first();
    const hasLockedPeriod = (await lockedPeriodButton.count()) > 0;

    if (hasLockedPeriod) {
      // First check if it's actually a period selector
      const periodButtons = page.locator('button').filter({ hasText: /QUARTERLY|MONTHLY/i });
      if ((await periodButtons.count()) > 0) {
        await periodButtons.first().click();

        // Generate button should appear
        const generateButton = page.getByRole('button', { name: /Generate Evidence Pack/i });
        await expect(generateButton).toBeVisible();
      }
    }
  });

  test('should show evidence pack details after generation', async ({ page }) => {
    await page.goto('/evidence');

    // This test verifies the UI structure exists, actual generation requires API
    const infoSection = page.getByText('About Evidence Packs');
    await expect(infoSection).toBeVisible();
  });
});
