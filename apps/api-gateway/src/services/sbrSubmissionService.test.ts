// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import { SbrSubmissionService } from './sbrSubmissionService.js';
import { SbrXmlService } from './sbrXmlService.js';

const mockPrisma = {
  basReturn: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  sbrSubmission: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
  },
  organisation: {
    findUnique: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
    findFirst: vi.fn().mockResolvedValue(null),
  },
  $executeRaw: vi.fn().mockResolvedValue(0),
} as any;
mockPrisma.$transaction = vi.fn().mockImplementation(async (cb: any) => cb(mockPrisma));

/**
 * ATO-calculator-verifiable BAS scenario (quarterly, Oct–Dec 2025).
 *
 * Re-enter these figures in the ATO's BAS calculator to verify them
 * independently of this codebase:
 * - G1 total sales (GST-inclusive): $110,000.00; G2/G3: $0
 *   → 1A = G1 / 11 = $10,000.00
 * - G10 capital purchases: $11,000.00; G11 non-capital: $22,000.00
 *   → 1B = (G10 + G11) / 11 = $3,000.00
 * - GST payable (1A − 1B): $7,000.00
 * - W1 wages: $50,000.00; W2 withheld: $12,500.00; W4: $12,500.00
 * - T1 instalment income: $200,000.00 at 8.00% → T4 = $16,000.00;
 *   no variation (T7 = 0) → T9 = $16,000.00; 8A = T9 = $16,000.00
 * - Label 9 total payable: $7,000 + $12,500 + $16,000 = $35,500.00
 * All values below are cents, using the REAL Prisma column names on
 * BasReturn (see buildBasPayload — a previous version read lookalike
 * names that do not exist and silently transmitted zeros).
 */
function makeAtoScenarioBasReturn() {
  return {
    id: 'bas-ato-1',
    g1TotalSalesCents: 11000000,
    g2ExportSalesCents: 0,
    g3OtherGSTFreeCents: 0,
    g10CapitalPurchasesCents: 1100000,
    g11NonCapitalPurchasesCents: 2200000,
    label1AGSTOnSalesCents: 1000000,
    label1BGSTPurchasesCents: 300000,
    gstPayableCents: 700000,
    w1TotalSalaryWagesCents: 5000000,
    w2AmountWithheldCents: 1250000,
    w3AbnWithholdingCents: 0,
    w4TotalPAYGWCents: 1250000,
    w5VoluntaryAgreementCents: 0,
    t1InstalmentIncomeCents: 20000000,
    t2InstalmentRateBasisPts: 800,
    t4EstimatedTaxCents: 1600000,
    t7VariedAmountCents: 0,
    t9InstalmentAmountCents: 1600000,
    f1AtoInstalmentCents: 0,
    f2EstimatedTotalFBTCents: 0,
    f3VariedAmountCents: 0,
    label7DFuelTaxCreditCents: 0,
    label5AInstalmentCreditCents: 0,
    label5BVariationCreditCents: 0,
    label6ADeferredInstalmentCents: 0,
    label6BDeferredCreditCents: 0,
    totalPayableCents: 3550000,
    period: {
      startDate: new Date('2025-10-01'),
      endDate: new Date('2025-12-31'),
      type: 'QUARTERLY',
    },
    organisation: {
      dspSoftwareId: 'DSP-TEST-001',
      abn: '51 824 753 556',
    },
  };
}

/** A complete, valid BAS_LODGMENT JSON payload (for processSubmission mocks). */
function makeBasPayload() {
  return {
    messageType: 'BAS_LODGMENT',
    header: {
      dspSoftwareId: 'DSP-TEST-001',
      abn: '51 824 753 556',
      periodStart: '2025-10-01',
      periodEnd: '2025-12-31',
      periodType: 'QUARTERLY',
      lodgmentDate: '2026-01-28',
    },
    gst: {
      g1TotalSalesCents: 11000000,
      g2ExportSalesCents: 0,
      g3OtherGSTFreeCents: 0,
      g10CapitalPurchasesCents: 1100000,
      g11NonCapitalPurchasesCents: 2200000,
      label1AGSTOnSalesCents: 1000000,
      label1BGSTPurchasesCents: 300000,
    },
    paygw: {
      w1TotalSalaryWagesCents: 5000000,
      w2AmountWithheldCents: 1250000,
      w3OtherAmountsCents: 0,
      w4TotalPAYGWCents: 1250000,
      w5PAYGWPrepaidCents: 0,
    },
    paygi: {
      t1InstalmentIncomeCents: 20000000,
      t2InstalmentRateBasisPts: 800,
      t4CalculatedAmountCents: 1600000,
      t7VariedAmountCents: 0,
      t9EffectiveAmountCents: 1600000,
    },
    fbt: {
      f1AtoNotifiedCents: 0,
      f2EstimatedTotalCents: 0,
      f3VariedAmountCents: 0,
    },
    ftc: {
      label7DFuelTaxCreditCents: 0,
    },
    calculated: {
      label5AInstalmentCreditCents: 0,
      label5BInstalmentDebitCents: 0,
      label6AInstalmentCreditCents: 0,
      label6BInstalmentDebitCents: 0,
      label8APAYGInstalmentCents: 1600000,
      label9TotalPayableCents: 3550000,
    },
  };
}

describe('SbrSubmissionService', () => {
  let service: SbrSubmissionService;
  const savedSimulationMode = process.env.SIMULATION_MODE;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new SbrSubmissionService(mockPrisma);
  });

  afterEach(() => {
    // Tests that flip SIMULATION_MODE off must not leak into other tests:
    // unset (fail-closed default) is the suite's normal posture.
    if (savedSimulationMode === undefined) delete process.env.SIMULATION_MODE;
    else process.env.SIMULATION_MODE = savedSimulationMode;
  });

  describe('buildBasPayload', () => {
    it('should build SBR BAS payload from BasReturn record', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue({
        id: 'bas-1',
        g1TotalSalesCents: 100000,
        g2ExportSalesCents: 5000,
        g3OtherGSTFreeCents: 3000,
        g10CapitalPurchasesCents: 20000,
        g11NonCapitalPurchasesCents: 15000,
        label1AGSTOnSalesCents: 10000,
        label1BGSTPurchasesCents: 3500,
        w1TotalSalaryWagesCents: 250000,
        w2AmountWithheldCents: 75000,
        w3AbnWithholdingCents: 0,
        w4TotalPAYGWCents: 75000,
        w5VoluntaryAgreementCents: 0,
        t1InstalmentIncomeCents: 0,
        t2InstalmentRateBasisPts: 0,
        t4EstimatedTaxCents: 0,
        t7VariedAmountCents: 0,
        t9InstalmentAmountCents: 0,
        f1AtoInstalmentCents: 0,
        f2EstimatedTotalFBTCents: 0,
        f3VariedAmountCents: 0,
        label7DFuelTaxCreditCents: 0,
        label5AInstalmentCreditCents: 0,
        label5BVariationCreditCents: 0,
        label6ADeferredInstalmentCents: 0,
        label6BDeferredCreditCents: 0,
        totalPayableCents: 81500,
        period: {
          startDate: new Date('2025-10-01'),
          endDate: new Date('2025-12-31'),
          type: 'QUARTERLY',
        },
        organisation: {
          dspSoftwareId: 'DSP-12345',
          abn: '12 345 678 901',
        },
      });

      const payload = await service.buildBasPayload('org-1', 'bas-1');

      expect(payload.messageType).toBe('BAS_LODGMENT');
      expect(payload.header.dspSoftwareId).toBe('DSP-12345');
      expect(payload.header.abn).toBe('12 345 678 901');
      // Every label is asserted: the old mapping read non-existent column
      // names and silently produced 0 for most of these.
      expect(payload.gst.g1TotalSalesCents).toBe(100000);
      expect(payload.gst.g2ExportSalesCents).toBe(5000);
      expect(payload.gst.g3OtherGSTFreeCents).toBe(3000);
      expect(payload.gst.g10CapitalPurchasesCents).toBe(20000);
      expect(payload.gst.g11NonCapitalPurchasesCents).toBe(15000);
      expect(payload.gst.label1AGSTOnSalesCents).toBe(10000);
      expect(payload.gst.label1BGSTPurchasesCents).toBe(3500);
      expect(payload.paygw.w1TotalSalaryWagesCents).toBe(250000);
      expect(payload.paygw.w2AmountWithheldCents).toBe(75000);
      expect(payload.paygw.w4TotalPAYGWCents).toBe(75000);
      expect(payload.calculated.label9TotalPayableCents).toBe(81500);
    });

    it('should fall back to PENDING_REGISTRATION when no DSP software ID is stored', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue({
        ...makeAtoScenarioBasReturn(),
        organisation: { dspSoftwareId: null, abn: '51 824 753 556' },
      });

      const payload = await service.buildBasPayload('org-1', 'bas-ato-1');
      expect(payload.header.dspSoftwareId).toBe('PENDING_REGISTRATION');
    });

    it('should throw when BAS return not found', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue(null);

      await expect(service.buildBasPayload('org-1', 'bas-999')).rejects.toThrow(
        'BAS return not found',
      );
    });

    it('ATO-calculator scenario: every payload label matches the BAS return', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue(makeAtoScenarioBasReturn());

      const payload = await service.buildBasPayload('org-1', 'bas-ato-1');

      expect(payload.gst.g1TotalSalesCents).toBe(11000000);
      expect(payload.gst.label1AGSTOnSalesCents).toBe(1000000); // G1 / 11
      expect(payload.gst.label1BGSTPurchasesCents).toBe(300000); // (G10+G11) / 11
      expect(payload.paygw.w1TotalSalaryWagesCents).toBe(5000000);
      expect(payload.paygw.w2AmountWithheldCents).toBe(1250000);
      expect(payload.paygw.w4TotalPAYGWCents).toBe(1250000);
      expect(payload.paygi.t1InstalmentIncomeCents).toBe(20000000);
      expect(payload.paygi.t2InstalmentRateBasisPts).toBe(800);
      expect(payload.paygi.t4CalculatedAmountCents).toBe(1600000);
      expect(payload.paygi.t9EffectiveAmountCents).toBe(1600000);
      expect(payload.calculated.label8APAYGInstalmentCents).toBe(1600000); // 8A = T9
      expect(payload.calculated.label9TotalPayableCents).toBe(3550000);
    });

    it('ATO-calculator scenario: payload serialises to XML with the same figures', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue(makeAtoScenarioBasReturn());
      const payload = await service.buildBasPayload('org-1', 'bas-ato-1');

      const xml = new SbrXmlService().buildBasXml(payload as any);
      expect(new SbrXmlService().isWellFormed(xml)).toBe(true);
      expect(xml).toContain('<bas:G1_TotalSales>110000.00</bas:G1_TotalSales>');
      expect(xml).toContain('<bas:Label1A_GSTOnSales>10000.00</bas:Label1A_GSTOnSales>');
      expect(xml).toContain('<bas:Label1B_GSTPurchases>3000.00</bas:Label1B_GSTPurchases>');
      expect(xml).toContain('<bas:W1_TotalSalaryWages>50000.00</bas:W1_TotalSalaryWages>');
      expect(xml).toContain('<bas:W2_AmountWithheld>12500.00</bas:W2_AmountWithheld>');
      expect(xml).toContain('<bas:W4_TotalPAYGW>12500.00</bas:W4_TotalPAYGW>');
      expect(xml).toContain('<bas:T4_CalculatedAmount>16000.00</bas:T4_CalculatedAmount>');
      expect(xml).toContain('<bas:T9_EffectiveAmount>16000.00</bas:T9_EffectiveAmount>');
      expect(xml).toContain('<bas:Label8A_PAYGInstalment>16000.00</bas:Label8A_PAYGInstalment>');
      expect(xml).toContain('<bas:Label9_TotalPayable>35500.00</bas:Label9_TotalPayable>');
    });
  });

  describe('buildStpPayload', () => {
    it('should build STP FINALISATION payload', () => {
      const payload = service.buildStpPayload('DSP-12345', '12345678901', {
        eventType: 'STP_FINALISATION',
        payPeriodStart: '2025-07-01',
        payPeriodEnd: '2026-06-30',
        paymentDate: '2026-07-14',
        employees: [
          {
            tfn: '123456789',
            firstName: 'Jane',
            surname: 'Smith',
            grossCents: 8000000,
            paygwWithheldCents: 2400000,
            superCents: 880000,
            ytdGrossCents: 8000000,
            ytdPaygwCents: 2400000,
            ytdSuperCents: 880000,
            isFinalised: true,
          },
        ],
      });

      expect(payload.messageType).toBe('STP_FINALISATION');
      expect(payload.header.dspSoftwareId).toBe('DSP-12345');
      expect(payload.employees).toHaveLength(1);
      expect(payload.employees[0].isFinalised).toBe(true);
    });

    it('should carry residency status and PAYGW scale per employee', () => {
      const payload = service.buildStpPayload('DSP-12345', '12345678901', {
        eventType: 'STP_PAYROLL',
        payPeriodStart: '2025-08-01',
        payPeriodEnd: '2025-08-07',
        paymentDate: '2025-08-07',
        employees: [
          {
            tfn: '123456789',
            firstName: 'Jane',
            surname: 'Smith',
            grossCents: 100000,
            paygwWithheldCents: 30000,
            superCents: 11000,
            ytdGrossCents: 100000,
            ytdPaygwCents: 30000,
            ytdSuperCents: 11000,
            residencyStatus: 'FOREIGN_RESIDENT',
            scaleId: 'SCALE3',
          },
          {
            tfn: '987654321',
            firstName: 'Jack',
            surname: 'Backpacker',
            grossCents: 100000,
            paygwWithheldCents: 15000,
            superCents: 11000,
            ytdGrossCents: 100000,
            ytdPaygwCents: 15000,
            ytdSuperCents: 11000,
            residencyStatus: 'WORKING_HOLIDAY',
            scaleId: 'SCALE_WHM',
          },
        ],
      });

      expect(payload.employees[0].residencyStatus).toBe('FOREIGN_RESIDENT');
      expect(payload.employees[0].scaleId).toBe('SCALE3');
      expect(payload.employees[1].residencyStatus).toBe('WORKING_HOLIDAY');
      expect(payload.employees[1].scaleId).toBe('SCALE_WHM');
    });
  });

  describe('queueSubmission', () => {
    it('should create a queued submission with idempotency key', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue(null);
      mockPrisma.sbrSubmission.create.mockResolvedValue({
        id: 'sbr-1',
        status: 'QUEUED',
        type: 'BAS_LODGMENT',
        idempotencyKey: 'test-key',
      });
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.queueSubmission({
        organisationId: 'org-1',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-1',
        sourceEntityType: 'BasReturn',
        payload: { messageType: 'BAS_LODGMENT' } as any,
        actorUserId: 'user-1',
      });

      expect(result.status).toBe('QUEUED');
      expect(mockPrisma.sbrSubmission.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organisationId: 'org-1',
          type: 'BAS_LODGMENT',
          status: 'QUEUED',
          payloadSha256: expect.stringMatching(/^[0-9a-f]{64}$/),
        }),
      });
    });

    it('should return existing submission for duplicate idempotency key', async () => {
      const existing = { id: 'sbr-existing', status: 'ACCEPTED' };
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue(existing);

      const result = await service.queueSubmission({
        organisationId: 'org-1',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-1',
        sourceEntityType: 'BasReturn',
        payload: { messageType: 'BAS_LODGMENT' } as any,
        actorUserId: 'user-1',
      });

      expect(result.id).toBe('sbr-existing');
      expect(mockPrisma.sbrSubmission.create).not.toHaveBeenCalled();
    });
  });

  describe('transmitBasLodgement', () => {
    it('should transmit a queued BAS lodgement and report the simulated acceptance honestly', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue(makeAtoScenarioBasReturn());
      mockPrisma.sbrSubmission.findUnique
        .mockResolvedValueOnce(null) // queue: no existing submission
        .mockResolvedValueOnce({
          id: 'sbr-1',
          status: 'QUEUED',
          type: 'BAS_LODGMENT',
          sourceEntityId: 'bas-ato-1',
          organisationId: 'org-1',
          payload: makeBasPayload(),
          retryCount: 0,
        }) // processSubmission: load
        .mockResolvedValue({
          id: 'sbr-1',
          status: 'ACCEPTED',
          type: 'BAS_LODGMENT',
          sourceEntityId: 'bas-ato-1',
          organisationId: 'org-1',
          payload: makeBasPayload(),
          atoReceiptId: 'SIMULATED-SBR-RCV-00000001',
          atoReferenceNumber: 'SIMULATED-SBR-REF-123',
          simulated: true,
        }); // transmit re-read
      mockPrisma.sbrSubmission.create.mockResolvedValue({ id: 'sbr-1', status: 'QUEUED' });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.basReturn.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.transmitBasLodgement('org-1', 'bas-ato-1', 'user-1');

      expect(result.status).toBe('ACCEPTED');
      expect(result.simulated).toBe(true);
      expect(result.submissionId).toBe('sbr-1');
      // A simulated receipt is never presented as a real ATO reference.
      expect(result.receiptId).toBeUndefined();
      expect(result.referenceNumber).toBeUndefined();
      // The simulated receipt must not be written onto the BAS return.
      expect(mockPrisma.basReturn.update).not.toHaveBeenCalled();
    });

    it('should replay an already-accepted submission instead of transmitting twice', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue(makeAtoScenarioBasReturn());
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-1',
        status: 'ACCEPTED',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-ato-1',
        organisationId: 'org-1',
        atoReceiptId: 'SIMULATED-SBR-RCV-00000001',
        atoReferenceNumber: 'SIMULATED-SBR-REF-123',
        simulated: true,
      });

      const result = await service.transmitBasLodgement('org-1', 'bas-ato-1', 'user-1');

      expect(result.status).toBe('ACCEPTED');
      expect(result.simulated).toBe(true);
      expect(mockPrisma.sbrSubmission.create).not.toHaveBeenCalled();
      expect(mockPrisma.sbrSubmission.update).not.toHaveBeenCalled();
    });

    it('should return a previous REJECTED submission without re-transmitting it', async () => {
      mockPrisma.basReturn.findFirst.mockResolvedValue(makeAtoScenarioBasReturn());
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-1',
        status: 'REJECTED',
        lastError: 'Live SBR lodgment is not available',
        simulated: false,
      });

      const result = await service.transmitBasLodgement('org-1', 'bas-ato-1', 'user-1');

      expect(result.status).toBe('REJECTED');
      expect(result.errors).toEqual(['Live SBR lodgment is not available']);
      expect(mockPrisma.sbrSubmission.create).not.toHaveBeenCalled();
    });

    it('live mode: placeholder software ID is a permanent rejection, never a retry', async () => {
      process.env.SIMULATION_MODE = 'false';
      mockPrisma.basReturn.findFirst.mockResolvedValue({
        ...makeAtoScenarioBasReturn(),
        organisation: { dspSoftwareId: null, abn: '51 824 753 556' },
      });
      const queued = {
        id: 'sbr-1',
        status: 'QUEUED',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-ato-1',
        organisationId: 'org-1',
        payload: {
          ...makeBasPayload(),
          header: { ...makeBasPayload().header, dspSoftwareId: 'PENDING_REGISTRATION' },
        },
        retryCount: 0,
      };
      mockPrisma.sbrSubmission.findUnique
        .mockResolvedValueOnce(null) // queue: no existing submission
        .mockResolvedValue(queued); // processSubmission: load
      mockPrisma.sbrSubmission.create.mockResolvedValue({ id: 'sbr-1', status: 'QUEUED' });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.transmitBasLodgement('org-1', 'bas-ato-1', 'user-1');

      expect(result.status).toBe('REJECTED');
      expect(result.errors?.join(' ')).toMatch(/DSP software ID/);
      // Rejected, not queued for retry: the submission must not be
      // re-attempted four times and dead-lettered.
      const statuses = mockPrisma.sbrSubmission.update.mock.calls.map((c: any) => c[0].data.status);
      expect(statuses).toContain('REJECTED');
      expect(statuses).not.toContain('QUEUED');
      expect(mockPrisma.basReturn.update).not.toHaveBeenCalled();
    });

    it('live mode: missing DSP onboarding is a permanent rejection naming the prerequisites', async () => {
      process.env.SIMULATION_MODE = 'false';
      mockPrisma.basReturn.findFirst.mockResolvedValue(makeAtoScenarioBasReturn());
      const queued = {
        id: 'sbr-1',
        status: 'QUEUED',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-ato-1',
        organisationId: 'org-1',
        payload: makeBasPayload(),
        retryCount: 0,
      };
      mockPrisma.sbrSubmission.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValue(queued);
      mockPrisma.sbrSubmission.create.mockResolvedValue({ id: 'sbr-1', status: 'QUEUED' });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.transmitBasLodgement('org-1', 'bas-ato-1', 'user-1');

      expect(result.status).toBe('REJECTED');
      expect(result.errors?.join(' ')).toMatch(/DSP production onboarding is not complete/);
      expect(result.errors?.join(' ')).toMatch(/machine credential/);
      expect(result.errors?.join(' ')).toMatch(/EVTE\/PVT/);
      expect(mockPrisma.basReturn.update).not.toHaveBeenCalled();
    });
  });

  describe('validatePayloadForTransmission', () => {
    it('should reject a placeholder software ID and a missing ABN', () => {
      const errors = service.validatePayloadForTransmission({
        ...makeBasPayload(),
        header: { ...makeBasPayload().header, dspSoftwareId: 'PENDING_REGISTRATION', abn: '' },
      } as any);
      expect(errors).toHaveLength(2);
      expect(errors.join(' ')).toMatch(/DSP software ID/);
      expect(errors.join(' ')).toMatch(/ABN/);
    });

    it('should accept a payload with a real software ID and ABN', () => {
      expect(service.validatePayloadForTransmission(makeBasPayload() as any)).toEqual([]);
    });
  });

  describe('processSubmission', () => {
    it('should process a queued submission to ACCEPTED and record the transmission proof', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-1',
        status: 'QUEUED',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-1',
        organisationId: 'org-1',
        payload: makeBasPayload(),
        retryCount: 0,
      });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.basReturn.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.processSubmission('sbr-1', 'user-1');

      expect(result.status).toBe('ACCEPTED');
      expect(result.receiptId).toBeDefined();
      expect((result as any).simulated).toBe(true);
      // The ACCEPTED update carries the proof: simulated flag, exact XML,
      // endpoint, and payload hash — so the acceptance can be audited.
      const acceptedCall = mockPrisma.sbrSubmission.update.mock.calls.find(
        (c: any) => c[0].data.status === 'ACCEPTED',
      );
      expect(acceptedCall).toBeDefined();
      expect(acceptedCall[0].data.simulated).toBe(true);
      expect(acceptedCall[0].data.endpoint).toBe('SIMULATION');
      expect(acceptedCall[0].data.transmittedXml).toContain('<bas:G1_TotalSales>110000.00</bas:G1_TotalSales>');
      expect(acceptedCall[0].data.transmittedXml).toContain('<bas:Label9_TotalPayable>35500.00</bas:Label9_TotalPayable>');
      expect(acceptedCall[0].data.payloadSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(acceptedCall[0].data.transmittedAt).toBeDefined();
      // Simulated acceptance must not write a reference onto the BAS return.
      expect(mockPrisma.basReturn.update).not.toHaveBeenCalled();
    });

    it('should reject processing for non-QUEUED submissions', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-1',
        status: 'ACCEPTED',
      });

      await expect(service.processSubmission('sbr-1', 'user-1')).rejects.toThrow(
        'Cannot process submission in status: ACCEPTED',
      );
    });

    it('should throw when submission not found', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue(null);

      await expect(service.processSubmission('sbr-999', 'user-1')).rejects.toThrow(
        'Submission not found',
      );
    });
  });

  describe('listSubmissions', () => {
    it('should list submissions for an organisation', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        { id: 'sbr-1', status: 'QUEUED' },
        { id: 'sbr-2', status: 'ACCEPTED' },
      ]);

      const results = await service.listSubmissions('org-1');
      expect(results).toHaveLength(2);
    });

    it('should filter by status', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([{ id: 'sbr-1', status: 'QUEUED' }]);

      await service.listSubmissions('org-1', { status: 'QUEUED' });

      expect(mockPrisma.sbrSubmission.findMany).toHaveBeenCalledWith({
        where: { organisationId: 'org-1', status: 'QUEUED' },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('dead-letter queue', () => {
    it('should get dead-lettered submissions', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        { id: 'sbr-dl-1', status: 'DEAD_LETTER' },
      ]);

      const results = await service.getDeadLetterQueue('org-1');
      expect(results).toHaveLength(1);
    });

    it('should requeue a dead-lettered submission', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-dl-1',
        status: 'DEAD_LETTER',
        organisationId: 'org-1',
      });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.requeueDeadLetter('sbr-dl-1', 'user-1');
      expect(result.status).toBe('QUEUED');
      expect(mockPrisma.sbrSubmission.update).toHaveBeenCalledWith({
        where: { id: 'sbr-dl-1' },
        data: expect.objectContaining({
          status: 'QUEUED',
          retryCount: 0,
        }),
      });
    });

    it('should reject requeue for non-dead-lettered submission', async () => {
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-1',
        status: 'QUEUED',
      });

      await expect(service.requeueDeadLetter('sbr-1', 'user-1')).rejects.toThrow(
        'Only dead-lettered submissions can be requeued',
      );
    });
  });

  describe('processRetryQueue', () => {
    it('should process retryable submissions', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sbr-retry-1',
          status: 'QUEUED',
          type: 'BAS_LODGMENT',
          sourceEntityId: 'bas-1',
          organisationId: 'org-1',
          payload: makeBasPayload(),
          retryCount: 1,
          nextRetryAt: new Date(Date.now() - 60000),
        },
      ]);
      // For processSubmission call
      mockPrisma.sbrSubmission.findUnique.mockResolvedValue({
        id: 'sbr-retry-1',
        status: 'QUEUED',
        type: 'BAS_LODGMENT',
        sourceEntityId: 'bas-1',
        organisationId: 'org-1',
        payload: makeBasPayload(),
        retryCount: 1,
      });
      mockPrisma.sbrSubmission.update.mockResolvedValue({});
      mockPrisma.basReturn.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const results = await service.processRetryQueue('user-1');
      expect(results).toHaveLength(1);
    });
  });

  describe('processDelayedCatchUp', () => {
    it('should leave delayed submissions delayed in simulation instead of fabricating acceptance', async () => {
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sbr-delayed-1',
          status: 'SUBMITTED',
          isDelayed: true,
          atoReceiptId: 'SIMULATED-SBR-RCV-00000001',
          organisationId: 'org-1',
        },
      ]);
      mockPrisma.sbrSubmission.update.mockResolvedValue({});

      const results = await service.processDelayedCatchUp('user-1');
      expect(results).toHaveLength(1);
      expect(results[0].status).toBe('STILL_DELAYED');
      // Nothing was accepted, so nothing was written back.
      expect(mockPrisma.sbrSubmission.update).not.toHaveBeenCalled();
    });

    it('live mode: a poll that cannot reach the ATO is recorded as POLL_FAILED', async () => {
      process.env.SIMULATION_MODE = 'false';
      mockPrisma.sbrSubmission.findMany.mockResolvedValue([
        {
          id: 'sbr-delayed-1',
          status: 'SUBMITTED',
          isDelayed: true,
          atoReceiptId: 'SBR-RCV-test',
          organisationId: 'org-1',
        },
      ]);
      mockPrisma.sbrSubmission.update.mockResolvedValue({});

      const results = await service.processDelayedCatchUp('user-1');
      expect(results).toHaveLength(1);
      expect(results[0].status).toBe('POLL_FAILED');
      expect(results[0].error).toMatch(/DSP production onboarding/);
      expect(mockPrisma.sbrSubmission.update).not.toHaveBeenCalled();
    });
  });
});
