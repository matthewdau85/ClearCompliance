// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PWA Install Prompt
 *
 * Shows a dismissible banner when the browser signals the app is installable.
 * On iOS (no beforeinstallprompt support) shows a manual instruction instead.
 * Skips entirely on Capacitor native platforms.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useEffect } from 'react';
import { X, Download, Share } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !('MSStream' in window);
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && (navigator as unknown as { standalone: boolean }).standalone)
  );
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);

  useEffect(() => {
    // Skip on Capacitor native
    const w = window as unknown as Record<string, unknown>;
    const cap = w?.Capacitor as { isNativePlatform?: () => boolean } | undefined;
    if (typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform()) return;

    // Already installed — nothing to show
    if (isStandalone()) return;

    // Check dismissal
    const dismissed = localStorage.getItem('pwa-install-dismissed');
    if (dismissed) return;

    // iOS Safari: no beforeinstallprompt, show manual tip
    if (isIosSafari()) {
      setShowIosTip(true);
      return;
    }

    const handler = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setShowBanner(false);
  };

  const handleDismiss = () => {
    localStorage.setItem('pwa-install-dismissed', '1');
    setShowBanner(false);
    setShowIosTip(false);
  };

  if (!showBanner && !showIosTip) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-4 z-50">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
          {showIosTip ? (
            <Share className="w-5 h-5 text-primary-foreground" />
          ) : (
            <Download className="w-5 h-5 text-primary-foreground" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm text-foreground">Install ClearCompliance</h3>
          {showIosTip ? (
            <p className="text-xs text-muted-foreground mt-1">
              Tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong> for
              quick access.
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground mt-1">
                Install for quick access — no app store needed.
              </p>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={handleInstall}
                  className="px-3 py-1.5 bg-primary text-primary-foreground text-xs font-medium rounded hover:opacity-90"
                >
                  Install
                </button>
                <button
                  onClick={handleDismiss}
                  className="px-3 py-1.5 bg-secondary text-secondary-foreground text-xs font-medium rounded hover:opacity-90"
                >
                  Not now
                </button>
              </div>
            </>
          )}
        </div>
        <button
          onClick={handleDismiss}
          className="text-muted-foreground hover:text-foreground flex-shrink-0"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
