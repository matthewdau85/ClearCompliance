/**
 * Main Layout Component
 *
 * @module @clearcompliance/webapp
 */

import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { DemoBanner, DemoWatermark } from '@/components/shared';

export function Layout() {
  return (
    <div className="min-h-screen bg-background">
      <DemoBanner />
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <DemoWatermark />
    </div>
  );
}
