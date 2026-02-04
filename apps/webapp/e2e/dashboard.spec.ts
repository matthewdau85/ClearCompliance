import { test, expect } from '@playwright/test';

test.describe('Dashboard Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display dashboard title', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('should display stat cards', async ({ page }) => {
    await expect(page.getByText('Open Periods')).toBeVisible();
    await expect(page.getByText('Locked Periods')).toBeVisible();
    await expect(page.getByText('Tax Holdings')).toBeVisible();
    await expect(page.getByText('Alerts')).toBeVisible();
  });

  test('should display recent periods section', async ({ page }) => {
    await expect(page.getByText('Recent Periods')).toBeVisible();
  });

  test('should display quick actions', async ({ page }) => {
    await expect(page.getByText('Quick Actions')).toBeVisible();
    await expect(page.getByRole('link', { name: /View Periods/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /View Ledger/i })).toBeVisible();
  });

  test('should navigate to periods from quick actions', async ({ page }) => {
    await page.getByRole('link', { name: /View Periods/i }).click();
    await expect(page).toHaveURL(/\/periods/);
  });
});
