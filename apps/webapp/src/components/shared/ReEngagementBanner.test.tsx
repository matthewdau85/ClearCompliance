// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test-utils';
import { ReEngagementBanner } from './ReEngagementBanner';
import type { ApiClient } from '@/api/client';

// Mock ApiClient
function createMockClient(reEngagementResponse: Record<string, unknown>) {
  const client = {
    getReEngagement: vi.fn().mockResolvedValue(reEngagementResponse),
    updateUserPreferences: vi.fn().mockResolvedValue({ preferences: {} }),
  } as unknown as ApiClient;
  return client;
}

describe('ReEngagementBanner', () => {
  it('should not render when show is false', async () => {
    const client = createMockClient({ show: false });
    const { container } = renderWithProviders(<ReEngagementBanner client={client} />);

    await waitFor(() => {
      expect(client.getReEngagement).toHaveBeenCalled();
    });

    expect(container.textContent).toBe('');
  });

  it('should render banner with counts when show is true', async () => {
    const client = createMockClient({
      show: true,
      daysSinceLastLogin: 75,
      newAlertCount: 3,
      upcomingObligationCount: 2,
      pendingBasCount: 1,
    });

    const { container } = renderWithProviders(<ReEngagementBanner client={client} />);

    await waitFor(() => {
      const view = within(container);
      expect(view.getByText(/welcome back/i)).toBeInTheDocument();
    });

    const view = within(container);
    expect(view.getByText(/75 days/)).toBeInTheDocument();
    expect(view.getByText(/3 unacknowledged alerts/)).toBeInTheDocument();
    expect(view.getByText(/2 pending obligations/)).toBeInTheDocument();
    expect(view.getByText(/1 draft bas return/i)).toBeInTheDocument();
  });

  it('should have links to alerts, obligations, and bas', async () => {
    const client = createMockClient({
      show: true,
      daysSinceLastLogin: 90,
      newAlertCount: 1,
      upcomingObligationCount: 1,
      pendingBasCount: 1,
    });

    const { container } = renderWithProviders(<ReEngagementBanner client={client} />);

    await waitFor(() => {
      const view = within(container);
      expect(view.getByText(/welcome back/i)).toBeInTheDocument();
    });

    const links = container.querySelectorAll('a');
    const hrefs = Array.from(links).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/alerts');
    expect(hrefs).toContain('/obligations');
    expect(hrefs).toContain('/bas');
  });

  it('should dismiss on close button click', async () => {
    const user = userEvent.setup();
    const client = createMockClient({
      show: true,
      daysSinceLastLogin: 90,
      newAlertCount: 0,
      upcomingObligationCount: 0,
      pendingBasCount: 0,
    });

    const { container } = renderWithProviders(<ReEngagementBanner client={client} />);

    await waitFor(() => {
      const view = within(container);
      expect(view.getByText(/welcome back/i)).toBeInTheDocument();
    });

    const dismissBtn = within(container).getByLabelText('Dismiss banner');
    await user.click(dismissBtn);

    expect(container.textContent).toBe('');
    expect(client.updateUserPreferences).toHaveBeenCalledWith(
      expect.objectContaining({ reEngagementDismissedAt: expect.any(String) }),
    );
  });

  it('should show fallback message when all counts are zero', async () => {
    const client = createMockClient({
      show: true,
      daysSinceLastLogin: 120,
      newAlertCount: 0,
      upcomingObligationCount: 0,
      pendingBasCount: 0,
    });

    const { container } = renderWithProviders(<ReEngagementBanner client={client} />);

    await waitFor(() => {
      const view = within(container);
      expect(view.getByText(/everything looks good/i)).toBeInTheDocument();
    });
  });
});
