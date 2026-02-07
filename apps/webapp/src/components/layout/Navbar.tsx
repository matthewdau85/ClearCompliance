/**
 * Navigation Bar Component
 *
 * Includes UX-C7 Global Search and responsive mobile hamburger menu.
 * Desktop nav uses icon-only links with tooltips for compact single-line layout.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  FileCheck,
  Settings,
  Plug,
  ClipboardCheck,
  AlertTriangle,
  ShieldAlert,
  Menu,
  X,
  Receipt,
  GraduationCap,
  Brain,
  ScrollText,
  Shield,
  HelpCircle,
  Calculator,
  Wallet,
  ArrowRightLeft,
  Scale,
  LogOut,
} from 'lucide-react';
import { GlobalSearch } from './GlobalSearch';
import { useAuth } from '@/contexts/AuthContext';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Periods', href: '/periods', icon: Calendar },
  { label: 'Ledger', href: '/ledger', icon: BookOpen },
  { label: 'Accounts', href: '/accounts', icon: Wallet },
  { label: 'Tax Calc', href: '/tax', icon: Calculator },
  { label: 'Allocations', href: '/allocations', icon: ArrowRightLeft },
  { label: 'Reconciliation', href: '/reconciliation', icon: Scale },
  { label: 'BAS', href: '/bas', icon: Receipt },
  { label: 'Evidence', href: '/evidence', icon: FileCheck },
  { label: 'Integrations', href: '/integrations', icon: Plug },
  { label: 'Obligations', href: '/obligations', icon: ClipboardCheck },
  { label: 'Alerts', href: '/alerts', icon: AlertTriangle },
  { label: 'Incidents', href: '/incidents', icon: ShieldAlert },
  { label: 'AI', href: '/ai', icon: Brain },
  { label: 'Learn', href: '/learn', icon: GraduationCap },
  { label: 'Audit Log', href: '/audit', icon: ScrollText },
  { label: 'Regulator', href: '/regulator', icon: Shield },
];

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, organisation, logout, isDemoMode } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Compute user initials for the avatar
  const initials = user.email
    .split('@')[0]
    .split(/[._-]/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  // Filter out Learn if the org has it disabled
  const visibleNavItems =
    organisation.learnModuleEnabled === false
      ? navItems.filter((item) => item.href !== '/learn')
      : navItems;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="border-b bg-card">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex h-28 items-center justify-between">
          {/* Logo — primary brand anchor */}
          <div className="flex-shrink-0">
            <Link to="/" className="block">
              <img
                src="/ClearCompliance.png"
                alt="ClearCompliance"
                className="h-20 w-auto sm:h-22 lg:h-24"
              />
            </Link>
          </div>

          {/* Navigation Links (desktop) — icon-only with tooltips */}
          <div className="hidden lg:flex lg:items-center lg:gap-3">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  title={item.label}
                  className={cn(
                    'relative p-3.5 rounded-lg transition-colors group',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  <Icon className="h-7 w-7" />
                  {/* Tooltip */}
                  <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1 px-2 py-0.5 rounded bg-foreground text-background text-xs whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Right side */}
          <div className="flex items-center space-x-3">
            <GlobalSearch />
            <Link
              to="/help"
              className={cn(
                'p-2 rounded-md transition-colors',
                location.pathname === '/help'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
              title="Help"
            >
              <HelpCircle className="h-5 w-5" />
            </Link>
            <Link
              to="/settings"
              className={cn(
                'p-2 rounded-md transition-colors',
                location.pathname === '/settings'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
              title="Settings"
            >
              <Settings className="h-5 w-5" />
            </Link>

            {/* User avatar + sign out */}
            <div className="flex items-center space-x-2">
              <Link
                to="/settings"
                className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors cursor-pointer"
                title={user.email}
              >
                <span className="text-primary text-sm font-medium">{initials || 'U'}</span>
              </Link>
              {!isDemoMode && (
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Mobile hamburger */}
            <button
              className="lg:hidden p-2 rounded-md text-muted-foreground hover:bg-accent"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t">
          <div className="mx-auto max-w-7xl px-4 py-3 space-y-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {/* Mobile sign out */}
            {!isDemoMode && (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors w-full"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
