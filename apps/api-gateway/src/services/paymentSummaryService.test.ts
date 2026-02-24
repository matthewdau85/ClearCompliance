import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PaymentSummaryService } from './paymentSummaryService.js';

const mockPrisma = {
  ledgerEntry: {
    findMany: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
    findFirst: vi.fn().mockResolvedValue(null),
  },
  $executeRaw: vi.fn().mockResolvedValue(0),
} as any;
mockPrisma.$transaction = vi.fn().mockImplementation(async (cb: any) => cb(mockPrisma));

describe('PaymentSummaryService', () => {
  let service: PaymentSummaryService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PaymentSummaryService(mockPrisma);
  });

  describe('generate', () => {
    it('should aggregate entries into employee summaries', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([
        {
          id: 'e1',
          entryType: 'PAYROLL_GROSS',
          amountCents: 500000,
          description: 'Payroll: Jane Smith',
          postedAt: new Date(),
        },
        {
          id: 'e2',
          entryType: 'PAYGW_WITHHELD',
          amountCents: 100000,
          description: 'PAYGW for Employee: Jane Smith',
          postedAt: new Date(),
        },
        {
          id: 'e3',
          entryType: 'SUPER_CONTRIBUTED',
          amountCents: 55000,
          description: 'Super for Employee: Jane Smith',
          postedAt: new Date(),
        },
      ]);

      const result = await service.generate({
        organisationId: 'org-1',
        financialYear: '2025-26',
        periodIds: ['period-1', 'period-2'],
        actorUserId: 'user-1',
      });

      expect(result.financialYear).toBe('2025-26');
      expect(result.totalEmployees).toBe(1);
      expect(result.summaries[0].grossPaymentsCents).toBe(500000);
      expect(result.summaries[0].taxWithheldCents).toBe(100000);
      expect(result.summaries[0].totalReportableEmployerSuperCents).toBe(55000);
      expect(result.isFinalised).toBe(false);
    });

    it('should handle multiple employees', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([
        {
          id: 'e1',
          entryType: 'PAYROLL_GROSS',
          amountCents: 500000,
          description: 'Payroll: Jane Smith',
          postedAt: new Date(),
        },
        {
          id: 'e2',
          entryType: 'PAYROLL_GROSS',
          amountCents: 400000,
          description: 'Payroll: Bob Jones',
          postedAt: new Date(),
        },
        {
          id: 'e3',
          entryType: 'PAYGW_WITHHELD',
          amountCents: 100000,
          description: 'PAYGW for Employee: Jane Smith',
          postedAt: new Date(),
        },
        {
          id: 'e4',
          entryType: 'PAYGW_WITHHELD',
          amountCents: 80000,
          description: 'PAYGW for Employee: Bob Jones',
          postedAt: new Date(),
        },
      ]);

      const result = await service.generate({
        organisationId: 'org-1',
        financialYear: '2025-26',
        periodIds: ['p1'],
        actorUserId: 'user-1',
      });

      expect(result.totalEmployees).toBe(2);
      expect(result.totalGrossPaymentsCents).toBe(900000);
      expect(result.totalTaxWithheldCents).toBe(180000);
    });

    it('should return empty summaries when no entries', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([]);

      const result = await service.generate({
        organisationId: 'org-1',
        financialYear: '2025-26',
        periodIds: ['p1'],
        actorUserId: 'user-1',
      });

      expect(result.totalEmployees).toBe(0);
      expect(result.summaries).toHaveLength(0);
    });

    it('should emit audit event on generation', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([]);
      mockPrisma.auditLog.create.mockResolvedValue({});

      await service.generate({
        organisationId: 'org-1',
        financialYear: '2025-26',
        periodIds: ['p1'],
        actorUserId: 'user-1',
        requestId: 'req-1',
      });

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          entityType: 'PaymentSummary',
          action: 'CREATE',
          metadata: expect.objectContaining({ financialYear: '2025-26' }),
        }),
      });
    });
  });

  describe('prepareFinalisation', () => {
    it('should create STP FINALISATION payload', async () => {
      const summaries = [
        {
          employeeId: 'emp-1',
          employeeName: 'Jane Smith',
          tfn: '123456789',
          financialYear: '2025-26',
          periodStart: new Date('2025-07-01'),
          periodEnd: new Date('2026-06-30'),
          grossPaymentsCents: 500000,
          allowancesCents: 0,
          lumpSumPaymentsCents: 0,
          employmentTerminationCents: 0,
          taxWithheldCents: 100000,
          totalReportableEmployerSuperCents: 55000,
          workplaceGivingCents: 0,
          unionFeesCents: 0,
          reportableFbtCents: 0,
          reportableFbtExemptCents: 0,
          totalGrossIncomeCents: 500000,
          totalDeductionsCents: 155000,
          netPaymentCents: 400000,
          isFinalised: false,
        },
      ];

      const result = await service.prepareFinalisation('org-1', '2025-26', summaries, 'user-1');

      expect(result.eventType).toBe('FINALISATION');
      expect(result.financialYear).toBe('2025-26');
      expect(result.employeeCount).toBe(1);
      expect(result.employees[0].isFinalised).toBe(true);
      expect(result.submissionStatus).toBe('PREPARED');
    });
  });
});
