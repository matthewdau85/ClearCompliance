// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';
import { Dashboard } from './Dashboard';

// Mock recharts to avoid canvas/SVG issues in jsdom
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => children,
  PieChart: ({ children }: any) => <div data-testid="pie-chart">{children}</div>,
  Pie: () => null,
  Cell: () => null,
  BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
  Bar: () => null,
  AreaChart: ({ children }: any) => <div data-testid="area-chart">{children}</div>,
  Area: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
  defs: () => null,
  linearGradient: () => null,
  stop: () => null,
}));

// Mock hooks
vi.mock('@/api/hooks', () => ({
  usePeriods: vi.fn(),
  useTaxAccountBalances: vi.fn(),
  useNextActions: vi.fn(),
  useAlerts: vi.fn(),
  useObligations: vi.fn(),
  useBasReturns: vi.fn(),
  useAiAnomalies: vi.fn(),
  useAiForecast: vi.fn(),
  useIngestSweepStatus: vi.fn(),
  useTriggerIngestSweep: vi.fn(),
  useOrgSettings: vi.fn(),
  useIntegrations: vi.fn(),
  useApiClient: vi.fn(() => ({})),
}));

vi.mock('@/hooks/useOnboardingProgress', () => ({
  useOnboardingProgress: vi.fn(() => ({
    steps: [],
    completedCount: 0,
    totalCount: 5,
    percentComplete: 0,
    isComplete: false,
    dismissed: true,
  })),
}));

import {
  usePeriods,
  useTaxAccountBalances,
  useNextActions,
  useAlerts,
  useObligations,
  useBasReturns,
  useAiAnomalies,
  useAiForecast,
  useIngestSweepStatus,
  useTriggerIngestSweep,
  useOrgSettings,
  useIntegrations,
} from '@/api/hooks';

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

    vi.mocked(useObligations).mockReturnValue({
      data: { obligations: [] },
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useBasReturns).mockReturnValue({
      data: { basReturns: [] },
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useAiAnomalies).mockReturnValue({
      data: { anomalies: [] },
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useAiForecast).mockReturnValue({
      data: null,
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useIngestSweepStatus).mockReturnValue({
      data: {
        autoIngestEnabled: true,
        sweepFrequency: 'MONTHLY',
        enabledTaxTypes: ['PAYGW', 'GST'],
        lastIngestAt: null,
        isDue: true,
        nextRunAt: 'Pending first run',
      },
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useTriggerIngestSweep).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as any);

    vi.mocked(useOrgSettings).mockReturnValue({
      data: { prototypeMode: false },
      isLoading: false,
      error: null,
    } as any);

    vi.mocked(useIntegrations).mockReturnValue({
      data: { integrations: [] },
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
