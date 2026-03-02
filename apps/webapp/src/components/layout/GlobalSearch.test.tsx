// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, afterEach } from 'vitest';
import { screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import { GlobalSearch } from './GlobalSearch';

afterEach(cleanup);

function getTriggerButton() {
  // The trigger button contains the text "Search..." and the keyboard shortcut
  return screen.getByRole('button', { name: /Search/i });
}

describe('GlobalSearch', () => {
  it('should render search trigger button', () => {
    renderWithProviders(<GlobalSearch />);

    expect(getTriggerButton()).toBeInTheDocument();
  });

  it('should open search modal on button click', async () => {
    const user = userEvent.setup();

    renderWithProviders(<GlobalSearch />);

    await user.click(getTriggerButton());

    // The modal contains a text input with the search placeholder
    expect(
      screen.getByPlaceholderText('Search pages, periods, entries, accounts, evidence...'),
    ).toBeInTheDocument();
  });

  it('should close modal on Escape key', async () => {
    const user = userEvent.setup();

    renderWithProviders(<GlobalSearch />);

    // Open the modal
    await user.click(getTriggerButton());
    expect(
      screen.getByPlaceholderText('Search pages, periods, entries, accounts, evidence...'),
    ).toBeInTheDocument();

    // Press Escape to close
    await user.keyboard('{Escape}');

    expect(
      screen.queryByPlaceholderText('Search pages, periods, entries, accounts, evidence...'),
    ).not.toBeInTheDocument();
  });
});
