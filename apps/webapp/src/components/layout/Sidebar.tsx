// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { usePrefetch } from '@/hooks/usePrefetch';
import {
  LayoutDashboard,
  ListChecks,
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
  Banknote,
  KeyRound,
  Users,
  Settings as SettingsIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Radar,
} from 'lucide-react';
import { useFilteredNavGroups } from './useFilteredNavGroups';

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  /** If true, only shown when wizard is completed (progressive disclosure) */
  advanced?: boolean;
  /** If true, only shown to users with OWNER role */
  ownerOnly?: boolean;
  /** Roles that can see this item. Checked by useNavVisibility. If omitted, visible to all. */
  roles?: import('@/contexts/AuthContext').Role[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
  /** If true, entire group hidden until wizard is completed */
  advanced?: boolean;
}

export const navGroups: NavGroup[] = [
  {
    label: 'Do Now',
    items: [
      { label: 'Dashboard', href: '/', icon: LayoutDashboard },
      { label: 'Workflow', href: '/workflow', icon: ListChecks },
      { label: 'Alerts', href: '/alerts', icon: AlertTriangle },
      { label: 'Tax Obligations', href: '/obligations', icon: ClipboardCheck },
    ],
  },
  {
    label: 'Manage',
    advanced: true,
    items: [
      { label: 'Periods', href: '/periods', icon: Calendar },
      { label: 'BAS', href: '/bas', icon: Receipt },
      { label: 'Transactions', href: '/ledger', icon: BookOpen },
      {
        label: 'Accounts',
        href: '/accounts',
        icon: Wallet,
        roles: ['OWNER', 'ADMIN', 'MEMBER', 'AGENT'],
      },
      {
        label: 'Set Aside Funds',
        href: '/allocations',
        icon: ArrowRightLeft,
        roles: ['OWNER', 'ADMIN'],
      },
      {
        label: 'Reconciliation',
        href: '/reconciliation',
        icon: Scale,
        roles: ['OWNER', 'ADMIN', 'AGENT'],
      },
      {
        label: 'Tax Calculator',
        href: '/tax',
        icon: Calculator,
        roles: ['OWNER', 'ADMIN', 'MEMBER', 'AGENT'],
      },
    ],
  },
  {
    label: 'Review',
    advanced: true,
    items: [
      { label: 'Evidence', href: '/evidence', icon: FileCheck },
      { label: 'Audit Log', href: '/audit', icon: ScrollText },
      {
        label: 'AI Insights',
        href: '/ai',
        icon: Brain,
        roles: ['OWNER', 'ADMIN', 'MEMBER', 'AGENT'],
      },
      { label: 'Learn', href: '/learn', icon: GraduationCap, roles: ['OWNER', 'ADMIN', 'MEMBER'] },
      {
        label: 'Incidents',
        href: '/incidents',
        icon: ShieldAlert,
        roles: ['OWNER', 'ADMIN', 'AGENT'],
      },
    ],
  },
  {
    label: 'Setup',
    items: [
      { label: 'Integrations', href: '/integrations', icon: Plug, roles: ['OWNER', 'ADMIN'] },
      { label: 'Settings', href: '/settings', icon: SettingsIcon },
      { label: 'Team', href: '/team', icon: Users, roles: ['OWNER', 'ADMIN'] },
      { label: 'Billing', href: '/billing', icon: Banknote, ownerOnly: true },
      {
        label: 'PayTo',
        href: '/payto',
        icon: CreditCard,
        advanced: true,
        roles: ['OWNER', 'ADMIN'],
      },
      {
        label: 'Trust Accounts',
        href: '/trust',
        icon: Vault,
        advanced: true,
        roles: ['OWNER', 'ADMIN'],
      },
      {
        label: 'Regulator',
        href: '/regulator',
        icon: Shield,
        advanced: true,
        roles: ['OWNER', 'ADMIN', 'REGULATOR_READONLY'],
      },
      {
        label: 'Access Tokens',
        href: '/regulator/tokens',
        icon: KeyRound,
        ownerOnly: true,
        advanced: true,
      },
      { label: 'ATO Monitor', href: '/monitor', icon: Radar, ownerOnly: true, advanced: true },
    ],
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { filteredGroups, isActive } = useFilteredNavGroups();
  const prefetch = usePrefetch();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    'Do Now': true,
    Manage: true,
    Review: true,
    Setup: true,
  });

  const toggleGroup = (label: string) => {
    if (collapsed) return;
    setExpandedGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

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
            {!collapsed && (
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
                    onMouseEnter={() => prefetch(item.href)}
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
  const { filteredGroups, isActive } = useFilteredNavGroups();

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
              {
                <div className="px-4 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {group.label}
                </div>
              }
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
