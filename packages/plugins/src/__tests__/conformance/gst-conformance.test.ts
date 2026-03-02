// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * GST Conformance Tests
 *
 * Verifies GST calculations against ATO-published rules.
 * GST rate: 10% (A New Tax System (Goods and Services Tax) Act 1999).
 *
 * @module @clearcompliance/plugins
 */

import { describe, it, expect } from 'vitest';
import { calculateGst, extractGstFromInclusive } from './calculateWithholding.js';
import { gstConfig as gst2025 } from '../../au-2025/index.js';
import { gstConfig as gst2024 } from '../../au-2024/index.js';

describe('GST Conformance', () => {
  describe('Standard rate verification', () => {
    it('AU 2025-26 standard GST rate is 10%', () => {
      expect(gst2025.standardRate).toBe(0.1);
    });

    it('AU 2024-25 standard GST rate is 10%', () => {
      expect(gst2024.standardRate).toBe(0.1);
    });

    it('registration threshold is $75,000', () => {
      expect(gst2025.registrationThresholdCents).toBe(7500000);
    });
  });

  describe('GST-exclusive to GST amount', () => {
    it('$100 exclusive → $10 GST', () => {
      expect(calculateGst(10000, 0.1)).toBe(1000);
    });

    it('$1,000 exclusive → $100 GST', () => {
      expect(calculateGst(100000, 0.1)).toBe(10000);
    });

    it('$55,000 exclusive → $5,500 GST', () => {
      expect(calculateGst(5500000, 0.1)).toBe(550000);
    });

    it('$0 exclusive → $0 GST', () => {
      expect(calculateGst(0, 0.1)).toBe(0);
    });

    it('$1.50 exclusive → $0.15 GST (15 cents)', () => {
      expect(calculateGst(150, 0.1)).toBe(15);
    });
  });

  describe('GST-inclusive to GST extraction', () => {
    it('$110 inclusive → $10 GST', () => {
      expect(extractGstFromInclusive(11000, 0.1)).toBe(1000);
    });

    it('$1,100 inclusive → $100 GST', () => {
      expect(extractGstFromInclusive(110000, 0.1)).toBe(10000);
    });

    it('$11 inclusive → $1 GST', () => {
      expect(extractGstFromInclusive(1100, 0.1)).toBe(100);
    });

    it('$0 inclusive → $0 GST', () => {
      expect(extractGstFromInclusive(0, 0.1)).toBe(0);
    });
  });

  describe('BAS label mapping', () => {
    it('G1 (total sales) GST = G1 * rate / (1+rate) for inclusive amounts', () => {
      // BAS G1 = Total sales including GST
      // Example: $100,000 total sales (GST-inclusive) → GST portion = $9,090.91
      const g1 = 10000000; // $100,000 in cents
      const gstPortion = extractGstFromInclusive(g1, 0.1);
      expect(gstPortion).toBeCloseTo(909091, 0);
    });
  });

  describe('Exemptions', () => {
    it('GST-free categories defined', () => {
      expect(gst2025.exemptions).toContain('HEALTH_SERVICES');
      expect(gst2025.exemptions).toContain('EDUCATION');
      expect(gst2025.exemptions).toContain('FRESH_FOOD');
      expect(gst2025.exemptions).toContain('EXPORTS');
    });

    it('input-taxed categories defined', () => {
      expect(gst2025.inputTaxedCategories).toContain('FINANCIAL_SERVICES');
      expect(gst2025.inputTaxedCategories).toContain('RESIDENTIAL_RENT');
    });
  });
});
