// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';
import { TrustAccountsPage } from './TrustAccountsPage';

// Mock recharts to avoid canvas/SVG issues in jsdom
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => children,
  AreaChart: ({ children }: any) => <div data-testid="area-chart">{children}</div>,
  Area: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}));

// Mock lucide-react icons - include all icons used by components in the render tree
vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('lucide-react')>();
  return {
    ...actual,
    Vault: (props: any) => <span data-testid="icon-vault" {...props} />,
    Shield: (props: any) => <span data-testid="icon-shield" {...props} />,
    Receipt: (props: any) => <span data-testid="icon-receipt" {...props} />,
    Users: (props: any) => <span data-testid="icon-users" {...props} />,
  };
});

// Mock hooks
vi.mock('@/api/hooks', () => ({
  useTrustAccounts: vi.fn(),
  useTrustAccountSummary: vi.fn(),
  useFundTrustAccount: vi.fn(),
  usePeriods: vi.fn(),
  useApiClient: vi.fn(() => ({})),
}));

import {
  useTrustAccounts,
  useTrustAccountSummary,
  useFundTrustAccount,
  usePeriods,
} from '@/api/hooks';

const mockFundMutateAsync = vi.fn();

describe('TrustAccountsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useFundTrustAccount).mockReturnValue({
      mutateAsync: mockFundMutateAsync,
      isPending: false,
    } as any);
  });

  function setupDefaults(overrides?: {
    accounts?: any[];
    summary?: any;
    periods?: any[];
    loadingAccounts?: boolean;
    loadingSummary?: boolean;
  }) {
    vi.mocked(useTrustAccounts).mockReturnValue({
      data: { accounts: overrides?.accounts ?? [] },
      isLoading: overrides?.loadingAccounts ?? false,
    } as any);

    vi.mocked(useTrustAccountSummary).mockReturnValue({
      data:
        overrides?.summary !== undefined
          ? { summary: overrides.summary }
          : {
              summary: {
                totalBalanceCents: 0,
                accounts: [],
              },
            },
      isLoading: overrides?.loadingSummary ?? false,
    } as any);

    vi.mocked(usePeriods).mockReturnValue({
      data: { periods: overrides?.periods ?? [] },
      isLoading: false,
    } as any);
  }

  it('renders page heading and description', () => {
    setupDefaults();
    renderWithProviders(<TrustAccountsPage />);

    // Use queryAll to handle jsdom double-rendering
    const headings = screen.queryAllByRole('heading', { name: /Trust Accounts/i });
    expect(headings.length).toBeGreaterThan(0);
    const descriptions = screen.queryAllByText(/Dedicated accounts|tax funds are held/i);
    expect(descriptions.length).toBeGreaterThan(0);
  });

  it('renders summary stat cards with labels', () => {
    setupDefaults({
      summary: {
        totalBalanceCents: 12500000,
        accounts: [
          { code: '2310', name: 'PAYGW Tax Obligation', balanceCents: 5000000 },
          { code: '2320', name: 'GST Tax Obligation', balanceCents: 4500000 },
          { code: '2330', name: 'Super Guarantee', balanceCents: 3000000 },
        ],
      },
    });
    const { container } = renderWithProviders(<TrustAccountsPage />);

    // Check stat card labels
    expect(container.innerHTML).toContain('Total Balance');
    expect(container.innerHTML).toContain('PAYGW Held');
    expect(container.innerHTML).toContain('GST Held');
    expect(container.innerHTML).toContain('Super Held');

    // Check descriptions
    expect(container.innerHTML).toContain('Across all trust accounts');
    expect(container.innerHTML).toContain('Pay As You Go Withholding');
    expect(container.innerHTML).toContain('Goods &amp; Services Tax');
    expect(container.innerHTML).toContain('Superannuation Guarantee');
  });

  it('shows loading placeholder in stat cards when summary is loading', () => {
    setupDefaults({ loadingSummary: true });
    vi.mocked(useTrustAccountSummary).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as any);
    const { container } = renderWithProviders(<TrustAccountsPage />);

    // When loading, the stat card values show '...'
    const allText = container.innerHTML;
    // Count occurrences of the loading placeholder in stat card values
    const matches = allText.match(/>\.\.\.(?:<|$)/g);
    // There should be at least 4 (one per stat card, possibly doubled by jsdom)
    expect(matches).not.toBeNull();
    expect(matches!.length).toBeGreaterThanOrEqual(4);
  });

  it('renders accounts table with data', () => {
    setupDefaults({
      accounts: [
        { accountId: 'acc-1', code: '2310', name: 'PAYGW Tax Obligation', balanceCents: 5000000 },
        { accountId: 'acc-2', code: '2320', name: 'GST Tax Obligation', balanceCents: 4500000 },
        { accountId: 'acc-3', code: '2330', name: 'Super Guarantee', balanceCents: 3000000 },
      ],
    });
    const { container } = renderWithProviders(<TrustAccountsPage />);

    // Table section
    expect(container.innerHTML).toContain('Trust Account Balances');

    // Table headers
    expect(container.innerHTML).toContain('Code');
    expect(container.innerHTML).toContain('Name');
    expect(container.innerHTML).toContain('Balance');

    // Account data
    expect(container.innerHTML).toContain('2310');
    expect(container.innerHTML).toContain('PAYGW Tax Obligation');
    expect(container.innerHTML).toContain('2320');
    expect(container.innerHTML).toContain('GST Tax Obligation');
    expect(container.innerHTML).toContain('2330');
  });

  it('shows loading state for accounts table', () => {
    setupDefaults({ loadingAccounts: true });
    renderWithProviders(<TrustAccountsPage />);

    const loadingTexts = screen.queryAllByText('Loading accounts...');
    expect(loadingTexts.length).toBeGreaterThan(0);
  });

  it('shows empty state when no accounts exist', () => {
    setupDefaults({ accounts: [] });
    renderWithProviders(<TrustAccountsPage />);

    const emptyTexts = screen.queryAllByText('No trust accounts yet');
    expect(emptyTexts.length).toBeGreaterThan(0);
  });

  it('shows Fund Account button and toggles fund form', () => {
    setupDefaults({
      accounts: [
        { accountId: 'acc-1', code: '2310', name: 'PAYGW Tax Obligation', balanceCents: 5000000 },
      ],
      periods: [
        {
          id: 'p1',
          status: 'OPEN',
          periodType: 'QUARTERLY',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
      ],
    });
    const { container } = renderWithProviders(<TrustAccountsPage />);

    // Fund Account button in the header (use last to target real React-connected element)
    const fundButtons = screen.queryAllByRole('button', { name: /Fund Account/i });
    expect(fundButtons.length).toBeGreaterThan(0);

    // Form should not be visible initially
    expect(container.innerHTML).not.toContain('Fund Trust Account');

    // Click the last button (real React-connected one in double-render)
    fireEvent.click(fundButtons[fundButtons.length - 1]);
    expect(container.innerHTML).toContain('Fund Trust Account');
    expect(container.innerHTML).toContain('Amount ($)');
    expect(container.innerHTML).toContain('Period');

    // Header button should now say "Cancel"
    const cancelButtons = screen.queryAllByRole('button', { name: /Cancel/i });
    expect(cancelButtons.length).toBeGreaterThan(0);

    // Click Cancel to hide form
    fireEvent.click(cancelButtons[cancelButtons.length - 1]);
    expect(container.innerHTML).not.toContain('Fund Trust Account');
  });

  it('submits fund form with correct data', async () => {
    mockFundMutateAsync.mockResolvedValue({});
    setupDefaults({
      accounts: [
        { accountId: 'acc-1', code: '2310', name: 'PAYGW Tax Obligation', balanceCents: 5000000 },
      ],
      periods: [
        {
          id: 'p1',
          status: 'OPEN',
          periodType: 'QUARTERLY',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
      ],
    });
    const { container } = renderWithProviders(<TrustAccountsPage />);

    // Open the fund form (use last button - real React-connected one)
    const fundButtons = screen.queryAllByRole('button', { name: /Fund Account/i });
    fireEvent.click(fundButtons[fundButtons.length - 1]);

    // After opening, find selects in the form (use last matching elements)
    const selects = container.querySelectorAll('select');
    const accountSelect = selects[selects.length - 2] as HTMLSelectElement;
    const periodSelect = selects[selects.length - 1] as HTMLSelectElement;

    fireEvent.change(accountSelect, { target: { value: 'acc-1' } });

    // Fill in amount (use last matching input)
    const amountInputs = container.querySelectorAll('input[placeholder="10000.00"]');
    fireEvent.change(amountInputs[amountInputs.length - 1], { target: { value: '25000' } });

    fireEvent.change(periodSelect, { target: { value: 'p1' } });

    // Submit - after toggle, header says "Cancel", so "Fund Account" button is the form submit
    const allFundButtons = screen.queryAllByRole('button', { name: /Fund Account/i });
    fireEvent.click(allFundButtons[allFundButtons.length - 1]);

    // The form now opens a confirmation modal; confirm it (modal's "Fund Account" is last)
    const confirmButtons = screen.queryAllByRole('button', { name: /Fund Account/i });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() =>
      expect(mockFundMutateAsync).toHaveBeenCalledWith({
        accountId: 'acc-1',
        amountCents: 2500000,
        periodId: 'p1',
        description: 'Manual trust account funding',
      }),
    );
  });

  it('renders area chart when accounts data exists', () => {
    setupDefaults({
      accounts: [
        { accountId: 'acc-1', code: '2310', name: 'PAYGW Tax Obligation', balanceCents: 5000000 },
        { accountId: 'acc-2', code: '2320', name: 'GST Tax Obligation', balanceCents: 4500000 },
      ],
    });
    const { container } = renderWithProviders(<TrustAccountsPage />);

    const areaCharts = container.querySelectorAll('[data-testid="area-chart"]');
    expect(areaCharts.length).toBeGreaterThan(0);
  });

  it('does not render area chart when no accounts exist', () => {
    setupDefaults({ accounts: [] });
    const { container } = renderWithProviders(<TrustAccountsPage />);

    const areaCharts = container.querySelectorAll('[data-testid="area-chart"]');
    expect(areaCharts.length).toBe(0);
  });

  it('renders for read-only user without errors', () => {
    // The TrustAccountsPage does not have built-in read-only checks at the
    // component level. Read-only enforcement relies on API-level RBAC.
    // This test verifies the page renders for a read-only user without crashing.
    setupDefaults({
      accounts: [
        { accountId: 'acc-1', code: '2310', name: 'PAYGW Tax Obligation', balanceCents: 5000000 },
      ],
      summary: {
        totalBalanceCents: 5000000,
        accounts: [{ code: '2310', name: 'PAYGW Tax Obligation', balanceCents: 5000000 }],
      },
    });
    renderWithProviders(<TrustAccountsPage />, {
      user: {
        id: 'u1',
        email: 'regulator@test.com',
        role: 'REGULATOR_READONLY' as any,
        organisationId: 'org-1',
      },
    });

    // Page should render all sections for read-only user
    const headings = screen.queryAllByRole('heading', { name: /Trust Accounts/i });
    expect(headings.length).toBeGreaterThan(0);
    const { container } = document.body.querySelector('div')
      ? { container: document.body }
      : { container: document.body };
    expect(container.innerHTML).toContain('Total Balance');
    expect(container.innerHTML).toContain('2310');
  });

  it('only shows OPEN periods in the fund form period dropdown', () => {
    setupDefaults({
      accounts: [
        { accountId: 'acc-1', code: '2310', name: 'PAYGW Tax Obligation', balanceCents: 5000000 },
      ],
      periods: [
        {
          id: 'p1',
          status: 'OPEN',
          periodType: 'QUARTERLY',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
        {
          id: 'p2',
          status: 'LOCKED',
          periodType: 'MONTHLY',
          startDate: '2025-10-01',
          endDate: '2025-10-31',
        },
      ],
    });
    const { container } = renderWithProviders(<TrustAccountsPage />);

    // Open the fund form (use last button - real React-connected one)
    const fundButtons = screen.queryAllByRole('button', { name: /Fund Account/i });
    fireEvent.click(fundButtons[fundButtons.length - 1]);

    // The period dropdown is the last select in the form
    const selects = container.querySelectorAll('select');
    const periodSelect = selects[selects.length - 1] as HTMLSelectElement;
    expect(periodSelect).toBeTruthy();
    const options = periodSelect.querySelectorAll('option');
    // "Select period..." + 1 OPEN period = 2 options
    expect(options.length).toBe(2);
    expect(options[0].textContent).toBe('Select period...');
    expect(options[1].value).toBe('p1');
  });
});
