// Proprietary and confidential. Unauthorized copying is prohibited.

import { test, expect } from './fixtures.js';

test.describe('First-visit demo tour', () => {
  test.use({ allowAutoTour: true });

  test('starts accessibly and records dismissal without disabling the tour', async ({ page }) => {
    await page.goto('/');
    const tour = page.getByRole('dialog', { name: 'Navigation', exact: true });
    await expect(tour).toBeVisible({ timeout: 10000 });
    await tour.getByRole('button', { name: 'End tour', exact: true }).click();
    await expect(tour).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('cc_tour_completed_demo_user_admin')))
      .toBe('true');

    // A returning user can still choose to start the tour explicitly.
    await page.getByRole('button', { name: 'Start Tour', exact: true }).click();
    await expect(tour).toBeVisible();
    await tour.getByRole('button', { name: 'End tour', exact: true }).click();
    await expect(tour).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  });
});
