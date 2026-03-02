// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StpService } from './stpService.js';

const ORG_ID = 'org-stp-1';

function createMockPrisma() {
  const employees: any[] = [];
  const events: any[] = [];
  let empCounter = 0;
  let evtCounter = 0;

  return {
    employee: {
      create: vi.fn().mockImplementation(({ data }) => {
        const emp = {
          id: `emp-${++empCounter}`,
          ytdGrossPayCents: 0,
          ytdTaxWithheldCents: 0,
          ytdSuperGuaranteeCents: 0,
          ytdSuperSacrifice: 0,
          ytdAllowancesCents: 0,
          ytdDeductionsCents: 0,
          ytdLumpSumACents: 0,
          ytdLumpSumBCents: 0,
          ytdLumpSumDCents: 0,
          ytdLumpSumECents: 0,
          ytdFbtReportableCents: 0,
          ytdOtherIncomeCents: 0,
          ...data,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        employees.push(emp);
        return emp;
      }),
      findFirst: vi.fn().mockImplementation(({ where }) => {
        return (
          employees.find((e) => e.id === where.id && e.organisationId === where.organisationId) ??
          null
        );
      }),
      findMany: vi.fn().mockImplementation(({ where }) => {
        let result = employees.filter((e) => e.organisationId === where?.organisationId);
        if (where?.isActive !== undefined)
          result = result.filter((e) => e.isActive === where.isActive);
        return result;
      }),
      update: vi.fn().mockImplementation(({ where, data }) => {
        const emp = employees.find((e) => e.id === where.id);
        if (!emp) return null;
        for (const [key, value] of Object.entries(data)) {
          if (typeof value === 'object' && value !== null && 'increment' in (value as any)) {
            emp[key] = (emp[key] ?? 0) + (value as any).increment;
          } else {
            emp[key] = value;
          }
        }
        return emp;
      }),
      updateMany: vi.fn().mockImplementation(({ where }) => {
        const matched = employees.filter(
          (e) =>
            e.organisationId === where?.organisationId &&
            (where?.isActive === undefined || e.isActive === where.isActive),
        );
        for (const emp of matched) {
          emp.ytdGrossPayCents = 0;
          emp.ytdTaxWithheldCents = 0;
          emp.ytdSuperGuaranteeCents = 0;
          emp.ytdSuperSacrifice = 0;
          emp.ytdAllowancesCents = 0;
          emp.ytdDeductionsCents = 0;
          emp.ytdLumpSumACents = 0;
          emp.ytdLumpSumBCents = 0;
          emp.ytdLumpSumDCents = 0;
          emp.ytdLumpSumECents = 0;
          emp.ytdFbtReportableCents = 0;
          emp.ytdOtherIncomeCents = 0;
        }
        return { count: matched.length };
      }),
    },
    stpEvent: {
      create: vi.fn().mockImplementation(({ data }) => {
        const evt = {
          id: `evt-${++evtCounter}`,
          ...data,
          status: 'PENDING',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        events.push(evt);
        return evt;
      }),
      findMany: vi.fn().mockImplementation(({ where }) => {
        let result = events.filter((e) => e.organisationId === where?.organisationId);
        if (where?.employeeId) result = result.filter((e) => e.employeeId === where.employeeId);
        if (where?.status) result = result.filter((e) => e.status === where.status);
        return result;
      }),
    },
    _employees: employees,
    _events: events,
  };
}

describe('StpService', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let service: StpService;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new StpService(prisma as any, ORG_ID);
  });

  describe('createEmployee', () => {
    it('should create an employee with required fields', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'EMP001',
        givenName: 'Jane',
        familyName: 'Smith',
        startDate: '2025-01-15',
      });

      expect(emp.employeeNumber).toBe('EMP001');
      expect(emp.givenName).toBe('Jane');
      expect(emp.familyName).toBe('Smith');
      expect(emp.organisationId).toBe(ORG_ID);
      expect(emp.employmentType).toBe('FULL_TIME');
      expect(emp.residencyStatus).toBe('RESIDENT');
    });

    it('should create a casual employee', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'CAS001',
        givenName: 'Bob',
        familyName: 'Builder',
        startDate: '2025-03-01',
        employmentType: 'CASUAL',
        employmentBasis: 'SEASONAL',
      });

      expect(emp.employmentType).toBe('CASUAL');
      expect(emp.employmentBasis).toBe('SEASONAL');
    });

    it('should store tax settings', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'EMP002',
        givenName: 'Alice',
        familyName: 'Wonderland',
        startDate: '2025-01-01',
        residencyStatus: 'FOREIGN_RESIDENT',
        taxFreeThreshold: false,
        helpDebt: true,
      });

      expect(emp.residencyStatus).toBe('FOREIGN_RESIDENT');
      expect(emp.taxFreeThreshold).toBe(false);
      expect(emp.helpDebt).toBe(true);
    });

    it('should store super fund details', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'EMP003',
        givenName: 'Charlie',
        familyName: 'Brown',
        startDate: '2025-02-01',
        superFundName: 'AustralianSuper',
        superFundAbn: '65714394898',
        superFundUsi: 'STA0100AU',
        memberNumber: 'M123456',
      });

      expect(emp.superFundName).toBe('AustralianSuper');
      expect(emp.superFundAbn).toBe('65714394898');
      expect(emp.superFundUsi).toBe('STA0100AU');
    });

    it('should reject empty employeeNumber', async () => {
      await expect(
        service.createEmployee({
          employeeNumber: '',
          givenName: 'Jane',
          familyName: 'Smith',
          startDate: '2025-01-01',
        }),
      ).rejects.toThrow('employeeNumber is required');
    });

    it('should reject invalid employmentType', async () => {
      await expect(
        service.createEmployee({
          employeeNumber: 'EMP001',
          givenName: 'Jane',
          familyName: 'Smith',
          startDate: '2025-01-01',
          employmentType: 'INTERN' as any,
        }),
      ).rejects.toThrow('Invalid employmentType');
    });

    it('should reject invalid residencyStatus', async () => {
      await expect(
        service.createEmployee({
          employeeNumber: 'EMP001',
          givenName: 'Jane',
          familyName: 'Smith',
          startDate: '2025-01-01',
          residencyStatus: 'TOURIST' as any,
        }),
      ).rejects.toThrow('Invalid residencyStatus');
    });
  });

  describe('listEmployees', () => {
    it('should list active employees only by default', async () => {
      await service.createEmployee({
        employeeNumber: 'E1',
        givenName: 'A',
        familyName: 'B',
        startDate: '2025-01-01',
      });
      await service.createEmployee({
        employeeNumber: 'E2',
        givenName: 'C',
        familyName: 'D',
        startDate: '2025-01-01',
      });

      const list = await service.listEmployees();
      expect(list.length).toBe(2);
    });
  });

  describe('terminateEmployee', () => {
    it('should terminate an active employee', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'T1',
        givenName: 'Jane',
        familyName: 'Smith',
        startDate: '2025-01-01',
      });

      const terminated = await service.terminateEmployee(emp.id, 'VOLUNTARY', '2025-12-31');
      expect(terminated.isActive).toBe(false);
      expect(terminated.cessationReason).toBe('VOLUNTARY');
    });

    it('should reject termination of unknown employee', async () => {
      await expect(
        service.terminateEmployee('nonexistent', 'VOLUNTARY', '2025-12-31'),
      ).rejects.toThrow('not found');
    });

    it('should reject double termination', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'T2',
        givenName: 'Bob',
        familyName: 'Builder',
        startDate: '2025-01-01',
      });
      await service.terminateEmployee(emp.id, 'VOLUNTARY', '2025-12-31');
      await expect(service.terminateEmployee(emp.id, 'REDUNDANCY', '2025-12-31')).rejects.toThrow(
        'already terminated',
      );
    });
  });

  describe('createPayEvent', () => {
    it('should create a pay event and update YTD', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'P1',
        givenName: 'Jane',
        familyName: 'Pay',
        startDate: '2025-01-01',
      });

      const event = await service.createPayEvent({
        employeeId: emp.id,
        periodStart: '2025-07-01',
        periodEnd: '2025-07-14',
        paymentDate: '2025-07-15',
        grossPayCents: 500000,
        taxWithheldCents: 125000,
        superGuaranteeCents: 57500,
      });

      expect(event.grossPayCents).toBe(500000);
      expect(event.eventType).toBe('PAYROLL');
      expect(event.status).toBe('PENDING');

      // Check YTD was updated
      const updated = prisma._employees.find((e: any) => e.id === emp.id);
      expect(updated.ytdGrossPayCents).toBe(500000);
      expect(updated.ytdTaxWithheldCents).toBe(125000);
      expect(updated.ytdSuperGuaranteeCents).toBe(57500);
    });

    it('should accumulate YTD across multiple pay events', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'P2',
        givenName: 'Bob',
        familyName: 'Multi',
        startDate: '2025-01-01',
      });

      await service.createPayEvent({
        employeeId: emp.id,
        periodStart: '2025-07-01',
        periodEnd: '2025-07-14',
        paymentDate: '2025-07-15',
        grossPayCents: 300000,
        taxWithheldCents: 75000,
      });

      await service.createPayEvent({
        employeeId: emp.id,
        periodStart: '2025-07-15',
        periodEnd: '2025-07-28',
        paymentDate: '2025-07-29',
        grossPayCents: 320000,
        taxWithheldCents: 80000,
      });

      const updated = prisma._employees.find((e: any) => e.id === emp.id);
      expect(updated.ytdGrossPayCents).toBe(620000);
      expect(updated.ytdTaxWithheldCents).toBe(155000);
    });

    it('should reject negative grossPayCents', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'NEG1',
        givenName: 'X',
        familyName: 'Y',
        startDate: '2025-01-01',
      });

      await expect(
        service.createPayEvent({
          employeeId: emp.id,
          periodStart: '2025-07-01',
          periodEnd: '2025-07-14',
          paymentDate: '2025-07-15',
          grossPayCents: -100,
          taxWithheldCents: 0,
        }),
      ).rejects.toThrow('non-negative');
    });

    it('should reject unknown employee', async () => {
      await expect(
        service.createPayEvent({
          employeeId: 'nonexistent',
          periodStart: '2025-07-01',
          periodEnd: '2025-07-14',
          paymentDate: '2025-07-15',
          grossPayCents: 500000,
          taxWithheldCents: 125000,
        }),
      ).rejects.toThrow('not found');
    });

    it('should reject invalid eventType', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'EVT1',
        givenName: 'A',
        familyName: 'B',
        startDate: '2025-01-01',
      });

      await expect(
        service.createPayEvent({
          employeeId: emp.id,
          eventType: 'BONUS' as any,
          periodStart: '2025-07-01',
          periodEnd: '2025-07-14',
          paymentDate: '2025-07-15',
          grossPayCents: 100000,
          taxWithheldCents: 25000,
        }),
      ).rejects.toThrow('Invalid eventType');
    });

    it('should not update YTD for FINALISATION events', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'FIN1',
        givenName: 'Final',
        familyName: 'Iser',
        startDate: '2025-01-01',
      });

      // First pay event
      await service.createPayEvent({
        employeeId: emp.id,
        periodStart: '2025-07-01',
        periodEnd: '2025-07-14',
        paymentDate: '2025-07-15',
        grossPayCents: 500000,
        taxWithheldCents: 125000,
      });

      // FINALISATION event should not add to YTD
      await service.createPayEvent({
        employeeId: emp.id,
        eventType: 'FINALISATION',
        periodStart: '2024-07-01',
        periodEnd: '2025-06-30',
        paymentDate: '2025-07-14',
        grossPayCents: 500000,
        taxWithheldCents: 125000,
      });

      const updated = prisma._employees.find((e: any) => e.id === emp.id);
      // YTD should only reflect the PAYROLL event, not the FINALISATION
      expect(updated.ytdGrossPayCents).toBe(500000);
    });
  });

  describe('getPayEvents', () => {
    it('should list events for an employee', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'L1',
        givenName: 'List',
        familyName: 'Events',
        startDate: '2025-01-01',
      });

      await service.createPayEvent({
        employeeId: emp.id,
        periodStart: '2025-07-01',
        periodEnd: '2025-07-14',
        paymentDate: '2025-07-15',
        grossPayCents: 400000,
        taxWithheldCents: 100000,
      });

      const events = await service.getPayEvents(emp.id);
      expect(events.length).toBe(1);
    });
  });

  describe('getPendingEvents', () => {
    it('should return only PENDING events', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'PEND1',
        givenName: 'Pending',
        familyName: 'Test',
        startDate: '2025-01-01',
      });

      await service.createPayEvent({
        employeeId: emp.id,
        periodStart: '2025-07-01',
        periodEnd: '2025-07-14',
        paymentDate: '2025-07-15',
        grossPayCents: 400000,
        taxWithheldCents: 100000,
      });

      const pending = await service.getPendingEvents();
      expect(pending.length).toBe(1);
      expect(pending[0]!.status).toBe('PENDING');
    });
  });

  describe('getYtdSummary', () => {
    it('should return YTD totals for all active employees', async () => {
      await service.createEmployee({
        employeeNumber: 'Y1',
        givenName: 'YTD',
        familyName: 'One',
        startDate: '2025-01-01',
      });

      const summary = await service.getYtdSummary();
      expect(summary.length).toBe(1);
      expect(summary[0]!.employeeNumber).toBe('Y1');
      expect(summary[0]!.ytdGrossPayCents).toBe(0);
    });
  });

  describe('createFinalisationEvents', () => {
    it('should create FINALISATION events for active employees with YTD', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'F1',
        givenName: 'Final',
        familyName: 'Year',
        startDate: '2025-01-01',
      });

      // Add YTD via pay event
      await service.createPayEvent({
        employeeId: emp.id,
        periodStart: '2025-07-01',
        periodEnd: '2025-07-14',
        paymentDate: '2025-07-15',
        grossPayCents: 1200000,
        taxWithheldCents: 300000,
      });

      const count = await service.createFinalisationEvents('2026-06-30');
      expect(count).toBe(1);

      // Should have 2 events: PAYROLL + FINALISATION
      const events = await service.getPayEvents(emp.id);
      expect(events.length).toBe(2);
    });

    it('should skip employees with zero YTD', async () => {
      await service.createEmployee({
        employeeNumber: 'F2',
        givenName: 'Zero',
        familyName: 'YTD',
        startDate: '2025-01-01',
      });

      const count = await service.createFinalisationEvents('2026-06-30');
      expect(count).toBe(0);
    });
  });

  describe('resetYtdTotals', () => {
    it('should reset all YTD fields to zero', async () => {
      const emp = await service.createEmployee({
        employeeNumber: 'R1',
        givenName: 'Reset',
        familyName: 'Test',
        startDate: '2025-01-01',
      });

      await service.createPayEvent({
        employeeId: emp.id,
        periodStart: '2025-07-01',
        periodEnd: '2025-07-14',
        paymentDate: '2025-07-15',
        grossPayCents: 500000,
        taxWithheldCents: 125000,
      });

      const count = await service.resetYtdTotals();
      expect(count).toBe(1);

      const updated = prisma._employees.find((e: any) => e.id === emp.id);
      expect(updated.ytdGrossPayCents).toBe(0);
      expect(updated.ytdTaxWithheldCents).toBe(0);
    });
  });
});
