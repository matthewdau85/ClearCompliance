// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Organisation Switcher Component
 *
 * Dropdown for tax agents to switch between their home org and client orgs.
 * Only visible to users with AGENT role who have access to multiple orgs.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { ChevronDown, Building2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useAccessibleOrganisations, useApiClient } from '@/api/hooks';
import { useToast } from '@/components/shared/Toast';

export function OrganisationSwitcher() {
  const { user, organisation, switchOrganisation } = useAuth();
  const client = useApiClient();
  const { data, isLoading } = useAccessibleOrganisations(client);
  const toast = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);

  // Only show for AGENT role users
  if (user.role !== 'AGENT') {
    return null;
  }

  // Don't show if only one org accessible
  const orgs = data?.organisations ?? [];
  if (orgs.length <= 1) {
    return null;
  }

  const handleSwitch = async (targetOrgId: string) => {
    if (targetOrgId === organisation.id) {
      setIsOpen(false);
      return;
    }

    setIsSwitching(true);
    try {
      await switchOrganisation(targetOrgId);
      const targetOrg = orgs.find((o) => o.id === targetOrgId);
      toast.success(`Switched to ${targetOrg?.name}`);
      setIsOpen(false);
      // Page will reload due to query invalidation
    } catch (error) {
      toast.error('Failed to switch organisation');
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isLoading || isSwitching}
        className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-card hover:bg-accent transition-colors',
          (isLoading || isSwitching) && 'opacity-50 cursor-not-allowed',
        )}
        aria-label="Switch organisation"
        aria-expanded={isOpen}
      >
        <Building2 className="h-4 w-4 text-muted-foreground" />
        <div className="flex flex-col items-start text-sm">
          <span className="font-medium text-foreground truncate max-w-[200px]">
            {organisation.name}
          </span>
          {organisation.organisationType === 'AGENT' && (
            <span className="text-xs text-muted-foreground">Tax Practice</span>
          )}
        </div>
        <ChevronDown
          className={cn(
            'h-4 w-4 text-muted-foreground transition-transform',
            isOpen && 'rotate-180',
          )}
        />
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} aria-hidden="true" />

          {/* Dropdown */}
          <div className="absolute top-full mt-1 left-0 w-80 bg-card border border-border rounded-md shadow-lg z-50 py-1">
            <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b">
              Accessible Organisations
            </div>
            <div className="max-h-96 overflow-y-auto thin-scrollbar">
              {orgs.map((org) => {
                const isCurrent = org.id === organisation.id;
                return (
                  <button
                    key={org.id}
                    onClick={() => handleSwitch(org.id)}
                    disabled={isSwitching}
                    className={cn(
                      'w-full px-3 py-2 text-left flex items-start gap-2 hover:bg-accent transition-colors',
                      isCurrent && 'bg-accent/50',
                      isSwitching && 'opacity-50 cursor-not-allowed',
                    )}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-foreground truncate">
                          {org.name}
                        </span>
                        {isCurrent && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        {org.organisationType === 'AGENT' ? (
                          <span className="text-xs text-muted-foreground">Tax Practice</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Client</span>
                        )}
                        {org.isHomeOrganisation && (
                          <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                            Home
                          </span>
                        )}
                        {org.abn && (
                          <span className="text-xs text-muted-foreground">ABN {org.abn}</span>
                        )}
                      </div>
                      {org.accessLevel && (
                        <span className="text-xs text-muted-foreground mt-0.5 block">
                          Access: {org.accessLevel}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
