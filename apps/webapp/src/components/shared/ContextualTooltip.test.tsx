// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import { ContextualTooltip } from './ContextualTooltip';

describe('ContextualTooltip', () => {
  it('should render help icon for known field', () => {
    const { container } = renderWithProviders(<ContextualTooltip fieldId="bas-g1" />);
    const view = within(container);
    expect(view.getByRole('button', { name: /help/i })).toBeInTheDocument();
  });

  it('should render nothing for unknown field', () => {
    const { container } = renderWithProviders(
      <ContextualTooltip fieldId="nonexistent-field-xyz" />,
    );
    // ContextualTooltip renders nothing; container may include provider wrappers (e.g. Toast aria-live regions)
    expect(container.querySelector('button')).toBeNull();
  });

  it('should show tooltip content on hover', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<ContextualTooltip fieldId="bas-g1" />);

    const view = within(container);
    const btn = view.getByRole('button', { name: /help/i });
    await user.hover(btn);

    const body = within(document.body);
    expect(body.getByRole('tooltip')).toBeInTheDocument();
    expect(body.getByText('G1 — Total Sales')).toBeInTheDocument();
  });

  it('should render accessible button with correct label for different fields', () => {
    const { container } = renderWithProviders(<ContextualTooltip fieldId="bas-w1" />);
    const btn = container.querySelector('button');
    expect(btn).toBeTruthy();
    expect(btn?.getAttribute('aria-label')).toContain('W1');
  });

  it('should have aria-describedby when tooltip visible', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<ContextualTooltip fieldId="bas-g1" />);

    const view = within(container);
    const btn = view.getByRole('button', { name: /help/i });
    await user.hover(btn);

    expect(btn.getAttribute('aria-describedby')).toBeTruthy();
    const tooltipId = btn.getAttribute('aria-describedby')!;
    expect(document.getElementById(tooltipId)).toBeInTheDocument();
  });
});
