// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for the single Set Aside screen.
 *
 * Pins: one screen per period answers amount set aside / amount still to
 * set aside / account it sits in, states the one-way rule in plain
 * language, surfaces bank-account linking, and offers a single
 * "Pay the ATO" action to the workflow.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const mockMutate = vi.fn();
let mockTrustAccount: { trustAccountBSB: string | null; trustAccountNumber: string | null; trustAccountName: string | null } = {
  trustAccountBSB: '123-456',
  trustAccountNumber: '12345678',
  trustAccountName: 'Tax Trust',
};

vi.mock('@/api/hooks', () => ({
  useApiClient: () => ({}),
  usePeriods: () => ({
    data: {
      periods: [
        { id: 'p1', name: 'Q1 2026', status: 'OPEN' },
        { id: 'p2', name: 'Q4 2025', status: 'CLOSED' },
      ],
    },
    isLoading: false,
  }),
  useCalculateAllocations: () => ({
    data: {
      allocation: {
        totalExpectedCents: 500000,
        totalAllocatedCents: 200000,
        totalGapCents: 300000,
        recommendations: [
          {
            taxType: 'PAYGW',
            expectedAmountCents: 300000,
            currentAllocatedCents: 200000,
            recommendedAllocationCents: 100000,
            targetAccountId: 'acc-paygw',
            targetAccountCode: '2-300',
            sourceEntryIds: ['a'],
          },
          {
            taxType: 'GST',
            expectedAmountCents: 200000,
            currentAllocatedCents: 0,
            recommendedAllocationCents: 200000,
            targetAccountId: 'acc-gst',
            targetAccountCode: '2-400',
            sourceEntryIds: ['b'],
          },
        ],
      },
    },
    isLoading: false,
  }),
  useExecuteAllocations: () => ({ mutate: mockMutate, isPending: false }),
  useTaxAccountBalances: () => ({
    data: {
      balances: [
        { accountId: 'acc-paygw', accountCode: '2-300', balanceCents: 200000 },
        { accountId: 'acc-gst', accountCode: '2-400', balanceCents: 0 },
      ],
    },
    isLoading: false,
  }),
  useOrgSettings: () => ({ data: { settings: mockTrustAccount } }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useIsReadOnly: () => false,
}));

vi.mock('@/components/shared', () => ({
  ATOBanner: ({ title, message }: { title: string; message: string }) => (
    <div>
      <div>{title}</div>
      <div>{message}</div>
    </div>
  ),
  ATO_PAGE_CONTEXT: {
    allocations: { title: 'ATO context', message: 'ATO message', atoLink: 'https://ato.gov.au' },
  },
  LegalDisclaimer: () => null,
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/hooks/useFocusTrap', () => ({
  useFocusTrap: () => {},
}));

import SetAsidePage, { maskAccountNumber } from './SetAsidePage';

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/set-aside?periodId=p1']}>
      <LocationDisplay />
      <SetAsidePage />
    </MemoryRouter>,
  );
}

describe('SetAsidePage', () => {
  beforeEach(() => {
    mockMutate.mockClear();
    mockTrustAccount = {
      trustAccountBSB: '123-456',
      trustAccountNumber: '12345678',
      trustAccountName: 'Tax Trust',
    };
  });

  it('shows amount set aside, amount still to set aside, and the account it sits in', () => {
    renderPage();
    expect(screen.getByLabelText('Amount set aside')).toHaveTextContent('2,000.00');
    expect(screen.getByLabelText('Amount still to set aside')).toHaveTextContent('3,000.00');
    // Per-account breakdown
    expect(screen.getByText('2-300')).toBeTruthy();
    expect(screen.getByText('2-400')).toBeTruthy();
    // Trust account where the money sits, number masked
    expect(screen.getByText('Tax Trust')).toBeTruthy();
    expect(screen.getByText(/BSB 123-456/)).toBeTruthy();
    expect(screen.getByText(/•••• 5678/)).toBeTruthy();
  });

  it('states the one-way rule in plain language on the screen', () => {
    renderPage();
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent('reserved for the ATO only');
    expect(note).toHaveTextContent('never to operating expenses, wages or anything else');
  });

  it('moves the remaining funds after confirmation', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Move \$3,000\.00 to tax accounts/ }));
    const dialog = screen.getByRole('dialog', { name: 'Confirm set aside' });
    expect(dialog).toBeTruthy();
    expect(within(dialog).getByText(/reserved for the ATO only/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Move funds' }));
    expect(mockMutate).toHaveBeenCalledTimes(1);
    const [variables] = mockMutate.mock.calls[0];
    expect(variables.periodId).toBe('p1');
    expect(variables.allocations).toEqual([
      { taxType: 'PAYGW', amountCents: 100000, targetAccountId: 'acc-paygw' },
      { taxType: 'GST', amountCents: 200000, targetAccountId: 'acc-gst' },
    ]);
  });

  it('has a single Pay the ATO action that goes to the workflow for the period', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Pay the ATO' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/workflow?periodId=p1');
  });

  it('prompts to link a bank account when none is linked', () => {
    mockTrustAccount = { trustAccountBSB: null, trustAccountNumber: null, trustAccountName: null };
    renderPage();
    expect(screen.getByText('No bank account linked yet')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Link a bank account' })).toHaveAttribute(
      'href',
      '/settings',
    );
  });
});

describe('maskAccountNumber', () => {
  it('shows only the last four digits', () => {
    expect(maskAccountNumber('12345678')).toBe('•••• 5678');
    expect(maskAccountNumber('12 3456 78')).toBe('•••• 5678');
  });

  it('passes through short or empty values', () => {
    expect(maskAccountNumber('123')).toBe('123');
    expect(maskAccountNumber(null)).toBe('');
    expect(maskAccountNumber(undefined)).toBe('');
  });
});
