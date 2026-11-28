// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for useNavVisibility hook
 *
 * Verifies role-based page visibility and simplified mode for all 6 roles.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

let mockRole = 'ADMIN';
let mockUserId = 'u1';
let mockLearnEnabled: boolean | undefined = true;
let mockWizardDone: string | null = '2026-01-01T00:00:00Z';
const mockLocalStorage: Record<string, string> = {};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    organisation: {
      id: 'org-1',
      name: 'Test Org',
      wizardCompletedAt: mockWizardDone,
      learnModuleEnabled: mockLearnEnabled,
    },
    user: {
      id: mockUserId,
      email: 'test@test.com',
      role: mockRole,
      organisationId: 'org-1',
    },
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

// Mock localStorage
vi.stubGlobal('localStorage', {
  getItem: (key: string) => mockLocalStorage[key] ?? null,
  setItem: (key: string, value: string) => {
    mockLocalStorage[key] = value;
  },
  removeItem: (key: string) => {
    delete mockLocalStorage[key];
  },
});

import { useNavVisibility } from './useNavVisibility';

function wrapper({ children }: { children: ReactNode }) {
  return createElement(MemoryRouter, null, children);
}

describe('useNavVisibility', () => {
  beforeEach(() => {
    mockRole = 'ADMIN';
    mockUserId = 'u1';
    mockLearnEnabled = true;
    mockWizardDone = '2026-01-01T00:00:00Z';
    Object.keys(mockLocalStorage).forEach((k) => delete mockLocalStorage[k]);
  });

  describe('OWNER role', () => {
    it('can see all pages', () => {
      mockRole = 'OWNER';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.isPageVisible('/')).toBe(true);
      expect(result.current.isPageVisible('/settings')).toBe(true);
      expect(result.current.isPageVisible('/billing')).toBe(true);
      expect(result.current.isPageVisible('/allocations')).toBe(true);
      expect(result.current.isPageVisible('/monitor')).toBe(true);
      expect(result.current.isPageVisible('/regulator/tokens')).toBe(true);
      expect(result.current.isPageVisible('/clients')).toBe(false); // AGENT only
    });
  });

  describe('ADMIN role', () => {
    it('can see most pages but not owner-only ones', () => {
      mockRole = 'ADMIN';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.isPageVisible('/')).toBe(true);
      expect(result.current.isPageVisible('/allocations')).toBe(true);
      expect(result.current.isPageVisible('/team')).toBe(true);
      expect(result.current.isPageVisible('/settings')).toBe(true);
      expect(result.current.isPageVisible('/billing')).toBe(false);
      expect(result.current.isPageVisible('/monitor')).toBe(false);
      expect(result.current.isPageVisible('/regulator/tokens')).toBe(false);
      expect(result.current.isPageVisible('/clients')).toBe(false);
    });
  });

  describe('MEMBER role', () => {
    it('can see basic pages but not allocations, reconciliation, integrations, team', () => {
      mockRole = 'MEMBER';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.isPageVisible('/')).toBe(true);
      expect(result.current.isPageVisible('/bas')).toBe(true);
      expect(result.current.isPageVisible('/learn')).toBe(true);
      expect(result.current.isPageVisible('/allocations')).toBe(false);
      expect(result.current.isPageVisible('/reconciliation')).toBe(false);
      expect(result.current.isPageVisible('/integrations')).toBe(false);
      expect(result.current.isPageVisible('/team')).toBe(false);
      expect(result.current.isPageVisible('/settings')).toBe(true);
      expect(result.current.isPageVisible('/billing')).toBe(false);
    });
  });

  describe('AGENT role', () => {
    it('can see workflow pages and clients but not learn, integrations, team', () => {
      mockRole = 'AGENT';
      // Role gating in isolation: pin Full mode (a new AGENT defaults to
      // Simple, which hides /reconciliation and /clients — see below).
      mockLocalStorage[`cc_simplified_${mockUserId}`] = 'false';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.isPageVisible('/')).toBe(true);
      expect(result.current.isPageVisible('/workflow')).toBe(true);
      expect(result.current.isPageVisible('/bas')).toBe(true);
      expect(result.current.isPageVisible('/evidence')).toBe(true);
      expect(result.current.isPageVisible('/reconciliation')).toBe(true);
      expect(result.current.isPageVisible('/clients')).toBe(true);
      expect(result.current.isPageVisible('/learn')).toBe(false);
      expect(result.current.isPageVisible('/integrations')).toBe(false);
      expect(result.current.isPageVisible('/team')).toBe(false);
      expect(result.current.isPageVisible('/settings')).toBe(true);
    });
  });

  describe('REGULATOR_READONLY role', () => {
    it('can see compliance/read-only pages but not allocations, integrations, settings, learn', () => {
      mockRole = 'REGULATOR_READONLY';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.isPageVisible('/')).toBe(true);
      expect(result.current.isPageVisible('/bas')).toBe(true);
      expect(result.current.isPageVisible('/evidence')).toBe(true);
      expect(result.current.isPageVisible('/regulator')).toBe(true);
      expect(result.current.isPageVisible('/allocations')).toBe(false);
      expect(result.current.isPageVisible('/learn')).toBe(false);
      expect(result.current.isPageVisible('/integrations')).toBe(false);
      expect(result.current.isPageVisible('/settings')).toBe(true);
      expect(result.current.isPageVisible('/ai')).toBe(false);
      expect(result.current.isPageVisible('/clients')).toBe(false);
    });
  });

  describe('SYSTEM role', () => {
    it('can see common pages but not role-restricted ones', () => {
      mockRole = 'SYSTEM';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.isPageVisible('/')).toBe(true);
      expect(result.current.isPageVisible('/bas')).toBe(true);
      // Settings is accessible to all authenticated users
      expect(result.current.isPageVisible('/settings')).toBe(false); // SYSTEM not in settings roles
      expect(result.current.isPageVisible('/clients')).toBe(false);
    });
  });

  describe('AGENT role in default Simplified mode', () => {
    it('sees only the essential pages until they switch to Full view', () => {
      mockRole = 'AGENT';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.simplifiedMode).toBe(true);
      expect(result.current.isPageVisible('/workflow')).toBe(true);
      expect(result.current.isPageVisible('/bas')).toBe(true);
      // Role-allowed but not essential: hidden until Full view.
      expect(result.current.isPageVisible('/reconciliation')).toBe(false);
      expect(result.current.isPageVisible('/clients')).toBe(false);
    });
  });

  describe('learn module disabled', () => {
    it('hides /learn regardless of role', () => {
      mockRole = 'OWNER';
      mockLearnEnabled = false;
      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.isPageVisible('/learn')).toBe(false);
    });
  });

  describe('simplified mode', () => {
    it('defaults to false for ADMIN with no stored preference', () => {
      const { result } = renderHook(() => useNavVisibility(), { wrapper });
      expect(result.current.simplifiedMode).toBe(false);
    });

    it('defaults to true for a new AGENT with no stored preference', () => {
      // New agents start Simple: the full 30-route nav is exactly the
      // overwhelm Simple mode exists to prevent. A stored preference wins.
      mockRole = 'AGENT';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });
      expect(result.current.simplifiedMode).toBe(true);
    });

    it('a stored preference wins over the AGENT role default', () => {
      mockRole = 'AGENT';
      mockLocalStorage[`cc_simplified_${mockUserId}`] = 'false';
      const { result } = renderHook(() => useNavVisibility(), { wrapper });
      expect(result.current.simplifiedMode).toBe(false);
    });

    it('toggle updates state reactively without a page reload', () => {
      const { result } = renderHook(() => useNavVisibility(), { wrapper });
      expect(result.current.simplifiedMode).toBe(false);
      act(() => {
        result.current.toggleSimplifiedMode();
      });
      expect(result.current.simplifiedMode).toBe(true);
      expect(mockLocalStorage[`cc_simplified_${mockUserId}`]).toBe('true');
      act(() => {
        result.current.toggleSimplifiedMode();
      });
      expect(result.current.simplifiedMode).toBe(false);
    });

    it('hides non-essential pages when enabled', () => {
      mockRole = 'OWNER';
      mockLocalStorage[`cc_simplified_${mockUserId}`] = 'true';

      const { result } = renderHook(() => useNavVisibility(), { wrapper });

      expect(result.current.simplifiedMode).toBe(true);
      expect(result.current.isPageVisible('/')).toBe(true);
      expect(result.current.isPageVisible('/workflow')).toBe(true);
      expect(result.current.isPageVisible('/alerts')).toBe(true);
      expect(result.current.isPageVisible('/bas')).toBe(true);
      expect(result.current.isPageVisible('/evidence')).toBe(true);
      expect(result.current.isPageVisible('/settings')).toBe(true);
      expect(result.current.isPageVisible('/help')).toBe(true);
      // Hidden in simplified mode
      expect(result.current.isPageVisible('/ledger')).toBe(false);
      expect(result.current.isPageVisible('/periods')).toBe(false);
      expect(result.current.isPageVisible('/allocations')).toBe(false);
      expect(result.current.isPageVisible('/tax')).toBe(false);
      expect(result.current.isPageVisible('/ai')).toBe(false);
      expect(result.current.isPageVisible('/learn')).toBe(false);
      expect(result.current.isPageVisible('/audit')).toBe(false);
    });

    it('is per-user (different user sees different state)', () => {
      mockLocalStorage[`cc_simplified_u1`] = 'true';
      mockUserId = 'u2';

      const { result } = renderHook(() => useNavVisibility(), { wrapper });
      expect(result.current.simplifiedMode).toBe(false);
    });
  });
});
