// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { render, within } from '@testing-library/react';
import {
  PeriodStateMachine,
  type ReconciliationVariance,
  type StateTransition,
} from './PeriodStateMachine';

const noBlockers: ReconciliationVariance[] = [];

const underBlockers: ReconciliationVariance[] = [
  {
    taxType: 'PAYGW',
    accountCode: 'TAX-001',
    expectedCents: 100000,
    actualCents: 80000,
    varianceCents: -20000,
    variancePercent: -20.0,
    status: 'UNDER',
  },
];

const lockTransitionBlocked: StateTransition[] = [
  { targetState: 'LOCKED', blocked: true, reason: 'Reconciliation under threshold' },
];

const lockTransitionAvailable: StateTransition[] = [{ targetState: 'LOCKED', blocked: false }];

const reopenTransition: StateTransition[] = [{ targetState: 'OPEN', blocked: false }];

describe('PeriodStateMachine', () => {
  it('should highlight OPEN as current state', () => {
    const { container } = render(
      <PeriodStateMachine
        currentState="OPEN"
        version={1}
        blockers={noBlockers}
        canTransitionTo={lockTransitionAvailable}
      />,
    );

    const view = within(container);
    expect(view.getByText('Current')).toBeInTheDocument();
    expect(view.getByText('OPEN')).toBeInTheDocument();
  });

  it('should highlight LOCKED as current state', () => {
    const { container } = render(
      <PeriodStateMachine
        currentState="LOCKED"
        version={2}
        blockers={noBlockers}
        canTransitionTo={reopenTransition}
      />,
    );

    const view = within(container);
    expect(view.getByText('Current')).toBeInTheDocument();
    expect(view.getByText('LOCKED')).toBeInTheDocument();
  });

  it('should show blocking conditions when UNDER variances exist', () => {
    const { container } = render(
      <PeriodStateMachine
        currentState="OPEN"
        version={1}
        blockers={underBlockers}
        canTransitionTo={lockTransitionBlocked}
      />,
    );

    const view = within(container);
    expect(view.getByText('Blocking Conditions')).toBeInTheDocument();
    expect(view.getByText(/PAYGW under-allocated by/)).toBeInTheDocument();
  });

  it('should show "ready to lock" when no blockers in OPEN state', () => {
    const { container } = render(
      <PeriodStateMachine
        currentState="OPEN"
        version={1}
        blockers={noBlockers}
        canTransitionTo={lockTransitionAvailable}
      />,
    );

    const view = within(container);
    expect(
      view.getByText(/No blocking conditions\. Period is ready to lock\./),
    ).toBeInTheDocument();
  });

  it('should display version number', () => {
    const { container } = render(
      <PeriodStateMachine
        currentState="OPEN"
        version={3}
        blockers={noBlockers}
        canTransitionTo={lockTransitionAvailable}
      />,
    );

    const view = within(container);
    expect(view.getByText('v3')).toBeInTheDocument();
  });
});
