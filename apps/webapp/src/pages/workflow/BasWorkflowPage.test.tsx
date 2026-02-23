/**
 * Tests for BasWorkflowPage
 *
 * Part A: Unit tests for deriveStepStatuses (pure function)
 * Part B: Component rendering tests
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BasWorkflowPage, deriveStepStatuses, type StepInputs } from './BasWorkflowPage';

// Mock hooks
const mockTriggerIngest = vi.fn().mockResolvedValue({ triggered: true });
const mockPrepareBas = vi.fn().mockReturnValue(new Promise(() => {}));

vi.mock('@/api/hooks', () => ({
  usePeriods: vi.fn(),
  useIntegrations: vi.fn(),
  useBasReturns: vi.fn(),
  useObligations: vi.fn(),
  useCalculateAllocations: vi.fn(),
  useReconciliation: vi.fn(),
  useLedgerEntries: vi.fn(),
  useApiClient: vi.fn(() => ({})),
  useTriggerIngestSweep: () => ({
    mutateAsync: mockTriggerIngest,
    isPending: false,
  }),
  usePrepareBas: () => ({
    mutateAsync: mockPrepareBas,
    isPending: false,
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    organisation: { id: 'org-1', name: 'Test Org' },
    user: { id: 'u1', email: 'test@test.com', role: 'ADMIN', organisationId: 'org-1' },
    isAuthenticated: true,
    isDemoMode: false,
  }),
}));

import {
  usePeriods,
  useIntegrations,
  useBasReturns,
  useObligations,
  useCalculateAllocations,
  useReconciliation,
  useLedgerEntries,
} from '@/api/hooks';

// ---------------------------------------------------------------------------
// Helper: render the full page with minimal providers
// ---------------------------------------------------------------------------
function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <BasWorkflowPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// ---------------------------------------------------------------------------
// Helper: set up hook return values
// ---------------------------------------------------------------------------
function setupHooks(overrides?: {
  periods?: any[];
  integrations?: any[];
  basReturns?: any[];
  obligations?: any[];
  ledgerEntries?: any[];
  periodsLoading?: boolean;
  integrationsLoading?: boolean;
  basLoading?: boolean;
}) {
  vi.mocked(usePeriods).mockReturnValue({
    data: { periods: overrides?.periods ?? [] },
    isLoading: overrides?.periodsLoading ?? false,
    error: null,
  } as any);

  vi.mocked(useIntegrations).mockReturnValue({
    data: { integrations: overrides?.integrations ?? [] },
    isLoading: overrides?.integrationsLoading ?? false,
    error: null,
  } as any);

  vi.mocked(useBasReturns).mockReturnValue({
    data: { basReturns: overrides?.basReturns ?? [] },
    isLoading: overrides?.basLoading ?? false,
    error: null,
  } as any);

  vi.mocked(useObligations).mockReturnValue({
    data: { obligations: overrides?.obligations ?? [] },
    isLoading: false,
    error: null,
  } as any);

  vi.mocked(useCalculateAllocations).mockReturnValue({
    data: { allocation: null },
    isLoading: false,
    error: null,
  } as any);

  vi.mocked(useReconciliation).mockReturnValue({
    data: { reconciliation: null },
    isLoading: false,
    error: null,
  } as any);

  vi.mocked(useLedgerEntries).mockReturnValue({
    data: { entries: overrides?.ledgerEntries ?? [] },
    isLoading: false,
    error: null,
  } as any);
}

// ===========================================================================
// Part A: deriveStepStatuses - pure function unit tests
// ===========================================================================
describe('deriveStepStatuses', () => {
  it('returns all pending when every input is false', () => {
    const inputs: StepInputs = {
      hasIntegrations: false,
      hasSynced: false,
      hasCurrentPeriod: false,
      hasReconciled: false,
      hasBasPrepared: false,
      hasBasAccepted: false,
      hasBasLodged: false,
    };
    expect(deriveStepStatuses(inputs)).toEqual([
      'pending',
      'pending',
      'pending',
      'pending',
      'pending',
    ]);
  });

  it('marks step 1 as current when integrations exist but not synced', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: false,
      hasCurrentPeriod: false,
      hasReconciled: false,
      hasBasPrepared: false,
      hasBasAccepted: false,
      hasBasLodged: false,
    };
    const result = deriveStepStatuses(inputs);
    expect(result[0]).toBe('current');
    expect(result[1]).toBe('pending');
    expect(result[2]).toBe('pending');
    expect(result[3]).toBe('pending');
    expect(result[4]).toBe('pending');
  });

  it('marks step 1 complete when integrations synced, rest pending when no period', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: true,
      hasCurrentPeriod: false,
      hasReconciled: false,
      hasBasPrepared: false,
      hasBasAccepted: false,
      hasBasLodged: false,
    };
    const result = deriveStepStatuses(inputs);
    expect(result[0]).toBe('complete');
    expect(result[1]).toBe('pending');
    expect(result[2]).toBe('pending');
    expect(result[3]).toBe('pending');
    expect(result[4]).toBe('pending');
  });

  it('marks step 2 as current when synced with period but no BAS', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: true,
      hasCurrentPeriod: true,
      hasReconciled: false,
      hasBasPrepared: false,
      hasBasAccepted: false,
      hasBasLodged: false,
    };
    const result = deriveStepStatuses(inputs);
    expect(result[0]).toBe('complete');
    expect(result[1]).toBe('current');
    expect(result[2]).toBe('pending');
    expect(result[3]).toBe('pending');
    expect(result[4]).toBe('pending');
  });

  it('marks steps 1-3 complete and step 4 as current when BAS prepared but not lodged', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: true,
      hasCurrentPeriod: true,
      hasReviewAllocateComplete: true,
      hasReconciled: true,
      hasBasPrepared: true,
      hasBasAccepted: false,
      hasBasLodged: false,
    };
    const result = deriveStepStatuses(inputs);
    expect(result[0]).toBe('complete');
    expect(result[1]).toBe('complete');
    expect(result[2]).toBe('complete');
    expect(result[3]).toBe('current');
    expect(result[4]).toBe('pending');
  });

  it('marks all steps complete when BAS lodged', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: true,
      hasCurrentPeriod: true,
      hasReviewAllocateComplete: true,
      hasReconciled: true,
      hasBasPrepared: true,
      hasBasAccepted: true,
      hasBasLodged: true,
    };
    expect(deriveStepStatuses(inputs)).toEqual([
      'complete',
      'complete',
      'complete',
      'complete',
      'complete',
    ]);
  });

  it('handles full chain: integrations + synced + period + BAS prepared (not lodged)', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: true,
      hasCurrentPeriod: true,
      hasReviewAllocateComplete: true,
      hasReconciled: true,
      hasBasPrepared: true,
      hasBasAccepted: false,
      hasBasLodged: false,
    };
    expect(deriveStepStatuses(inputs)).toEqual([
      'complete',
      'complete',
      'complete',
      'current',
      'pending',
    ]);
  });

  it('marks step 4 complete and step 5 current when BAS accepted but not lodged', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: true,
      hasCurrentPeriod: true,
      hasReviewAllocateComplete: true,
      hasReconciled: true,
      hasBasPrepared: true,
      hasBasAccepted: true,
      hasBasLodged: false,
    };
    expect(deriveStepStatuses(inputs)).toEqual([
      'complete',
      'complete',
      'complete',
      'complete',
      'current',
    ]);
  });

  it('cascading: step 1 incomplete blocks all subsequent steps', () => {
    const inputs: StepInputs = {
      hasIntegrations: false,
      hasSynced: false,
      hasCurrentPeriod: true,
      hasReconciled: true,
      hasBasPrepared: true,
      hasBasAccepted: true,
      hasBasLodged: true,
    };
    // Step 1 is pending so step 2 must be pending, cascading down
    const result = deriveStepStatuses(inputs);
    expect(result[0]).toBe('pending');
    expect(result[1]).toBe('pending');
    expect(result[2]).toBe('pending');
    expect(result[3]).toBe('pending');
    expect(result[4]).toBe('pending');
  });

  it('marks step 3 as current when not reconciled even if period + allocations ready', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: true,
      hasCurrentPeriod: true,
      hasReviewAllocateComplete: true,
      hasReconciled: false,
      hasBasPrepared: false,
      hasBasAccepted: false,
      hasBasLodged: false,
    };
    const result = deriveStepStatuses(inputs);
    expect(result[0]).toBe('complete');
    expect(result[1]).toBe('complete');
    expect(result[2]).toBe('current');
    expect(result[3]).toBe('pending');
    expect(result[4]).toBe('pending');
  });

  it('impossible state: hasBasLodged=true but hasBasPrepared=false', () => {
    const inputs: StepInputs = {
      hasIntegrations: true,
      hasSynced: true,
      hasCurrentPeriod: true,
      hasReconciled: false,
      hasBasPrepared: false,
      hasBasLodged: true,
    };
    // Step 2 becomes current (period exists but no BAS prepared)
    // Step 3 is pending (step 2 not complete)
    // Step 4 is pending (step 3 not complete)
    // Step 5 is pending (step 4 not complete)
    const result = deriveStepStatuses(inputs);
    expect(result[0]).toBe('complete');
    expect(result[1]).toBe('current');
    expect(result[2]).toBe('pending');
    expect(result[3]).toBe('pending');
    expect(result[4]).toBe('pending');
  });
});

// ===========================================================================
// Part B: Component rendering tests
// ===========================================================================
describe('BasWorkflowPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state when hooks are loading', () => {
    setupHooks({
      periodsLoading: true,
      integrationsLoading: true,
      basLoading: true,
    });
    const { container } = renderPage();

    expect(container.textContent).toContain('Loading workflow status...');
  });

  it('shows all 5 steps as pending when no data exists (empty state)', () => {
    setupHooks();
    const { container } = renderPage();

    // All 5 step titles should appear
    expect(container.textContent).toContain('Step 1: Connect & Ingest Data');
    expect(container.textContent).toContain('Step 2: Review & Allocate');
    expect(container.textContent).toContain('Step 3: Reconcile');
    expect(container.textContent).toContain('Step 4: Prepare BAS');
    expect(container.textContent).toContain('Step 5: Lodge & Pay');

    // No "Done" badges should appear (all steps pending)
    const doneBadges = container.querySelectorAll('span');
    const doneSpans = Array.from(doneBadges).filter((span) => span.textContent?.trim() === 'Done');
    expect(doneSpans.length).toBe(0);

    // "Getting started" should show in progress summary
    expect(container.textContent).toContain('Getting started');
    expect(container.textContent).toContain('0 of 5 steps completed');
  });

  it('shows step 1 Done badge when integrations connected and period has entries', () => {
    setupHooks({
      integrations: [{ id: 'int-1', status: 'CONNECTED', lastSyncAt: '2026-01-15T00:00:00Z' }],
      periods: [
        {
          id: 'p-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
      ],
      ledgerEntries: [
        { id: 'le-1', periodId: 'p-1', entryType: 'PAYGW_WITHHELD', amountCents: 100000 },
      ],
    });
    const { container } = renderPage();

    const doneBadges = Array.from(container.querySelectorAll('span')).filter(
      (span) => span.textContent?.trim() === 'Done',
    );
    expect(doneBadges.length).toBeGreaterThanOrEqual(1);
    expect(container.textContent).toContain('1 integration connected and synced');
  });

  it('shows step 1 as current (not Done) when integrations connected but period has no entries', () => {
    setupHooks({
      integrations: [{ id: 'int-1', status: 'CONNECTED', lastSyncAt: '2026-01-15T00:00:00Z' }],
      periods: [
        {
          id: 'p-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
      ],
      ledgerEntries: [],
    });
    const { container } = renderPage();

    // Step 1 should NOT be done — no ledger entries for this period
    expect(container.textContent).toContain('click Pull Data to sync');
    expect(container.textContent).not.toContain('1 integration connected and synced');
  });

  it('shows overdue warning when obligations have OVERDUE status', () => {
    setupHooks({
      obligations: [
        {
          id: 'ob-1',
          status: 'OVERDUE',
          dueDate: '2026-01-15T00:00:00Z',
          taxType: 'PAYGW',
          obligationType: 'BAS_LODGMENT',
        },
      ],
    });
    const { container } = renderPage();

    expect(container.textContent).toContain('You have overdue obligations');
    expect(container.textContent).toContain(
      'Complete the workflow promptly to avoid ATO penalties and interest charges.',
    );
  });

  it('renders progress bar with correct width', () => {
    // 1 step complete out of 5 = 20%
    setupHooks({
      integrations: [{ id: 'int-1', status: 'CONNECTED', lastSyncAt: '2026-01-15T00:00:00Z' }],
      periods: [
        {
          id: 'p-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
      ],
      ledgerEntries: [
        { id: 'le-1', periodId: 'p-1', entryType: 'PAYGW_WITHHELD', amountCents: 100000 },
      ],
    });
    const { container } = renderPage();

    // The progress bar is a div styled with width percentage
    const progressBar = container.querySelector('[style*="width"]');
    expect(progressBar).toBeTruthy();
    expect(container.textContent).toContain('1 of 5 steps completed');
  });

  it('shows Locked Periods section when locked periods exist', () => {
    setupHooks({
      periods: [
        {
          id: 'p-locked-1',
          periodType: 'QUARTERLY',
          status: 'LOCKED',
          startDate: '2025-10-01',
          endDate: '2025-12-31',
        },
      ],
    });
    const { container } = renderPage();

    expect(container.textContent).toContain('Locked Periods');
    expect(container.textContent).toContain('QUARTERLY');
  });

  it('shows page heading "BAS Workflow"', () => {
    setupHooks();
    const { container } = renderPage();

    const headings = container.querySelectorAll('h1');
    const basHeading = Array.from(headings).find((h) => h.textContent?.includes('BAS Workflow'));
    expect(basHeading).toBeTruthy();
  });

  it('shows step descriptions with plain-English subtitles', () => {
    setupHooks();
    const { container } = renderPage();

    expect(container.textContent).toContain(
      'Connect your accounting software, bank feeds, and payroll system',
    );
    expect(container.textContent).toContain('Review imported transactions in the ledger');
    expect(container.textContent).toContain(
      'Ensure allocated amounts match expected tax calculations',
    );
    expect(container.textContent).toContain('Auto-fill your Business Activity Statement');
    expect(container.textContent).toContain('Lodge your BAS with the ATO and process payment');
  });

  it('shows "No integrations connected yet" in empty state', () => {
    setupHooks();
    const { container } = renderPage();

    expect(container.textContent).toContain('No integrations connected yet');
  });

  it('shows In Progress badge for the current step', () => {
    // Step 1 current: integrations connected but not synced
    setupHooks({
      integrations: [{ id: 'int-1', status: 'CONNECTED', lastSyncAt: null }],
    });
    const { container } = renderPage();

    const inProgressBadges = Array.from(container.querySelectorAll('span')).filter(
      (span) => span.textContent?.trim() === 'In Progress',
    );
    expect(inProgressBadges.length).toBeGreaterThanOrEqual(1);
    expect(container.textContent).toContain('click Pull Data to sync');
  });

  it('shows next deadline when pending obligations exist', () => {
    setupHooks({
      obligations: [
        {
          id: 'ob-1',
          status: 'PENDING',
          dueDate: '2026-03-31T00:00:00Z',
          taxType: 'GST',
          obligationType: 'BAS_LODGMENT',
        },
      ],
    });
    const { container } = renderPage();

    expect(container.textContent).toContain('Next Deadline');
  });

  it('does not show overdue warning when no overdue obligations', () => {
    setupHooks({
      obligations: [
        {
          id: 'ob-1',
          status: 'PENDING',
          dueDate: '2026-03-31T00:00:00Z',
          taxType: 'GST',
        },
      ],
    });
    const { container } = renderPage();

    expect(container.textContent).not.toContain('You have overdue obligations');
  });

  it('shows all periods including lodged BAS in the workflow dropdown', () => {
    const lodgedPeriodId = 'p-lodged-1';
    const openPeriodId = 'p-open-1';
    setupHooks({
      integrations: [{ id: 'int-1', status: 'CONNECTED', lastSyncAt: '2026-01-15T00:00:00Z' }],
      periods: [
        {
          id: lodgedPeriodId,
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
        {
          id: openPeriodId,
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: '2026-04-01',
          endDate: '2026-06-30',
        },
      ],
      basReturns: [
        {
          id: 'bas-1',
          periodId: lodgedPeriodId,
          periodStart: '2026-01-01',
          periodEnd: '2026-03-31',
          status: 'LODGED',
          totalPayableCents: 250000,
          atoReferenceNumber: 'ATO-REF-123',
        },
      ],
    });
    const { container } = renderPage();

    const select = container.querySelector(
      '[aria-label="Select period for workflow tracking"]',
    ) as HTMLSelectElement;
    expect(select).toBeTruthy();
    // Both periods should appear — lodged BAS periods are visible for reference
    expect(select.options.length).toBe(2);
    // Auto-selects the period that still needs work (no BAS)
    expect(select.value).toBe(openPeriodId);
  });

  it('does not show all steps complete when no BAS exists for locked period', () => {
    setupHooks({
      integrations: [{ id: 'int-1', status: 'CONNECTED', lastSyncAt: '2026-01-15T00:00:00Z' }],
      periods: [
        {
          id: 'p-locked-1',
          periodType: 'QUARTERLY',
          status: 'LOCKED',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
      ],
      basReturns: [],
    });
    const { container } = renderPage();

    expect(container.textContent).not.toContain('All steps complete!');
    expect(container.textContent).toContain('BAS not yet prepared for this locked period');
    expect(container.textContent).toContain('Prepare BAS');
  });

  it('shows period workflow selector when periods exist', () => {
    setupHooks({
      periods: [
        {
          id: 'p-open-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
        },
      ],
    });
    const { container } = renderPage();

    expect(
      container.querySelector('[aria-label="Select period for workflow tracking"]'),
    ).toBeInTheDocument();
  });

  it('does not show Locked Periods section when no locked periods', () => {
    setupHooks();
    const { container } = renderPage();

    expect(container.textContent).not.toContain('Locked Periods');
  });

  it('shows correct action labels for empty state', () => {
    setupHooks();
    const { container } = renderPage();

    // Step 1 should show "Connect Now" since no integrations
    expect(container.textContent).toContain('Connect Now');
    // Step 2 should show "Create Period" since no current period
    expect(container.textContent).toContain('Create Period');
  });

  it('shows Pull Data button when integrations are connected', () => {
    setupHooks({
      integrations: [{ id: 'int-1', status: 'CONNECTED', lastSyncAt: null }],
    });
    const { container } = renderPage();

    const pullBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Pull Data'),
    );
    expect(pullBtn).toBeTruthy();
  });

  it('does not show Pull Data button when no integrations', () => {
    setupHooks();
    const { container } = renderPage();

    const pullBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Pull Data'),
    );
    expect(pullBtn).toBeFalsy();
  });

  it('shows spaced period label with quarter and FY in dropdown', () => {
    setupHooks({
      periods: [
        {
          id: 'p-open-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: '2025-07-01',
          endDate: '2025-09-30',
        },
      ],
    });
    const { container } = renderPage();

    const select = container.querySelector(
      '[aria-label="Select period for workflow tracking"]',
    ) as HTMLSelectElement;
    expect(select).toBeTruthy();
    const optionText = select?.options?.[0]?.textContent || '';
    // Should contain Q1 FY2026 and pipe separators
    expect(optionText).toContain('Q1 FY2026');
    expect(optionText).toContain('|');
    expect(optionText).toContain('No BAS');
  });
});
