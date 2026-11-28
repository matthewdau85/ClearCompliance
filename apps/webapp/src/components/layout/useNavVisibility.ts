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
 * WHY simplified mode changed (design/ux gap 2):
 * - It was stored in localStorage per user but had NO visible control in
 *   the navigation itself: the only toggle lived in Settings, behind a
 *   card that AGENT users were never even shown, and flipping it forced
 *   a full `window.location.reload()`. A mode nobody can find might as
 *   well not exist — and for a new BAS agent, the full 30-route nav is
 *   exactly the overwhelm Simple mode exists to prevent.
 * - It also never re-rendered: the value was read once in a useMemo and
 *   the toggle dispatched a `nav-visibility-changed` event that nothing
 *   listened to, so only the reload made it take effect.
 * - New behaviour: the value is reactive state (all hook instances stay
 *   in sync via the event), the toggle lives in the sidebar footer where
 *   the nav is, and a new AGENT defaults to Simple — they can switch to
 *   Full the moment they want the whole product. A stored preference
 *   always wins over the role default.
 *
 * @module @clearcompliance/webapp
 */

import { useCallback, useEffect, useState } from 'react';
import { useAuth, type Role } from '@/contexts/AuthContext';
import { useOrgSettings, useApiClient } from '@/api/hooks';

/** Role-to-page visibility mapping. Pages not listed are visible to all roles. */
const PAGE_ROLES: Record<string, Role[]> = {
  '/allocations': ['OWNER', 'ADMIN'],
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
  '/integrations',
  '/settings',
  '/help',
  '/profile',
]);

/** Roles that start in Simplified mode when they have no stored preference. */
export const SIMPLIFIED_DEFAULT_ROLES: readonly Role[] = ['AGENT'];

export const NAV_VISIBILITY_CHANGED_EVENT = 'nav-visibility-changed';

function simplifiedModeKey(userId: string): string {
  return `cc_simplified_${userId}`;
}

function readSimplifiedMode(userId: string, role: Role): boolean {
  try {
    const stored = localStorage.getItem(simplifiedModeKey(userId));
    if (stored !== null) return stored === 'true';
  } catch {
    // localStorage unavailable (SSR, private browsing edge case)
  }
  // No stored preference: new agents start Simple; everyone else starts Full.
  return SIMPLIFIED_DEFAULT_ROLES.includes(role);
}

function writeSimplifiedMode(userId: string, enabled: boolean): void {
  try {
    localStorage.setItem(simplifiedModeKey(userId), String(enabled));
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
  /** Set simplified navigation mode explicitly. */
  setSimplifiedMode: (enabled: boolean) => void;
}

export function useNavVisibility(): NavVisibility {
  const { user, organisation } = useAuth();
  const client = useApiClient();
  const { data: orgSettingsData } = useOrgSettings(client);

  const learnEnabled =
    orgSettingsData?.settings?.learnModuleEnabled ?? organisation.learnModuleEnabled ?? true;
  const wizardDone = !!organisation.wizardCompletedAt;

  // Reactive state (was: a useMemo read once, so toggling never re-rendered
  // anything — the old Settings card papered over it with a page reload).
  const [simplifiedMode, setSimplifiedModeState] = useState(() =>
    readSimplifiedMode(user.id, user.role),
  );

  // Re-read when the user changes, and stay in sync with toggles from any
  // other hook instance (sidebar, tab bar, Settings) via the shared event,
  // plus cross-tab `storage` events.
  useEffect(() => {
    setSimplifiedModeState(readSimplifiedMode(user.id, user.role));
  }, [user.id, user.role]);

  useEffect(() => {
    const sync = () => setSimplifiedModeState(readSimplifiedMode(user.id, user.role));
    window.addEventListener(NAV_VISIBILITY_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(NAV_VISIBILITY_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [user.id, user.role]);

  const setSimplifiedMode = useCallback(
    (enabled: boolean) => {
      writeSimplifiedMode(user.id, enabled);
      setSimplifiedModeState(enabled);
      // Notify every other hook instance in this tab.
      window.dispatchEvent(new Event(NAV_VISIBILITY_CHANGED_EVENT));
    },
    [user.id],
  );

  const toggleSimplifiedMode = useCallback(() => {
    setSimplifiedMode(!readSimplifiedMode(user.id, user.role));
  }, [setSimplifiedMode, user.id, user.role]);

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

  return { isPageVisible, simplifiedMode, toggleSimplifiedMode, setSimplifiedMode };
}
