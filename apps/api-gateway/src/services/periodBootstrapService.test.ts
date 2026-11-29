// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi } from 'vitest';
import { PeriodBootstrapService } from './periodBootstrapService.js';
import type { PrismaClient } from '@prisma/client';

function createMockPrisma(existingPeriods: { startDate: Date; endDate: Date }[] = []) {
  return {
    period: {
      findMany: vi.fn().mockResolvedValue(existingPeriods),
      create: vi.fn().mockImplementation((args) => ({
        id: `period_${Date.now()}_${Math.random()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    },
  } as unknown as PrismaClient;
}

describe('PeriodBootstrapService', () => {
  describe('getFYStart', () => {
    it('should return 1 July of prior year for dates before 30 June', () => {
      const service = new PeriodBootstrapService({} as PrismaClient);
      const result = service.getFYStart(new Date('2026-02-15'));
      expect(result.getUTCFullYear()).toBe(2025);
      expect(result.getUTCMonth()).toBe(6); // July
      expect(result.getUTCDate()).toBe(1);
    });

    it('should return 1 July of current year for dates after 30 June', () => {
      const service = new PeriodBootstrapService({} as PrismaClient);
      const result = service.getFYStart(new Date('2026-08-15'));
      expect(result.getUTCFullYear()).toBe(2026);
      expect(result.getUTCMonth()).toBe(6); // July
      expect(result.getUTCDate()).toBe(1);
    });

    it('should return 1 July for date on 30 June', () => {
      const service = new PeriodBootstrapService({} as PrismaClient);
      const result = service.getFYStart(new Date('2026-06-30'));
      expect(result.getUTCFullYear()).toBe(2025);
      expect(result.getUTCMonth()).toBe(6);
      expect(result.getUTCDate()).toBe(1);
    });
  });

  describe('generateQuarterlyPeriods', () => {
    it('should generate 4 quarters from FY start', () => {
      const service = new PeriodBootstrapService({} as PrismaClient);
      const fyStart = new Date(Date.UTC(2025, 6, 1)); // 1 July 2025
      const quarters = service.generateQuarterlyPeriods(fyStart);

      expect(quarters).toHaveLength(4);

      // Q1: Jul-Sep
      expect(quarters[0].start.getUTCMonth()).toBe(6);
      expect(quarters[0].end.getUTCMonth()).toBe(8); // Sep
      expect(quarters[0].end.getUTCDate()).toBe(30);

      // Q2: Oct-Dec
      expect(quarters[1].start.getUTCMonth()).toBe(9);
      expect(quarters[1].end.getUTCMonth()).toBe(11); // Dec
      expect(quarters[1].end.getUTCDate()).toBe(31);

      // Q3: Jan-Mar
      expect(quarters[2].start.getUTCMonth()).toBe(0);
      expect(quarters[2].start.getUTCFullYear()).toBe(2026);
      expect(quarters[2].end.getUTCMonth()).toBe(2); // Mar
      expect(quarters[2].end.getUTCDate()).toBe(31);

      // Q4: Apr-Jun
      expect(quarters[3].start.getUTCMonth()).toBe(3);
      expect(quarters[3].end.getUTCMonth()).toBe(5); // Jun
      expect(quarters[3].end.getUTCDate()).toBe(30);
    });
  });

  describe('generateMonthlyPeriods', () => {
    it('should generate 12 months from FY start', () => {
      const service = new PeriodBootstrapService({} as PrismaClient);
      const fyStart = new Date(Date.UTC(2025, 6, 1));
      const months = service.generateMonthlyPeriods(fyStart);

      expect(months).toHaveLength(12);
      // First month: July
      expect(months[0].start.getUTCMonth()).toBe(6);
      expect(months[0].end.getUTCDate()).toBe(31);
      // Last month: June
      expect(months[11].start.getUTCMonth()).toBe(5);
      expect(months[11].end.getUTCDate()).toBe(30);
    });
  });

  describe('calculateDueDate', () => {
    const service = new PeriodBootstrapService({} as PrismaClient);

    it('should calculate monthly due date as 21st of next month', () => {
      const periodEnd = new Date(Date.UTC(2025, 9, 31)); // Oct 31
      const due = service.calculateDueDate(periodEnd, 'MONTHLY');
      expect(due.getUTCMonth()).toBe(10); // Nov
      expect(due.getUTCDate()).toBe(21);
    });

    it('should calculate Q1 (Sep end) due as 28 Oct', () => {
      const periodEnd = new Date(Date.UTC(2025, 8, 30)); // Sep 30
      const due = service.calculateDueDate(periodEnd, 'QUARTERLY');
      expect(due.getUTCMonth()).toBe(9); // Oct
      expect(due.getUTCDate()).toBe(28);
    });

    it('should calculate Q1 agent extension as 25 Nov', () => {
      const periodEnd = new Date(Date.UTC(2025, 8, 30));
      const due = service.calculateDueDate(periodEnd, 'QUARTERLY', 'TAX_AGENT');
      expect(due.getUTCMonth()).toBe(10); // Nov
      expect(due.getUTCDate()).toBe(25);
    });

    it('should calculate Q2 (Dec end) due as 28 Feb next year', () => {
      const periodEnd = new Date(Date.UTC(2025, 11, 31)); // Dec 31
      const due = service.calculateDueDate(periodEnd, 'QUARTERLY');
      expect(due.getUTCFullYear()).toBe(2026);
      expect(due.getUTCMonth()).toBe(1); // Feb
      expect(due.getUTCDate()).toBe(28);
    });

    it('should not give agent extension for Q2', () => {
      const periodEnd = new Date(Date.UTC(2025, 11, 31));
      const dueSelf = service.calculateDueDate(periodEnd, 'QUARTERLY', 'SELF');
      const dueAgent = service.calculateDueDate(periodEnd, 'QUARTERLY', 'TAX_AGENT');
      expect(dueSelf.getTime()).toBe(dueAgent.getTime());
    });

    it('should calculate Q3 (Mar end) due as 28 Apr', () => {
      const periodEnd = new Date(Date.UTC(2026, 2, 31)); // Mar 31
      const due = service.calculateDueDate(periodEnd, 'QUARTERLY');
      expect(due.getUTCMonth()).toBe(3); // Apr
      expect(due.getUTCDate()).toBe(28);
    });

    it('should calculate Q3 agent extension as 26 May', () => {
      const periodEnd = new Date(Date.UTC(2026, 2, 31));
      const due = service.calculateDueDate(periodEnd, 'QUARTERLY', 'BAS_AGENT');
      expect(due.getUTCMonth()).toBe(4); // May
      expect(due.getUTCDate()).toBe(26);
    });

    it('should calculate Q4 (Jun end) due as 28 Jul', () => {
      const periodEnd = new Date(Date.UTC(2026, 5, 30)); // Jun 30
      const due = service.calculateDueDate(periodEnd, 'QUARTERLY');
      expect(due.getUTCMonth()).toBe(6); // Jul
      expect(due.getUTCDate()).toBe(28);
    });

    it('should calculate Q4 agent extension as 25 Aug', () => {
      const periodEnd = new Date(Date.UTC(2026, 5, 30));
      const due = service.calculateDueDate(periodEnd, 'QUARTERLY', 'TAX_AGENT');
      expect(due.getUTCMonth()).toBe(7); // Aug
      expect(due.getUTCDate()).toBe(25);
    });
  });

  describe('bootstrapPeriods', () => {
    it('should create 4 quarterly periods', async () => {
      const prisma = createMockPrisma();
      const service = new PeriodBootstrapService(prisma);

      const created = await service.bootstrapPeriods('org_001', {
        basFrequency: 'QUARTERLY',
      });

      expect(created).toHaveLength(4);
      expect(prisma.period.create).toHaveBeenCalledTimes(4);
      expect(created[0].periodType).toBe('QUARTERLY');
    });

    it('should create 12 monthly periods', async () => {
      const prisma = createMockPrisma();
      const service = new PeriodBootstrapService(prisma);

      const created = await service.bootstrapPeriods('org_001', {
        basFrequency: 'MONTHLY',
      });

      expect(created).toHaveLength(12);
      expect(prisma.period.create).toHaveBeenCalledTimes(12);
      expect(created[0].periodType).toBe('MONTHLY');
    });

    it('should skip periods that overlap with existing', async () => {
      // Pin "today" inside FY2025-26 so the fixed Q1 below is in the current FY
      vi.useFakeTimers();
      vi.setSystemTime(new Date(Date.UTC(2025, 10, 1)));
      // Simulate Q1 already exists
      const q1Start = new Date(Date.UTC(2025, 6, 1));
      const q1End = new Date(Date.UTC(2025, 8, 30));
      const prisma = createMockPrisma([{ startDate: q1Start, endDate: q1End }]);
      const service = new PeriodBootstrapService(prisma);

      const created = await service.bootstrapPeriods('org_001', {
        basFrequency: 'QUARTERLY',
      });

      // Should skip Q1, create Q2-Q4 = 3
      expect(created).toHaveLength(3);
      vi.useRealTimers();
    });

    it('should include lodgment due dates in response', async () => {
      const prisma = createMockPrisma();
      const service = new PeriodBootstrapService(prisma);

      const created = await service.bootstrapPeriods('org_001', {
        basFrequency: 'QUARTERLY',
        lodgmentMethod: 'TAX_AGENT',
      });

      // Each period should have a lodgmentDueDate
      for (const p of created) {
        expect(p.lodgmentDueDate).toBeInstanceOf(Date);
      }
    });
  });
});
