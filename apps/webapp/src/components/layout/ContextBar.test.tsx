// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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

    // PeriodSelector renders a custom combobox button with the period label
    const periodSelect = screen.getByRole('combobox', { name: /Select period/i });
    expect(periodSelect).toBeInTheDocument();
    expect(periodSelect).toHaveTextContent(/Q1 2026/);
  });

  it('should show OPEN status dot', () => {
    const { container } = renderWithProviders(<ContextBar />);

    // The PeriodSelector trigger shows a StatusDot (rounded-full colored dot)
    const dot = container.querySelector('span.rounded-full');
    expect(dot).toBeInTheDocument();
  });
});
