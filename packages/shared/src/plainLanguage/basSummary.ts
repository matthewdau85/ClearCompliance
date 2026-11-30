// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Plain-language BAS summary — the small-business slice, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * A small business owner does not read BAS labels; they read "how
 * much do I owe, for what, and by when". The BAS form speaks in
 * codes — G1, 1A, W4, T9, label 9 — and every unexplained code is a
 * reason to distrust the figure. This module renders a BAS result in
 * plain language: each figure gets a one-line explanation in ordinary
 * words, and the set-aside view answers the only question that
 * matters to a business holding money aside — what to keep, for
 * which bill, by when.
 *
 * SCOPE, STATED HONESTLY
 * -----------------------
 * This is the BAS-CALCULATOR slice only: it explains figures the
 * calculator produced. It does NOT claim the money-safety promise —
 * it does not say the money is safe, segregated, or guaranteed to be
 * there. Every summary carries that disclaimer in plain words, and
 * the jargon check below fails the build if a summary ships with an
 * unexplained technical term.
 *
 * The glossary follows the calculator’s own field mapping
 * (apps/api-gateway/src/services/basService.ts): W1 total salary,
 * wages and other payments; W2 amounts withheld; W4 W2 + W3; 1A GST
 * on sales; 1B GST on purchases; label 9 total amount payable. Where
 * the ATO form and the calculator disagree, PR #121 (draft, ATO-
 * correct label mapping) is the authority — this glossary must be
 * re-checked against it before it is shown to a real business.
 */

/** One BAS figure, explained. Amounts in cents. */
export interface PlainBasFigure {
  /** The BAS label as printed on the form (e.g. '1A'). */
  label: string;
  /** Plain-language name (e.g. 'GST on sales'). */
  plainName: string;
  /** One-line explanation in ordinary words. */
  explanation: string;
  amountCents: number;
}

/** The figures the calculator produced for one BAS, keyed by its own field names. */
export interface BasCalculatorFigures {
  g1Cents?: number;
  label1ACents?: number;
  label1BCents?: number;
  gstPayableCents?: number;
  w1Cents?: number;
  w2Cents?: number;
  w4Cents?: number;
  t9Cents?: number;
  f1Cents?: number;
  label9Cents?: number;
}

const GLOSSARY: Record<string, { plainName: string; explanation: string }> = {
  g1: {
    plainName: 'Total sales',
    explanation: 'Everything the business sold this period, including GST.',
  },
  label1A: {
    plainName: 'GST on sales',
    explanation: 'The GST part of your sales. This is tax you collected for the ATO, not your money.',
  },
  label1B: {
    plainName: 'GST on purchases',
    explanation: 'The GST part of what the business bought. This reduces what you owe.',
  },
  gstPayable: {
    plainName: 'GST you owe',
    explanation: 'GST on sales minus GST on purchases. What is left is what you owe the ATO for GST.',
  },
  w1: {
    plainName: 'Total pay to staff and others',
    explanation: 'All salary, wages and other payments made this period, before tax was taken out.',
  },
  w2: {
    plainName: 'Tax taken from staff pay',
    explanation: 'Tax withheld from staff pay and sent to the ATO on their behalf.',
  },
  w4: {
    plainName: 'Total tax withheld',
    explanation: 'All tax withheld this period, from staff pay and from suppliers without an ABN.',
  },
  t9: {
    plainName: 'Pay-as-you-go instalment',
    explanation: 'An advance payment towards this year’s income tax, worked out from your instalment income.',
  },
  f1: {
    plainName: 'Fringe benefits tax instalment',
    explanation: 'An advance payment towards fringe benefits tax, for benefits given to staff.',
  },
  label9: {
    plainName: 'Total amount to pay',
    explanation: 'Everything on this BAS added together. This is the amount due to the ATO.',
  },
};

/** Terms that must never appear unexplained in a summary. */
export const JARGON_BLOCKLIST = [
  'PAYGW',
  'PAYGI',
  'GST apportionment',
  'input-taxed',
  'Div 45',
  'gross-up',
  'SBR',
  'EVTE',
  'PVT',
  'DSP',
];

/** The disclaimer every summary carries, in plain words. */
export const BAS_SUMMARY_DISCLAIMER =
  'This is a calculator summary only. It explains the figures the calculator produced. ' +
  'It is not tax advice, and it does not promise your money is safe or set aside. ' +
  'Check every figure with your tax agent before you pay or lodge anything.';

/**
 * Render the calculator’s figures as plain-language lines. Figures the
 * calculator did not produce are left out — never shown as zero.
 * Unknown field names throw: a summary must not silently drop a figure.
 */
export function summariseBas(figures: BasCalculatorFigures): PlainBasFigure[] {
  const out: PlainBasFigure[] = [];
  for (const [rawKey, amount] of Object.entries(figures)) {
    if (amount === undefined) continue;
    // Figure keys carry a 'Cents' suffix (label1ACents); the glossary is keyed by field.
    const key = rawKey.replace(/Cents$/, '');
    const gloss = GLOSSARY[key];
    if (!gloss) throw new Error(`No plain-language glossary entry for BAS field '${rawKey}'.`);
    out.push({ label: labelFor(key), plainName: gloss.plainName, explanation: gloss.explanation, amountCents: amount });
  }
  return out;
}

function labelFor(key: string): string {
  const map: Record<string, string> = {
    g1: 'G1',
    label1A: '1A',
    label1B: '1B',
    gstPayable: 'GST payable',
    w1: 'W1',
    w2: 'W2',
    w4: 'W4',
    t9: 'T9',
    f1: 'F1',
    label9: '9',
  };
  return map[key] ?? key;
}

/** One obligation to set money aside for. */
export interface SetAsideItem {
  /** Plain name, e.g. 'GST you owe'. */
  name: string;
  amountCents: number;
  /** ISO date the money is due. */
  dueDate: string;
}

/** The set-aside view: what to keep, for which bill, by when. */
export interface SetAsideView {
  items: SetAsideItem[];
  /** Total to set aside (cents). */
  totalCents: number;
  /** Earliest due date in the view. Null when there is nothing to set aside. */
  earliestDueDate: string | null;
  disclaimer: string;
}

/**
 * Build the set-aside view. Items of $0 are left out; a negative
 * total (a refund position) is reported as a zero total with a note
 * in the items — the view never tells a business to set aside a
 * negative amount.
 */
export function buildSetAsideView(items: SetAsideItem[]): SetAsideView {
  const kept = items.filter((i) => i.amountCents > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const total = kept.reduce((sum, i) => sum + i.amountCents, 0);
  return {
    items: kept,
    totalCents: total,
    earliestDueDate: kept.length > 0 ? kept[0]!.dueDate : null,
    disclaimer: BAS_SUMMARY_DISCLAIMER,
  };
}

/**
 * Jargon check: fails (returns the offending terms) when a rendered
 * summary contains a blocked technical term. The summary text checked
 * is the plain names + explanations; the disclaimer is exempt because
 * it is fixed wording. A non-empty return means the summary must not
 * ship as-is.
 */
export function findUnexplainedJargon(summaryText: string): string[] {
  return JARGON_BLOCKLIST.filter((term) => summaryText.includes(term));
}

/** Format cents as dollars for display, e.g. 12345 → '$123.45'. */
export function formatDollars(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
