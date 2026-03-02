// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Role Guard
 *
 * Wraps route content and renders it only if the current user has one of
 * the specified roles. Otherwise shows an access-denied card with a link
 * back to the Dashboard.
 *
 * Used in App.tsx to guard restricted routes as a safety net — the sidebar
 * already hides links, but direct URL navigation should also be guarded.
 *
 * @module @clearcompliance/webapp
 */

import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth, type Role } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/Card';

interface RoleGuardProps {
  /** Roles that are allowed to view the content. */
  roles: Role[];
  children: ReactNode;
}

export function RoleGuard({ roles, children }: RoleGuardProps) {
  const { user } = useAuth();

  if (roles.includes(user.role)) {
    return <>{children}</>;
  }

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="max-w-md w-full">
        <CardContent className="flex flex-col items-center gap-4 py-12">
          <ShieldX className="h-12 w-12 text-muted-foreground" />
          <div className="text-center space-y-2">
            <h2 className="text-xl font-semibold">Access Denied</h2>
            <p className="text-sm text-muted-foreground">
              You don&apos;t have permission to view this page. Contact your organisation owner if
              you believe this is an error.
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Go to Dashboard
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
