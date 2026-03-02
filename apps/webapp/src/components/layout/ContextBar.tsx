// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Context Bar Component (UX-C1)
 *
 * Displays the current Tenant, Organisation, and Period context.
 * Uses styled PeriodSelector dropdown with status badges.
 *
 * @module @clearcompliance/webapp
 */

import { useNavigate } from 'react-router-dom';
import { ChevronRight, Building2, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePeriodContext } from '@/contexts/PeriodContext';
import { PeriodSelector } from '@/components/ui/PeriodSelector';

export function ContextBar() {
  const navigate = useNavigate();
  const { tenant, organisation } = useAuth();
  const { selectedPeriod, setSelectedPeriod, periods, isLoading } = usePeriodContext();

  const handlePeriodSelect = (period: Parameters<typeof setSelectedPeriod>[0]) => {
    setSelectedPeriod(period);
    if (period) {
      navigate(`/periods?periodId=${period.id}`);
    }
  };

  return (
    <div
      className="bg-slate-800 text-white border-b border-slate-700"
      role="status"
      aria-label="Current context"
    >
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex h-10 items-center justify-between text-sm">
          {/* Context Path */}
          <div className="flex items-center space-x-1">
            {/* Tenant */}
            <div className="flex items-center text-slate-300">
              <Users className="h-3.5 w-3.5 mr-1.5 text-slate-500" aria-hidden="true" />
              <span className="font-medium">{tenant.name}</span>
            </div>

            <ChevronRight className="h-4 w-4 text-slate-600" aria-hidden="true" />

            {/* Organisation */}
            <div className="flex items-center text-slate-300">
              <Building2 className="h-3.5 w-3.5 mr-1.5 text-slate-500" aria-hidden="true" />
              <span>{organisation.name}</span>
            </div>

            <ChevronRight className="h-4 w-4 text-slate-600" aria-hidden="true" />

            {/* Period Selector */}
            <PeriodSelector
              periods={periods}
              selectedPeriod={selectedPeriod}
              onSelect={handlePeriodSelect}
              isLoading={isLoading}
            />
          </div>

          {/* Right side - version */}
          {selectedPeriod && (
            <div className="text-slate-400 text-xs">v{selectedPeriod.version}</div>
          )}
        </div>
      </div>
    </div>
  );
}
