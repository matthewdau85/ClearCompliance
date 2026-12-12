// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for the Sidebar Simple/Full toggle (gap: simplified mode was not
 * discoverable — its only control lived in Settings, behind a card AGENT
 * users were never shown, and flipping it forced a page reload).
 *
 * Pins: the switch lives in the sidebar footer, reflects the current mode,
 * and flips it (and the nav) without a reload.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

let mockRole = 'ADMIN';
const mockLocalStorage: Record<string, string> = {};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    organisation: {
      id: 'org-1',
      name: 'Test Org',
      wizardCompletedAt: '2026-01-01T00:00:00Z',
      learnModuleEnabled: true,
    },
    user: { id: 'u1', email: 'test@test.com', role: mockRole, organisationId: 'org-1' },
  }),
}));

vi.mock('@/api/hooks', () => ({
  useOrgSettings: () => ({ data: { settings: { learnModuleEnabled: true } } }),
  useApiClient: () => ({}),
}));

vi.mock('@/hooks/usePrefetch', () => ({
  usePrefetch: () => () => {},
}));

vi.stubGlobal('localStorage', {
  getItem: (key: string) => mockLocalStorage[key] ?? null,
  setItem: (key: string, value: string) => {
    mockLocalStorage[key] = value;
  },
  removeItem: (key: string) => {
    delete mockLocalStorage[key];
  },
});

import { Sidebar } from './Sidebar';

function renderSidebar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Sidebar collapsed={false} onToggle={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Sidebar Simple/Full toggle', () => {
  beforeEach(() => {
    mockRole = 'ADMIN';
    Object.keys(mockLocalStorage).forEach((k) => delete mockLocalStorage[k]);
  });

  afterEach(cleanup);

  it('shows a Simple view switch in the sidebar footer, off by default for ADMIN', () => {
    renderSidebar();
    const toggle = screen.getByRole('switch', { name: 'Simple view' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveTextContent('Full view');
  });

  it('flips to Simple view on click and hides advanced nav items without a reload', () => {
    const { container } = renderSidebar();
    // Advanced item visible in Full view.
    expect(container.textContent).toContain('Tax Calculator');

    fireEvent.click(screen.getByRole('switch', { name: 'Simple view' }));

    const toggle = screen.getByRole('switch', { name: 'Simple view' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toHaveTextContent('Simple view');
    expect(mockLocalStorage['cc_simplified_u1']).toBe('true');
    // Simplified nav: advanced pages are gone, essentials stay.
    expect(container.textContent).not.toContain('Tax Calculator');
    expect(container.textContent).toContain('Workflow');
  });

  it('starts in Simple view for a new AGENT', () => {
    mockRole = 'AGENT';
    const { container } = renderSidebar();
    const toggle = screen.getByRole('switch', { name: 'Simple view' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(container.textContent).not.toContain('Tax Calculator');
  });

  it('shows Workflow before Dashboard in Do Now', () => {
    const { container } = renderSidebar();
    const workflowIdx = container.textContent!.indexOf('Workflow');
    const dashboardIdx = container.textContent!.indexOf('Dashboard');
    expect(workflowIdx).toBeGreaterThan(-1);
    expect(dashboardIdx).toBeGreaterThan(-1);
    expect(workflowIdx).toBeLessThan(dashboardIdx);
  });
});
