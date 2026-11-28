// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Mobile Bottom Tab Bar
 *
 * Five-tab navigation visible on mobile (< lg breakpoint).
 * Replaces the sidebar drawer for primary navigation on phones.
 *
 * Tabs: Home | Finance | Comply | Insights | More
 * Sub-menus slide up when a tab with children is tapped.
 */

import { useState, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import {
  LayoutDashboard,
  Wallet,
  ShieldCheck,
  Brain,
  MoreHorizontal,
  Calendar,
  BookOpen,
  Calculator,
  ArrowRightLeft,
  Scale,
  Vault,
  CreditCard,
  Receipt,
  FileCheck,
  ClipboardCheck,
  AlertTriangle,
  ShieldAlert,
  GraduationCap,
  ScrollText,
  Shield,
  Plug,
  Settings,
  User,
  HelpCircle,
  LogOut,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useOrgSettings, useApiClient } from '@/api/hooks';
import { useNavVisibility } from './useNavVisibility';

interface SubMenuItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface TabItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  children?: SubMenuItem[];
}

const tabs: TabItem[] = [
  {
    id: 'home',
    label: 'Home',
    icon: LayoutDashboard,
    href: '/',
  },
  {
    id: 'finance',
    label: 'Finance',
    icon: Wallet,
    children: [
      { label: 'Periods', href: '/periods', icon: Calendar },
      { label: 'Transactions', href: '/ledger', icon: BookOpen },
      { label: 'Tax Calc', href: '/tax', icon: Calculator },
      { label: 'Accounts', href: '/accounts', icon: Wallet },
      { label: 'Set Aside Funds', href: '/allocations', icon: ArrowRightLeft },
      { label: 'Reconciliation', href: '/reconciliation', icon: Scale },
      { label: 'Trust Accounts', href: '/trust', icon: Vault },
      { label: 'PayTo', href: '/payto', icon: CreditCard },
    ],
  },
  {
    id: 'comply',
    label: 'Comply',
    icon: ShieldCheck,
    children: [
      { label: 'BAS', href: '/bas', icon: Receipt },
      { label: 'Evidence', href: '/evidence', icon: FileCheck },
      { label: 'Tax Obligations', href: '/obligations', icon: ClipboardCheck },
      { label: 'Alerts', href: '/alerts', icon: AlertTriangle },
      { label: 'Incidents', href: '/incidents', icon: ShieldAlert },
    ],
  },
  {
    id: 'insights',
    label: 'Insights',
    icon: Brain,
    children: [
      { label: 'AI Chat', href: '/ai', icon: Brain },
      { label: 'Learn', href: '/learn', icon: GraduationCap },
    ],
  },
  {
    id: 'more',
    label: 'More',
    icon: MoreHorizontal,
    children: [
      { label: 'Settings', href: '/settings', icon: Settings },
      { label: 'Integrations', href: '/integrations', icon: Plug },
      { label: 'Audit Log', href: '/audit', icon: ScrollText },
      { label: 'Regulator', href: '/regulator', icon: Shield },
      { label: 'Profile', href: '/profile', icon: User },
      { label: 'Help', href: '/help', icon: HelpCircle },
    ],
  },
];

/** Shorten long labels for compact grid cells */
const shortLabels: Record<string, string> = {
  Reconciliation: 'Recon.',
  'Set Aside Funds': 'Set Aside',
  'Tax Obligations': 'Tax Oblig.',
  Integrations: 'Integr.',
};

function isTabActive(tab: TabItem, pathname: string): boolean {
  if (tab.href) return tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
  if (tab.children) return tab.children.some((c) => pathname.startsWith(c.href));
  return false;
}

export function MobileTabBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, organisation } = useAuth();
  const client = useApiClient();
  const { data: orgSettingsData } = useOrgSettings(client);
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const learnEnabled =
    orgSettingsData?.settings?.learnModuleEnabled ?? organisation.learnModuleEnabled ?? true;
  const wizardDone = !!organisation.wizardCompletedAt;
  const { isPageVisible, simplifiedMode, toggleSimplifiedMode } = useNavVisibility();

  const filteredTabs = useMemo(() => {
    const hiddenFinance = wizardDone ? [] : ['/trust', '/payto'];
    const hiddenComply = wizardDone ? [] : ['/incidents'];
    const hiddenMore = wizardDone ? [] : ['/regulator', '/audit'];
    const hiddenInsights = learnEnabled ? [] : ['/learn'];

    return tabs
      .map((tab) => {
        if (!tab.children) return tab;
        let children = tab.children;
        if (tab.id === 'finance' && hiddenFinance.length > 0) {
          children = children.filter((c) => !hiddenFinance.includes(c.href));
        }
        if (tab.id === 'comply' && hiddenComply.length > 0) {
          children = children.filter((c) => !hiddenComply.includes(c.href));
        }
        if (tab.id === 'more' && hiddenMore.length > 0) {
          children = children.filter((c) => !hiddenMore.includes(c.href));
        }
        if (tab.id === 'insights' && hiddenInsights.length > 0) {
          children = children.filter((c) => !hiddenInsights.includes(c.href));
        }
        // Role-based visibility filtering
        children = children.filter((c) => isPageVisible(c.href));
        return { ...tab, children };
      })
      .filter((tab) => !tab.children || tab.children.length > 0);
  }, [wizardDone, learnEnabled, isPageVisible]);

  const handleTabClick = (tab: TabItem) => {
    if (tab.href) {
      setOpenMenu(null);
      navigate(tab.href);
    } else if (tab.children) {
      setOpenMenu(openMenu === tab.id ? null : tab.id);
    }
  };

  const handleLogout = () => {
    setOpenMenu(null);
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Sub-menu bottom sheets */}
      {filteredTabs
        .filter((tab) => tab.children)
        .map((tab) => (
          <BottomSheet
            key={tab.id}
            open={openMenu === tab.id}
            onClose={() => setOpenMenu(null)}
            title={tab.label}
          >
            <div className="grid grid-cols-3 gap-1">
              {tab.children!.map((item) => {
                const Icon = item.icon;
                const active = location.pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setOpenMenu(null)}
                    className={cn(
                      'flex flex-col items-center gap-1 px-2 py-3 rounded-lg text-center transition-colors min-h-[56px]',
                      active
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-accent',
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-[11px] font-medium leading-tight">
                      {shortLabels[item.label] ?? item.label}
                    </span>
                  </Link>
                );
              })}
              {/* Logout in More menu */}
              {tab.id === 'more' && (
                <button
                  onClick={handleLogout}
                  className="flex flex-col items-center gap-1 px-2 py-3 rounded-lg text-center text-muted-foreground hover:bg-accent transition-colors min-h-[56px]"
                >
                  <LogOut className="h-5 w-5" />
                  <span className="text-[11px] font-medium leading-tight">Sign Out</span>
                </button>
              )}
            </div>
            {/* Simple/Full toggle in the More menu — same control as the sidebar footer. */}
            {tab.id === 'more' && (
              <button
                type="button"
                role="switch"
                aria-checked={simplifiedMode}
                aria-label="Simple view"
                onClick={toggleSimplifiedMode}
                className="mt-3 w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-accent transition-colors"
              >
                <span>{simplifiedMode ? 'Simple view' : 'Full view'}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
                    simplifiedMode ? 'bg-primary' : 'bg-muted',
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                      simplifiedMode ? 'translate-x-4' : 'translate-x-0.5',
                    )}
                  />
                </span>
              </button>
            )}
          </BottomSheet>
        ))}

      {/* Tab bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 bg-card border-t z-50 lg:hidden"
        style={{ paddingBottom: 'var(--sab, 0px)' }}
        role="tablist"
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-around h-16">
          {filteredTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isTabActive(tab, location.pathname);
            const menuOpen = openMenu === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => handleTabClick(tab)}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors',
                  active || menuOpen ? 'text-primary' : 'text-muted-foreground',
                )}
                role="tab"
                aria-selected={active}
                aria-label={tab.label}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
