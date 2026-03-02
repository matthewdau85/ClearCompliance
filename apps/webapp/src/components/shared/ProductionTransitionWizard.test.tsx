// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import { ProductionTransitionWizard } from './ProductionTransitionWizard';
import type { ApiClient } from '@/api/client';

// Mock the useApiClient hook to return our mock client
vi.mock('@/api/context', () => ({
  useApiClient: () => mockClient,
}));

let mockClient: Partial<ApiClient>;

function setupMockClient() {
  mockClient = {
    listIntegrations: vi.fn().mockResolvedValue({
      integrations: [{ status: 'CONNECTED' }],
    }),
    listPeriods: vi.fn().mockResolvedValue({
      periods: [
        {
          id: 'p1',
          status: 'OPEN',
          periodType: 'QUARTERLY',
          startDate: '2025-07-01',
          endDate: '2025-09-30',
        },
        {
          id: 'p2',
          status: 'LOCKED',
          periodType: 'QUARTERLY',
          startDate: '2025-04-01',
          endDate: '2025-06-30',
        },
      ],
    }),
  } as unknown as Partial<ApiClient>;
}

function findButton(text: string): HTMLButtonElement | null {
  const buttons = document.body.querySelectorAll('button');
  return (
    (Array.from(buttons).find((b) => b.textContent?.includes(text)) as HTMLButtonElement) ?? null
  );
}

describe('ProductionTransitionWizard', () => {
  it('should render step 1 with ABN present', async () => {
    setupMockClient();
    renderWithProviders(
      <ProductionTransitionWizard
        orgSettings={{ abn: '12345678901' } as any}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(document.body.textContent).toContain('Switch to Production Mode');
      expect(document.body.textContent).toContain('Verify ABN');
      expect(document.body.textContent).toContain('ABN: 12345678901');
    });
  });

  it('should show failed check when ABN is missing', async () => {
    setupMockClient();
    renderWithProviders(
      <ProductionTransitionWizard
        orgSettings={{ abn: null } as any}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(document.body.textContent).toContain('No ABN configured');
    });
  });

  it('should have Cancel and Next buttons on step 1', async () => {
    setupMockClient();
    renderWithProviders(
      <ProductionTransitionWizard
        orgSettings={{ abn: '12345678901' } as any}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    await waitFor(() => expect(document.body.textContent).toContain('Verify ABN'));

    expect(findButton('Cancel')).toBeTruthy();
    expect(findButton('Next')).toBeTruthy();
  });

  it('should have close wizard button with aria label', async () => {
    setupMockClient();
    renderWithProviders(
      <ProductionTransitionWizard
        orgSettings={{ abn: '12345678901' } as any}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    await waitFor(() => expect(document.body.textContent).toContain('Switch to Production'));
    expect(document.body.querySelector('[aria-label="Close wizard"]')).toBeTruthy();
  });

  it('should navigate through steps with Next button', async () => {
    setupMockClient();
    const user = userEvent.setup();

    renderWithProviders(
      <ProductionTransitionWizard
        orgSettings={{ abn: '12345678901' } as any}
        onConfirm={vi.fn().mockResolvedValue(undefined)}
        onCancel={vi.fn()}
      />,
    );

    // Step 1
    await waitFor(() => expect(document.body.textContent).toContain('Verify ABN'));
    await user.click(findButton('Next')!);

    // Step 2
    await waitFor(() => expect(document.body.textContent).toContain('Confirm Integrations'));
    await user.click(findButton('Next')!);

    // Step 3
    await waitFor(() => expect(document.body.textContent).toContain('Review Period Data'));
    await user.click(findButton('Next')!);

    // Step 4 — shows confirmation summary
    await waitFor(() => {
      expect(document.body.textContent).toContain('Confirm Switch to Production');
    });
  });

  it('should show ABN registered and period data checks on confirm step', async () => {
    setupMockClient();
    const user = userEvent.setup();

    renderWithProviders(
      <ProductionTransitionWizard
        orgSettings={{ abn: '12345678901' } as any}
        onConfirm={vi.fn().mockResolvedValue(undefined)}
        onCancel={vi.fn()}
      />,
    );

    // Navigate to step 4
    await waitFor(() => expect(document.body.textContent).toContain('Verify ABN'));
    await user.click(findButton('Next')!);
    await waitFor(() => expect(document.body.textContent).toContain('Confirm Integrations'));
    await user.click(findButton('Next')!);
    await waitFor(() => expect(document.body.textContent).toContain('Review Period Data'));
    await user.click(findButton('Next')!);

    await waitFor(() => {
      expect(document.body.textContent).toContain('ABN registered');
      expect(document.body.textContent).toContain('Integrations connected');
      expect(document.body.textContent).toContain('Period data available');
    });
  });

  it('should show step indicators (1-4)', async () => {
    setupMockClient();
    renderWithProviders(
      <ProductionTransitionWizard
        orgSettings={{ abn: '12345678901' } as any}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    await waitFor(() => expect(document.body.textContent).toContain('Verify ABN'));

    // 4 step indicators (numbered circles)
    const stepIndicators = document.body.querySelectorAll('[class*="rounded-full"][class*="w-8"]');
    expect(stepIndicators.length).toBeGreaterThanOrEqual(4);
  });
});
