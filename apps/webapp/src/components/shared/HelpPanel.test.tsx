// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import { HelpPanel } from './HelpPanel';

describe('HelpPanel', () => {
  it('should render help button for valid pageId', () => {
    const { container } = renderWithProviders(<HelpPanel pageId="dashboard" />);

    const view = within(container);
    expect(view.getByTitle('Help')).toBeInTheDocument();
  });

  it('should not render for invalid pageId', () => {
    const { container } = renderWithProviders(<HelpPanel pageId="nonexistent-page" />);

    // HelpPanel renders null; container may include provider wrappers (e.g. Toast aria-live regions)
    expect(container.querySelector('button')).toBeNull();
  });

  it('should open panel on button click and show title', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<HelpPanel pageId="dashboard" />);

    const view = within(container);
    await user.click(view.getByTitle('Help'));

    // Panel renders via a portal-like fixed overlay, query from document body
    const body = within(document.body);
    expect(body.getByText('Help: Dashboard')).toBeInTheDocument();
  });

  it('should close panel on close button click', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<HelpPanel pageId="periods" />);

    const view = within(container);

    // Open the panel
    await user.click(view.getByTitle('Help'));

    const body = within(document.body);
    expect(body.getByText('Help: Periods')).toBeInTheDocument();

    // Close the panel via the close button (last button in the panel)
    const buttons = within(container).getAllByRole('button');
    const closeButton = buttons[buttons.length - 1];
    await user.click(closeButton);

    expect(within(container).queryByText('Help: Periods')).not.toBeInTheDocument();
  });
});
