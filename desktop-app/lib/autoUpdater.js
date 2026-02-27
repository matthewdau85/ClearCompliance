/**
 * Auto-Updater Module
 *
 * Uses electron-updater to check for and apply updates from GitHub Releases.
 * Updates are downloaded in the background and installed on quit.
 *
 * Flow:
 *   1. Check for updates on startup (after main window loads)
 *   2. Check periodically (every 4 hours)
 *   3. Download silently in background
 *   4. Notify user when ready — install on next restart
 *
 * Requires electron-builder's publish config (GitHub provider).
 */

let autoUpdater;
let updateNotificationShown = false;

/**
 * Initialize the auto-updater.
 * Safe to call in packaged builds only — skipped in dev mode.
 *
 * @param {import('electron').BrowserWindow} mainWindow
 * @param {object} options
 * @param {string} options.logDir - Directory for update logs
 * @param {number} [options.checkIntervalMs=14400000] - Check interval (default: 4 hours)
 */
function initAutoUpdater(mainWindow, options = {}) {
  const { app, dialog, Notification } = require('electron');

  // Skip in development (no packaged app to update)
  if (!app.isPackaged) {
    console.log('[AutoUpdater] Skipping — app is not packaged (dev mode)');
    return;
  }

  try {
    // electron-updater must be required at runtime (not available in dev)
    autoUpdater = require('electron-updater').autoUpdater;
  } catch {
    console.warn('[AutoUpdater] electron-updater not available — auto-update disabled');
    return;
  }

  const checkIntervalMs = options.checkIntervalMs ?? 4 * 60 * 60 * 1000; // 4 hours

  // Configure
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  // Logging
  autoUpdater.logger = {
    info: (msg) => console.log(`[AutoUpdater] ${msg}`),
    warn: (msg) => console.warn(`[AutoUpdater] ${msg}`),
    error: (msg) => console.error(`[AutoUpdater] ${msg}`),
  };

  autoUpdater.on('checking-for-update', () => {
    console.log('[AutoUpdater] Checking for updates...');
  });

  autoUpdater.on('update-available', (info) => {
    console.log(`[AutoUpdater] Update available: v${info.version}`);
  });

  autoUpdater.on('update-not-available', () => {
    console.log('[AutoUpdater] Application is up to date');
  });

  autoUpdater.on('download-progress', (progress) => {
    const pct = Math.round(progress.percent);
    if (pct % 25 === 0) {
      console.log(`[AutoUpdater] Download progress: ${pct}%`);
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    console.log(`[AutoUpdater] Update downloaded: v${info.version}`);

    if (!updateNotificationShown) {
      updateNotificationShown = true;

      // Show native notification
      if (Notification.isSupported()) {
        const notification = new Notification({
          title: 'APGMS Update Ready',
          body: `Version ${info.version} has been downloaded. It will be installed when you restart.`,
        });
        notification.show();
      }

      // Also show dialog for visibility
      dialog
        .showMessageBox(mainWindow, {
          type: 'info',
          title: 'Update Available',
          message: `APGMS v${info.version} has been downloaded.`,
          detail: 'The update will be installed automatically when you close the application.',
          buttons: ['Restart Now', 'Later'],
          defaultId: 1,
        })
        .then(({ response }) => {
          if (response === 0) {
            autoUpdater.quitAndInstall(false, true);
          }
        });
    }
  });

  autoUpdater.on('error', (err) => {
    console.error('[AutoUpdater] Error:', err?.message || err);
    // Non-fatal — app continues running without update
  });

  // Initial check (delayed to avoid slowing down startup)
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      console.warn('[AutoUpdater] Initial check failed:', err?.message);
    });
  }, 10000); // 10 seconds after startup

  // Periodic checks
  setInterval(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      console.warn('[AutoUpdater] Periodic check failed:', err?.message);
    });
  }, checkIntervalMs);

  console.log(`[AutoUpdater] Initialized (check interval: ${checkIntervalMs / 1000}s)`);
}

module.exports = { initAutoUpdater };
