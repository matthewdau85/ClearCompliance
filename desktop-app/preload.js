/**
 * ClearCompliance Desktop — Preload Script
 *
 * Exposes a minimal API to the renderer process.
 * Runs in Electron's sandboxed preload — only electron modules can be required.
 * Version is passed from the main process via webPreferences.additionalArguments.
 */

const { contextBridge } = require('electron');

const versionArg = process.argv.find((a) => a.startsWith('--app-version='));
const version = versionArg ? versionArg.split('=')[1] : 'unknown';

contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  platform: process.platform,
  version,
});
