// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Sync Status — compact indicator showing last sync time with refresh.
 *
 * Visible only on mobile viewports. Uses sync/status API.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';

function formatRelativeTime(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

interface SyncStatusProps {
  lastSyncAt?: string | null;
  onRefresh?: () => void;
}

export function SyncStatus({ lastSyncAt, onRefresh }: SyncStatusProps) {
  const [spinning, setSpinning] = useState(false);

  const handleRefresh = async () => {
    if (spinning || !onRefresh) return;
    setSpinning(true);
    try {
      onRefresh();
    } finally {
      // Keep spinner for 600ms minimum so it's visible
      setTimeout(() => setSpinning(false), 600);
    }
  };

  const syncLabel = lastSyncAt ? formatRelativeTime(new Date(lastSyncAt)) : 'Not synced';

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground lg:hidden">
      <span>{syncLabel}</span>
      {onRefresh && (
        <button
          onClick={handleRefresh}
          className="p-1 rounded-md hover:bg-muted transition-colors"
          aria-label="Refresh data"
          disabled={spinning}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${spinning ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  );
}
