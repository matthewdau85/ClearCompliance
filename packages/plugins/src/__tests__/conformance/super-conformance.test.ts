// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Superannuation Guarantee Conformance Tests
 *
 * Verifies super guarantee rates and maximum contribution base
 * against ATO-published values per tax year.
 *
 * Source: Superannuation Guarantee (Administration) Act 1992
 *
 * @module @clearcompliance/plugins
 */

import { describe, it, expect } from 'vitest';
import { calculateSuperGuarantee } from './calculateWithholding.js';
import { superConfig as super2025 } from '../../au-2025/index.js';
import { superConfig as super2024 } from '../../au-2024/index.js';
import { superConfig as super2023 } from '../../au-2023/index.js';

describe('Superannuation Guarantee Conformance', () => {
  describe('Rate progression per tax year', () => {
    it('AU 2023-24: 11% super guarantee rate', () => {
      expect(super2023.guaranteeRate).toBe(0.11);
    });

    it('AU 2024-25: 11.5% super guarantee rate', () => {
      expect(super2024.guaranteeRate).toBe(0.115);
    });

    it('AU 2025-26: 12% super guarantee rate', () => {
      expect(super2025.guaranteeRate).toBe(0.12);
    });
  });

  describe('Maximum contribution base (2025-26)', () => {
    it('quarterly maximum is $62,500', () => {
      expect(super2025.maxContributionBaseCents).toBe(6250000);
    });
  });

  describe('Calculation scenarios (2025-26)', () => {
    const { guaranteeRate, maxContributionBaseCents } = super2025;

    it('$50,000 quarterly OTE → $6,000 super', () => {
      // 5000000 * 0.12 = 600000
      expect(calculateSuperGuarantee(5000000, guaranteeRate, maxContributionBaseCents)).toBe(
        600000,
      );
    });

    it('$20,000 quarterly OTE → $2,400 super', () => {
      expect(calculateSuperGuarantee(2000000, guaranteeRate, maxContributionBaseCents)).toBe(
        240000,
      );
    });

    it('$62,500 quarterly OTE → $7,500 super (at max contribution base)', () => {
      expect(calculateSuperGuarantee(6250000, guaranteeRate, maxContributionBaseCents)).toBe(
        750000,
      );
    });

    it('$100,000 quarterly OTE → $7,500 super (capped at max contribution base)', () => {
      // Capped at $62,500 * 12% = $7,500
      expect(calculateSuperGuarantee(10000000, guaranteeRate, maxContributionBaseCents)).toBe(
        750000,
      );
    });

    it('$0 OTE → $0 super', () => {
      expect(calculateSuperGuarantee(0, guaranteeRate, maxContributionBaseCents)).toBe(0);
    });

    it('$450 monthly OTE → $54 super (below $450 threshold handled elsewhere)', () => {
      // The $450/month minimum is a separate eligibility check, not in the calculation itself
      expect(calculateSuperGuarantee(45000, guaranteeRate, maxContributionBaseCents)).toBe(5400);
    });
  });

  describe('Calculation scenarios (2024-25)', () => {
    const { guaranteeRate, maxContributionBaseCents } = super2024;

    it('$50,000 quarterly OTE at 11.5% → $5,750', () => {
      expect(calculateSuperGuarantee(5000000, guaranteeRate, maxContributionBaseCents)).toBe(
        575000,
      );
    });
  });

  describe('Effective dates', () => {
    it('AU 2025-26 effective from 1 July 2025', () => {
      expect(super2025.effectiveFrom).toBe('2025-07-01');
    });

    it('AU 2024-25 effective from 1 July 2024', () => {
      expect(super2024.effectiveFrom).toBe('2024-07-01');
    });
  });
});
