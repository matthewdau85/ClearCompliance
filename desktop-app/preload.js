/**
 * ClearCompliance Desktop — Preload Script
 *
 * Exposes a minimal API to the renderer process.
 */

const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  platform: process.platform,
  version: require('./package.json').version,
});
