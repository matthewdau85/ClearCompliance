// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Read-Only Banner Component (UX-C8)
 *
 * Displays a prominent banner when user is in read-only mode.
 * Ensures users understand they cannot make modifications.
 *
 * @module @clearcompliance/webapp
 */

import { AlertTriangle, Eye } from 'lucide-react';
import { useIsReadOnly } from '@/contexts/AuthContext';

export function ReadOnlyBanner() {
  const isReadOnly = useIsReadOnly();

  if (!isReadOnly) {
    return null;
  }

  return (
    <div className="bg-amber-100 border-b border-amber-300 text-amber-800">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-10 items-center justify-center space-x-2 text-sm">
          <Eye className="h-4 w-4" />
          <span className="font-medium">Read-Only Mode</span>
          <span className="text-amber-700">|</span>
          <AlertTriangle className="h-4 w-4" />
          <span>You are viewing in read-only mode. Modification actions are disabled.</span>
        </div>
      </div>
    </div>
  );
}
