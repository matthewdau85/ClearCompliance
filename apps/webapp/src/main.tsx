// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Application Entry Point
 *
 * @module @clearcompliance/webapp
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Apply stored theme before first render to prevent flash
const storedTheme = localStorage.getItem('theme') || 'light';
if (
  storedTheme === 'dark' ||
  (storedTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
) {
  document.documentElement.classList.add('dark');
} else {
  document.documentElement.classList.remove('dark');
}

// Register service worker for PWA (skip on Capacitor native and in dev)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const w = window as unknown as Record<string, unknown>;
  const cap = w?.Capacitor as { isNativePlatform?: () => boolean } | undefined;
  const isNative = typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform();

  if (!isNative) {
    import('virtual:pwa-register')
      .then(({ registerSW }) => {
        registerSW({
          immediate: true,
          onRegisteredSW(_swUrl, registration) {
            if (registration) {
              setInterval(() => registration.update(), 60 * 60 * 1000);
            }
          },
        });
      })
      .catch(() => {
        // SW registration unavailable — non-fatal
      });
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
