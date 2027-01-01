import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { InlineLedgerSummary } from './InlineLedgerSummary';

function renderGap(allocationGapCents: number | null, isAllocationComplete: boolean) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <InlineLedgerSummary
        periodId="period-a"
        entryCount={2}
        totalDebitsCents={10000}
        totalCreditsCents={20000}
        allocationGapCents={allocationGapCents}
        isAllocationComplete={isAllocationComplete}
      />
    </MemoryRouter>,
  );
}

describe('InlineLedgerSummary allocation gap', () => {
  it('renders missing amounts as unavailable and announces the error', () => {
    const html = renderGap(null, true);
    expect(html).toContain('Unavailable');
    expect(html).toContain('role="alert"');
    expect(html).not.toContain('$0.00');
  });
  it('retains a genuine known zero without the unavailable warning', () => {
    const html = renderGap(0, true);
    expect(html).toContain('$0.00');
    expect(html).not.toContain('Unavailable');
  });
});
