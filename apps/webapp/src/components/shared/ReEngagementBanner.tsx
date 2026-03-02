// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Re-Engagement Banner
 *
 * Warm welcome-back banner shown to users who haven't logged in
 * for 60+ days. Shows relevant counts for alerts, obligations,
 * and pending BAS returns with quick-links.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, AlertTriangle, Calendar, FileText, ArrowRight } from 'lucide-react';
import { useReEngagement, useUpdateUserPreferences } from '@/api/hooks/useUserPreferences';
import type { ApiClient } from '@/api/client';

interface ReEngagementBannerProps {
  client: ApiClient;
}

export function ReEngagementBanner({ client }: ReEngagementBannerProps) {
  const { data, isLoading } = useReEngagement(client);
  const updatePrefs = useUpdateUserPreferences(client);
  const [dismissed, setDismissed] = useState(false);

  if (isLoading || !data?.show || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    updatePrefs.mutate({ reEngagementDismissedAt: new Date().toISOString() });
  };

  return (
    <div className="relative rounded-lg border border-amber-200 dark:border-amber-800/50 bg-amber-50/80 dark:bg-amber-950/20 p-4 animate-in slide-in-from-top-2 duration-300">
      <button
        onClick={handleDismiss}
        className="absolute top-3 right-3 rounded-md p-1 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
        aria-label="Dismiss banner"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="pr-8">
        <p className="text-sm font-medium text-amber-900 dark:text-amber-200 mb-1">
          Welcome back! It&apos;s been {data.daysSinceLastLogin} days since your last visit.
        </p>
        <p className="text-xs text-amber-700 dark:text-amber-400 mb-3">
          Here&apos;s what needs your attention:
        </p>

        <div className="flex flex-wrap gap-3">
          {(data.newAlertCount ?? 0) > 0 && (
            <Link
              to="/alerts"
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-100 dark:bg-amber-900/40 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {data.newAlertCount} unacknowledged alert{data.newAlertCount !== 1 ? 's' : ''}
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
          {(data.upcomingObligationCount ?? 0) > 0 && (
            <Link
              to="/obligations"
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-100 dark:bg-amber-900/40 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors"
            >
              <Calendar className="h-3.5 w-3.5" />
              {data.upcomingObligationCount} pending obligation
              {data.upcomingObligationCount !== 1 ? 's' : ''}
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
          {(data.pendingBasCount ?? 0) > 0 && (
            <Link
              to="/bas"
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-100 dark:bg-amber-900/40 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors"
            >
              <FileText className="h-3.5 w-3.5" />
              {data.pendingBasCount} draft BAS return{data.pendingBasCount !== 1 ? 's' : ''}
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
          {(data.newAlertCount ?? 0) === 0 &&
            (data.upcomingObligationCount ?? 0) === 0 &&
            (data.pendingBasCount ?? 0) === 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Everything looks good — no urgent items to address.
              </p>
            )}
        </div>
      </div>
    </div>
  );
}
