/**
 * Desktop-Only Banner
 *
 * Shown on mobile (< lg breakpoint) for pages that work best on desktop.
 * Displays a summary message and optional "Open in Browser" button.
 */

import { Monitor } from 'lucide-react';

interface DesktopOnlyBannerProps {
  feature?: string;
}

export function DesktopOnlyBanner({ feature = 'This feature' }: DesktopOnlyBannerProps) {
  return (
    <div className="lg:hidden mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg text-center">
      <Monitor className="h-8 w-8 mx-auto text-blue-500 mb-2" />
      <p className="text-sm font-medium text-blue-900">{feature} works best on a larger screen.</p>
      <p className="text-xs text-blue-700 mt-1">
        For full functionality, use APGMS on a tablet or desktop.
      </p>
    </div>
  );
}
