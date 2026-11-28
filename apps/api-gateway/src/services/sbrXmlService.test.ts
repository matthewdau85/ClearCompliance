// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { SbrXmlService } from './sbrXmlService.js';

function makeBasPayload(overrides: Record<string, any> = {}) {
  return {
    messageType: 'BAS_LODGMENT' as const,
    header: {
      dspSoftwareId: 'CC-DSP-001',
      abn: '51 824 753 556',
      periodStart: '2025-07-01',
      periodEnd: '2025-09-30',
      periodType: 'QUARTERLY',
      lodgmentDate: '2025-10-28',
    },
    gst: {
      g1TotalSalesCents: 10000000,
      g2ExportSalesCents: 500000,
      g3OtherGSTFreeCents: 200000,
      g10CapitalPurchasesCents: 300000,
      g11NonCapitalPurchasesCents: 4000000,
      label1AGSTOnSalesCents: 930000,
      label1BGSTPurchasesCents: 430000,
    },
    paygw: {
      w1TotalSalaryWagesCents: 50000000,
      w2AmountWithheldCents: 15000000,
      w3OtherAmountsCents: 0,
      w4TotalPAYGWCents: 15000000,
      w5PAYGWPrepaidCents: 0,
    },
    paygi: {
      t1InstalmentIncomeCents: 20000000,
      t2InstalmentRateBasisPts: 800,
      t3VariedRateBasisPts: 0,
      t4ReasonCode: '',
      t7AtoAmountCents: 0,
      t8EstimatedTaxCents: 0,
      t9VariedAmountCents: 0,
      t11CalculatedCents: 1600000,
      label5APayableCents: 1600000,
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
      label9TotalPayableCents: 17100000,
    },
    ...overrides,
  };
}

function makeStpPayload(overrides: Record<string, any> = {}) {
  return {
    messageType: 'STP_PAYROLL' as const,
    header: {
      dspSoftwareId: 'CC-DSP-001',
      abn: '51824753556',
      payPeriodStart: '2025-10-01',
      payPeriodEnd: '2025-10-14',
      paymentDate: '2025-10-15',
    },
    employees: [
      {
        tfn: '123456782',
        firstName: 'Jane',
        surname: 'Smith',
        grossCents: 500000,
        paygwWithheldCents: 150000,
        superCents: 57500,
        ytdGrossCents: 1500000,
        ytdPaygwCents: 450000,
        ytdSuperCents: 172500,
      },
    ],
    ...overrides,
  };
}

describe('SbrXmlService', () => {
  const service = new SbrXmlService();

  // ─── BAS XML ─────────────────────────────────────────────────────────

  describe('buildBasXml', () => {
    it('should produce well-formed SBR2 XML', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml).toContain('<sbr:StandardBusinessReporting');
      expect(xml).toContain('</sbr:StandardBusinessReporting>');
      expect(service.isWellFormed(xml)).toBe(true);
    });

    it('should include BAS_LODGMENT message type', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain('<sbr:MessageType>BAS_LODGMENT</sbr:MessageType>');
    });

    it('should include ABN without spaces', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain('<bas:ABN>51824753556</bas:ABN>');
    });

    it('should include period dates', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain('<bas:PeriodStartDate>2025-07-01</bas:PeriodStartDate>');
      expect(xml).toContain('<bas:PeriodEndDate>2025-09-30</bas:PeriodEndDate>');
      expect(xml).toContain('<bas:PeriodType>QUARTERLY</bas:PeriodType>');
    });

    it('should format GST amounts as dollars', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain('<bas:G1_TotalSales>100000.00</bas:G1_TotalSales>');
      expect(xml).toContain('<bas:G2_ExportSales>5000.00</bas:G2_ExportSales>');
      expect(xml).toContain('<bas:Label1A_GSTOnSales>9300.00</bas:Label1A_GSTOnSales>');
      expect(xml).toContain('<bas:Label1B_GSTPurchases>4300.00</bas:Label1B_GSTPurchases>');
    });

    it('should format PAYGW amounts', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain('<bas:W1_TotalSalaryWages>500000.00</bas:W1_TotalSalaryWages>');
      expect(xml).toContain('<bas:W2_AmountWithheld>150000.00</bas:W2_AmountWithheld>');
      expect(xml).toContain('<bas:W4_TotalPAYGW>150000.00</bas:W4_TotalPAYGW>');
    });

    it('should format PAYGI instalment rate from basis points', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain('<bas:T2_InstalmentRate>8.00</bas:T2_InstalmentRate>');
    });

    it('should include calculated section', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain('<bas:Label8A_PAYGInstalment>16000.00</bas:Label8A_PAYGInstalment>');
      expect(xml).toContain('<bas:Label9_TotalPayable>171000.00</bas:Label9_TotalPayable>');
    });

    it('should handle negative amounts', () => {
      const payload = makeBasPayload({
        calculated: {
          label5AInstalmentCreditCents: -500000,
          label5BInstalmentDebitCents: 0,
          label6AInstalmentCreditCents: 0,
          label6BInstalmentDebitCents: 0,
          label8APAYGInstalmentCents: 0,
          label9TotalPayableCents: -500000,
        },
      });
      const xml = service.buildBasXml(payload);
      expect(xml).toContain(
        '<bas:Label5A_InstalmentCredit>-5000.00</bas:Label5A_InstalmentCredit>',
      );
      expect(xml).toContain('<bas:Label9_TotalPayable>-5000.00</bas:Label9_TotalPayable>');
    });

    it('should handle zero amounts', () => {
      const payload = makeBasPayload({
        fbt: { f1AtoNotifiedCents: 0, f2EstimatedTotalCents: 0, f3VariedAmountCents: 0 },
      });
      const xml = service.buildBasXml(payload);
      expect(xml).toContain('<bas:F1_ATONotified>0.00</bas:F1_ATONotified>');
    });

    it('should escape XML special characters in software ID', () => {
      const payload = makeBasPayload({
        header: {
          ...makeBasPayload().header,
          dspSoftwareId: 'CC&DSP<"test">',
        },
      });
      const xml = service.buildBasXml(payload);
      expect(xml).toContain('CC&amp;DSP&lt;&quot;test&quot;&gt;');
    });

    it('should include DSP software ID in header', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(xml).toContain(
        '<sbr:SoftwareInformationProductID>CC-DSP-001</sbr:SoftwareInformationProductID>',
      );
    });

    it('ATO-calculator scenario: XML amounts match the BAS figures dollar for dollar', () => {
      // Same scenario as SbrSubmissionService's buildBasPayload test
      // (quarterly Oct–Dec 2025): G1 $110,000 → 1A $10,000;
      // G10+G11 $33,000 → 1B $3,000; GST payable $7,000; W1 $50,000,
      // W2/W4 $12,500; T1 $200,000 at 8% → T11/5A/8A $16,000;
      // Label 9 $35,500. Re-enter these in the ATO BAS calculator to
      // verify them independently of this codebase.
      const payload = makeBasPayload({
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
          t3VariedRateBasisPts: 0,
          t4ReasonCode: '',
          t7AtoAmountCents: 0,
          t8EstimatedTaxCents: 0,
          t9VariedAmountCents: 0,
          t11CalculatedCents: 1600000,
          label5APayableCents: 1600000,
        },
        calculated: {
          label5AInstalmentCreditCents: 0,
          label5BInstalmentDebitCents: 0,
          label6AInstalmentCreditCents: 0,
          label6BInstalmentDebitCents: 0,
          label8APAYGInstalmentCents: 1600000,
          label9TotalPayableCents: 3550000,
        },
      });
      const xml = service.buildBasXml(payload);
      expect(service.isWellFormed(xml)).toBe(true);
      expect(xml).toContain('<bas:G1_TotalSales>110000.00</bas:G1_TotalSales>');
      expect(xml).toContain('<bas:Label1A_GSTOnSales>10000.00</bas:Label1A_GSTOnSales>');
      expect(xml).toContain('<bas:Label1B_GSTPurchases>3000.00</bas:Label1B_GSTPurchases>');
      expect(xml).toContain('<bas:W1_TotalSalaryWages>50000.00</bas:W1_TotalSalaryWages>');
      expect(xml).toContain('<bas:W2_AmountWithheld>12500.00</bas:W2_AmountWithheld>');
      expect(xml).toContain('<bas:W4_TotalPAYGW>12500.00</bas:W4_TotalPAYGW>');
      expect(xml).toContain('<bas:T1_InstalmentIncome>200000.00</bas:T1_InstalmentIncome>');
      expect(xml).toContain('<bas:T2_InstalmentRate>8.00</bas:T2_InstalmentRate>');
      expect(xml).toContain('<bas:T11_CalculatedAmount>16000.00</bas:T11_CalculatedAmount>');
      expect(xml).toContain('<bas:Label5A_PAYGInstalmentPayable>16000.00</bas:Label5A_PAYGInstalmentPayable>');
      expect(xml).toContain('<bas:Label8A_PAYGInstalment>16000.00</bas:Label8A_PAYGInstalment>');
      expect(xml).toContain('<bas:Label9_TotalPayable>35500.00</bas:Label9_TotalPayable>');
    });
  });

  // ─── STP XML ─────────────────────────────────────────────────────────

  describe('buildStpXml', () => {
    it('should produce well-formed SBR2 XML', () => {
      const xml = service.buildStpXml(makeStpPayload());
      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml).toContain('<sbr:StandardBusinessReporting');
      expect(xml).toContain('xmlns:stp="http://sbr.gov.au/2024/PAYEVNT"');
      expect(service.isWellFormed(xml)).toBe(true);
    });

    it('should include PAYEVNT.0004 message type', () => {
      const xml = service.buildStpXml(makeStpPayload());
      expect(xml).toContain('<sbr:MessageType>PAYEVNT.0004</sbr:MessageType>');
    });

    it('should include PAYROLL event type', () => {
      const xml = service.buildStpXml(makeStpPayload());
      expect(xml).toContain('<stp:EventType>PAYROLL</stp:EventType>');
    });

    it('should map STP_FINALISATION to FINALISATION', () => {
      const xml = service.buildStpXml(makeStpPayload({ messageType: 'STP_FINALISATION' as const }));
      expect(xml).toContain('<stp:EventType>FINALISATION</stp:EventType>');
    });

    it('should map STP_UPDATE to UPDATE', () => {
      const xml = service.buildStpXml(makeStpPayload({ messageType: 'STP_UPDATE' as const }));
      expect(xml).toContain('<stp:EventType>UPDATE</stp:EventType>');
    });

    it('should include employee count', () => {
      const xml = service.buildStpXml(makeStpPayload());
      expect(xml).toContain('<stp:EmployeeCount>1</stp:EmployeeCount>');
    });

    it('should include employee details', () => {
      const xml = service.buildStpXml(makeStpPayload());
      expect(xml).toContain('<stp:TFN>123456782</stp:TFN>');
      expect(xml).toContain('<stp:FirstName>Jane</stp:FirstName>');
      expect(xml).toContain('<stp:Surname>Smith</stp:Surname>');
      expect(xml).toContain('<stp:GrossPayment>5000.00</stp:GrossPayment>');
      expect(xml).toContain('<stp:PAYGWithheld>1500.00</stp:PAYGWithheld>');
      expect(xml).toContain('<stp:SuperContribution>575.00</stp:SuperContribution>');
    });

    it('should include YTD figures', () => {
      const xml = service.buildStpXml(makeStpPayload());
      expect(xml).toContain('<stp:YTDGross>15000.00</stp:YTDGross>');
      expect(xml).toContain('<stp:YTDPAYGW>4500.00</stp:YTDPAYGW>');
      expect(xml).toContain('<stp:YTDSuper>1725.00</stp:YTDSuper>');
    });

    it('should include IsFinalised when true', () => {
      const payload = makeStpPayload({
        employees: [
          {
            ...makeStpPayload().employees[0],
            isFinalised: true,
          },
        ],
      });
      const xml = service.buildStpXml(payload);
      expect(xml).toContain('<stp:IsFinalised>true</stp:IsFinalised>');
    });

    it('should omit IsFinalised when false/undefined', () => {
      const xml = service.buildStpXml(makeStpPayload());
      expect(xml).not.toContain('IsFinalised');
    });

    it('should handle multiple employees', () => {
      const payload = makeStpPayload({
        employees: [
          ...makeStpPayload().employees,
          {
            tfn: '987654321',
            firstName: 'John',
            surname: 'Doe',
            grossCents: 600000,
            paygwWithheldCents: 180000,
            superCents: 69000,
            ytdGrossCents: 1800000,
            ytdPaygwCents: 540000,
            ytdSuperCents: 207000,
          },
        ],
      });
      const xml = service.buildStpXml(payload);
      expect(xml).toContain('<stp:EmployeeCount>2</stp:EmployeeCount>');
      expect(xml).toContain('<stp:TFN>123456782</stp:TFN>');
      expect(xml).toContain('<stp:TFN>987654321</stp:TFN>');
    });

    it('should escape XML characters in employee names', () => {
      const payload = makeStpPayload({
        employees: [
          {
            ...makeStpPayload().employees[0],
            surname: "O'Brien",
          },
        ],
      });
      const xml = service.buildStpXml(payload);
      expect(xml).toContain('<stp:Surname>O&apos;Brien</stp:Surname>');
    });

    it('should include pay period dates', () => {
      const xml = service.buildStpXml(makeStpPayload());
      expect(xml).toContain('<stp:PayPeriodStartDate>2025-10-01</stp:PayPeriodStartDate>');
      expect(xml).toContain('<stp:PayPeriodEndDate>2025-10-14</stp:PayPeriodEndDate>');
      expect(xml).toContain('<stp:PaymentDate>2025-10-15</stp:PaymentDate>');
    });
  });

  // ─── isWellFormed ────────────────────────────────────────────────────

  describe('isWellFormed', () => {
    it('should accept valid SBR XML', () => {
      const xml = service.buildBasXml(makeBasPayload());
      expect(service.isWellFormed(xml)).toBe(true);
    });

    it('should reject XML without declaration', () => {
      expect(
        service.isWellFormed('<sbr:StandardBusinessReporting></sbr:StandardBusinessReporting>'),
      ).toBe(false);
    });

    it('should reject XML without root element', () => {
      expect(service.isWellFormed('<?xml version="1.0"?><foo></foo>')).toBe(false);
    });

    it('should reject empty string', () => {
      expect(service.isWellFormed('')).toBe(false);
    });
  });
});
