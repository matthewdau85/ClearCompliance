// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Shared hook for filtered navigation groups.
 *
 * Deduplicates the progressive-disclosure logic that was previously
 * duplicated in both Sidebar and MobileSidebar. Now also integrates
 * role-based filtering via useNavVisibility.
 *
 * @module @clearcompliance/webapp
 */

import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useOrgSettings, useApiClient } from '@/api/hooks';
import { useNavVisibility } from './useNavVisibility';
import { navGroups } from './Sidebar';

export function useFilteredNavGroups() {
  const location = useLocation();
  const { organisation, user } = useAuth();
  const client = useApiClient();
  const { data: orgSettingsData } = useOrgSettings(client);
  const { isPageVisible, simplifiedMode, toggleSimplifiedMode } = useNavVisibility();

  // Collect all href values to detect parent/child relationships
  const allHrefs = useMemo(() => navGroups.flatMap((g) => g.items.map((i) => i.href)), []);

  const isActive = (href: string) => {
    if (href === '/') return location.pathname === '/';
    if (!location.pathname.startsWith(href)) return false;
    // If another nav item is a more specific match, this one is not active
    const hasMoreSpecific = allHrefs.some(
      (other) => other !== href && other.startsWith(href) && location.pathname.startsWith(other),
    );
    return !hasMoreSpecific;
  };

  // Filter Learn if disabled - check orgSettings first, then fall back to organisation
  const learnEnabled =
    orgSettingsData?.settings?.learnModuleEnabled ?? organisation.learnModuleEnabled ?? true;
  const wizardDone = !!organisation.wizardCompletedAt;

  const filteredGroups = useMemo(() => {
    return navGroups
      .filter((group) => wizardDone || !group.advanced)
      .map((group) => {
        let items = learnEnabled
          ? group.items
          : group.items.filter((item) => item.href !== '/learn');
        if (!wizardDone) items = items.filter((item) => !item.advanced);
        // Hide owner-only items for non-owners
        items = items.filter((item) => !item.ownerOnly || user.role === 'OWNER');
        // Role-based visibility via useNavVisibility
        items = items.filter((item) => isPageVisible(item.href));

        // Add Clients nav item for AGENT role users in Settings & connections group
        if (group.label === 'Settings & connections' && user.role === 'AGENT') {
          items = [{ label: 'Clients', href: '/clients', icon: Users }, ...items];
        }

        return { ...group, items };
      });
  }, [wizardDone, learnEnabled, user.role, isPageVisible]);

  return { filteredGroups, isActive, allHrefs, simplifiedMode, toggleSimplifiedMode };
}
