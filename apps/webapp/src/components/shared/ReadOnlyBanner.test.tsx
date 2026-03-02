// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { within } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';
import { ReadOnlyBanner } from './ReadOnlyBanner';

describe('ReadOnlyBanner', () => {
  it('should not render when user is ADMIN (not read-only)', () => {
    const { container } = renderWithProviders(<ReadOnlyBanner />, {
      user: {
        id: 'u1',
        email: 'admin@test.com',
        role: 'ADMIN',
        organisationId: 'org-1',
      },
    });

    // ReadOnlyBanner renders null; container may include provider wrappers (e.g. Toast aria-live regions)
    expect(within(container).queryByText('Read-Only Mode')).toBeNull();
  });

  it('should render banner when user is REGULATOR_READONLY', () => {
    const { container } = renderWithProviders(<ReadOnlyBanner />, {
      user: {
        id: 'u2',
        email: 'regulator@test.com',
        role: 'REGULATOR_READONLY',
        organisationId: 'org-1',
      },
    });

    const view = within(container);
    expect(view.getByText('Read-Only Mode')).toBeInTheDocument();
  });

  it('should display "Read-Only Mode" text and explanation', () => {
    const { container } = renderWithProviders(<ReadOnlyBanner />, {
      user: {
        id: 'u3',
        email: 'regulator@test.com',
        role: 'REGULATOR_READONLY',
        organisationId: 'org-1',
      },
    });

    const view = within(container);
    expect(view.getByText('Read-Only Mode')).toBeInTheDocument();
    expect(
      view.getByText('You are viewing in read-only mode. Modification actions are disabled.'),
    ).toBeInTheDocument();
  });
});
