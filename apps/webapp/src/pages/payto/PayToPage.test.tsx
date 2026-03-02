// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';
import { PayToPage } from './PayToPage';

// Mock recharts to avoid canvas/SVG issues in jsdom
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => children,
  PieChart: ({ children }: any) => <div data-testid="pie-chart">{children}</div>,
  Pie: () => null,
  Cell: () => null,
  BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

// Mock hooks
vi.mock('@/api/hooks', () => ({
  usePayToAgreements: vi.fn(),
  useCreatePayToAgreement: vi.fn(),
  useUpdatePayToAgreement: vi.fn(),
  usePayToPayments: vi.fn(),
  useApiClient: vi.fn(() => ({})),
}));

import {
  usePayToAgreements,
  useCreatePayToAgreement,
  useUpdatePayToAgreement,
  usePayToPayments,
} from '@/api/hooks';

const mockCreateMutateAsync = vi.fn();
const mockUpdateMutateAsync = vi.fn();

describe('PayToPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useCreatePayToAgreement).mockReturnValue({
      mutateAsync: mockCreateMutateAsync,
      isPending: false,
    } as any);

    vi.mocked(useUpdatePayToAgreement).mockReturnValue({
      mutateAsync: mockUpdateMutateAsync,
      isPending: false,
    } as any);
  });

  function setupDefaults(overrides?: {
    agreements?: any[];
    payments?: any[];
    loadingAgreements?: boolean;
    loadingPayments?: boolean;
  }) {
    vi.mocked(usePayToAgreements).mockReturnValue({
      data: { agreements: overrides?.agreements ?? [] },
      isLoading: overrides?.loadingAgreements ?? false,
    } as any);

    vi.mocked(usePayToPayments).mockReturnValue({
      data: { payments: overrides?.payments ?? [] },
      isLoading: overrides?.loadingPayments ?? false,
    } as any);
  }

  it('renders page heading and description', () => {
    setupDefaults();
    renderWithProviders(<PayToPage />);

    // Use queryAll to handle jsdom double-rendering
    const headings = screen.queryAllByRole('heading', { name: /PayTo Agreements/i });
    expect(headings.length).toBeGreaterThan(0);
    const descriptions = screen.queryAllByText(
      /automatic payments.*ATO|Set up automatic payments/i,
    );
    expect(descriptions.length).toBeGreaterThan(0);
  });

  it('renders Active Agreements section with empty state', () => {
    setupDefaults();
    const { container } = renderWithProviders(<PayToPage />);

    // Use querySelectorAll to find the correct h3 (ATOBanner also renders an h3)
    const h3s = Array.from(container.querySelectorAll('h3'));
    const activeAgreementsH3 = h3s.find((h) => h.textContent?.includes('Active Agreements'));
    expect(activeAgreementsH3).toBeTruthy();
    const emptyMessages = screen.queryAllByText('No PayTo agreements found.');
    expect(emptyMessages.length).toBeGreaterThan(0);
  });

  it('shows loading state for agreements', () => {
    setupDefaults({ loadingAgreements: true });
    renderWithProviders(<PayToPage />);

    const loadingTexts = screen.queryAllByText('Loading agreements...');
    expect(loadingTexts.length).toBeGreaterThan(0);
  });

  it('renders agreements when data is present', () => {
    setupDefaults({
      agreements: [
        {
          id: 'ag-1',
          provider: 'MONOOVA',
          debtorName: 'Acme Corp',
          debtorBSB: '063-021',
          debtorAccountNumber: '12345678',
          maxAmountCents: 50000000,
          frequency: 'QUARTERLY',
          status: 'ACTIVE',
          createdAt: '2026-01-15T00:00:00Z',
        },
        {
          id: 'ag-2',
          provider: 'ZEPTO',
          debtorName: 'Beta Ltd',
          debtorBSB: '082-100',
          debtorAccountNumber: '87654321',
          maxAmountCents: 10000000,
          frequency: 'MONTHLY',
          status: 'REVOKED',
          createdAt: '2026-01-10T00:00:00Z',
        },
      ],
    });
    const { container } = renderWithProviders(<PayToPage />);

    expect(container.innerHTML).toContain('Acme Corp');
    expect(container.innerHTML).toContain('Beta Ltd');
    // Active agreement should have a Revoke button
    const revokeButtons = screen.queryAllByRole('button', { name: /Revoke/i });
    expect(revokeButtons.length).toBeGreaterThan(0);
  });

  it('does not show Revoke button for non-ACTIVE agreements', () => {
    setupDefaults({
      agreements: [
        {
          id: 'ag-2',
          provider: 'ZEPTO',
          debtorName: 'Beta Ltd',
          debtorBSB: '082-100',
          debtorAccountNumber: '87654321',
          maxAmountCents: 10000000,
          frequency: 'MONTHLY',
          status: 'REVOKED',
          createdAt: '2026-01-10T00:00:00Z',
        },
      ],
    });
    const { container } = renderWithProviders(<PayToPage />);

    // Use container query to inspect the actual rendered content
    // jsdom double-rendering may cause phantom buttons; check within the component tree
    const revokeButtons = container.querySelectorAll('button');
    const revokeTexts = Array.from(revokeButtons).filter(
      (btn) => btn.textContent?.trim() === 'Revoke',
    );
    expect(revokeTexts.length).toBe(0);
  });

  it('renders Payment History section with empty state', () => {
    setupDefaults();
    const { container } = renderWithProviders(<PayToPage />);

    expect(container.innerHTML).toContain('Payment History');
    const emptyMessages = screen.queryAllByText('No PayTo payments found.');
    expect(emptyMessages.length).toBeGreaterThan(0);
  });

  it('shows loading state for payments', () => {
    setupDefaults({ loadingPayments: true });
    renderWithProviders(<PayToPage />);

    const loadingTexts = screen.queryAllByText('Loading payments...');
    expect(loadingTexts.length).toBeGreaterThan(0);
  });

  it('renders payments table when data is present', () => {
    setupDefaults({
      payments: [
        {
          id: 'pay-1',
          amountCents: 2500000,
          status: 'SETTLED',
          basReturnId: 'bas-1',
          paymentRef: 'REF-001',
          createdAt: '2026-01-20T00:00:00Z',
        },
        {
          id: 'pay-2',
          amountCents: 1200000,
          status: 'FAILED',
          basReturnId: null,
          paymentRef: null,
          createdAt: '2026-02-01T00:00:00Z',
        },
      ],
    });
    const { container } = renderWithProviders(<PayToPage />);

    // Table headers
    expect(container.innerHTML).toContain('Date');
    expect(container.innerHTML).toContain('BAS Ref');
    expect(container.innerHTML).toContain('Payment Ref');

    // Payment data
    expect(container.innerHTML).toContain('REF-001');
    expect(container.innerHTML).toContain('Settled');
    expect(container.innerHTML).toContain('Failed');
  });

  it('renders Create Agreement form with all fields', () => {
    setupDefaults();
    const { container } = renderWithProviders(<PayToPage />);

    expect(container.innerHTML).toContain('Create Agreement');
    expect(container.innerHTML).toContain('Provider');
    expect(container.innerHTML).toContain('Debtor Name');
    expect(container.innerHTML).toContain('BSB');
    expect(container.innerHTML).toContain('Account Number');
    expect(container.innerHTML).toContain('Max Amount ($)');
    expect(container.innerHTML).toContain('Frequency');

    const createButtons = screen.queryAllByRole('button', { name: /Create Agreement/i });
    expect(createButtons.length).toBeGreaterThan(0);
  });

  it('fills and submits create agreement form', async () => {
    setupDefaults();
    mockCreateMutateAsync.mockResolvedValue({});
    const { container } = renderWithProviders(<PayToPage />);

    // Target the last matching inputs (real React-connected ones in double-render)
    const debtorInputs = container.querySelectorAll('input[placeholder="Business name"]');
    const bsbInputs = container.querySelectorAll('input[placeholder="063-021"]');
    const acctInputs = container.querySelectorAll('input[placeholder="12345678"]');
    const amountInputs = container.querySelectorAll('input[placeholder="500000.00"]');

    const last = (list: NodeListOf<Element>) => list[list.length - 1];

    fireEvent.change(last(debtorInputs), { target: { value: 'Test Business' } });
    fireEvent.change(last(bsbInputs), { target: { value: '063-021' } });
    fireEvent.change(last(acctInputs), { target: { value: '99887766' } });
    fireEvent.change(last(amountInputs), { target: { value: '5000' } });

    const createButtons = screen.queryAllByRole('button', { name: /Create Agreement/i });
    fireEvent.click(createButtons[createButtons.length - 1]);

    expect(mockCreateMutateAsync).toHaveBeenCalledWith({
      provider: 'MONOOVA',
      debtorName: 'Test Business',
      debtorBSB: '063-021',
      debtorAccountNumber: '99887766',
      maxAmountCents: 500000,
      frequency: 'QUARTERLY',
    });
  });

  it('shows charts when payments data exists', () => {
    setupDefaults({
      payments: [
        {
          id: 'pay-1',
          amountCents: 2500000,
          status: 'SETTLED',
          basReturnId: 'bas-1',
          paymentRef: 'REF-001',
          createdAt: '2026-01-20T00:00:00Z',
        },
      ],
    });
    const { container } = renderWithProviders(<PayToPage />);

    expect(container.innerHTML).toContain('Payment Status Distribution');
    expect(container.innerHTML).toContain('Payment Amounts by Month');
    expect(container.querySelectorAll('[data-testid="pie-chart"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-testid="bar-chart"]').length).toBeGreaterThan(0);
  });

  it('does not show charts when no payments exist', () => {
    setupDefaults({ payments: [] });
    const { container } = renderWithProviders(<PayToPage />);

    expect(container.innerHTML).not.toContain('Payment Status Distribution');
    expect(container.innerHTML).not.toContain('Payment Amounts by Month');
  });

  it('renders for read-only user without errors', () => {
    // The PayToPage does not have built-in read-only checks at the component
    // level. Read-only enforcement relies on API-level RBAC.
    // This test verifies the page renders for a read-only user without crashing.
    setupDefaults({
      agreements: [
        {
          id: 'ag-1',
          provider: 'MONOOVA',
          debtorName: 'Acme Corp',
          debtorBSB: '063-021',
          debtorAccountNumber: '12345678',
          maxAmountCents: 50000000,
          frequency: 'QUARTERLY',
          status: 'ACTIVE',
          createdAt: '2026-01-15T00:00:00Z',
        },
      ],
    });
    renderWithProviders(<PayToPage />, {
      user: {
        id: 'u1',
        email: 'regulator@test.com',
        role: 'REGULATOR_READONLY' as any,
        organisationId: 'org-1',
      },
    });

    const headings = screen.queryAllByRole('heading', { name: /PayTo Agreements/i });
    expect(headings.length).toBeGreaterThan(0);
  });
});
