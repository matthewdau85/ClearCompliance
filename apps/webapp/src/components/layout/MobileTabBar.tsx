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
  X,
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
      { label: 'Ledger', href: '/ledger', icon: BookOpen },
      { label: 'Tax Calc', href: '/tax', icon: Calculator },
      { label: 'Accounts', href: '/accounts', icon: Wallet },
      { label: 'Allocations', href: '/allocations', icon: ArrowRightLeft },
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
      { label: 'Obligations', href: '/obligations', icon: ClipboardCheck },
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
  const { isPageVisible } = useNavVisibility();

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

  const activeMenu = filteredTabs.find((t) => t.id === openMenu);

  return (
    <>
      {/* Sub-menu overlay */}
      {openMenu && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setOpenMenu(null)}
          aria-hidden="true"
        />
      )}

      {/* Sub-menu panel */}
      {activeMenu?.children && (
        <div
          className="fixed bottom-16 left-0 right-0 bg-card border-t rounded-t-xl shadow-lg z-50 lg:hidden"
          style={{ paddingBottom: 'var(--sab, 0px)' }}
        >
          <div className="flex items-center justify-between px-4 pt-3 pb-1">
            <span className="text-sm font-semibold text-foreground">{activeMenu.label}</span>
            <button
              onClick={() => setOpenMenu(null)}
              className="p-1 rounded-md text-muted-foreground hover:bg-accent"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1 px-3 pb-3">
            {activeMenu.children.map((item) => {
              const Icon = item.icon;
              const active = location.pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setOpenMenu(null)}
                  className={cn(
                    'flex flex-col items-center gap-1 px-2 py-3 rounded-lg text-center transition-colors',
                    active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent',
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-[11px] font-medium leading-tight">{item.label}</span>
                </Link>
              );
            })}
            {/* Logout in More menu */}
            {activeMenu.id === 'more' && (
              <button
                onClick={handleLogout}
                className="flex flex-col items-center gap-1 px-2 py-3 rounded-lg text-center text-muted-foreground hover:bg-accent transition-colors"
              >
                <LogOut className="h-5 w-5" />
                <span className="text-[11px] font-medium leading-tight">Sign Out</span>
              </button>
            )}
          </div>
        </div>
      )}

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
