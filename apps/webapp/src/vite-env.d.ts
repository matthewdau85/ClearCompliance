// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  /** Client reflection of the server SIMULATION_MODE fence. Default ON. */
  readonly VITE_SIMULATION_MODE?: string;
  /** Client reflection of the server AI_ENABLED flag. Default OFF. */
  readonly VITE_AI_ENABLED?: string;
  readonly VITE_DEMO_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface DesktopNotificationSettings {
  enabled: boolean;
  criticalAlerts: boolean;
  warningAlerts: boolean;
  basDeadlines: boolean;
  paymentEvents: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

interface DesktopSettings {
  minimizeToTray: boolean;
  launchAtStartup: boolean;
  notifications: DesktopNotificationSettings;
}

/** Injected by desktop-app/preload.js when running in Electron */
interface DesktopBridge {
  isDesktop: true;
  platform: string;
  version: string;
  apiPort: number;
  apiUrl: string;
  getDesktopSettings?: () => Promise<DesktopSettings>;
  setDesktopSettings?: (settings: Partial<DesktopSettings>) => Promise<DesktopSettings>;
  getAutoLaunchEnabled?: () => Promise<boolean>;
  setAutoLaunchEnabled?: (enabled: boolean) => Promise<boolean>;
}

declare interface Window {
  desktop?: DesktopBridge;
}
