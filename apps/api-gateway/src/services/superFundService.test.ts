// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { SuperFundService } from './superFundService.js';

describe('SuperFundService', () => {
  const service = new SuperFundService();

  describe('validateFund', () => {
    it('should validate a correct super fund', () => {
      const result = service.validateFund({
        fundName: 'AustralianSuper',
        fundAbn: '65 714 394 898',
        fundUsi: 'STA0100AU',
      });
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject missing fund name', () => {
      const result = service.validateFund({
        fundAbn: '65 714 394 898',
        fundUsi: 'STA0100AU',
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Fund name is required');
    });

    it('should reject missing fund ABN', () => {
      const result = service.validateFund({
        fundName: 'AustralianSuper',
        fundUsi: 'STA0100AU',
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Fund ABN is required');
    });

    it('should reject invalid fund ABN', () => {
      const result = service.validateFund({
        fundName: 'AustralianSuper',
        fundAbn: '12345678901',
        fundUsi: 'STA0100AU',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('not a valid'))).toBe(true);
    });

    it('should reject missing USI', () => {
      const result = service.validateFund({
        fundName: 'AustralianSuper',
        fundAbn: '65 714 394 898',
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Fund USI is required');
    });

    it('should reject invalid USI format', () => {
      const result = service.validateFund({
        fundName: 'AustralianSuper',
        fundAbn: '65 714 394 898',
        fundUsi: 'AB',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('USI format'))).toBe(true);
    });

    it('should return multiple errors at once', () => {
      const result = service.validateFund({});
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBe(3);
    });
  });

  describe('isValidUSI', () => {
    it('should accept valid USI formats', () => {
      expect(service.isValidUSI('STA0100AU')).toBe(true);
      expect(service.isValidUSI('AMP0100AU')).toBe(true);
      expect(service.isValidUSI('CFS0160AU')).toBe(true);
      expect(service.isValidUSI('ABCD123')).toBe(true);
    });

    it('should reject too-short USI', () => {
      expect(service.isValidUSI('ABC')).toBe(false);
    });

    it('should reject USI with special characters', () => {
      expect(service.isValidUSI('STA-0100')).toBe(false);
    });

    it('should reject too-long USI', () => {
      expect(service.isValidUSI('A'.repeat(16))).toBe(false);
    });
  });

  describe('calculateMinimumContribution', () => {
    it('should calculate 12% SG on OTE', () => {
      // $5,000 gross = 500,000 cents → 12% = 60,000 cents ($600)
      expect(service.calculateMinimumContribution(500000)).toBe(60000);
    });

    it('should accept custom SG rate', () => {
      // 11.5% rate (FY2024-25)
      expect(service.calculateMinimumContribution(500000, 0.115)).toBe(57500);
    });

    it('should return 0 for zero OTE', () => {
      expect(service.calculateMinimumContribution(0)).toBe(0);
    });

    it('should reject negative OTE', () => {
      expect(() => service.calculateMinimumContribution(-100)).toThrow('non-negative');
    });

    it('should round to nearest cent', () => {
      // 333,333 cents × 12% = 39,999.96 → rounds to 40,000
      expect(service.calculateMinimumContribution(333333)).toBe(40000);
    });
  });

  describe('isContributionCompliant', () => {
    it('should return true when contribution meets minimum', () => {
      expect(service.isContributionCompliant(60000, 500000)).toBe(true);
    });

    it('should return true when contribution exceeds minimum', () => {
      expect(service.isContributionCompliant(75000, 500000)).toBe(true);
    });

    it('should return false when contribution is below minimum', () => {
      expect(service.isContributionCompliant(50000, 500000)).toBe(false);
    });
  });

  describe('calculateShortfall', () => {
    it('should return 0 when compliant', () => {
      expect(service.calculateShortfall(60000, 500000)).toBe(0);
    });

    it('should return shortfall amount', () => {
      // Minimum = 60,000. Actual = 50,000. Shortfall = 10,000
      expect(service.calculateShortfall(50000, 500000)).toBe(10000);
    });

    it('should return 0 when overpaying', () => {
      expect(service.calculateShortfall(80000, 500000)).toBe(0);
    });
  });
});
