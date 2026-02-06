/**
 * Navigation Bar Component
 *
 * Includes UX-C7 Global Search.
 *
 * @module @clearcompliance/webapp
 */

import { Link, useLocation } from 'react-router-dom';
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
} from 'lucide-react';
import { GlobalSearch } from './GlobalSearch';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Periods', href: '/periods', icon: Calendar },
  { label: 'Ledger', href: '/ledger', icon: BookOpen },
  { label: 'Evidence', href: '/evidence', icon: FileCheck },
  { label: 'Integrations', href: '/integrations', icon: Plug },
  { label: 'Obligations', href: '/obligations', icon: ClipboardCheck },
  { label: 'Alerts', href: '/alerts', icon: AlertTriangle },
  { label: 'Incidents', href: '/incidents', icon: ShieldAlert },
];

export function Navbar() {
  const location = useLocation();

  return (
    <nav className="border-b bg-card">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2">
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">CC</span>
              </div>
              <span className="font-semibold text-lg">ClearCompliance</span>
            </Link>
          </div>

          {/* Navigation Links */}
          <div className="hidden md:flex md:items-center md:space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.href;

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    'flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors',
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
          </div>

          {/* Right side */}
          <div className="flex items-center space-x-4">
            <GlobalSearch />
            <button
              className="p-2 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              title="Settings"
            >
              <Settings className="h-5 w-5" />
            </button>
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-primary text-sm font-medium">DU</span>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
