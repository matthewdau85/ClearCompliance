// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Top Navigation Bar
 *
 * Compact top bar with logo, global search, help, settings, and user avatar.
 * Navigation links are now in the Sidebar component.
 *
 * @module @clearcompliance/webapp
 */

import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Settings, Menu, HelpCircle, LogOut } from 'lucide-react';
import { GlobalSearch } from './GlobalSearch';
import { OrganisationSwitcher } from './OrganisationSwitcher';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import type { Role } from '@/contexts/AuthContext';

/**
 * Navbar avatar backgrounds per role — neutral + brand only. The old
 * per-role rainbow gradients (purple/blue/green/indigo/amber) used colour
 * as decoration; role is already shown by text elsewhere, so the avatar
 * just needs to be recognisably ClearCompliance.
 */
const AVATAR_GRADIENTS: Record<Role, string> = {
  OWNER: 'bg-brand',
  ADMIN: 'bg-brand-600',
  MEMBER: 'bg-ink',
  AGENT: 'bg-brand-700',
  REGULATOR_READONLY: 'bg-muted-foreground',
  SYSTEM: 'bg-muted-foreground',
};

interface NavbarProps {
  onMobileMenuToggle: () => void;
}

export function Navbar({ onMobileMenuToggle }: NavbarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, isDemoMode, tokenExpiryMinutes } = useAuth();

  const initials = user.email
    .split('@')[0]
    .split(/[._-]/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const showExpiryWarning = !isDemoMode && tokenExpiryMinutes !== null && tokenExpiryMinutes <= 5;

  return (
    <nav className="border-b bg-card" role="banner">
      {/* bg-card so the bar follows dark mode (it used to be hardcoded white). */}
      {showExpiryWarning && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-sm text-amber-800">
          Session expires in {tokenExpiryMinutes} minute{tokenExpiryMinutes !== 1 ? 's' : ''}. Save
          your work.
        </div>
      )}
      <div className="px-4 sm:px-6 lg:px-8">
        {/* Single navbar height. The old extra-tall desktop bar existed
            only to fit the raster logo; the SVG lockup is 32px on desktop. */}
        <div className="flex h-14 items-center justify-between">
          {/* Left: hamburger (mobile, hidden when tab bar is visible) + logo */}
          <div className="flex items-center gap-3">
            {/* Hamburger hidden — mobile uses bottom tab bar instead */}
            <button
              className="hidden p-2 rounded-md text-muted-foreground hover:bg-accent"
              onClick={onMobileMenuToggle}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="block flex-shrink-0">
              <BrandLogo />
            </Link>
            {/* Organisation switcher for agents */}
            <OrganisationSwitcher />
          </div>

          {/* Right: search, help, settings, user */}
          <div className="flex items-center space-x-3">
            <div className="hidden sm:block max-w-sm">
              <GlobalSearch />
            </div>
            <Link
              to="/help"
              className={cn(
                'p-2 rounded-md transition-colors',
                location.pathname === '/help'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
              title="Help"
              aria-label="Help"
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
              aria-label="Settings"
              data-tour="navbar-settings"
            >
              <Settings className="h-5 w-5" />
            </Link>

            <div className="flex items-center space-x-2">
              <Link
                to="/profile"
                className={cn(
                  'h-8 w-8 rounded-full flex items-center justify-center shadow-sm hover:opacity-90 transition-opacity',
                  AVATAR_GRADIENTS[user.role] || AVATAR_GRADIENTS.MEMBER,
                )}
                title={user.email}
                aria-label="User profile"
              >
                <span className="text-white text-sm font-medium">{initials || 'U'}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="p-2 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                title={isDemoMode ? 'Exit Demo & Sign Up' : 'Sign Out'}
                aria-label={isDemoMode ? 'Exit Demo & Sign Up' : 'Sign Out'}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
