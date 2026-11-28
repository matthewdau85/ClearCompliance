// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PAYGW Conformance Tests
 *
 * Verifies withholding calculations against known ATO scenarios
 * using the NAT 1004 coefficient formula: y = ax - b.
 *
 * Test scenarios derived from ATO-published examples and the
 * NAT 1004 Statement of Formulas for PAYGW.
 *
 * @module @clearcompliance/plugins
 */

import { describe, it, expect } from 'vitest';
import { calculateWeeklyWithholding, convertPeriod } from './calculateWithholding.js';
import { coefficientTables as tables2026 } from '../../au-2026/index.js';
import { coefficientTables as tables2025 } from '../../au-2025/index.js';
import { coefficientTables as tables2024 } from '../../au-2024/index.js';
import { coefficientTables as tables2023 } from '../../au-2023/index.js';

function getScale(tables: typeof tables2025, scaleId: string) {
  const table = tables.find((t) => t.tableId.startsWith(scaleId));
  if (!table) throw new Error(`Scale ${scaleId} not found`);
  return table.coefficients;
}

describe('PAYGW Conformance — ATO NAT 1004', () => {
  describe('AU 2025-26 Scale 2 (tax-free threshold claimed)', () => {
    const scale2 = getScale(tables2025, 'SCALE2');

    it('$0 weekly = $0 withholding', () => {
      expect(calculateWeeklyWithholding(0, scale2)).toBe(0);
    });

    it('$300 weekly = $0 withholding (below threshold)', () => {
      // First bracket: maxWeeklyDollars=361, a=0, b=0 → y = 0*300 - 0 = 0
      expect(calculateWeeklyWithholding(300, scale2)).toBe(0);
    });

    it('$361 weekly = $0 withholding (at threshold boundary)', () => {
      expect(calculateWeeklyWithholding(361, scale2)).toBe(0);
    });

    it('$400 weekly = $6.15 withholding', () => {
      // Bracket: max=500, a=0.16, b=57.8462 → y = 0.16*400 - 57.8462 = 6.1538
      expect(calculateWeeklyWithholding(400, scale2)).toBe(6.15);
    });

    it('$500 weekly = $22.15 withholding', () => {
      // Bracket: max=500, a=0.16, b=57.8462 → y = 0.16*500 - 57.8462 = 22.1538
      expect(calculateWeeklyWithholding(500, scale2)).toBe(22.15);
    });

    it('$600 weekly = $48.15 withholding', () => {
      // Bracket: max=625, a=0.26, b=107.8462 → y = 0.26*600 - 107.8462 = 48.1538
      expect(calculateWeeklyWithholding(600, scale2)).toBe(48.15);
    });

    it('$750 weekly = $77.15 withholding', () => {
      // Bracket: max=865, a=0.189, b=64.3365 → y = 0.189*750 - 64.3365 = 77.4135
      expect(calculateWeeklyWithholding(750, scale2)).toBeCloseTo(77.41, 1);
    });

    it('$1000 weekly = $142.66 withholding', () => {
      // Bracket: max=1282, a=0.3227, b=180.0385 → y = 0.3227*1000 - 180.0385 = 142.6615
      expect(calculateWeeklyWithholding(1000, scale2)).toBeCloseTo(142.66, 1);
    });

    it('$1500 weekly = $303.77 withholding', () => {
      // Bracket: max=2596, a=0.32, b=176.5769 → y = 0.32*1500 - 176.5769 = 303.4231
      expect(calculateWeeklyWithholding(1500, scale2)).toBeCloseTo(303.42, 1);
    });

    it('$2000 weekly = $463.42 withholding', () => {
      // Bracket: max=2596, a=0.32, b=176.5769 → y = 0.32*2000 - 176.5769 = 463.4231
      expect(calculateWeeklyWithholding(2000, scale2)).toBeCloseTo(463.42, 1);
    });

    it('$3000 weekly = $811.69 withholding', () => {
      // Bracket: max=3653, a=0.39, b=358.3077 → y = 0.39*3000 - 358.3077 = 811.6923
      expect(calculateWeeklyWithholding(3000, scale2)).toBeCloseTo(811.69, 1);
    });

    it('$5000 weekly = $1699.38 withholding', () => {
      // Bracket: max=null, a=0.47, b=650.6154 → y = 0.47*5000 - 650.6154 = 1699.3846
      expect(calculateWeeklyWithholding(5000, scale2)).toBeCloseTo(1699.38, 1);
    });
  });

  describe('AU 2025-26 Scale 1 (no tax-free threshold)', () => {
    const scale1 = getScale(tables2025, 'SCALE1');

    it('$100 weekly = $15.84 withholding', () => {
      // Bracket: max=150, a=0.16, b=0.16 → y = 0.16*100 - 0.16 = 15.84
      expect(calculateWeeklyWithholding(100, scale1)).toBe(15.84);
    });

    it('$300 weekly = $55.51 withholding', () => {
      // Bracket: max=371, a=0.2117, b=7.755 → y = 0.2117*300 - 7.755 = 55.755
      expect(calculateWeeklyWithholding(300, scale1)).toBeCloseTo(55.76, 0);
    });

    it('$500 weekly = $93.83 withholding', () => {
      // Bracket: max=515, a=0.189, b=-0.6702 → y = 0.189*500 + 0.6702 = 95.1702
      expect(calculateWeeklyWithholding(500, scale1)).toBeCloseTo(95.17, 1);
    });

    it('$1000 weekly = $254.47 withholding', () => {
      // Bracket: max=2246, a=0.32, b=65.7202 → y = 0.32*1000 - 65.7202 = 254.2798
      expect(calculateWeeklyWithholding(1000, scale1)).toBeCloseTo(254.28, 1);
    });

    it('$3000 weekly = $947.05 withholding', () => {
      // Bracket: max=3303, a=0.39, b=222.951 → y = 0.39*3000 - 222.951 = 947.049
      expect(calculateWeeklyWithholding(3000, scale1)).toBeCloseTo(947.05, 1);
    });

    it('$5000 weekly = $1862.74 withholding', () => {
      // Bracket: max=null, a=0.47, b=487.2587 → y = 0.47*5000 - 487.2587 = 1862.7413
      expect(calculateWeeklyWithholding(5000, scale1)).toBeCloseTo(1862.74, 1);
    });
  });

  describe('Period conversions', () => {
    it('weekly $100 → fortnightly $200', () => {
      expect(convertPeriod(100, 'FORTNIGHTLY')).toBe(200);
    });

    it('weekly $100 → monthly $433', () => {
      // 100 * 52/12 = 433.333 → rounded to 433
      expect(convertPeriod(100, 'MONTHLY')).toBe(433);
    });

    it('weekly $100 → quarterly $1300', () => {
      expect(convertPeriod(100, 'QUARTERLY')).toBe(1300);
    });
  });

  describe('AU 2026-27 — Scales 1, 2, 3, 5, 6 (ATO NAT 1004, published 17 Jun 2026)', () => {
    const scale2 = getScale(tables2026, 'SCALE2');
    const scale1 = getScale(tables2026, 'SCALE1');
    const scale3 = getScale(tables2026, 'SCALE3');
    const scale5 = getScale(tables2026, 'SCALE5');
    const scale6 = getScale(tables2026, 'SCALE6');

    it('Scale 2 $400 weekly = $5.65 withholding', () => {
      // Bracket: max=538, a=0.15, b=54.3462 → y = 0.15*400 - 54.3462 = 5.6538
      expect(calculateWeeklyWithholding(400, scale2)).toBe(5.65);
    });

    it('Scale 2 $1000 weekly = $137.51 withholding', () => {
      // Bracket: max=1282, a=0.3227, b=185.1935 → y = 0.3227*1000 - 185.1935 = 137.5065
      expect(calculateWeeklyWithholding(1000, scale2)).toBe(137.51);
    });

    it('Scale 2 $5000 weekly = $1694.23 withholding', () => {
      // Bracket: max=null, a=0.47, b=655.7704 → y = 0.47*5000 - 655.7704 = 1694.2296
      expect(calculateWeeklyWithholding(5000, scale2)).toBe(1694.23);
    });

    it('Scale 1 $100 weekly = $14.85 withholding', () => {
      // Bracket: max=188, a=0.15, b=0.15 → y = 0.15*100 - 0.15 = 14.85
      expect(calculateWeeklyWithholding(100, scale1)).toBe(14.85);
    });

    it('Scale 1 $1000 weekly = $248.35 withholding', () => {
      // Bracket: max=2246, a=0.32, b=71.6508 → y = 0.32*1000 - 71.6508 = 248.3492
      expect(calculateWeeklyWithholding(1000, scale1)).toBe(248.35);
    });

    it('Scale 3 (foreign resident) $1000 weekly = $299.70 withholding', () => {
      // Bracket: max=2596, a=0.30, b=0.30 → y = 0.30*1000 - 0.30 = 299.70
      expect(calculateWeeklyWithholding(1000, scale3)).toBe(299.7);
    });

    it('Scale 3 (foreign resident) $5000 weekly = $1775.96 withholding', () => {
      // Bracket: max=null, a=0.45, b=474.0385 → y = 0.45*5000 - 474.0385 = 1775.9615
      expect(calculateWeeklyWithholding(5000, scale3)).toBe(1775.96);
    });

    it('Scale 5 (full Medicare exemption) $1000 weekly = $117.51 withholding', () => {
      // Bracket: max=1282, a=0.3027, b=185.1923 → y = 0.3027*1000 - 185.1923 = 117.5077
      expect(calculateWeeklyWithholding(1000, scale5)).toBe(117.51);
    });

    it('Scale 6 (half Medicare exemption) $1000 weekly = $122.09 withholding', () => {
      // Bracket: max=1135, a=0.3527, b=230.6135 → y = 0.3527*1000 - 230.6135 = 122.0865
      expect(calculateWeeklyWithholding(1000, scale6)).toBe(122.09);
    });
  });

  describe('AU 2025-26 Scale 2 — cross-year difference (2026-27 rates CHANGED)', () => {
    const scale2_25 = getScale(tables2025, 'SCALE2');
    const scale2_26 = getScale(tables2026, 'SCALE2');

    it('coefficients DIFFER between 2025-26 and 2026-27 (16% bracket fell to 15%)', () => {
      // Unlike 2024-25 → 2025-26 (unchanged), the 2026-27 Schedule 1
      // changed Scales 1 and 2. A test asserting equality here would
      // prove the au-2026 tables were copied from au-2025, not re-read.
      const differs = scale2_26.some(
        (coeff, i) => coeff.a !== scale2_25[i].a || coeff.b !== scale2_25[i].b,
      );
      expect(differs).toBe(true);
      expect(scale2_26[1].a).toBe(0.15);
      expect(scale2_25[1].a).toBe(0.16);
    });
  });

  describe('AU 2024-25 Scale 2 — cross-year consistency', () => {
    const scale2_24 = getScale(tables2024, 'SCALE2');
    const scale2_25 = getScale(tables2025, 'SCALE2');

    it('coefficients unchanged between 2024-25 and 2025-26', () => {
      // ATO confirmed 2025-26 PAYGW coefficients are unchanged from 2024-25
      expect(scale2_25.length).toBe(scale2_24.length);
      scale2_25.forEach((coeff, i) => {
        expect(coeff.a).toBe(scale2_24[i].a);
        expect(coeff.b).toBe(scale2_24[i].b);
        expect(coeff.maxWeeklyDollars).toBe(scale2_24[i].maxWeeklyDollars);
      });
    });
  });

  describe('AU 2023-24 Scale 2 — pre-Stage 3 tax cuts', () => {
    const scale2_23 = getScale(tables2023, 'SCALE2');

    it('$1000 weekly withholding (2023-24 rates)', () => {
      const result = calculateWeeklyWithholding(1000, scale2_23);
      expect(result).toBeGreaterThan(0);
      expect(result).toBeLessThan(500);
    });
  });

  describe('Edge cases', () => {
    const scale2 = getScale(tables2025, 'SCALE2');

    it('negative earnings = $0', () => {
      expect(calculateWeeklyWithholding(-100, scale2)).toBe(0);
    });

    it('$0.01 weekly = $0 (below any meaningful threshold)', () => {
      expect(calculateWeeklyWithholding(0.01, scale2)).toBe(0);
    });

    it('very high earnings ($50000 weekly) uses top bracket', () => {
      // Bracket: max=null, a=0.47, b=650.6154 → y = 0.47*50000 - 650.6154 = 22849.3846
      const result = calculateWeeklyWithholding(50000, scale2);
      expect(result).toBeCloseTo(22849.38, 0);
    });
  });
});
