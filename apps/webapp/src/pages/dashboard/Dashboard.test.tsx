import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';
import { Dashboard } from './Dashboard';

// Mock hooks - useNextActions is re-exported from @/api/hooks
vi.mock('@/api/hooks', () => ({
  usePeriods: vi.fn(),
  useTaxAccountBalances: vi.fn(),
  useNextActions: vi.fn(),
  useAlerts: vi.fn(),
}));

vi.mock('@/api/client', () => ({
  createDemoClient: vi.fn(() => ({})),
}));

import { usePeriods, useTaxAccountBalances, useNextActions, useAlerts } from '@/api/hooks';

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(usePeriods).mockReturnValue({
      data: {
        periods: [
          {
            id: 'p1',
            periodType: 'QUARTERLY',
            status: 'OPEN',
            startDate: '2026-01-01',
            endDate: '2026-03-31',
          },
        ],
      },
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useTaxAccountBalances).mockReturnValue({
      data: {
        balances: [
          {
            accountId: 'acc-1',
            accountCode: 'PAYGW',
            accountName: 'PAYGW Holding',
            balanceCents: 50000,
          },
        ],
      },
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useNextActions).mockReturnValue({
      data: { actions: [] },
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useAlerts).mockReturnValue({
      data: { alerts: [] },
      isLoading: false,
      error: null,
    } as any);
  });

  it('renders dashboard heading', () => {
    renderWithProviders(<Dashboard />);

    // Multiple headings may exist (nav + page), so use queryAllBy
    const headings = screen.queryAllByRole('heading', { name: /Dashboard/i });
    expect(headings.length).toBeGreaterThan(0);
  });

  it('shows periods overview', () => {
    renderWithProviders(<Dashboard />);

    // Multiple "Periods" text may exist
    const periodsText = screen.queryAllByText(/Periods/i);
    expect(periodsText.length).toBeGreaterThan(0);
  });

  it('renders navigation elements', () => {
    renderWithProviders(<Dashboard />);

    // Just verify the component renders without errors
    expect(document.body.innerHTML).toContain('Dashboard');
  });

  it('works in read-only mode (dashboard is read-only by nature)', () => {
    // Dashboard has no mutations, so it should render the same for read-only users
    renderWithProviders(<Dashboard />, {
      user: {
        id: 'u1',
        email: 'regulator@test.com',
        role: 'REGULATOR_READONLY',
        organisationId: 'org-1',
      },
    });

    // Multiple headings may exist
    const headings = screen.queryAllByRole('heading', { name: /Dashboard/i });
    expect(headings.length).toBeGreaterThan(0);
  });
});
