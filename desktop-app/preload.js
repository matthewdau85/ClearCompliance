// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance Desktop — Preload Script
 *
 * Exposes a minimal API to the renderer process.
 * Runs with contextIsolation enabled — only safe values are bridged.
 * Version and API port are passed from the main process via additionalArguments.
 */

const { contextBridge, ipcRenderer } = require('electron');

function getArg(prefix) {
  const arg = process.argv.find((a) => a.startsWith(prefix));
  return arg ? arg.split('=')[1] : undefined;
}

const version = getArg('--app-version=') || 'unknown';
const displayVersion = getArg('--display-version=') || '1.0';
const apiPort = getArg('--api-port=') || '3210';

contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  platform: process.platform,
  version,
  displayVersion,
  apiPort: Number(apiPort),
  apiUrl: `http://localhost:${apiPort}`,
  getDesktopSettings: () => ipcRenderer.invoke('desktop:getSettings'),
  setDesktopSettings: (settings) => ipcRenderer.invoke('desktop:setSettings', settings),
  getAutoLaunchEnabled: () => ipcRenderer.invoke('desktop:getAutoLaunch'),
  setAutoLaunchEnabled: (enabled) => ipcRenderer.invoke('desktop:setAutoLaunch', enabled),
});
