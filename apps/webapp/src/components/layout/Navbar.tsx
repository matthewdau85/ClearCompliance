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
import { useAuth } from '@/contexts/AuthContext';

interface NavbarProps {
  onMobileMenuToggle: () => void;
}

export function Navbar({ onMobileMenuToggle }: NavbarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, isDemoMode } = useAuth();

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

  return (
    <nav className="border-b bg-card" role="banner">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between">
          {/* Left: hamburger (mobile) + logo */}
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-md text-muted-foreground hover:bg-accent"
              onClick={onMobileMenuToggle}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="block flex-shrink-0">
              <img
                src="/ClearCompliance.png"
                alt="ClearCompliance"
                className="h-9 w-auto sm:h-10 lg:h-10"
              />
            </Link>
          </div>

          {/* Center: search */}
          <div className="flex-1 flex justify-center max-w-xl mx-4">
            <GlobalSearch />
          </div>

          {/* Right: help, settings, user */}
          <div className="flex items-center space-x-2">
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
            >
              <Settings className="h-5 w-5" />
            </Link>

            <div className="flex items-center space-x-2">
              <Link
                to="/settings"
                className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors"
                title={user.email}
                aria-label="User profile"
              >
                <span className="text-primary text-sm font-medium">{initials || 'U'}</span>
              </Link>
              {!isDemoMode && (
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
