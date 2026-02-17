/**
 * Collapsible Sidebar Navigation
 *
 * Groups 17+ nav items into logical categories with expand/collapse.
 * Desktop: persistent sidebar, collapsible to icon-only.
 * Mobile: slide-out drawer triggered by hamburger.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  FileCheck,
  Plug,
  ClipboardCheck,
  AlertTriangle,
  ShieldAlert,
  Receipt,
  GraduationCap,
  Brain,
  ScrollText,
  Shield,
  Calculator,
  Wallet,
  ArrowRightLeft,
  Scale,
  Vault,
  CreditCard,
  Users,
  Banknote,
  KeyRound,
  Settings as SettingsIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useOrgSettings, useApiClient } from '@/api/hooks';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Core',
    items: [{ label: 'Dashboard', href: '/', icon: LayoutDashboard }],
  },
  {
    label: 'Finance',
    items: [
      { label: 'Periods', href: '/periods', icon: Calendar },
      { label: 'Ledger', href: '/ledger', icon: BookOpen },
      { label: 'Accounts', href: '/accounts', icon: Wallet },
      { label: 'Tax Calc', href: '/tax', icon: Calculator },
      { label: 'Allocations', href: '/allocations', icon: ArrowRightLeft },
      { label: 'Reconciliation', href: '/reconciliation', icon: Scale },
      { label: 'Trust Accounts', href: '/trust', icon: Vault },
      { label: 'PayTo', href: '/payto', icon: CreditCard },
    ],
  },
  {
    label: 'Compliance',
    items: [
      { label: 'BAS', href: '/bas', icon: Receipt },
      { label: 'Evidence', href: '/evidence', icon: FileCheck },
      { label: 'Obligations', href: '/obligations', icon: ClipboardCheck },
      { label: 'Alerts', href: '/alerts', icon: AlertTriangle },
      { label: 'Incidents', href: '/incidents', icon: ShieldAlert },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { label: 'AI Insights', href: '/ai', icon: Brain },
      { label: 'Learn', href: '/learn', icon: GraduationCap },
    ],
  },
  {
    label: 'Admin',
    items: [
      { label: 'Team', href: '/team', icon: Users },
      { label: 'Settings', href: '/settings', icon: SettingsIcon },
      { label: 'Audit Log', href: '/audit', icon: ScrollText },
      { label: 'Regulator', href: '/regulator', icon: Shield },
      { label: 'Reg. Tokens', href: '/regulator/tokens', icon: KeyRound },
      { label: 'Integrations', href: '/integrations', icon: Plug },
      { label: 'Billing', href: '/billing', icon: Banknote },
    ],
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const location = useLocation();
  const { organisation } = useAuth();
  const client = useApiClient();
  const { data: orgSettingsData } = useOrgSettings(client);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    Core: true,
    Finance: true,
    Compliance: true,
    Intelligence: true,
    Admin: true,
  });

  const toggleGroup = (label: string) => {
    if (collapsed) return;
    setExpandedGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  // Collect all href values to detect parent/child relationships
  const allHrefs = navGroups.flatMap((g) => g.items.map((i) => i.href));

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
  const { user } = useAuth();
  const filteredGroups = navGroups.map((group) => {
    let items = learnEnabled ? group.items : group.items.filter((item) => item.href !== '/learn');

    // Add Clients nav item for AGENT role users in Admin group
    if (group.label === 'Admin' && user.role === 'AGENT') {
      items = [{ label: 'Clients', href: '/clients', icon: Users }, ...items];
    }

    return { ...group, items };
  });

  return (
    <aside
      className={cn(
        'flex-shrink-0 bg-card border-r flex flex-col transition-all duration-200 overflow-hidden',
        collapsed ? 'w-16' : 'w-56',
      )}
      role="navigation"
      aria-label="Main navigation"
      data-tour="sidebar-nav"
    >
      {/* Sidebar content */}
      <div className="flex-1 overflow-y-auto py-2">
        {filteredGroups.map((group) => (
          <div key={group.label} className="mb-1">
            {/* Group header */}
            {!collapsed && group.label !== 'Core' && (
              <button
                onClick={() => toggleGroup(group.label)}
                className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                aria-expanded={expandedGroups[group.label]}
              >
                <span>{group.label}</span>
                <ChevronDown
                  className={cn(
                    'h-3 w-3 transition-transform',
                    expandedGroups[group.label] ? '' : '-rotate-90',
                  )}
                />
              </button>
            )}

            {/* Group items */}
            {(collapsed || expandedGroups[group.label]) &&
              group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);

                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'flex items-center gap-3 mx-2 px-2 py-2 rounded-md text-sm font-medium transition-colors relative group',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                    )}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon className={cn('flex-shrink-0', collapsed ? 'h-5 w-5' : 'h-4 w-4')} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {/* Tooltip for collapsed state */}
                    {collapsed && (
                      <span className="absolute left-full ml-2 px-2 py-1 rounded bg-foreground text-background text-xs whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                        {item.label}
                      </span>
                    )}
                  </Link>
                );
              })}
          </div>
        ))}
      </div>

      {/* Collapse toggle */}
      <div className="border-t p-2">
        <button
          onClick={onToggle}
          className="w-full flex items-center justify-center p-2 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
    </aside>
  );
}

interface MobileSidebarProps {
  open: boolean;
  onClose: () => void;
}

export function MobileSidebar({ open, onClose }: MobileSidebarProps) {
  const location = useLocation();
  const { organisation, user } = useAuth();
  const client = useApiClient();
  const { data: orgSettingsData } = useOrgSettings(client);

  const allHrefs = navGroups.flatMap((g) => g.items.map((i) => i.href));

  const isActive = (href: string) => {
    if (href === '/') return location.pathname === '/';
    if (!location.pathname.startsWith(href)) return false;
    const hasMoreSpecific = allHrefs.some(
      (other) => other !== href && other.startsWith(href) && location.pathname.startsWith(other),
    );
    return !hasMoreSpecific;
  };

  // Filter Learn if disabled - check orgSettings first, then fall back to organisation
  const learnEnabled =
    orgSettingsData?.settings?.learnModuleEnabled ?? organisation.learnModuleEnabled ?? true;
  const filteredGroups = navGroups.map((group) => {
    let items = learnEnabled ? group.items : group.items.filter((item) => item.href !== '/learn');

    if (group.label === 'Admin' && user.role === 'AGENT') {
      items = [{ label: 'Clients', href: '/clients', icon: Users }, ...items];
    }

    return { ...group, items };
  });

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-40 lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div
        className="fixed inset-y-0 left-0 w-64 bg-card border-r z-50 lg:hidden overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        <div className="py-4">
          {filteredGroups.map((group) => (
            <div key={group.label} className="mb-2">
              {group.label !== 'Core' && (
                <div className="px-4 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {group.label}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);

                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={onClose}
                    className={cn(
                      'flex items-center gap-3 mx-2 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                    )}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
