// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * SBR2 XML Serialization Service
 *
 * Converts BAS and STP JSON payloads to ATO SBR2 XML message format.
 *
 * ATO SBR2 message structure:
 *   <sbr:StandardBusinessReporting>
 *     <sbr:MessageHeader>...</sbr:MessageHeader>
 *     <sbr:MessageBody>...</sbr:MessageBody>
 *   </sbr:StandardBusinessReporting>
 *
 * BAS: Activity Statement (BAS) lodgment
 * STP: Pay Event Notification (PAYEVNT.0004)
 */

/** XML escape special characters */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Format cents to ATO dollar amount (2 decimal places) */
function centsToDollars(cents: number): string {
  const dollars = Math.abs(cents) / 100;
  const sign = cents < 0 ? '-' : '';
  return `${sign}${dollars.toFixed(2)}`;
}

/** Format basis points to rate (e.g. 800 → "8.00") */
function basisPointsToRate(bps: number): string {
  return (bps / 100).toFixed(2);
}

// ─── Payload interfaces (matching sbrSubmissionService) ────────────────

interface SbrBasPayload {
  messageType: 'BAS_LODGMENT';
  header: {
    dspSoftwareId: string;
    abn: string;
    periodStart: string;
    periodEnd: string;
    periodType: string;
    lodgmentDate: string;
  };
  gst: {
    g1TotalSalesCents: number;
    g2ExportSalesCents: number;
    g3OtherGSTFreeCents: number;
    g10CapitalPurchasesCents: number;
    g11NonCapitalPurchasesCents: number;
    label1AGSTOnSalesCents: number;
    label1BGSTPurchasesCents: number;
  };
  paygw: {
    w1TotalSalaryWagesCents: number;
    w2AmountWithheldCents: number;
    w3OtherAmountsCents: number;
    w4TotalPAYGWCents: number;
    w5PAYGWPrepaidCents: number;
  };
  paygi: {
    t1InstalmentIncomeCents: number;
    t2InstalmentRateBasisPts: number;
    t3VariedRateBasisPts: number;
    t4ReasonCode: string;
    t7AtoAmountCents: number;
    t8EstimatedTaxCents: number;
    t9VariedAmountCents: number;
    t11CalculatedCents: number;
    label5APayableCents: number;
  };
  fbt: {
    f1AtoNotifiedCents: number;
    f2EstimatedTotalCents: number;
    f3VariedAmountCents: number;
  };
  ftc: {
    label7DFuelTaxCreditCents: number;
  };
  calculated: {
    label5AInstalmentCreditCents: number;
    label5BInstalmentDebitCents: number;
    label6AInstalmentCreditCents: number;
    label6BInstalmentDebitCents: number;
    label8APAYGInstalmentCents: number;
    label9TotalPayableCents: number;
  };
}

interface SbrStpPayload {
  messageType: 'STP_PAYROLL' | 'STP_FINALISATION' | 'STP_UPDATE';
  header: {
    dspSoftwareId: string;
    abn: string;
    payPeriodStart: string;
    payPeriodEnd: string;
    paymentDate: string;
  };
  employees: Array<{
    tfn: string;
    firstName: string;
    surname: string;
    grossCents: number;
    paygwWithheldCents: number;
    superCents: number;
    ytdGrossCents: number;
    ytdPaygwCents: number;
    ytdSuperCents: number;
    isFinalised?: boolean;
  }>;
}

export class SbrXmlService {
  /**
   * Build SBR2 XML for a BAS lodgment.
   */
  buildBasXml(payload: SbrBasPayload): string {
    const h = payload.header;
    const g = payload.gst;
    const w = payload.paygw;
    const t = payload.paygi;
    const f = payload.fbt;
    const ftc = payload.ftc;
    const c = payload.calculated;

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<sbr:StandardBusinessReporting xmlns:sbr="http://sbr.gov.au/2024/SBR" xmlns:bas="http://sbr.gov.au/2024/BAS">',
      '  <sbr:MessageHeader>',
      `    <sbr:MessageTimestamp>${new Date().toISOString()}</sbr:MessageTimestamp>`,
      `    <sbr:SoftwareInformationProductID>${escapeXml(h.dspSoftwareId)}</sbr:SoftwareInformationProductID>`,
      `    <sbr:MessageType>BAS_LODGMENT</sbr:MessageType>`,
      '  </sbr:MessageHeader>',
      '  <sbr:MessageBody>',
      '    <bas:ActivityStatement>',
      `      <bas:ABN>${escapeXml(h.abn.replace(/\s/g, ''))}</bas:ABN>`,
      `      <bas:PeriodStartDate>${h.periodStart}</bas:PeriodStartDate>`,
      `      <bas:PeriodEndDate>${h.periodEnd}</bas:PeriodEndDate>`,
      `      <bas:PeriodType>${escapeXml(h.periodType)}</bas:PeriodType>`,
      `      <bas:LodgmentDate>${h.lodgmentDate}</bas:LodgmentDate>`,
      // GST Section
      '      <bas:GSTSection>',
      `        <bas:G1_TotalSales>${centsToDollars(g.g1TotalSalesCents)}</bas:G1_TotalSales>`,
      `        <bas:G2_ExportSales>${centsToDollars(g.g2ExportSalesCents)}</bas:G2_ExportSales>`,
      `        <bas:G3_OtherGSTFree>${centsToDollars(g.g3OtherGSTFreeCents)}</bas:G3_OtherGSTFree>`,
      `        <bas:G10_CapitalPurchases>${centsToDollars(g.g10CapitalPurchasesCents)}</bas:G10_CapitalPurchases>`,
      `        <bas:G11_NonCapitalPurchases>${centsToDollars(g.g11NonCapitalPurchasesCents)}</bas:G11_NonCapitalPurchases>`,
      `        <bas:Label1A_GSTOnSales>${centsToDollars(g.label1AGSTOnSalesCents)}</bas:Label1A_GSTOnSales>`,
      `        <bas:Label1B_GSTPurchases>${centsToDollars(g.label1BGSTPurchasesCents)}</bas:Label1B_GSTPurchases>`,
      '      </bas:GSTSection>',
      // PAYGW Section
      '      <bas:PAYGWSection>',
      `        <bas:W1_TotalSalaryWages>${centsToDollars(w.w1TotalSalaryWagesCents)}</bas:W1_TotalSalaryWages>`,
      `        <bas:W2_AmountWithheld>${centsToDollars(w.w2AmountWithheldCents)}</bas:W2_AmountWithheld>`,
      `        <bas:W3_OtherAmounts>${centsToDollars(w.w3OtherAmountsCents)}</bas:W3_OtherAmounts>`,
      `        <bas:W4_TotalPAYGW>${centsToDollars(w.w4TotalPAYGWCents)}</bas:W4_TotalPAYGW>`,
      `        <bas:W5_Prepaid>${centsToDollars(w.w5PAYGWPrepaidCents)}</bas:W5_Prepaid>`,
      '      </bas:PAYGWSection>',
      // PAYGI Section — correct ATO mapping: T3 new varied rate,
      // T4 reason code, T7 ATO instalment amount (Option 1), T8
      // estimated tax for the year, T9 varied amount, T11 rate-method
      // payable, 5A payable. Confirm element names against the ATO SBR
      // schema in EVTE/PVT before any live lodgement.
      '      <bas:PAYGISection>',
      `        <bas:T1_InstalmentIncome>${centsToDollars(t.t1InstalmentIncomeCents)}</bas:T1_InstalmentIncome>`,
      `        <bas:T2_InstalmentRate>${basisPointsToRate(t.t2InstalmentRateBasisPts)}</bas:T2_InstalmentRate>`,
      `        <bas:T3_VariedRate>${basisPointsToRate(t.t3VariedRateBasisPts)}</bas:T3_VariedRate>`,
      `        <bas:T4_ReasonCode>${escapeXml(t.t4ReasonCode)}</bas:T4_ReasonCode>`,
      `        <bas:T7_ATOInstalmentAmount>${centsToDollars(t.t7AtoAmountCents)}</bas:T7_ATOInstalmentAmount>`,
      `        <bas:T8_EstimatedTax>${centsToDollars(t.t8EstimatedTaxCents)}</bas:T8_EstimatedTax>`,
      `        <bas:T9_VariedAmount>${centsToDollars(t.t9VariedAmountCents)}</bas:T9_VariedAmount>`,
      `        <bas:T11_CalculatedAmount>${centsToDollars(t.t11CalculatedCents)}</bas:T11_CalculatedAmount>`,
      `        <bas:Label5A_PAYGInstalmentPayable>${centsToDollars(t.label5APayableCents)}</bas:Label5A_PAYGInstalmentPayable>`,
      '      </bas:PAYGISection>',
      // FBT Section
      '      <bas:FBTSection>',
      `        <bas:F1_ATONotified>${centsToDollars(f.f1AtoNotifiedCents)}</bas:F1_ATONotified>`,
      `        <bas:F2_EstimatedTotal>${centsToDollars(f.f2EstimatedTotalCents)}</bas:F2_EstimatedTotal>`,
      `        <bas:F3_VariedAmount>${centsToDollars(f.f3VariedAmountCents)}</bas:F3_VariedAmount>`,
      '      </bas:FBTSection>',
      // FTC Section
      '      <bas:FTCSection>',
      `        <bas:Label7D_FuelTaxCredit>${centsToDollars(ftc.label7DFuelTaxCreditCents)}</bas:Label7D_FuelTaxCredit>`,
      '      </bas:FTCSection>',
      // Calculated Section
      '      <bas:CalculatedSection>',
      `        <bas:Label5A_InstalmentCredit>${centsToDollars(c.label5AInstalmentCreditCents)}</bas:Label5A_InstalmentCredit>`,
      `        <bas:Label5B_InstalmentDebit>${centsToDollars(c.label5BInstalmentDebitCents)}</bas:Label5B_InstalmentDebit>`,
      `        <bas:Label6A_FBTCredit>${centsToDollars(c.label6AInstalmentCreditCents)}</bas:Label6A_FBTCredit>`,
      `        <bas:Label6B_FBTDebit>${centsToDollars(c.label6BInstalmentDebitCents)}</bas:Label6B_FBTDebit>`,
      `        <bas:Label8A_PAYGInstalment>${centsToDollars(c.label8APAYGInstalmentCents)}</bas:Label8A_PAYGInstalment>`,
      `        <bas:Label9_TotalPayable>${centsToDollars(c.label9TotalPayableCents)}</bas:Label9_TotalPayable>`,
      '      </bas:CalculatedSection>',
      '    </bas:ActivityStatement>',
      '  </sbr:MessageBody>',
      '</sbr:StandardBusinessReporting>',
    ].join('\n');
  }

  /**
   * Build SBR2 XML for an STP pay event (PAYEVNT.0004).
   */
  buildStpXml(payload: SbrStpPayload): string {
    const h = payload.header;

    const eventTypeMap: Record<string, string> = {
      STP_PAYROLL: 'PAYROLL',
      STP_FINALISATION: 'FINALISATION',
      STP_UPDATE: 'UPDATE',
    };

    const employeeElements = payload.employees.map((emp) =>
      [
        '      <stp:Employee>',
        `        <stp:TFN>${escapeXml(emp.tfn)}</stp:TFN>`,
        `        <stp:FirstName>${escapeXml(emp.firstName)}</stp:FirstName>`,
        `        <stp:Surname>${escapeXml(emp.surname)}</stp:Surname>`,
        `        <stp:GrossPayment>${centsToDollars(emp.grossCents)}</stp:GrossPayment>`,
        `        <stp:PAYGWithheld>${centsToDollars(emp.paygwWithheldCents)}</stp:PAYGWithheld>`,
        `        <stp:SuperContribution>${centsToDollars(emp.superCents)}</stp:SuperContribution>`,
        `        <stp:YTDGross>${centsToDollars(emp.ytdGrossCents)}</stp:YTDGross>`,
        `        <stp:YTDPAYGW>${centsToDollars(emp.ytdPaygwCents)}</stp:YTDPAYGW>`,
        `        <stp:YTDSuper>${centsToDollars(emp.ytdSuperCents)}</stp:YTDSuper>`,
        emp.isFinalised ? '        <stp:IsFinalised>true</stp:IsFinalised>' : null,
        '      </stp:Employee>',
      ]
        .filter(Boolean)
        .join('\n'),
    );

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<sbr:StandardBusinessReporting xmlns:sbr="http://sbr.gov.au/2024/SBR" xmlns:stp="http://sbr.gov.au/2024/PAYEVNT">',
      '  <sbr:MessageHeader>',
      `    <sbr:MessageTimestamp>${new Date().toISOString()}</sbr:MessageTimestamp>`,
      `    <sbr:SoftwareInformationProductID>${escapeXml(h.dspSoftwareId)}</sbr:SoftwareInformationProductID>`,
      `    <sbr:MessageType>PAYEVNT.0004</sbr:MessageType>`,
      '  </sbr:MessageHeader>',
      '  <sbr:MessageBody>',
      '    <stp:PayEventNotification>',
      `      <stp:ABN>${escapeXml(h.abn.replace(/\s/g, ''))}</stp:ABN>`,
      `      <stp:EventType>${eventTypeMap[payload.messageType] ?? 'PAYROLL'}</stp:EventType>`,
      `      <stp:PayPeriodStartDate>${h.payPeriodStart}</stp:PayPeriodStartDate>`,
      `      <stp:PayPeriodEndDate>${h.payPeriodEnd}</stp:PayPeriodEndDate>`,
      `      <stp:PaymentDate>${h.paymentDate}</stp:PaymentDate>`,
      `      <stp:EmployeeCount>${payload.employees.length}</stp:EmployeeCount>`,
      employeeElements,
      '    </stp:PayEventNotification>',
      '  </sbr:MessageBody>',
      '</sbr:StandardBusinessReporting>',
    ].join('\n');
  }

  /**
   * Validate XML structure (basic well-formedness check).
   */
  isWellFormed(xml: string): boolean {
    // Basic checks: has XML declaration, root element, balanced tags
    if (!xml.startsWith('<?xml')) return false;
    if (!xml.includes('<sbr:StandardBusinessReporting')) return false;
    if (!xml.includes('</sbr:StandardBusinessReporting>')) return false;

    // Strip XML declaration and processing instructions for tag counting
    const stripped = xml.replace(/<\?[^?]*\?>/g, '');

    // Count open tags (not closing, not self-closing)
    const openTags = (stripped.match(/<[a-zA-Z:][^>]*[^/]>/g) || []).length;
    const closeTags = (stripped.match(/<\/[a-zA-Z:][^>]*>/g) || []).length;
    const selfClosing = (stripped.match(/<[a-zA-Z:][^>]*\/>/g) || []).length;
    return openTags === closeTags + selfClosing;
  }
}
