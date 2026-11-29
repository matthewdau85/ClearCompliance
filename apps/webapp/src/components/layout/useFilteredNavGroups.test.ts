// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for useFilteredNavGroups hook
 *
 * Verifies progressive disclosure logic: pre-wizard vs post-wizard sidebar,
 * learn module toggle, AGENT role Clients item, and group structure.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

// Mutable state that the mocked useAuth reads
let mockWizardDone: string | null = null;
let mockRole = 'ADMIN';
let mockLearnEnabled: boolean | undefined = true;

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    organisation: {
      id: 'org-1',
      name: 'Test Org',
      wizardCompletedAt: mockWizardDone,
      learnModuleEnabled: mockLearnEnabled,
    },
    user: {
      id: 'u1',
      email: 'test@test.com',
      role: mockRole,
      organisationId: 'org-1',
    },
    isAuthenticated: true,
    isDemoMode: false,
  }),
}));

vi.mock('@/api/hooks', () => ({
  useOrgSettings: () => ({
    data: {
      settings: {
        learnModuleEnabled: mockLearnEnabled,
      },
    },
  }),
  useApiClient: () => ({}),
}));

// Import AFTER mocks are set up
import { useFilteredNavGroups } from './useFilteredNavGroups';

// Wrapper that provides MemoryRouter (required because hook calls useLocation)
function wrapper({ children }: { children: ReactNode }) {
  return createElement(MemoryRouter, null, children);
}

describe('useFilteredNavGroups', () => {
  beforeEach(() => {
    // Reset mutable mock state to defaults
    mockWizardDone = null;
    mockRole = 'ADMIN';
    mockLearnEnabled = true;
  });

  it('returns 2 groups with 7 total items when wizard is NOT completed (ADMIN role)', () => {
    mockWizardDone = null;

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    // Should have Do Now and Setup (the two non-advanced groups)
    expect(filteredGroups.length).toBe(2);

    const groupLabels = filteredGroups.map((g) => g.label);
    expect(groupLabels).toContain('Do Now');
    expect(groupLabels).toContain('Setup');
    expect(groupLabels).not.toContain('Manage');
    expect(groupLabels).not.toContain('Review');

    // ADMIN doesn't see ownerOnly items (Billing) but Settings is visible to all — 4+3=7
    const totalItems = filteredGroups.reduce((sum, g) => sum + g.items.length, 0);
    expect(totalItems).toBe(7);
  });

  it('returns 4 groups with 21 total items when wizard IS completed (ADMIN role)', () => {
    mockWizardDone = '2026-01-01T00:00:00Z';

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    expect(filteredGroups.length).toBe(4);

    // ADMIN doesn't see ownerOnly items (Billing, Reg. Tokens, ATO Monitor)
    // Settings is visible to all — so 25-3=22
    const totalItems = filteredGroups.reduce((sum, g) => sum + g.items.length, 0);
    expect(totalItems).toBe(22);
  });

  it('returns 4 groups with 25 total items when wizard IS completed (OWNER role)', () => {
    mockWizardDone = '2026-01-01T00:00:00Z';
    mockRole = 'OWNER';

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    expect(filteredGroups.length).toBe(4);

    // OWNER sees all items including ownerOnly (Settings, Billing, Reg. Tokens, ATO Monitor)
    const totalItems = filteredGroups.reduce((sum, g) => sum + g.items.length, 0);
    expect(totalItems).toBe(25);
  });

  it('removes Learn item from Review group when learn module is disabled', () => {
    mockWizardDone = '2026-01-01T00:00:00Z';
    mockLearnEnabled = false;

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const reviewGroup = filteredGroups.find((g) => g.label === 'Review');
    expect(reviewGroup).toBeTruthy();

    const learnItem = reviewGroup!.items.find((item) => item.href === '/learn');
    expect(learnItem).toBeUndefined();

    // Review should have 4 items without Learn (Evidence, Audit Log, AI Insights, Incidents)
    expect(reviewGroup!.items.length).toBe(4);

    // ADMIN total: 22 - 1 Learn = 21
    const totalItems = filteredGroups.reduce((sum, g) => sum + g.items.length, 0);
    expect(totalItems).toBe(21);
  });

  it('adds Clients as first item in Setup group for AGENT role', () => {
    mockWizardDone = '2026-01-01T00:00:00Z';
    mockRole = 'AGENT';

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const setupGroup = filteredGroups.find((g) => g.label === 'Setup');
    expect(setupGroup).toBeTruthy();
    expect(setupGroup!.items[0].label).toBe('Clients');
    expect(setupGroup!.items[0].href).toBe('/clients');
  });

  it('hides advanced items (PayTo, Trust Accounts, Regulator, Reg. Tokens) pre-wizard', () => {
    mockWizardDone = null;

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    // Collect all item hrefs across all groups
    const allItemHrefs = filteredGroups.flatMap((g) => g.items.map((i) => i.href));

    expect(allItemHrefs).not.toContain('/payto');
    expect(allItemHrefs).not.toContain('/trust');
    expect(allItemHrefs).not.toContain('/regulator');
    expect(allItemHrefs).not.toContain('/regulator/tokens');
  });

  it('shows advanced items (PayTo, Trust Accounts, Regulator) post-wizard for ADMIN', () => {
    mockWizardDone = '2026-01-01T00:00:00Z';

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const allItemHrefs = filteredGroups.flatMap((g) => g.items.map((i) => i.href));

    expect(allItemHrefs).toContain('/payto');
    expect(allItemHrefs).toContain('/trust');
    expect(allItemHrefs).toContain('/regulator');
    // Reg. Tokens is ownerOnly, hidden for ADMIN
    expect(allItemHrefs).not.toContain('/regulator/tokens');
  });

  it('shows all advanced items including ownerOnly post-wizard for OWNER', () => {
    mockWizardDone = '2026-01-01T00:00:00Z';
    mockRole = 'OWNER';

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const allItemHrefs = filteredGroups.flatMap((g) => g.items.map((i) => i.href));

    expect(allItemHrefs).toContain('/payto');
    expect(allItemHrefs).toContain('/trust');
    expect(allItemHrefs).toContain('/regulator');
    expect(allItemHrefs).toContain('/regulator/tokens');
    expect(allItemHrefs).toContain('/settings');
    expect(allItemHrefs).toContain('/billing');
    expect(allItemHrefs).toContain('/monitor');
  });

  it('returns correct group labels when wizard is completed', () => {
    mockWizardDone = '2026-01-01T00:00:00Z';

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const groupLabels = filteredGroups.map((g) => g.label);
    expect(groupLabels).toEqual(['Do Now', 'Manage', 'Review', 'Setup']);
  });

  it('returns isActive function that correctly matches paths', () => {
    const { result } = renderHook(() => useFilteredNavGroups(), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(MemoryRouter, { initialEntries: ['/integrations'] }, children),
    });

    const { isActive } = result.current;

    expect(isActive('/integrations')).toBe(true);
    expect(isActive('/')).toBe(false);
    expect(isActive('/settings')).toBe(false);
  });

  it('returns allHrefs containing all nav hrefs from all groups', () => {
    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { allHrefs } = result.current;

    // allHrefs should include hrefs from ALL navGroups (not just filtered ones)
    expect(allHrefs).toContain('/');
    expect(allHrefs).toContain('/workflow');
    expect(allHrefs).toContain('/integrations');
    expect(allHrefs).toContain('/settings');
    // Advanced items should still be in allHrefs (they come from the full navGroups)
    expect(allHrefs).toContain('/payto');
    expect(allHrefs).toContain('/trust');
  });

  it('does not add Clients item for non-AGENT roles', () => {
    mockWizardDone = '2026-01-01T00:00:00Z';
    mockRole = 'ADMIN';

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const setupGroup = filteredGroups.find((g) => g.label === 'Setup');
    expect(setupGroup).toBeTruthy();

    const clientsItem = setupGroup!.items.find((item) => item.label === 'Clients');
    expect(clientsItem).toBeUndefined();
  });

  it('isActive handles root path "/" correctly', () => {
    const { result } = renderHook(() => useFilteredNavGroups(), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(MemoryRouter, { initialEntries: ['/'] }, children),
    });

    const { isActive } = result.current;

    expect(isActive('/')).toBe(true);
    expect(isActive('/integrations')).toBe(false);
  });

  it('isActive prefers more specific path matches', () => {
    // When at /regulator/tokens, /regulator should NOT be active
    const { result } = renderHook(() => useFilteredNavGroups(), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(MemoryRouter, { initialEntries: ['/regulator/tokens'] }, children),
    });

    const { isActive } = result.current;

    expect(isActive('/regulator/tokens')).toBe(true);
    expect(isActive('/regulator')).toBe(false);
  });

  it('pre-wizard Setup group has 3 items for ADMIN: Integrations, Settings, Team', () => {
    mockWizardDone = null;

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const setupGroup = filteredGroups.find((g) => g.label === 'Setup');
    expect(setupGroup).toBeTruthy();
    // Billing is ownerOnly (hidden for ADMIN), but Settings is visible to all
    expect(setupGroup!.items.length).toBe(3);

    const labels = setupGroup!.items.map((i) => i.label);
    expect(labels).toEqual(['Integrations', 'Settings', 'Team']);
  });

  it('pre-wizard Setup group has 4 items for OWNER: Integrations, Settings, Team, Billing', () => {
    mockWizardDone = null;
    mockRole = 'OWNER';

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const setupGroup = filteredGroups.find((g) => g.label === 'Setup');
    expect(setupGroup).toBeTruthy();
    expect(setupGroup!.items.length).toBe(4);

    const labels = setupGroup!.items.map((i) => i.label);
    expect(labels).toEqual(['Integrations', 'Settings', 'Team', 'Billing']);
  });

  it('pre-wizard Do Now group has exactly 4 items: Dashboard, Workflow, Alerts, Tax Obligations', () => {
    mockWizardDone = null;

    const { result } = renderHook(() => useFilteredNavGroups(), { wrapper });
    const { filteredGroups } = result.current;

    const doNowGroup = filteredGroups.find((g) => g.label === 'Do Now');
    expect(doNowGroup).toBeTruthy();
    expect(doNowGroup!.items.length).toBe(4);

    const labels = doNowGroup!.items.map((i) => i.label);
    expect(labels).toEqual(['Dashboard', 'Workflow', 'Alerts', 'Tax Obligations']);
  });
});
