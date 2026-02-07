/**
 * Context Bar Component (UX-C1)
 *
 * Displays the current Tenant, Organisation, and Period context.
 * Persists across all pages and binds mutations to the selected period.
 *
 * @module @clearcompliance/webapp
 */

import { ChevronRight, Calendar, Building2, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePeriodContext, type Period } from '@/contexts/PeriodContext';
import { cn } from '@/lib/utils';

function formatPeriodLabel(period: Period): string {
  const startDate = new Date(period.startDate);
  const quarter = Math.ceil((startDate.getMonth() + 1) / 3);
  const year = startDate.getFullYear();

  if (period.periodType === 'QUARTERLY') {
    return `Q${quarter} ${year}`;
  }

  const monthName = startDate.toLocaleString('en-AU', { month: 'short' });
  return `${monthName} ${year}`;
}

function PeriodStatusBadge({ status }: { status: 'OPEN' | 'LOCKED' | 'ARCHIVED' }) {
  return (
    <span
      className={cn(
        'ml-2 px-1.5 py-0.5 text-xs rounded font-medium',
        status === 'OPEN'
          ? 'bg-emerald-500/20 text-emerald-300'
          : status === 'ARCHIVED'
            ? 'bg-slate-500/20 text-slate-400'
            : 'bg-amber-500/20 text-amber-300',
      )}
    >
      {status}
    </span>
  );
}

export function ContextBar() {
  const { tenant, organisation } = useAuth();
  const { selectedPeriod, setSelectedPeriod, periods, isLoading } = usePeriodContext();

  return (
    <div className="bg-slate-800 text-white border-b border-slate-700">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-10 items-center justify-between text-sm">
          {/* Context Path */}
          <div className="flex items-center space-x-1">
            {/* Tenant */}
            <div className="flex items-center text-slate-300">
              <Users className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
              <span className="font-medium">{tenant.name}</span>
            </div>

            <ChevronRight className="h-4 w-4 text-slate-600" />

            {/* Organisation */}
            <div className="flex items-center text-slate-300">
              <Building2 className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
              <span>{organisation.name}</span>
            </div>

            <ChevronRight className="h-4 w-4 text-slate-600" />

            {/* Period Selector */}
            <div className="flex items-center">
              <Calendar className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
              {isLoading ? (
                <span className="text-slate-400">Loading...</span>
              ) : (
                <select
                  value={selectedPeriod?.id ?? ''}
                  onChange={(e) => {
                    const period = periods.find((p: Period) => p.id === e.target.value);
                    setSelectedPeriod(period ?? null);
                  }}
                  className="bg-slate-700 border-0 text-white text-sm rounded px-2 py-0.5 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="">Select Period...</option>
                  {periods.map((period: Period) => (
                    <option key={period.id} value={period.id}>
                      {formatPeriodLabel(period)} ({period.status})
                    </option>
                  ))}
                </select>
              )}
              {selectedPeriod && <PeriodStatusBadge status={selectedPeriod.status} />}
            </div>
          </div>

          {/* Right side - could show version or other context info */}
          {selectedPeriod && (
            <div className="text-slate-400 text-xs">v{selectedPeriod.version}</div>
          )}
        </div>
      </div>
    </div>
  );
}
