/**
 * Breadcrumb Component
 *
 * Auto-generates breadcrumb trail from current route path.
 * Only renders on nested/detail pages (depth > 1).
 *
 * @module @clearcompliance/webapp
 */

import { Link, useLocation, useParams } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

const ROUTE_LABELS: Record<string, string> = {
  '': 'Dashboard',
  periods: 'Periods',
  ledger: 'Ledger',
  accounts: 'Accounts',
  tax: 'Tax Calculator',
  allocations: 'Allocations',
  reconciliation: 'Reconciliation',
  bas: 'BAS',
  evidence: 'Evidence Packs',
  integrations: 'Integrations',
  obligations: 'Obligations',
  alerts: 'Alerts',
  incidents: 'Incidents',
  ai: 'AI Insights',
  learn: 'ClearLearn',
  audit: 'Audit Log',
  regulator: 'Regulator Portal',
  tokens: 'Tokens',
  settings: 'Settings',
  help: 'Help',
};

export function Breadcrumb() {
  const location = useLocation();
  const params = useParams();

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
    <nav aria-label="Breadcrumb" className="mb-4">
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
