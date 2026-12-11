// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import { EvidencePage } from './EvidencePage';

// Mock hooks
vi.mock('@/api/hooks', () => ({
  usePeriods: vi.fn(),
  useGenerateEvidence: vi.fn(),
  useEvidencePacks: vi.fn(),
  useApiClient: vi.fn(() => ({})),
}));

import { usePeriods, useGenerateEvidence, useEvidencePacks } from '@/api/hooks';

// This suite uses explicit Vitest imports; register RTL cleanup explicitly so
// earlier ADMIN renders cannot contaminate a read-only scenario.
afterEach(cleanup);

describe('EvidencePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default mock: loading state
    vi.mocked(usePeriods).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as any);

    vi.mocked(useGenerateEvidence).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    } as any);

    vi.mocked(useEvidencePacks).mockReturnValue({
      data: { packs: [] },
      isLoading: false,
      error: null,
    } as any);
  });

  it('renders page heading and description', () => {
    // Set non-loading state to see full content
    vi.mocked(usePeriods).mockReturnValue({
      data: { periods: [] },
      isLoading: false,
      error: null,
    } as any);

    renderWithProviders(<EvidencePage />);

    // Multiple headings may exist (nav + page), use queryAllBy
    const headings = screen.queryAllByRole('heading', { name: /Evidence/i });
    expect(headings.length).toBeGreaterThan(0);
    const signedTexts = screen.queryAllByText(/tamper-evident|tamper-proof|digitally signed/i);
    expect(signedTexts.length).toBeGreaterThan(0);
  });

  it('shows loading state while fetching periods', () => {
    renderWithProviders(<EvidencePage />);

    // Use queryAllBy to handle multiple matches
    const loadingElements = screen.queryAllByText(/Loading periods/i);
    expect(loadingElements.length).toBeGreaterThan(0);
  });

  it('shows "No locked periods" message when no locked periods exist', () => {
    vi.mocked(usePeriods).mockReturnValue({
      data: { periods: [{ id: 'p1', status: 'OPEN' }] },
      isLoading: false,
      error: null,
    } as any);

    renderWithProviders(<EvidencePage />);

    const noLockedTexts = screen.queryAllByText(/No locked periods/i);
    expect(noLockedTexts.length).toBeGreaterThan(0);
  });

  it('renders period selector buttons for locked periods', () => {
    vi.mocked(usePeriods).mockReturnValue({
      data: {
        periods: [
          {
            id: 'p1',
            status: 'LOCKED',
            periodType: 'QUARTERLY',
            startDate: '2026-01-01',
            endDate: '2026-03-31',
          },
          {
            id: 'p2',
            status: 'OPEN',
            periodType: 'MONTHLY',
            startDate: '2026-04-01',
            endDate: '2026-04-30',
          },
        ],
      },
      isLoading: false,
      error: null,
    } as any);

    renderWithProviders(<EvidencePage />);

    // Should show button for locked period only
    expect(screen.getByRole('button', { name: /QUARTERLY/i })).toBeInTheDocument();
  });

  it('disables generate button when in read-only mode', async () => {
    const user = userEvent.setup();
    const generateMutation = vi.fn();
    vi.mocked(useGenerateEvidence).mockReturnValue({
      mutateAsync: generateMutation,
      isPending: false,
      isError: false,
      error: null,
    } as any);
    vi.mocked(usePeriods).mockReturnValue({
      data: {
        periods: [
          {
            id: 'p1',
            status: 'LOCKED',
            periodType: 'QUARTERLY',
            startDate: '2026-01-01',
            endDate: '2026-03-31',
          },
        ],
      },
      isLoading: false,
      error: null,
    } as any);

    // Render with read-only user
    renderWithProviders(<EvidencePage />, {
      user: {
        id: 'u1',
        email: 'regulator@test.com',
        role: 'REGULATOR_READONLY',
        organisationId: 'org-1',
      },
      initialEntries: ['/?periodId=p1'],
    });

    // Select the period - use getAllByRole to handle multiple matches
    const periodButtons = screen.getAllByRole('button', { name: /QUARTERLY/i });
    await user.click(periodButtons[0]);

    // Generate button should be disabled
    const generateButton = await screen.findByRole('button', { name: /Generate Evidence Pack/i });
    expect(generateButton).toBeDisabled();
    await user.click(generateButton);
    expect(generateMutation).not.toHaveBeenCalled();
  });
});
