// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Print/Export
 *
 * Generates a print-ready HTML view of a BAS return and opens it in a new
 * browser tab. Auto-triggers window.print() after rendering. Uses inline
 * CSS so no external dependencies are required.
 *
 * @module @clearcompliance/webapp
 */

import type { BasReturn } from '@/api/client';

function centsToAud(cents: number): string {
  const dollars = cents / 100;
  return dollars.toLocaleString('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: 2,
  });
}

function row(
  label: string,
  value: string,
  options?: { bold?: boolean; indent?: boolean; border?: boolean },
): string {
  const style = [
    'display: flex',
    'justify-content: space-between',
    'padding: 4px 0',
    options?.indent ? 'padding-left: 16px' : '',
    options?.border ? 'border-top: 1px solid #d1d5db; padding-top: 8px; margin-top: 4px' : '',
  ]
    .filter(Boolean)
    .join('; ');

  const labelStyle = options?.bold ? 'font-weight: 600' : 'color: #6b7280';
  const valueStyle = options?.bold ? 'font-weight: 700' : 'font-weight: 500';

  return `<div style="${style}"><span style="${labelStyle}">${label}</span><span style="${valueStyle}">${value}</span></div>`;
}

function section(title: string, rows: string[]): string {
  return `
    <div style="margin-bottom: 20px;">
      <h3 style="font-size: 14px; font-weight: 600; margin-bottom: 8px; color: #111827;">${title}</h3>
      <div style="font-size: 13px;">
        ${rows.join('\n')}
      </div>
    </div>
  `;
}

export function openBasPrintView(bas: BasReturn, orgName: string): void {
  const now = new Date().toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const periodStart = new Date(bas.periodStart).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const periodEnd = new Date(bas.periodEnd).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const periodType = bas.periodType === 'QUARTERLY' ? 'Quarterly' : 'Monthly';

  const statusLabel: Record<string, string> = {
    DRAFT: 'Draft',
    LODGED: 'Recorded',
    PAID: 'Recorded + Payment Tracked',
    REJECTED: 'Rejected',
  };

  // Build PAYGW section
  const paygwRows = [
    row('W1 Total Salary/Wages', centsToAud(bas.w1TotalSalaryWagesCents)),
    row('W2 Amount Withheld', centsToAud(bas.w2AmountWithheldCents)),
  ];
  if (bas.w3AbnWithholdingCents > 0) {
    paygwRows.push(row('W3 ABN Withholding', centsToAud(bas.w3AbnWithholdingCents)));
  }
  paygwRows.push(
    row('W4 Total PAYGW', centsToAud(bas.w4TotalPAYGWCents), { bold: true, border: true }),
  );
  if (bas.w5VoluntaryAgreementCents > 0) {
    paygwRows.push(row('W5 Voluntary Agreement', centsToAud(bas.w5VoluntaryAgreementCents)));
  }

  // Build GST Sales section
  const gstSalesRows = [
    row('G1 Total Sales', centsToAud(bas.g1TotalSalesCents)),
    row('G2 Export Sales', centsToAud(bas.g2ExportSalesCents)),
    row('G3 Other GST-Free', centsToAud(bas.g3OtherGSTFreeCents)),
  ];
  if (bas.g4InputTaxedSalesCents > 0) {
    gstSalesRows.push(row('G4 Input Taxed Sales', centsToAud(bas.g4InputTaxedSalesCents)));
  }
  if (bas.g5GSTFreeSubtotalCents > 0) {
    gstSalesRows.push(
      row('G5 GST-Free Subtotal', centsToAud(bas.g5GSTFreeSubtotalCents), { indent: true }),
    );
  }
  gstSalesRows.push(
    row('G6 Total Sales Subject to GST', centsToAud(bas.g6TotalSalesSubjectCents), {
      indent: true,
    }),
  );
  if (bas.g7AdjustmentsCents !== 0) {
    gstSalesRows.push(row('G7 Adjustments', centsToAud(bas.g7AdjustmentsCents)));
  }
  gstSalesRows.push(
    row('G8 Total Sales After Adj', centsToAud(bas.g8TotalSalesAfterAdjCents), { indent: true }),
  );
  if (bas.g9ExportWithGSTCents > 0) {
    gstSalesRows.push(row('G9 Exports with GST', centsToAud(bas.g9ExportWithGSTCents)));
  }
  gstSalesRows.push(
    row('1A GST on Sales', centsToAud(bas.label1AGSTOnSalesCents), { bold: true, border: true }),
  );

  // Build GST Purchases section
  const gstPurchRows = [
    row('G10 Capital Purchases', centsToAud(bas.g10CapitalPurchasesCents)),
    row('G11 Non-Capital Purchases', centsToAud(bas.g11NonCapitalPurchasesCents)),
    row('G12 Total Purchases', centsToAud(bas.g12TotalPurchasesCents), { indent: true }),
  ];
  if (bas.g13InputTaxedPurchasesCents > 0) {
    gstPurchRows.push(
      row('G13 Input Taxed Purchases', centsToAud(bas.g13InputTaxedPurchasesCents)),
    );
  }
  if (bas.g15PrivateUsePurchasesCents > 0) {
    gstPurchRows.push(
      row('G15 Private Use Purchases', centsToAud(bas.g15PrivateUsePurchasesCents)),
    );
  }
  if (bas.g17TotalPurchasesSubjectCents > 0) {
    gstPurchRows.push(
      row('G17 Total Purchases Subject to GST', centsToAud(bas.g17TotalPurchasesSubjectCents), {
        indent: true,
      }),
    );
  }
  if (bas.g18AdjustmentsPurchCents !== 0) {
    gstPurchRows.push(row('G18 Adjustments (Purchases)', centsToAud(bas.g18AdjustmentsPurchCents)));
  }
  if (bas.g20PurchasesGSTCents > 0) {
    gstPurchRows.push(
      row('G20 GST on Purchases', centsToAud(bas.g20PurchasesGSTCents), { indent: true }),
    );
  }
  gstPurchRows.push(
    row('1B GST on Purchases', centsToAud(bas.label1BGSTPurchasesCents), {
      bold: true,
      border: true,
    }),
  );

  // GST Net
  const gstNetSection = `
    <div style="background: #f3f4f6; padding: 12px 16px; border-radius: 6px; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; font-size: 14px;">
        <span style="font-weight: 600;">GST Payable (1A - 1B)</span>
        <span style="font-weight: 700;">${centsToAud(bas.gstPayableCents)}</span>
      </div>
    </div>
  `;

  // PAYG Instalment section (if applicable)
  let paygiSection = '';
  if (bas.label5APayableCents > 0) {
    const paygiRows = [row('T1 Instalment Income', centsToAud(bas.t1InstalmentIncomeCents))];
    if (bas.t2InstalmentRateBasisPts > 0) {
      paygiRows.push(
        row('T2 Instalment Rate', `${(bas.t2InstalmentRateBasisPts / 100).toFixed(2)}%`),
      );
    }
    if (bas.t3VariedRateBasisPts > 0) {
      paygiRows.push(
        row('T3 New Varied Rate', `${(bas.t3VariedRateBasisPts / 100).toFixed(2)}%`),
      );
    }
    if (bas.t11CalculatedCents > 0) {
      paygiRows.push(row('T11 Calculated Amount', centsToAud(bas.t11CalculatedCents)));
    }
    if (bas.t9VariedAmountCents > 0) {
      paygiRows.push(row('T9 Varied Amount', centsToAud(bas.t9VariedAmountCents)));
    }
    paygiRows.push(
      row('5A PAYG Instalment Payable', centsToAud(bas.label5APayableCents), {
        bold: true,
        border: true,
      }),
    );
    paygiSection = section('PAYG Instalment (T1–T11, 5A)', paygiRows);
  }

  // FBT Instalment section (if applicable)
  let fbtSection = '';
  if (bas.f1AtoInstalmentCents > 0) {
    const fbtRows = [row('F1 ATO Instalment', centsToAud(bas.f1AtoInstalmentCents))];
    if (bas.f2EstimatedTotalFBTCents > 0) {
      fbtRows.push(row('F2 Estimated Total FBT', centsToAud(bas.f2EstimatedTotalFBTCents)));
    }
    if (bas.f3VariedAmountCents > 0) {
      fbtRows.push(row('F3 Varied Amount', centsToAud(bas.f3VariedAmountCents)));
    }
    fbtSection = section('FBT Instalment (F1-F4)', fbtRows);
  }

  // Credits section (if applicable)
  let creditsSection = '';
  if (
    bas.label5AInstalmentCreditCents > 0 ||
    bas.label5BVariationCreditCents > 0 ||
    bas.label6ADeferredInstalmentCents > 0 ||
    bas.label6BDeferredCreditCents > 0
  ) {
    const creditRows: string[] = [];
    if (bas.label5AInstalmentCreditCents > 0) {
      creditRows.push(
        row('5A PAYG Instalment Credit', centsToAud(bas.label5AInstalmentCreditCents)),
      );
    }
    if (bas.label5BVariationCreditCents > 0) {
      creditRows.push(row('5B Variation Credit', centsToAud(bas.label5BVariationCreditCents)));
    }
    if (bas.label6ADeferredInstalmentCents > 0) {
      creditRows.push(
        row('6A Deferred Instalment', centsToAud(bas.label6ADeferredInstalmentCents)),
      );
    }
    if (bas.label6BDeferredCreditCents > 0) {
      creditRows.push(row('6B Deferred Credit', centsToAud(bas.label6BDeferredCreditCents)));
    }
    creditsSection = section('Credits (5A-6B)', creditRows);
  }

  // Fuel Tax Credits (if applicable)
  let fuelSection = '';
  if (bas.label7DFuelTaxCreditCents > 0) {
    const fuelRows = [
      row('7C Eligible Litres', bas.label7CEligibleLitres.toLocaleString()),
      row('7D Fuel Tax Credit', centsToAud(bas.label7DFuelTaxCreditCents), {
        bold: true,
        border: true,
      }),
    ];
    fuelSection = section('Fuel Tax Credits (7C-7D)', fuelRows);
  }

  // WET (if applicable)
  let wetSection = '';
  if (bas.label1CNetWETPayableCents > 0) {
    wetSection = section('Wine Equalisation Tax (1C)', [
      row('1C Net WET Payable', centsToAud(bas.label1CNetWETPayableCents), { bold: true }),
    ]);
  }

  // LCT (if applicable)
  let lctSection = '';
  if (bas.label7ALCTPayableCents > 0 || bas.label7BLCTRefundableCents > 0) {
    const lctRows: string[] = [];
    if (bas.label7ALCTPayableCents > 0) {
      lctRows.push(row('7A LCT Payable', centsToAud(bas.label7ALCTPayableCents)));
    }
    if (bas.label7BLCTRefundableCents > 0) {
      lctRows.push(row('7B LCT Refundable', centsToAud(bas.label7BLCTRefundableCents)));
    }
    lctSection = section('Luxury Car Tax (7A-7B)', lctRows);
  }

  // ATO Reference
  let atoRefSection = '';
  if (bas.atoReferenceNumber) {
    atoRefSection = `
      <div style="background: #ecfdf5; border: 1px solid #86efac; padding: 12px 16px; border-radius: 6px; margin-bottom: 20px;">
        <div style="font-size: 13px; color: #166534;">
          <strong>ATO Reference:</strong> ${bas.atoReferenceNumber}
        </div>
      </div>
    `;
  }

  // Payment due date
  let paymentDueSection = '';
  if (bas.paymentDueDate) {
    const dueDate = new Date(bas.paymentDueDate).toLocaleDateString('en-AU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    paymentDueSection = `<div style="font-size: 12px; color: #6b7280; margin-top: 4px;">Payment due: ${dueDate}</div>`;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Business Activity Statement - ${orgName}</title>
  <style>
    @media print {
      body { margin: 0; padding: 20px; }
      .no-print { display: none !important; }
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #111827;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px 20px;
      line-height: 1.5;
    }
    hr { border: none; border-top: 2px solid #e5e7eb; margin: 20px 0; }
  </style>
</head>
<body>
  <div style="text-align: center; margin-bottom: 30px;">
    <h1 style="font-size: 22px; font-weight: 700; margin: 0 0 4px 0; color: #111827;">
      Business Activity Statement
    </h1>
    <p style="font-size: 16px; font-weight: 600; color: #374151; margin: 0 0 4px 0;">
      ${orgName}
    </p>
    <p style="font-size: 14px; color: #6b7280; margin: 0;">
      ${periodType} &mdash; ${periodStart} to ${periodEnd}
    </p>
    <p style="font-size: 12px; color: #9ca3af; margin: 4px 0 0 0;">
      Status: ${statusLabel[bas.status] || bas.status}
    </p>
  </div>

  <hr />

  ${atoRefSection}

  ${section('PAYGW (W1-W5)', paygwRows)}
  ${section('GST on Sales (G1-G9, 1A)', gstSalesRows)}
  ${section('GST on Purchases (G10-G20, 1B)', gstPurchRows)}
  ${gstNetSection}
  ${paygiSection}
  ${fbtSection}
  ${creditsSection}
  ${wetSection}
  ${lctSection}
  ${fuelSection}

  <hr />

  <div style="background: #f3f4f6; padding: 16px 20px; border-radius: 8px; margin-bottom: 20px;">
    <div style="display: flex; justify-content: space-between; align-items: center;">
      <div>
        <div style="font-size: 16px; font-weight: 700;">Label 9 &mdash; Total Payable</div>
        <div style="font-size: 11px; color: #6b7280; margin-top: 2px;">
          GST payable + W4${bas.label5APayableCents > 0 ? ' + 5A' : ''}${bas.f1AtoInstalmentCents > 0 ? ' + F1' : ''}${bas.label1CNetWETPayableCents > 0 ? ' + 1C' : ''}${bas.label7ALCTPayableCents > 0 ? ' + 7A' : ''}${bas.label7BLCTRefundableCents > 0 ? ' - 7B' : ''}${bas.label7DFuelTaxCreditCents > 0 ? ' - 7D' : ''}${bas.label5AInstalmentCreditCents > 0 || bas.label5BVariationCreditCents > 0 ? ' - credits' : ''}
        </div>
        ${paymentDueSection}
      </div>
      <div style="font-size: 22px; font-weight: 700;">
        ${centsToAud(bas.totalPayableCents)}
      </div>
    </div>
  </div>

  <hr />

  <div style="text-align: center; font-size: 11px; color: #9ca3af; margin-top: 30px;">
    <p>Generated by ClearCompliance on ${now}</p>
    <p style="margin-top: 4px;">
      This document is for internal record-keeping purposes only. It does not constitute
      a lodgment with the Australian Taxation Office. Lodge your BAS via the ATO Business
      Portal or your registered tax agent.
    </p>
  </div>

  <script>
    // Auto-trigger print dialog after a short delay to allow rendering
    setTimeout(function() { window.print(); }, 500);
  </script>
</body>
</html>`;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
  }
}
