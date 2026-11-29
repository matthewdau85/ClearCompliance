// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tooltip Content Map
 *
 * Field-level help content for contextual tooltips.
 * Keyed by field ID used via <ContextualTooltip fieldId="..." />.
 *
 * @module @clearcompliance/webapp
 */

export interface TooltipEntry {
  title: string;
  description: string;
}

export const TOOLTIP_CONTENT: Record<string, TooltipEntry> = {
  // ── BAS GST Sales Fields ──────────────────────────────────────
  'bas-g1': {
    title: 'G1 — Total Sales',
    description:
      'Total sales and income for the period including GST. This is the gross figure before any exclusions.',
  },
  'bas-g2': {
    title: 'G2 — Export Sales',
    description: 'GST-free export sales of goods and services to overseas customers.',
  },
  'bas-g3': {
    title: 'G3 — Other GST-Free Sales',
    description:
      'Other GST-free sales such as basic food, medical services, education, and financial supplies.',
  },
  'bas-g4': {
    title: 'G4 — Input Taxed Sales',
    description:
      'Sales of input-taxed items like residential rent and financial supplies where no GST is charged.',
  },
  'bas-g5': {
    title: 'G5 — GST-Free Subtotal',
    description: 'Sum of G2 + G3 + G4. Total sales not subject to GST.',
  },
  'bas-g6': {
    title: 'G6 — Total Sales Subject to GST',
    description: 'G1 minus G5. The portion of total sales on which GST applies.',
  },
  'bas-g7': {
    title: 'G7 — Adjustments',
    description:
      'Adjustments for bad debts, changes in use, or corrections from prior periods that affect GST on sales.',
  },
  'bas-g8': {
    title: 'G8 — Total After Adjustments',
    description: 'G6 adjusted by G7. The final sales amount used for GST calculation.',
  },
  'bas-g9': {
    title: 'G9 — Export Sales with GST',
    description: 'Exports that are not GST-free (rare). Most exports are GST-free at G2.',
  },

  // ── BAS GST Purchase Fields ───────────────────────────────────
  'bas-g10': {
    title: 'G10 — Capital Purchases',
    description:
      'Purchases of capital assets (equipment, vehicles, property) that include GST. Creditable input tax can be claimed.',
  },
  'bas-g11': {
    title: 'G11 — Non-Capital Purchases',
    description:
      'Operating expenses and non-capital purchases that include GST — supplies, services, rent, utilities.',
  },
  'bas-g12': {
    title: 'G12 — Total Purchases',
    description: 'G10 + G11. Total purchases for the period.',
  },
  'bas-g13': {
    title: 'G13 — Input Taxed Purchases',
    description:
      'Purchases related to making input-taxed sales where GST credits cannot be claimed.',
  },
  'bas-g14': {
    title: 'G14 — Subtotal Purchases',
    description: 'G12 minus G13. Purchases on which input tax credits may be claimable.',
  },
  'bas-g15': {
    title: 'G15 — Private/Non-Deductible',
    description:
      'Private or non-deductible portion of purchases. GST credits cannot be claimed on these.',
  },
  'bas-g16': {
    title: 'G16 — Subtotal After Private Use',
    description: 'G14 minus G15. Purchases eligible for input tax credits.',
  },
  'bas-g17': {
    title: 'G17 — Purchases Subject to GST',
    description: 'The final purchases amount from which input tax credits are calculated.',
  },
  'bas-g18': {
    title: 'G18 — Purchase Adjustments',
    description:
      'Adjustments to purchase GST credits — changes in use, bad debts recovered, prior period corrections.',
  },
  'bas-g19': {
    title: 'G19 — Total After Adjustments',
    description: 'G17 adjusted by G18. Final purchases amount for GST credit calculation.',
  },
  'bas-g20': {
    title: 'G20 — Purchases GST',
    description: 'GST included in purchases (1/11 of G19). This is the input tax credit amount.',
  },

  // ── BAS PAYGW Fields ──────────────────────────────────────────
  'bas-w1': {
    title: 'W1 — Total Salary & Wages',
    description:
      'Gross salaries and wages paid to employees during the period, including super salary sacrifice.',
  },
  'bas-w2': {
    title: 'W2 — Amount Withheld',
    description: 'PAYG tax withheld from employee salary and wages per ATO tax tables.',
  },
  'bas-w3': {
    title: 'W3 — Other Amounts Withheld',
    description:
      'Amounts withheld from payments other than salary and wages (e.g. investment income where no TFN was quoted).',
  },
  'bas-w4': {
    title: 'W4 — No-ABN Withholding',
    description:
      'Amounts withheld from payments where no ABN was quoted (47% withholding rate). The total PAYG withholding is W5, not W4.',
  },
  'bas-w5': {
    title: 'W5 — Total PAYGW Withheld',
    description: 'Total PAYG withholding for the period (W2 + W4 + W3) to be remitted to the ATO.',
  },

  // ── BAS Labels ────────────────────────────────────────────────
  'bas-1a': {
    title: '1A — GST on Sales',
    description: 'GST collected on sales (1/11 of G8). This is the GST you owe the ATO.',
  },
  'bas-1b': {
    title: '1B — GST on Purchases',
    description:
      'GST paid on purchases (1/11 of G19). This is the input tax credit you can claim back.',
  },
  'bas-1c': {
    title: '1C — Net WET Payable',
    description: 'Wine equalisation tax payable for the period (enters 8A).',
  },
  'bas-5a': {
    title: '5A — PAYG Instalment Payable',
    description:
      'PAYG income tax instalment payable for the period (T11 under the rate method, T9 under the amount method). Added into 8A.',
  },
  'bas-5b': {
    title: '5B — Variation Credit',
    description:
      'Credit from varying your PAYG instalment amount. Used when your income has changed significantly.',
  },
  'bas-6a': {
    title: '6A — Deferred Instalment',
    description: 'Deferred PAYG instalment from a prior period being applied to this BAS.',
  },
  'bas-6b': {
    title: '6B — Deferred Credit',
    description: 'Deferred credit amount from a prior period being applied to this BAS.',
  },
  'bas-t1': {
    title: 'T1 — Instalment Income',
    description:
      'Instalment income for the quarter — the base the PAYG instalment is calculated on.',
  },
  'bas-t2': {
    title: 'T2 — Instalment Rate',
    description:
      'ATO-notified instalment rate. The instalment is T1 × T2 (T11) unless you vary it.',
  },
  'bas-t4': {
    title: 'T4 — Variation Reason Code',
    description:
      'Reason code for varying the instalment. T4 is a code, not an amount — the calculated instalment is T11.',
  },
  'bas-t9': {
    title: 'T9 — Varied Instalment Amount',
    description: 'Varied instalment amount you chose instead of the ATO-calculated amount.',
  },
  'bas-f1': {
    title: 'F1 — FBT Instalment',
    description: 'ATO-notified fringe benefits tax instalment for the period.',
  },
  'bas-f2': {
    title: 'F2 — Estimated Total FBT',
    description: 'Estimated total fringe benefits tax for the FBT year.',
  },
  'bas-f3': {
    title: 'F3 — Varied FBT Amount',
    description: 'Varied FBT instalment amount you chose instead of the ATO-notified instalment.',
  },
  'bas-7a': {
    title: '7A — LCT Payable',
    description: 'Luxury car tax payable on cars above the threshold (also shown as 1E).',
  },
  'bas-7b': {
    title: '7B — LCT Refundable',
    description: 'Luxury car tax refundable (also shown as 1F).',
  },
  'bas-7c': {
    title: '7C — Fuel Tax Credit Over-Claim',
    description:
      'Fuel tax credit over-claim in dollars for the period (enters 8A). Eligible litres are recorded separately — litres are not 7C.',
  },
  'bas-7d': {
    title: '7D — Fuel Tax Credit',
    description: 'Fuel tax credit amount claimed for the period (enters 8B).',
  },
  'bas-label9': {
    title: 'Label 9 — Total Payable',
    description:
      'Total amount payable on this BAS: 8A − 8B, where 8A = 1A + 1C + 1E + 4 + 5A + 6A + 7C and 8B = 1B + 1D + 1F + 5B + 6B + 7D.',
  },

  // ── Obligation Types ──────────────────────────────────────────
  'obligation-paygw': {
    title: 'PAYGW Obligation',
    description:
      'Pay As You Go Withholding — tax withheld from employee wages. Due to ATO on the 21st of the month following the quarter end.',
  },
  'obligation-gst': {
    title: 'GST Obligation',
    description:
      'Goods and Services Tax — 10% tax on most goods and services. Reported quarterly or monthly on BAS.',
  },
  'obligation-super': {
    title: 'Super Guarantee',
    description:
      'Employer super contributions (12% from 1 July 2025). Due within 28 days of the end of each quarter.',
  },
  'obligation-fbt': {
    title: 'FBT Obligation',
    description:
      'Fringe Benefits Tax — tax on non-cash employee benefits. FBT year runs April-March.',
  },
  'obligation-paygi': {
    title: 'PAYG Instalment',
    description:
      'PAYG Income Tax Instalments — pre-payments toward your annual income tax liability.',
  },

  // ── Alert Severities ──────────────────────────────────────────
  'severity-critical': {
    title: 'Critical Alert',
    description:
      'Immediate action required. Indicates a compliance breach, overdue obligation, or data integrity issue that needs urgent attention.',
  },
  'severity-error': {
    title: 'Error Alert',
    description:
      'A significant issue that needs attention soon — reconciliation variances, failed syncs, or calculation mismatches.',
  },
  'severity-warning': {
    title: 'Warning Alert',
    description:
      'A potential issue to monitor — approaching deadlines, unusual patterns, or configuration gaps.',
  },
  'severity-info': {
    title: 'Info Alert',
    description:
      'Informational — ATO rate changes detected, sync completions, or period lifecycle updates.',
  },

  // ── Reconciliation Statuses ───────────────────────────────────
  'recon-balanced': {
    title: 'Balanced',
    description:
      'Expected tax amounts match actual allocated amounts. No variance detected — compliance is on track.',
  },
  'recon-unbalanced': {
    title: 'Unbalanced',
    description:
      'Expected amounts differ from allocated amounts. Review variances and adjust allocations before lodging BAS.',
  },
  'recon-not-run': {
    title: 'Not Run',
    description:
      'Reconciliation has not been run for this period yet. Run reconciliation after allocating tax amounts.',
  },

  // ── Workflow Steps ────────────────────────────────────────────
  'step-ingest': {
    title: 'Step 1: Data Ingestion',
    description:
      'Connect your accounting software and bank feeds. Sync transactions into the ledger for the current period.',
  },
  'step-reconcile': {
    title: 'Step 2: Reconciliation',
    description:
      'Compare expected tax amounts against actual allocated amounts. Resolve any variances before proceeding.',
  },
  'step-review': {
    title: 'Step 3: BAS Review',
    description:
      'Review the auto-generated BAS return. Adjust fields if needed (G7, G15, G18, etc.) before lodging.',
  },
  'step-lodge': {
    title: 'Step 4: Lodge & Evidence',
    description:
      'Submit the BAS to the ATO and generate an evidence pack with cryptographic integrity proofs.',
  },
  'step-pay': {
    title: 'Step 5: Payment',
    description:
      'Pay the BAS amount via PayTo, BPAY, NPP, or EFT. Track payment status and ATO confirmation.',
  },

  // ── Tax Types ─────────────────────────────────────────────────
  'tax-paygw': {
    title: 'PAYGW',
    description:
      'Pay As You Go Withholding — amounts withheld from employee salaries per ATO tax tables.',
  },
  'tax-gst': {
    title: 'GST',
    description: 'Goods and Services Tax — 10% tax on most Australian goods and services.',
  },
  'tax-super': {
    title: 'Superannuation',
    description:
      'Employer superannuation guarantee contributions at the current rate (11.5% FY2025).',
  },
  'tax-fbt': {
    title: 'FBT',
    description: 'Fringe Benefits Tax — tax payable on non-cash benefits provided to employees.',
  },
  'tax-wet': {
    title: 'WET',
    description: 'Wine Equalisation Tax — 29% tax on the wholesale value of wine products.',
  },
  'tax-lct': {
    title: 'LCT',
    description:
      'Luxury Car Tax — tax on vehicles above the LCT threshold ($89,332 for fuel-efficient, $76,950 otherwise for FY2025).',
  },
  'tax-ftc': {
    title: 'FTC',
    description:
      'Fuel Tax Credits — credits for fuel used in heavy vehicles, machinery, and off-road activities.',
  },
};
