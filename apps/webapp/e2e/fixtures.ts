// Proprietary and confidential. Unauthorized copying is prohibited.

import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';
export type { Page, ConsoleMessage } from '@playwright/test';

export const test = base.extend<{ allowAutoTour: boolean }>({
  allowAutoTour: [false, { option: true }],
  page: async ({ page, allowAutoTour }, use) => {
    if (!allowAutoTour) {
      // Workflow scenarios represent a returning demo user. The first-visit tour
      // has dedicated coverage and must not redirect a sorting/form scenario.
      // These are existing presentation preferences, not authentication flags.
      await page.addInitScript(() => {
        localStorage.setItem('cc_tour_completed', 'true');
        localStorage.setItem('cc_tour_completed_demo_user_admin', 'true');
      });
    }
    await use(page);
  },
});
