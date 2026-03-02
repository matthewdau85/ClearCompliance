// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, cleanup } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';

afterEach(cleanup);

vi.mock('@/api/hooks', () => ({
  useNextActions: vi.fn(),
  useApiClient: vi.fn(() => ({})),
}));

import { useNextActions } from '@/api/hooks';
import { NextActionsWidget } from './NextActionsWidget';

const mockedUseNextActions = useNextActions as unknown as ReturnType<typeof vi.fn>;

describe('NextActionsWidget', () => {
  it('should show loading skeleton when loading', () => {
    mockedUseNextActions.mockReturnValue({
      data: undefined,
      isLoading: true,
    });

    const { container } = renderWithProviders(<NextActionsWidget />);

    // The loading state renders three pulsing placeholder divs
    const skeletons = container.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBe(3);
  });

  it('should show empty state when no actions', () => {
    mockedUseNextActions.mockReturnValue({
      data: { actions: [] },
      isLoading: false,
    });

    renderWithProviders(<NextActionsWidget />);

    expect(
      screen.getByText('No outstanding actions. All compliance tasks are up to date.'),
    ).toBeInTheDocument();
  });

  it('should render action items with title and description', () => {
    mockedUseNextActions.mockReturnValue({
      data: {
        actions: [
          {
            id: 'reconcile-period-1',
            title: 'Reconcile Period',
            description: 'Review and reconcile Q1 2026 entries',
            priority: 'high',
            targetPath: '/periods/1',
          },
          {
            id: 'evidence-period-2',
            title: 'Generate Evidence Pack',
            description: 'Create evidence pack for Q4 2025',
            priority: 'medium',
            targetPath: '/evidence?periodId=2',
          },
        ],
      },
      isLoading: false,
    });

    renderWithProviders(<NextActionsWidget />);

    expect(screen.getByText('Reconcile Period')).toBeInTheDocument();
    expect(screen.getByText('Review and reconcile Q1 2026 entries')).toBeInTheDocument();
    expect(screen.getByText('Generate Evidence Pack')).toBeInTheDocument();
    expect(screen.getByText('Create evidence pack for Q4 2025')).toBeInTheDocument();
  });
});
