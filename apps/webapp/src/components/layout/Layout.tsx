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

import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { ContextBar } from './ContextBar';
import { Sidebar, MobileSidebar } from './Sidebar';
import { MobileTabBar } from './MobileTabBar';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import {
  DemoBanner,
  DemoWatermark,
  SimulationBanner,
  ReadOnlyBanner,
  LegalDisclaimer,
  ApiErrorBoundary,
} from '@/components/shared';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';
import { OfflineIndicator } from '@/components/mobile/OfflineIndicator';

export function Layout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // App-shell scroll lock: while the dashboard layout is mounted, prevent the
  // document (body) from scrolling so ONLY <main> scrolls. This kills the stray
  // second/page-level scrollbar that let the page slide under the fixed banner
  // and navbar. Standalone routes (login, wizard, legal) don't mount this
  // component, so their normal page scroll is unaffected.
  useEffect(() => {
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, []);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:top-2 focus:left-2 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:text-sm focus:font-medium focus:shadow-lg"
      >
        Skip to main content
      </a>
      <SimulationBanner />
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
          /* `relative` makes <main> the containing block for any absolutely
             positioned descendants (e.g. chart screen-reader tables), so they
             are clipped/scrolled inside main instead of escaping to <html> and
             stretching the page — the cause of the stray bottom whitespace. */
          className="relative flex-1 overflow-y-auto thin-scrollbar w-full px-4 py-4 pb-20 sm:px-6 lg:px-8 lg:pb-4"
          role="main"
        >
          {/* Full-height column so the legal notice sticks to the bottom on
              short pages (no large blank gap) and follows the content on long
              pages — scrolling always bottoms out exactly at the disclaimer. */}
          <div className="flex min-h-full flex-col">
            <Breadcrumb />
            <div className="flex-1">
              <ApiErrorBoundary>
                <Outlet />
              </ApiErrorBoundary>
            </div>
            <footer className="mt-8 border-t pt-3">
              <LegalDisclaimer compact />
            </footer>
          </div>
        </main>
      </div>

      <OfflineIndicator />
      <DemoWatermark />
      <MobileTabBar />
      <InstallPrompt />
    </div>
  );
}
