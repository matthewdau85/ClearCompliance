/**
 * Main Layout Component
 *
 * Includes UX-C1 (Context Bar) and UX-C8 (Read-Only Banner) compliance controls.
 * Viewport-contained: all content fits within the screen with internal scrolling.
 *
 * @module @clearcompliance/webapp
 */

import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { ContextBar } from './ContextBar';
import { DemoBanner, DemoWatermark, ReadOnlyBanner } from '@/components/shared';

export function Layout() {
  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background">
      <DemoBanner />
      <ReadOnlyBanner />
      <ContextBar />
      <Navbar />
      <main className="flex-1 overflow-y-auto thin-scrollbar w-full px-4 py-4 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <DemoWatermark />
    </div>
  );
}
