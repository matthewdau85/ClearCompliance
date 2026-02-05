/**
 * Main Layout Component
 *
 * Includes UX-C1 (Context Bar) and UX-C8 (Read-Only Banner) compliance controls.
 *
 * @module @clearcompliance/webapp
 */

import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { ContextBar } from './ContextBar';
import { DemoBanner, DemoWatermark, ReadOnlyBanner } from '@/components/shared';

export function Layout() {
  return (
    <div className="min-h-screen bg-background">
      <DemoBanner />
      <ReadOnlyBanner />
      <ContextBar />
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <DemoWatermark />
    </div>
  );
}
