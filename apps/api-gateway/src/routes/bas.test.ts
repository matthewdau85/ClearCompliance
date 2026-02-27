import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { basRoutes } from './bas.js';

// BasService mocks
const mockPrepareBas = vi.fn();
const mockLodgeAndPay = vi.fn();
const mockConfirmAtoLodgment = vi.fn();
const mockUpdateBasAdjustments = vi.fn();
const mockListBasReturns = vi.fn();
const mockGetBasReturn = vi.fn();

// BasWorkflowService mocks
const mockGetWorkflowStatus = vi.fn();

// BasLabelConfigService mocks
const mockGetApplicableLabels = vi.fn();
const mockGetOverrideLabels = vi.fn();
const mockGetApplicableCategories = vi.fn();
const mockGetReportingMode = vi.fn();

// RefundVerificationService mocks
const mockRvGetByBasReturnId = vi.fn();
const mockRvCheckSla = vi.fn();
const mockRvGetEvidenceChecklist = vi.fn();
const mockRvCreate = vi.fn();
const mockRvTransition = vi.fn();
const mockRvGetMessagingTemplate = vi.fn();

// InstalmentVariationService mocks
const mockCalculateWithVariation = vi.fn();
const mockValidateVariationReasonableness = vi.fn();

// NoTfnWithholdingService mocks
const mockCalculateWithBreakdown = vi.fn();
const mockScanPeriodForNoTfnEntries = vi.fn();

// PaymentSummaryService mocks
const mockGenerateIndividualNonBusiness = vi.fn();
const mockGenerateAnnualReport = vi.fn();

// GstApportionmentService mocks
const mockCalculateApportionment = vi.fn();
const mockCalculateTurnoverBased = vi.fn();
const mockCalculateBatch = vi.fn();
const mockCalculateAnnualAdjustment = vi.fn();

vi.mock('../services/basService.js', () => ({
  BasService: vi.fn().mockImplementation(() => ({
    prepareBas: mockPrepareBas,
    lodgeAndPay: mockLodgeAndPay,
    confirmAtoLodgment: mockConfirmAtoLodgment,
    updateBasAdjustments: mockUpdateBasAdjustments,
    listBasReturns: mockListBasReturns,
    getBasReturn: mockGetBasReturn,
  })),
}));

vi.mock('../services/basWorkflowService.js', () => ({
  BasWorkflowService: vi.fn().mockImplementation(() => ({
    getWorkflowStatus: mockGetWorkflowStatus,
  })),
}));

vi.mock('../services/basLabelConfigService.js', () => ({
  BasLabelConfigService: vi.fn().mockImplementation(() => ({
    getApplicableLabels: mockGetApplicableLabels,
    getOverrideLabels: mockGetOverrideLabels,
    getApplicableCategories: mockGetApplicableCategories,
    getReportingMode: mockGetReportingMode,
  })),
}));

vi.mock('../services/refundVerificationService.js', () => ({
  RefundVerificationService: vi.fn().mockImplementation(() => ({
    getByBasReturnId: mockRvGetByBasReturnId,
    checkSla: mockRvCheckSla,
    getEvidenceChecklist: mockRvGetEvidenceChecklist,
    create: mockRvCreate,
    transition: mockRvTransition,
    getMessagingTemplate: mockRvGetMessagingTemplate,
  })),
}));

vi.mock('../services/instalmentVariationService.js', () => ({
  InstalmentVariationService: vi.fn().mockImplementation(() => ({
    calculateWithVariation: mockCalculateWithVariation,
    validateVariationReasonableness: mockValidateVariationReasonableness,
  })),
  VARIATION_REASON_CODES: ['BUSINESS_DOWNTURN', 'CAPITAL_EXPENDITURE', 'OTHER'],
}));

vi.mock('../services/noTfnWithholdingService.js', () => ({
  NoTfnWithholdingService: vi.fn().mockImplementation((...args: unknown[]) => ({
    calculateWithBreakdown: mockCalculateWithBreakdown,
    scanPeriodForNoTfnEntries: mockScanPeriodForNoTfnEntries,
  })),
}));

vi.mock('../services/paymentSummaryService.js', () => ({
  PaymentSummaryService: vi.fn().mockImplementation(() => ({
    generateIndividualNonBusiness: mockGenerateIndividualNonBusiness,
    generateAnnualReport: mockGenerateAnnualReport,
  })),
}));

vi.mock('../services/gstApportionmentService.js', () => ({
  GstApportionmentService: vi.fn().mockImplementation(() => ({
    calculateApportionment: mockCalculateApportionment,
    calculateTurnoverBased: mockCalculateTurnoverBased,
    calculateBatch: mockCalculateBatch,
    calculateAnnualAdjustment: mockCalculateAnnualAdjustment,
  })),
}));

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(() => ({
    emitAuditEvent: vi.fn().mockResolvedValue(undefined),
  })),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: {
      organisationId: string;
      userId: string;
      role: string;
    };
  }
}

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';

function createPrismaMock() {
  return {
    basReturn: {
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        gstRegistered: true,
        paygwRegistered: true,
        isEmployer: true,
        fbtLiable: false,
        paygiLiable: false,
        fuelTaxCredits: false,
        wetLiable: false,
        lctLiable: false,
        simplerBas: false,
        name: 'Test Org',
        abn: '12345678901',
      }),
    },
  };
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: ORG_ID,
      userId: USER_ID,
      role,
    };
  });
  app.register(basRoutes);
  return app;
}

describe('BAS Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  // =========================================================================
  // POST /bas/prepare
  // =========================================================================

  describe('POST /bas/prepare', () => {
    it('prepares a BAS return', async () => {
      const basReturn = { id: 'bas-1', status: 'DRAFT', totalPayableCents: 50000 };
      mockPrepareBas.mockResolvedValue(basReturn);

      const res = await app.inject({
        method: 'POST',
        url: '/bas/prepare',
        payload: { periodId: 'period-1' },
      });
      expect(res.statusCode).toBe(201);
      expect(JSON.parse(res.body).basReturn.id).toBe('bas-1');
    });

    it('returns 409 when BAS already prepared for period', async () => {
      mockPrepareBas.mockRejectedValue({ code: 'P2002' });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/prepare',
        payload: { periodId: 'period-1' },
      });
      expect(res.statusCode).toBe(409);
      expect(JSON.parse(res.body).error).toBe('Conflict');
    });
  });

  // =========================================================================
  // POST /bas/:id/lodge
  // =========================================================================

  describe('POST /bas/:id/lodge', () => {
    it('lodges a BAS return', async () => {
      const basReturn = { id: 'bas-1', status: 'LODGED' };
      mockLodgeAndPay.mockResolvedValue(basReturn);

      const res = await app.inject({
        method: 'POST',
        url: '/bas/bas-1/lodge',
        payload: { autoPayOnLodge: true },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).basReturn.status).toBe('LODGED');
    });
  });

  // =========================================================================
  // POST /bas/:id/confirm-ato
  // =========================================================================

  describe('POST /bas/:id/confirm-ato', () => {
    it('confirms ATO lodgment with reference number', async () => {
      const basReturn = { id: 'bas-1', atoReferenceNumber: 'ATO-REF-123' };
      mockConfirmAtoLodgment.mockResolvedValue(basReturn);

      const res = await app.inject({
        method: 'POST',
        url: '/bas/bas-1/confirm-ato',
        payload: { atoReferenceNumber: 'ATO-REF-123' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).basReturn.atoReferenceNumber).toBe('ATO-REF-123');
    });
  });

  // =========================================================================
  // PATCH /bas/:id/adjustments
  // =========================================================================

  describe('PATCH /bas/:id/adjustments', () => {
    it('updates BAS manual adjustments', async () => {
      const basReturn = { id: 'bas-1', status: 'DRAFT' };
      mockUpdateBasAdjustments.mockResolvedValue(basReturn);

      const res = await app.inject({
        method: 'PATCH',
        url: '/bas/bas-1/adjustments',
        payload: { g10Cents: 5000 },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).basReturn.id).toBe('bas-1');
    });
  });

  // =========================================================================
  // GET /bas
  // =========================================================================

  describe('GET /bas', () => {
    it('returns list of BAS returns', async () => {
      const basReturns = [
        { id: 'bas-1', status: 'DRAFT' },
        { id: 'bas-2', status: 'LODGED' },
      ];
      mockListBasReturns.mockResolvedValue(basReturns);

      const res = await app.inject({ method: 'GET', url: '/bas' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).basReturns).toHaveLength(2);
    });

    it('filters by periodId', async () => {
      mockListBasReturns.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/bas?periodId=period-1' });
      expect(mockListBasReturns).toHaveBeenCalledWith(ORG_ID, 'period-1');
    });

    it('returns empty list when no BAS returns', async () => {
      mockListBasReturns.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/bas' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).basReturns).toEqual([]);
    });
  });

  // =========================================================================
  // GET /bas/:id
  // =========================================================================

  describe('GET /bas/:id', () => {
    it('returns BAS return detail', async () => {
      const basReturn = { id: 'bas-1', status: 'DRAFT', w1Cents: 100000, w2Cents: 50000 };
      mockGetBasReturn.mockResolvedValue(basReturn);

      const res = await app.inject({ method: 'GET', url: '/bas/bas-1' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).basReturn.id).toBe('bas-1');
    });
  });

  // =========================================================================
  // DELETE /bas/:id
  // =========================================================================

  describe('DELETE /bas/:id', () => {
    it('deletes a DRAFT BAS return', async () => {
      prismaMock.basReturn.deleteMany.mockResolvedValue({ count: 1 });

      const res = await app.inject({ method: 'DELETE', url: '/bas/bas-1' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).success).toBe(true);
    });

    it('returns 404 when BAS return not found', async () => {
      prismaMock.basReturn.deleteMany.mockResolvedValue({ count: 0 });
      prismaMock.basReturn.findFirst.mockResolvedValue(null);

      const res = await app.inject({ method: 'DELETE', url: '/bas/nonexistent' });
      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).error).toBe('Not Found');
    });

    it('returns 400 when BAS return is not DRAFT', async () => {
      prismaMock.basReturn.deleteMany.mockResolvedValue({ count: 0 });
      prismaMock.basReturn.findFirst.mockResolvedValue({ status: 'LODGED' });

      const res = await app.inject({ method: 'DELETE', url: '/bas/bas-1' });
      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).message).toContain('LODGED');
    });
  });

  // =========================================================================
  // GET /bas/:id/refund-verification
  // =========================================================================

  describe('GET /bas/:id/refund-verification', () => {
    it('returns refund verification with SLA and checklist', async () => {
      const verification = {
        id: 'rv-1',
        createdAt: new Date(),
        expectedAmountCents: -5000,
      };
      mockRvGetByBasReturnId.mockResolvedValue(verification);
      mockRvCheckSla.mockReturnValue({ daysElapsed: 10, breached: false });
      mockRvGetEvidenceChecklist.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/bas/bas-1/refund-verification' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.verification).toBeDefined();
      expect(body.sla).toBeDefined();
      expect(body.checklist).toBeDefined();
    });

    it('returns 404 when no refund verification exists', async () => {
      mockRvGetByBasReturnId.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/bas/bas-1/refund-verification' });
      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // POST /bas/:id/refund-verification
  // =========================================================================

  describe('POST /bas/:id/refund-verification', () => {
    it('creates refund verification for negative total BAS', async () => {
      prismaMock.basReturn.findFirst.mockResolvedValue({
        id: 'bas-1',
        totalPayableCents: -5000,
        status: 'LODGED',
      });
      mockRvGetByBasReturnId.mockResolvedValue(null);
      mockRvCreate.mockResolvedValue({ id: 'rv-1', expectedAmountCents: -5000 });

      const res = await app.inject({ method: 'POST', url: '/bas/bas-1/refund-verification' });
      expect(res.statusCode).toBe(201);
    });

    it('returns 404 when BAS return not found', async () => {
      prismaMock.basReturn.findFirst.mockResolvedValue(null);

      const res = await app.inject({ method: 'POST', url: '/bas/nonexistent/refund-verification' });
      expect(res.statusCode).toBe(404);
    });

    it('returns 400 when total is positive', async () => {
      prismaMock.basReturn.findFirst.mockResolvedValue({
        id: 'bas-1',
        totalPayableCents: 5000,
        status: 'LODGED',
      });

      const res = await app.inject({ method: 'POST', url: '/bas/bas-1/refund-verification' });
      expect(res.statusCode).toBe(400);
    });

    it('returns 409 when refund verification already exists', async () => {
      prismaMock.basReturn.findFirst.mockResolvedValue({
        id: 'bas-1',
        totalPayableCents: -5000,
        status: 'LODGED',
      });
      mockRvGetByBasReturnId.mockResolvedValue({ id: 'rv-existing' });

      const res = await app.inject({ method: 'POST', url: '/bas/bas-1/refund-verification' });
      expect(res.statusCode).toBe(409);
    });
  });

  // =========================================================================
  // POST /bas/prepare-bulk
  // =========================================================================

  describe('POST /bas/prepare-bulk', () => {
    it('prepares multiple BAS returns', async () => {
      mockPrepareBas.mockResolvedValue({ id: 'bas-1', status: 'DRAFT' });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/prepare-bulk',
        payload: { periodIds: ['period-1', 'period-2'] },
      });
      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.summary.total).toBe(2);
      expect(body.summary.succeeded).toBe(2);
    });

    it('returns partial success on mixed results', async () => {
      mockPrepareBas
        .mockResolvedValueOnce({ id: 'bas-1', status: 'DRAFT' })
        .mockRejectedValueOnce({ code: 'P2002' });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/prepare-bulk',
        payload: { periodIds: ['period-1', 'period-2'] },
      });
      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.summary.succeeded).toBe(1);
      expect(body.summary.failed).toBe(1);
    });

    it('returns 400 when all fail', async () => {
      mockPrepareBas.mockRejectedValue(new Error('Period not found'));

      const res = await app.inject({
        method: 'POST',
        url: '/bas/prepare-bulk',
        payload: { periodIds: ['bad-1'] },
      });
      expect(res.statusCode).toBe(400);
    });
  });

  // =========================================================================
  // POST /bas/instalment/calculate
  // =========================================================================

  describe('POST /bas/instalment/calculate', () => {
    it('calculates PAYG instalment', async () => {
      mockCalculateWithVariation.mockReturnValue({
        t5InstalmentCents: 25000,
        method: 'STANDARD',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/instalment/calculate',
        payload: {
          t1InstalmentIncomeCents: 500000,
          t2RateBasisPoints: 500,
        },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).instalment).toBeDefined();
    });
  });

  // =========================================================================
  // POST /bas/instalment/validate-variation
  // =========================================================================

  describe('POST /bas/instalment/validate-variation', () => {
    it('validates instalment variation', async () => {
      mockValidateVariationReasonableness.mockReturnValue({
        isReasonable: true,
        gicRisk: 'LOW',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/instalment/validate-variation',
        payload: {
          variedAmountCents: 20000,
          estimatedActualTaxCents: 25000,
        },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).validation).toBeDefined();
    });
  });

  // =========================================================================
  // POST /bas/no-tfn/calculate
  // =========================================================================

  describe('POST /bas/no-tfn/calculate', () => {
    it('calculates no-TFN withholding', async () => {
      mockCalculateWithBreakdown.mockReturnValue({
        grossCents: 100000,
        withholdingCents: 47000,
        netCents: 53000,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/no-tfn/calculate',
        payload: { grossPaymentCents: 100000 },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).withholding).toBeDefined();
    });
  });

  // =========================================================================
  // GET /bas/:id/no-tfn-summary
  // =========================================================================

  describe('GET /bas/:id/no-tfn-summary', () => {
    it('returns no-TFN summary for BAS period', async () => {
      prismaMock.basReturn.findFirst.mockResolvedValue({ periodId: 'period-1' });
      mockScanPeriodForNoTfnEntries.mockResolvedValue({
        totalEntries: 3,
        totalWithheldCents: 141000,
      });

      const res = await app.inject({ method: 'GET', url: '/bas/bas-1/no-tfn-summary' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).summary).toBeDefined();
    });

    it('returns 404 when BAS return not found', async () => {
      prismaMock.basReturn.findFirst.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/bas/nonexistent/no-tfn-summary' });
      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // POST /bas/payment-summaries/generate
  // =========================================================================

  describe('POST /bas/payment-summaries/generate', () => {
    it('generates payment summaries for financial year', async () => {
      const summaries = [{ payeeName: 'John Doe', grossCents: 80000 }];
      mockGenerateIndividualNonBusiness.mockResolvedValue(summaries);

      const res = await app.inject({
        method: 'POST',
        url: '/bas/payment-summaries/generate',
        payload: { financialYear: '2025-26' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.summaries).toHaveLength(1);
      expect(body.count).toBe(1);
    });
  });

  // =========================================================================
  // POST /bas/payment-summaries/annual-report
  // =========================================================================

  describe('POST /bas/payment-summaries/annual-report', () => {
    it('generates annual payment summary report', async () => {
      const report = { totalEmployees: 10, totalGrossCents: 800000 };
      mockGenerateAnnualReport.mockResolvedValue(report);

      const res = await app.inject({
        method: 'POST',
        url: '/bas/payment-summaries/annual-report',
        payload: { financialYear: '2025-26' },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).report.totalEmployees).toBe(10);
    });
  });

  // =========================================================================
  // POST /bas/gst-apportionment/calculate
  // =========================================================================

  describe('POST /bas/gst-apportionment/calculate', () => {
    it('calculates direct attribution GST apportionment', async () => {
      mockCalculateApportionment.mockReturnValue({
        creditableCents: 7000,
        nonCreditableCents: 3000,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/gst-apportionment/calculate',
        payload: {
          totalGstCents: 10000,
          taxableUsePercent: 70,
        },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).apportionment).toBeDefined();
    });

    it('calculates turnover-based GST apportionment', async () => {
      mockCalculateTurnoverBased.mockReturnValue({
        creditableCents: 6000,
        nonCreditableCents: 4000,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/gst-apportionment/calculate',
        payload: {
          method: 'TURNOVER_BASED',
          totalGstCents: 10000,
          taxableSuppliesCents: 60000,
          totalSuppliesCents: 100000,
        },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).apportionment).toBeDefined();
    });

    it('returns 400 for TURNOVER_BASED without required fields', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/bas/gst-apportionment/calculate',
        payload: {
          method: 'TURNOVER_BASED',
          totalGstCents: 10000,
        },
      });
      expect(res.statusCode).toBe(400);
    });

    it('returns 400 for DIRECT_ATTRIBUTION without taxableUsePercent', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/bas/gst-apportionment/calculate',
        payload: { totalGstCents: 10000 },
      });
      expect(res.statusCode).toBe(400);
    });
  });

  // =========================================================================
  // POST /bas/gst-apportionment/batch
  // =========================================================================

  describe('POST /bas/gst-apportionment/batch', () => {
    it('batch-calculates GST apportionment', async () => {
      mockCalculateBatch.mockReturnValue({
        items: [{ acquisitionId: 'acq-1', creditableCents: 7000 }],
        totalCreditableCents: 7000,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/gst-apportionment/batch',
        payload: {
          items: [{ acquisitionId: 'acq-1', totalGstCents: 10000, taxableUsePercent: 70 }],
        },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).batch).toBeDefined();
    });
  });

  // =========================================================================
  // POST /bas/gst-apportionment/annual-adjustment
  // =========================================================================

  describe('POST /bas/gst-apportionment/annual-adjustment', () => {
    it('calculates Div 129 annual adjustment', async () => {
      mockCalculateAnnualAdjustment.mockReturnValue({
        adjustmentCents: 500,
        direction: 'INCREASING',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/bas/gst-apportionment/annual-adjustment',
        payload: {
          originalGstCents: 10000,
          originalCreditablePercent: 70,
          currentCreditablePercent: 75,
          adjustmentPeriodNumber: 2,
          totalAdjustmentPeriods: 5,
        },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).adjustment).toBeDefined();
    });
  });

  // =========================================================================
  // GET /bas/workflow-status
  // =========================================================================

  describe('GET /bas/workflow-status', () => {
    it('returns aggregated workflow status', async () => {
      mockGetWorkflowStatus.mockResolvedValue({
        integrations: 2,
        currentPeriod: { id: 'period-1' },
      });

      const res = await app.inject({ method: 'GET', url: '/bas/workflow-status' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).workflowStatus).toBeDefined();
    });

    it('passes periodId query parameter', async () => {
      mockGetWorkflowStatus.mockResolvedValue({});

      await app.inject({ method: 'GET', url: '/bas/workflow-status?periodId=period-1' });
      expect(mockGetWorkflowStatus).toHaveBeenCalledWith(ORG_ID, 'period-1');
    });
  });

  // =========================================================================
  // GET /bas/labels
  // =========================================================================

  describe('GET /bas/labels', () => {
    it('returns applicable BAS labels', async () => {
      mockGetApplicableLabels.mockReturnValue([{ id: 'W1', description: 'Total salaries' }]);
      mockGetOverrideLabels.mockReturnValue([]);
      mockGetApplicableCategories.mockReturnValue(['PAYGW', 'GST']);
      mockGetReportingMode.mockReturnValue('FULL');

      const res = await app.inject({ method: 'GET', url: '/bas/labels' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.reportingMode).toBe('FULL');
      expect(body.labels).toBeDefined();
      expect(body.applicableCategories).toContain('PAYGW');
    });
  });

  // =========================================================================
  // Auth requirements
  // =========================================================================

  describe('Auth requirements', () => {
    it('MEMBER can read BAS (BAS_READ)', async () => {
      mockListBasReturns.mockResolvedValue([]);
      const memberApp = createApp(createPrismaMock(), 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/bas' });
      expect(res.statusCode).toBe(200);
    });

    it('REGULATOR_READONLY cannot prepare BAS', async () => {
      const regApp = createApp(createPrismaMock(), 'REGULATOR_READONLY');
      await regApp.ready();

      const res = await regApp.inject({
        method: 'POST',
        url: '/bas/prepare',
        payload: { periodId: 'period-1' },
      });
      expect(res.statusCode).toBe(403);
    });
  });
});
