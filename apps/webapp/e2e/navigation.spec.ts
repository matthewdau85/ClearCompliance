import { test, expect } from '@playwright/test';

test.describe('Navigation', () => {
  test('should display navbar with logo', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('ClearCompliance')).toBeVisible();
  });

  test('should have working navigation links', async ({ page }) => {
    await page.goto('/');

    // Dashboard link
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page).toHaveURL('/');

    // Periods link
    await page.getByRole('link', { name: 'Periods' }).click();
    await expect(page).toHaveURL('/periods');

    // Ledger link
    await page.getByRole('link', { name: 'Ledger' }).click();
    await expect(page).toHaveURL('/ledger');

    // Evidence link
    await page.getByRole('link', { name: 'Evidence' }).click();
    await expect(page).toHaveURL('/evidence');
  });

  test('should highlight active navigation item', async ({ page }) => {
    await page.goto('/periods');
    const activeLink = page.getByRole('link', { name: 'Periods' });
    await expect(activeLink).toHaveClass(/bg-primary/);
  });

  test('should handle 404 for unknown routes', async ({ page }) => {
    await page.goto('/unknown-route');
    await expect(page.getByText(/not found/i)).toBeVisible();
  });
});
