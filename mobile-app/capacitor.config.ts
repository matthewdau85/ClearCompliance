// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'au.com.clearcompliance.apgms',
  appName: 'APGMS',
  webDir: 'www',
  plugins: {
    SplashScreen: {
      launchShowDuration: 2500,
      launchAutoHide: true,
      backgroundColor: '#ffffff',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashImmersive: true,
      splashFullScreen: true,
    },
    StatusBar: {
      style: 'light',
      backgroundColor: '#ffffff',
    },
  },
  server: {
    // Allow mixed content for dev; production uses HTTPS
    androidScheme: 'https',
  },
};

export default config;
