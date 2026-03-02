// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Main Layout Component
 *
 * Includes UX-C1 (Context Bar), UX-C8 (Read-Only Banner), collapsible sidebar,
 * and breadcrumbs. Viewport-contained with internal scrolling.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { ContextBar } from './ContextBar';
import { Sidebar, MobileSidebar } from './Sidebar';
import { MobileTabBar } from './MobileTabBar';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import {
  DemoBanner,
  DemoWatermark,
  ReadOnlyBanner,
  LegalDisclaimer,
  ApiErrorBoundary,
} from '@/components/shared';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';
import { OfflineIndicator } from '@/components/mobile/OfflineIndicator';

export function Layout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:top-2 focus:left-2 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:text-sm focus:font-medium focus:shadow-lg"
      >
        Skip to main content
      </a>
      <DemoBanner />
      <ReadOnlyBanner />
      <ContextBar />
      <Navbar onMobileMenuToggle={() => setMobileMenuOpen(!mobileMenuOpen)} />

      <div className="flex flex-1 overflow-hidden">
        {/* Desktop sidebar */}
        <div className="hidden lg:flex">
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          />
        </div>

        {/* Mobile sidebar */}
        <MobileSidebar open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

        {/* Main content — extra bottom padding on mobile for tab bar */}
        <main
          id="main-content"
          className="flex-1 overflow-y-auto thin-scrollbar w-full px-4 py-4 pb-20 sm:px-6 lg:px-8 lg:pb-4"
          role="main"
        >
          <Breadcrumb />
          <ApiErrorBoundary>
            <Outlet />
          </ApiErrorBoundary>
        </main>
      </div>

      <footer className="border-t bg-background px-4 py-2 sm:px-6 lg:px-8">
        <LegalDisclaimer compact />
      </footer>

      <OfflineIndicator />
      <DemoWatermark />
      <MobileTabBar />
      <InstallPrompt />
    </div>
  );
}
