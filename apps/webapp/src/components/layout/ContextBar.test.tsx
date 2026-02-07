import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, cleanup } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';

afterEach(cleanup);

vi.mock('@/contexts/PeriodContext', () => ({
  usePeriodContext: vi.fn(() => ({
    selectedPeriod: {
      id: 'period-1',
      periodType: 'QUARTERLY',
      startDate: '2026-01-01T00:00:00.000Z',
      endDate: '2026-03-31T23:59:59.999Z',
      status: 'OPEN',
      version: 1,
      lockedAt: null,
    },
    setSelectedPeriod: vi.fn(),
    selectPeriodById: vi.fn(),
    periods: [
      {
        id: 'period-1',
        periodType: 'QUARTERLY',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-03-31T23:59:59.999Z',
        status: 'OPEN',
        version: 1,
        lockedAt: null,
      },
    ],
    isLoading: false,
  })),
}));

import { ContextBar } from './ContextBar';

describe('ContextBar', () => {
  it('should render organisation name from AuthContext', () => {
    renderWithProviders(<ContextBar />);

    // The default test organisation from test-utils is "Test Organisation"
    // Multiple elements may contain this text (e.g. navbar + context bar)
    const matches = screen.getAllByText('Test Organisation');
    expect(matches.length).toBeGreaterThan(0);
  });

  it('should render selected period info', () => {
    renderWithProviders(<ContextBar />);

    // Verify the combobox has the correct selected value for the period
    const periodSelect = screen.getByRole('combobox');
    expect(periodSelect).toHaveValue('period-1');
  });

  it('should show OPEN status badge', () => {
    const { container } = renderWithProviders(<ContextBar />);

    // The PeriodStatusBadge renders a <span> with the status text
    // Use a more targeted query to find just the badge (not the option text)
    const badge = container.querySelector('span.rounded');
    expect(badge).toHaveTextContent('OPEN');
  });
});
