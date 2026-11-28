// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  BAS_SUMMARY_DISCLAIMER,
  buildSetAsideView,
  findUnexplainedJargon,
  formatDollars,
  summariseBas,
} from './basSummary.js';

describe('basSummary', () => {
  it('explains each figure in plain language and leaves out figures not produced', () => {
    const lines = summariseBas({ label1ACents: 11000, label1BCents: 5500, label9Cents: 5500 });
    expect(lines.map((l) => l.label)).toEqual(['1A', '1B', '9']);
    expect(lines[0]!.plainName).toBe('GST on sales');
    expect(lines[0]!.explanation).toMatch(/not your money/);
    expect(lines[2]!.plainName).toBe('Total amount to pay');
  });

  it('throws on a field with no glossary entry instead of silently dropping it', () => {
    expect(() => summariseBas({ unknownFieldCents: 100 } as never)).toThrow(/No plain-language glossary/);
  });

  it('the disclaimer says plainly that this is not a money-safety promise', () => {
    expect(BAS_SUMMARY_DISCLAIMER).toMatch(/does not promise your money is safe/);
    expect(BAS_SUMMARY_DISCLAIMER).toMatch(/not tax advice/);
  });

  it('set-aside view sorts by due date, totals, and drops $0 items', () => {
    const view = buildSetAsideView([
      { name: 'GST you owe', amountCents: 5500, dueDate: '2026-12-28' },
      { name: 'Tax taken from staff pay', amountCents: 12000, dueDate: '2026-12-21' },
      { name: 'Pay-as-you-go instalment', amountCents: 0, dueDate: '2026-12-21' },
    ]);
    expect(view.items.map((i) => i.name)).toEqual(['Tax taken from staff pay', 'GST you owe']);
    expect(view.totalCents).toBe(17500);
    expect(view.earliestDueDate).toBe('2026-12-21');
    expect(view.disclaimer).toBe(BAS_SUMMARY_DISCLAIMER);
  });

  it('an empty set-aside view has a null earliest date, not a fake one', () => {
    const view = buildSetAsideView([]);
    expect(view.totalCents).toBe(0);
    expect(view.earliestDueDate).toBeNull();
  });

  it('jargon check catches unexplained technical terms', () => {
    const lines = summariseBas({ label1ACents: 11000 });
    const text = lines.map((l) => `${l.plainName} ${l.explanation}`).join(' ');
    expect(findUnexplainedJargon(text)).toEqual([]);
    expect(findUnexplainedJargon('Your PAYGW position under Div 45 is fine.')).toEqual(
      expect.arrayContaining(['PAYGW', 'Div 45']),
    );
  });

  it('formats dollars for display', () => {
    expect(formatDollars(12345)).toBe('$123.45');
    expect(formatDollars(-500)).toBe('-$5.00');
    expect(formatDollars(0)).toBe('$0.00');
  });
});
