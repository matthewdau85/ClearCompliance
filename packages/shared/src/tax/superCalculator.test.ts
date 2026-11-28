// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { SuperCalculator } from './superCalculator.js';

describe('SuperCalculator', () => {
  describe('maximum contribution base', () => {
    it('should use the quarterly base when no annual base is set (pre-2026-27)', () => {
      const calc = new SuperCalculator({
        guaranteeRate: 0.12,
        maxContributionBaseCents: 6250000,
      });
      expect(calc.getMaxContributionBase()).toBe(6250000);
      expect(calc.getMaxContributionBaseForPeriod('ANNUAL')).toBe(25000000);
      expect(calc.getMaxContributionBaseForPeriod('QUARTERLY')).toBe(6250000);
    });

    it('should prefer the ANNUAL base from 2026-27 (Payday Super, $270,830)', () => {
      const calc = new SuperCalculator({
        guaranteeRate: 0.12,
        maxContributionBaseCents: 6770750,
        maxContributionBaseAnnualCents: 27083000,
      });
      expect(calc.getMaxContributionBaseForPeriod('ANNUAL')).toBe(27083000);
      // Quarterly figure is annual / 4 — an equivalent, not a published cap
      expect(calc.getMaxContributionBase()).toBe(6770750);
      expect(calc.getMaxContributionBaseForPeriod('QUARTERLY')).toBe(6770750);
    });

    it('should cap OTE at the annual base for an ANNUAL pay period', () => {
      const calc = new SuperCalculator({
        guaranteeRate: 0.12,
        maxContributionBaseCents: 6770750,
        maxContributionBaseAnnualCents: 27083000,
      });
      const result = calc.calculate({ oteCents: 30000000, payPeriod: 'ANNUAL' });
      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(27083000);
      expect(result.superAmountCents).toBe(Math.round(27083000 * 0.12));
    });

    it('should calculate 12% SG on uncapped OTE', () => {
      const calc = new SuperCalculator({
        guaranteeRate: 0.12,
        maxContributionBaseCents: 6770750,
        maxContributionBaseAnnualCents: 27083000,
      });
      const result = calc.calculate({ oteCents: 5000000, payPeriod: 'QUARTERLY' });
      expect(result.wasCapped).toBe(false);
      expect(result.superAmountCents).toBe(600000);
      expect(result.rate).toBe(0.12);
    });
  });
});
