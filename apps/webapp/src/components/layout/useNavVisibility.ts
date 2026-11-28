// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Shared Nav Visibility Hook
 *
 * Single source of truth for determining which nav items are visible
 * to the current user. Consumed by both Sidebar and MobileTabBar.
 *
 * Factors: user role, wizard completion, learn module, simplified mode.
 *
 * @module @clearcompliance/webapp
 */

import { useCallback, useMemo } from 'react';
import { useAuth, type Role } from '@/contexts/AuthContext';
import { useOrgSettings, useApiClient } from '@/api/hooks';

/** Role-to-page visibility mapping. Pages not listed are visible to all roles. */
const PAGE_ROLES: Record<string, Role[]> = {
  '/allocations': ['OWNER', 'ADMIN'],
  '/set-aside': ['OWNER', 'ADMIN'],
  '/reconciliation': ['OWNER', 'ADMIN', 'AGENT'],
  '/accounts': ['OWNER', 'ADMIN', 'MEMBER', 'AGENT'],
  '/tax': ['OWNER', 'ADMIN', 'MEMBER', 'AGENT'],
  '/ai': ['OWNER', 'ADMIN', 'MEMBER', 'AGENT'],
  '/learn': ['OWNER', 'ADMIN', 'MEMBER'],
  '/incidents': ['OWNER', 'ADMIN', 'AGENT'],
  '/integrations': ['OWNER', 'ADMIN'],
  '/settings': ['OWNER', 'ADMIN', 'MEMBER', 'AGENT', 'REGULATOR_READONLY'],
  '/team': ['OWNER', 'ADMIN'],
  '/billing': ['OWNER'],
  '/payto': ['OWNER', 'ADMIN'],
  '/trust': ['OWNER', 'ADMIN'],
  '/regulator': ['OWNER', 'ADMIN', 'REGULATOR_READONLY'],
  '/regulator/tokens': ['OWNER'],
  '/monitor': ['OWNER'],
  '/clients': ['AGENT'],
};

/** Simplified mode shows only these pages. */
const SIMPLIFIED_PAGES = new Set([
  '/',
  '/workflow',
  '/alerts',
  '/bas',
  '/evidence',
  '/set-aside',
  '/integrations',
  '/settings',
  '/help',
  '/profile',
]);

function getSimplifiedMode(userId: string): boolean {
  try {
    return localStorage.getItem(`cc_simplified_${userId}`) === 'true';
  } catch {
    return false;
  }
}

function setSimplifiedMode(userId: string, enabled: boolean): void {
  try {
    localStorage.setItem(`cc_simplified_${userId}`, String(enabled));
  } catch {
    // localStorage unavailable (SSR, private browsing edge case)
  }
}

export interface NavVisibility {
  /** Returns true if the given page href should be visible to the current user. */
  isPageVisible: (href: string) => boolean;
  /** Whether simplified navigation mode is active. */
  simplifiedMode: boolean;
  /** Toggle simplified navigation mode on/off. */
  toggleSimplifiedMode: () => void;
}

export function useNavVisibility(): NavVisibility {
  const { user, organisation } = useAuth();
  const client = useApiClient();
  const { data: orgSettingsData } = useOrgSettings(client);

  const learnEnabled =
    orgSettingsData?.settings?.learnModuleEnabled ?? organisation.learnModuleEnabled ?? true;
  const wizardDone = !!organisation.wizardCompletedAt;

  const simplifiedMode = useMemo(() => getSimplifiedMode(user.id), [user.id]);

  const toggleSimplifiedMode = useCallback(() => {
    const newValue = !getSimplifiedMode(user.id);
    setSimplifiedMode(user.id, newValue);
    // Force re-render by dispatching a storage event (same-tab workaround)
    window.dispatchEvent(new Event('nav-visibility-changed'));
  }, [user.id]);

  const isPageVisible = useCallback(
    (href: string): boolean => {
      // Learn module check
      if (href === '/learn' && !learnEnabled) return false;

      // Role check
      const allowedRoles = PAGE_ROLES[href];
      if (allowedRoles && !allowedRoles.includes(user.role)) return false;

      // Simplified mode check (only applies when active)
      if (simplifiedMode && !SIMPLIFIED_PAGES.has(href)) return false;

      // Advanced items hidden pre-wizard are handled by NavItem.advanced flag in Sidebar
      // (not duplicated here — this hook augments the existing advanced/ownerOnly logic)

      return true;
    },
    [user.role, learnEnabled, simplifiedMode, wizardDone],
  );

  return { isPageVisible, simplifiedMode, toggleSimplifiedMode };
}
