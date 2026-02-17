/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Injected by desktop-app/preload.js when running in Electron */
interface DesktopBridge {
  isDesktop: true;
  platform: string;
  version: string;
  apiPort: number;
  apiUrl: string;
}

declare interface Window {
  desktop?: DesktopBridge;
}
