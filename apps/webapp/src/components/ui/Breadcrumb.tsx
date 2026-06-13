// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Breadcrumb Component
 *
 * Auto-generates breadcrumb trail from current route path.
 * Only renders on nested/detail pages (depth > 1).
 *
 * @module @clearcompliance/webapp
 */

import { Link, useLocation, useParams, useNavigate } from 'react-router-dom';
import { ChevronRight, Home, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

const ROUTE_LABELS: Record<string, string> = {
  '': 'Dashboard',
  workflow: 'BAS Workflow',
  periods: 'Periods',
  ledger: 'Transactions',
  accounts: 'Accounts',
  tax: 'Tax Calculator',
  allocations: 'Set Aside Funds',
  reconciliation: 'Reconciliation',
  bas: 'BAS',
  evidence: 'Evidence Packs',
  integrations: 'Integrations',
  obligations: 'Tax Obligations',
  alerts: 'Alerts',
  incidents: 'Incidents',
  ai: 'AI Insights',
  learn: 'ClearLearn',
  audit: 'Audit Log',
  regulator: 'Regulator Portal',
  tokens: 'Tokens',
  settings: 'Settings',
  profile: 'Profile',
  clients: 'Clients',
  billing: 'Billing',
  team: 'Team',
  payto: 'PayTo',
  trust: 'Trust Accounts',
  help: 'Help',
};

export function Breadcrumb() {
  const location = useLocation();
  const params = useParams();
  const navigate = useNavigate();

  const segments = location.pathname.split('/').filter(Boolean);

  // Don't render on root page
  if (segments.length === 0) return null;

  const crumbs: { label: string; href: string }[] = [{ label: 'Home', href: '/' }];

  let path = '';
  for (const segment of segments) {
    path += `/${segment}`;

    // Check if this segment is a dynamic param (like periodId)
    const isParam = Object.values(params).includes(segment);
    if (isParam) {
      crumbs.push({ label: `Detail`, href: path });
    } else {
      const label = ROUTE_LABELS[segment] || segment.charAt(0).toUpperCase() + segment.slice(1);
      crumbs.push({ label, href: path });
    }
  }

  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-3">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        aria-label="Go back"
      >
        <ArrowLeft className="h-4 w-4" />
        <span className="hidden sm:inline">Back</span>
      </button>
      <div className="h-4 w-px bg-border" aria-hidden="true" />
      <ol className="flex items-center gap-1.5 text-sm text-muted-foreground" role="list">
        {crumbs.map((crumb, idx) => {
          const isLast = idx === crumbs.length - 1;

          return (
            <li key={crumb.href} className="flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />}
              {isLast ? (
                <span className="font-medium text-foreground" aria-current="page">
                  {idx === 0 && <Home className="h-3.5 w-3.5 inline mr-1" aria-hidden="true" />}
                  {crumb.label}
                </span>
              ) : (
                <Link
                  to={crumb.href}
                  className={cn(
                    'hover:text-foreground transition-colors',
                    idx === 0 && 'flex items-center gap-1',
                  )}
                >
                  {idx === 0 && <Home className="h-3.5 w-3.5" aria-hidden="true" />}
                  {idx === 0 ? '' : crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
