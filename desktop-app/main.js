// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearCompliance Desktop — Electron Main Process
 *
 * Lifecycle:
 *   1. Handle --shutdown CLI flag (installer pre-update hook)
 *   2. Acquire single instance lock (exit immediately if another instance running)
 *   3. Show splash screen
 *   4. Clean up orphaned processes from previous crashed sessions
 *   5. Validate required binaries
 *   6. Extract PG binaries to user-writable dir (Windows packaged builds)
 *   7. Ensure PG port is free; start embedded PostgreSQL
 *   8. Run Prisma migrations (in-process, no CLI engine needed)
 *   9. Start the API server (via Electron's own Node runtime)
 *  10. Wait for /health to respond
 *  11. Load the pre-built webapp
 */

// ---------------------------------------------------------------------------
// Module-level state for deferred PG binary redirect.
// Set by preparePgBinaries() before embedded-postgres resolves binary paths.
// The ASAR patch's rewrite() function reads these to redirect PG binary paths
// from the read-only app.asar.unpacked location to a user-writable copy.
// ---------------------------------------------------------------------------
let _pgRedirectFrom = null;
let _pgRedirectTo = null;

// ---------------------------------------------------------------------------
// ASAR Spawn & Chmod Patch — MUST run before any other require
//
// Electron packs node_modules into app.asar. While Electron patches fs.read*
// to transparently handle ASAR, child_process.spawn and fs.chmod are NOT
// patched. The embedded-postgres library spawns initdb/postgres binaries and
// chmods them — both fail with ENOENT when paths point into app.asar.
//
// electron-builder's asarUnpack extracts matched files to app.asar.unpacked/,
// so we rewrite paths from app.asar → app.asar.unpacked at the call site.
//
// Additionally, on Windows packaged builds, the unpacked files live inside
// C:\Program Files\ which is write-protected for non-admin users. The chmod
// calls produce EPERM errors. Since chmod is meaningless on Windows (the OS
// determines executability by file extension, not mode bits), we no-op it.
// ---------------------------------------------------------------------------
(function patchAsarPaths() {
  const childProcess = require('child_process');
  const _fs = require('fs');
  const _path = require('path');

  const ASAR_SEP = _path.sep + 'app.asar' + _path.sep;
  const UNPACKED_SEP = _path.sep + 'app.asar.unpacked' + _path.sep;
  const ASAR_RE = /[/\\]app\.asar[/\\]/;

  function rewrite(p) {
    if (typeof p !== 'string') return p;

    // Step 1: Rewrite app.asar → app.asar.unpacked
    if (ASAR_RE.test(p)) {
      p = p.split(ASAR_SEP).join(UNPACKED_SEP);
    }

    // Step 2: Redirect PG native binaries to user-writable copy (if configured)
    if (_pgRedirectFrom && p.startsWith(_pgRedirectFrom)) {
      p = _pgRedirectTo + p.slice(_pgRedirectFrom.length);
    }

    return p;
  }

  // Patch child_process.spawn
  const _spawn = childProcess.spawn;
  childProcess.spawn = function (cmd, args, opts) {
    return _spawn.call(this, rewrite(cmd), args, opts);
  };

  // Patch child_process.spawnSync
  const _spawnSync = childProcess.spawnSync;
  childProcess.spawnSync = function (cmd, args, opts) {
    return _spawnSync.call(this, rewrite(cmd), args, opts);
  };

  // Patch child_process.execFile
  const _execFile = childProcess.execFile;
  childProcess.execFile = function (file, args, opts, cb) {
    return _execFile.call(this, rewrite(file), args, opts, cb);
  };

  // Patch child_process.execFileSync
  const _execFileSync = childProcess.execFileSync;
  childProcess.execFileSync = function (file, args, opts) {
    return _execFileSync.call(this, rewrite(file), args, opts);
  };

  // -------------------------------------------------------------------------
  // chmod / chmodSync / promises.chmod
  //
  // On Windows, chmod is meaningless for executability — .exe files are
  // executable by virtue of their extension, not Unix mode bits. The
  // embedded-postgres library calls ensureBinIsExecutable() which tries
  // chmod on binaries. Inside Program Files this fails with EPERM.
  //
  // Solution: on Windows, silently succeed. On other platforms, apply the
  // ASAR rewrite and delegate to the original.
  // -------------------------------------------------------------------------
  if (process.platform === 'win32') {
    _fs.chmod = function (p, mode, cb) {
      if (typeof cb === 'function') return cb(null);
    };
    _fs.chmodSync = function () {};
    _fs.promises.chmod = function () { return Promise.resolve(); };
  } else {
    const _chmod = _fs.chmod;
    _fs.chmod = function (p, mode, cb) {
      return _chmod.call(this, rewrite(p), mode, cb);
    };

    const _chmodSync = _fs.chmodSync;
    _fs.chmodSync = function (p, mode) {
      return _chmodSync.call(this, rewrite(p), mode);
    };

    const _promisesChmod = _fs.promises.chmod;
    _fs.promises.chmod = function (p, mode) {
      return _promisesChmod.call(this, rewrite(p), mode);
    };
  }

  // Patch fs.stat / fs.promises.stat (for binary existence checks)
  const _stat = _fs.stat;
  _fs.stat = function (p, opts, cb) {
    return _stat.call(this, rewrite(p), opts, cb);
  };

  const _statSync = _fs.statSync;
  _fs.statSync = function (p, opts) {
    return _statSync.call(this, rewrite(p), opts);
  };

  const _promisesStat = _fs.promises.stat;
  _fs.promises.stat = function (p, opts) {
    return _promisesStat.call(this, rewrite(p), opts);
  };
})();

const { app, BrowserWindow, Menu, Tray, Notification, nativeImage, ipcMain, dialog, shell, protocol, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { spawn } = require('child_process');
const http = require('http');
const crypto = require('crypto');
const pm = require('./lib/process-manager');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const APP_VERSION = require('./package.json').version;
const DISPLAY_VERSION = '1.0';
const PREFERRED_API_PORT = 3210;
const PREFERRED_PG_PORT = 5499;
let API_PORT = PREFERRED_API_PORT;
let PG_PORT = PREFERRED_PG_PORT;
const DB_NAME = 'clearcompliance';
const DB_USER = 'clearcompliance';
const DB_PASS = 'clearcompliance';
let DATABASE_URL = `postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:${PG_PORT}/${DB_NAME}?client_encoding=UTF8`;
let JWT_SECRET = '';
let ENCRYPTION_KEY = '';
let CONNECTOR_SECRET_KEY = '';

// ---------------------------------------------------------------------------
// Port availability scanner
//
// Tries the preferred port first. If it is occupied by a process that is NOT
// one of ours (i.e. not a stale APGMS process — those are cleaned up earlier),
// increments by 1 up to MAX_PORT_ATTEMPTS times.
//
// Uses a simple net.createServer().listen() probe — if listen succeeds the
// port is free; if it fails with EADDRINUSE the port is taken.
// ---------------------------------------------------------------------------
const MAX_PORT_ATTEMPTS = 10;

function probePort(port) {
  return new Promise((resolve) => {
    const srv = require('net').createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => {
      srv.close(() => resolve(true));
    });
    srv.listen(port, '127.0.0.1');
  });
}

/**
 * Find an available port starting from `preferred`, trying up to
 * MAX_PORT_ATTEMPTS consecutive ports. Returns the first free port.
 *
 * @param {number} preferred — the port to try first
 * @param {string} label     — human-readable label for log messages
 * @returns {Promise<number>}
 */
async function findAvailablePort(preferred, label) {
  for (let i = 0; i < MAX_PORT_ATTEMPTS; i++) {
    const candidate = preferred + i;
    const free = await probePort(candidate);
    if (free) {
      if (i > 0) {
        console.log(`[Desktop] ${label}: preferred port ${preferred} in use, using ${candidate} instead`);
      }
      return candidate;
    }
    console.log(`[Desktop] ${label}: port ${candidate} in use, trying next...`);
  }
  throw new Error(
    `Could not find a free port for ${label} after ${MAX_PORT_ATTEMPTS} attempts ` +
    `(tried ${preferred}–${preferred + MAX_PORT_ATTEMPTS - 1}).`,
  );
}

/**
 * Load or generate persistent secrets.
 * Secrets are stored in {userData}/secrets.json so JWT sessions and
 * encrypted connector credentials survive app restarts.
 */
function initSecrets(userDataDir) {
  const secretsPath = path.join(userDataDir, 'secrets.json');
  try {
    if (fs.existsSync(secretsPath)) {
      const data = JSON.parse(fs.readFileSync(secretsPath, 'utf8'));
      if (data.jwtSecret && data.encryptionKey && data.connectorSecretKey) {
        JWT_SECRET = data.jwtSecret;
        ENCRYPTION_KEY = data.encryptionKey;
        CONNECTOR_SECRET_KEY = data.connectorSecretKey;
        console.log('[Desktop] Loaded persistent secrets from secrets.json');
        return;
      }
    }
  } catch (err) {
    console.warn(`[Desktop] Could not read secrets.json, generating new secrets: ${err.message}`);
  }

  // Generate fresh secrets
  JWT_SECRET = crypto.randomBytes(32).toString('hex');
  ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  CONNECTOR_SECRET_KEY = crypto.randomBytes(32).toString('hex');

  const secrets = {
    jwtSecret: JWT_SECRET,
    encryptionKey: ENCRYPTION_KEY,
    connectorSecretKey: CONNECTOR_SECRET_KEY,
    createdAt: new Date().toISOString(),
  };

  try {
    fs.writeFileSync(secretsPath, JSON.stringify(secrets, null, 2), { mode: 0o600 });
    console.log('[Desktop] Generated and saved new secrets to secrets.json');
  } catch (writeErr) {
    console.error(`[Desktop] Could not save secrets.json: ${writeErr.message}`);
    // Continue with in-memory secrets — they'll be regenerated next launch
  }
}

// ---------------------------------------------------------------------------
// Desktop settings persistence
//
// Settings for system tray, auto-start, and notifications are stored in
// {userData}/desktop-settings.json. Follows the same pattern as secrets.json.
// ---------------------------------------------------------------------------
const DEFAULT_DESKTOP_SETTINGS = {
  minimizeToTray: true,
  launchAtStartup: false,
  notifications: {
    enabled: true,
    criticalAlerts: true,
    warningAlerts: true,
    basDeadlines: true,
    paymentEvents: true,
    quietHoursStart: null,
    quietHoursEnd: null,
  },
};

function loadDesktopSettings(userDataDir) {
  const settingsPath = path.join(userDataDir, 'desktop-settings.json');
  try {
    if (fs.existsSync(settingsPath)) {
      const data = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      desktopSettings = { ...DEFAULT_DESKTOP_SETTINGS, ...data, notifications: { ...DEFAULT_DESKTOP_SETTINGS.notifications, ...(data.notifications || {}) } };
      console.log('[Desktop] Loaded desktop settings from desktop-settings.json');
      return;
    }
  } catch (err) {
    console.warn(`[Desktop] Could not read desktop-settings.json: ${err.message}`);
  }
  desktopSettings = { ...DEFAULT_DESKTOP_SETTINGS };
  console.log('[Desktop] Using default desktop settings');
}

function saveDesktopSettings(userDataDir) {
  const settingsPath = path.join(userDataDir, 'desktop-settings.json');
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(desktopSettings, null, 2));
    console.log('[Desktop] Saved desktop settings');
  } catch (err) {
    console.error(`[Desktop] Could not save desktop-settings.json: ${err.message}`);
  }
}

// ---------------------------------------------------------------------------
// --shutdown CLI handler
//
// The NSIS installer calls `APGMS.exe --shutdown` before overwriting files.
//
// Strategy:
//   1. Try to acquire the single-instance lock.
//   2. If acquired: no running instance — clean up orphans/ports, exit.
//   3. If NOT acquired: a running instance holds the lock. Electron's IPC
//      delivers our argv (containing '--shutdown') to the running instance's
//      'second-instance' event handler, which triggers app.quit() → cleanup.
//      We wait for ports to clear, then force-kill as fallback.
//
// This is superior to the old approach (external PID kill) because the
// running instance shuts itself down — it knows its own children, closes
// BrowserWindows (releasing GPU/renderer handles), and stops postgres
// through the library's graceful shutdown path.
// ---------------------------------------------------------------------------
if (process.argv.includes('--shutdown')) {
  const userData = app.getPath('userData');
  console.log(`[Desktop] --shutdown invoked (PID=${process.pid}, userData=${userData})`);

  const gotShutdownLock = app.requestSingleInstanceLock();

  if (gotShutdownLock) {
    // We got the lock — no running instance. Clean up stale state only.
    app.releaseSingleInstanceLock();
    console.log('[Desktop] --shutdown: no running instance found, cleaning orphans');

    app.whenReady().then(async () => {
      pm.setPidFileDir(userData);
      await pm.cleanupOrphans([PG_PORT, API_PORT]);
      pm.removePidFile();
      console.log('[Desktop] --shutdown: orphan cleanup complete');
      app.exit(0);
    });
  } else {
    // Lock held by running instance. Our argv was delivered via IPC —
    // the running instance's second-instance handler will see '--shutdown'
    // and call app.quit(), triggering its full cleanup sequence.
    console.log('[Desktop] --shutdown: running instance detected, IPC signal sent');

    app.whenReady().then(async () => {
      pm.setPidFileDir(userData);

      // Wait up to 10 seconds for the running instance to shut down
      // (measured by ports becoming free).
      const portsCleared = await pm.waitForPortsFree([PG_PORT, API_PORT], 10000);

      if (portsCleared) {
        console.log('[Desktop] --shutdown: graceful IPC shutdown succeeded');
      } else {
        // Graceful shutdown failed — force kill everything
        console.log('[Desktop] --shutdown: IPC timeout, falling back to force kill');
        await pm.shutdownRunningInstance(userData);
      }

      // Final verification
      const state = await pm.verifyCleanState([PG_PORT, API_PORT]);
      if (!state.clean) {
        console.error(`[Desktop] --shutdown: WARNING — ${state.issues.join('; ')}`);
      }

      pm.removePidFile();
      console.log('[Desktop] --shutdown: complete');
      app.exit(state.clean ? 0 : 1);
    });
  }

  // Block all further main-process initialization
  return;
}

// ---------------------------------------------------------------------------
// Single instance lock — prevent multiple APGMS windows from launching.
// Each instance tries to start PostgreSQL on the same port range, causing conflicts.
//
// CRITICAL: app.quit() is asynchronous and does NOT stop JS execution.
// app.exit(0) is synchronous and kills the process immediately.
// Without app.exit(), the secondary instance continues executing all
// module-level code and registers app.whenReady() which fires and
// starts a second PostgreSQL — causing the port conflict.
// ---------------------------------------------------------------------------
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  console.log(`[Desktop] Another instance is already running — exiting (PID=${process.pid})`);
  app.exit(0);
}

// From this point forward, we are the sole instance.
// Register handler to focus existing window OR handle --shutdown from installer.
app.on('second-instance', (_event, argv) => {
  console.log(`[Desktop] Second instance argv: ${argv.join(' ')}`);

  // If the second instance was launched with --shutdown, initiate graceful
  // shutdown of THIS (the running) instance. This is the IPC path — the
  // installer's --shutdown process sent us this signal.
  if (argv.includes('--shutdown')) {
    console.log('[Desktop] Shutdown requested via installer IPC — closing all windows and quitting');
    // Close all BrowserWindows first. This releases renderer/GPU/WebView2
    // processes and their file handles in the install directory.
    BrowserWindow.getAllWindows().forEach((w) => {
      try { w.close(); } catch { /* already closed */ }
    });
    // app.quit() triggers before-quit → performCleanup() which kills
    // children with escalation and stops postgres.
    app.quit();
    return;
  }

  // Normal second-instance: focus existing window (may be hidden in tray)
  if (mainWindow) {
    mainWindow.show();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// ---------------------------------------------------------------------------
// Paths – resolve differently when packaged vs dev
// ---------------------------------------------------------------------------
const IS_PACKAGED = app.isPackaged;
const ROOT = IS_PACKAGED
  ? path.join(process.resourcesPath)
  : path.resolve(__dirname, '..');

const WEBAPP_DIR = IS_PACKAGED
  ? path.join(process.resourcesPath, 'webapp-dist')
  : path.join(ROOT, 'apps', 'webapp', 'dist');

const API_DIR = IS_PACKAGED
  ? path.join(process.resourcesPath, 'api-dist')
  : path.join(ROOT, 'apps', 'api-gateway');

const PRISMA_DIR = IS_PACKAGED
  ? path.join(process.resourcesPath, 'prisma')
  : path.join(ROOT, 'infra', 'prisma');

const USER_DATA = app.getPath('userData');

// ---------------------------------------------------------------------------
// Initialize Process Manager
// ---------------------------------------------------------------------------
pm.setPidFileDir(USER_DATA);
pm.setLogger((msg) => console.log(`[ProcessManager] ${msg}`));

// ---------------------------------------------------------------------------
// Custom 'app' protocol — SPA-aware static file serving for the webapp.
// registerSchemesAsPrivileged() MUST be called before the app 'ready' event.
// This replaces electron-serve (which is ESM-only and breaks require()).
// ---------------------------------------------------------------------------
protocol.registerSchemesAsPrivileged([{
  scheme: 'app',
  privileges: {
    standard: true,
    secure: true,
    allowServiceWorkers: true,
    supportFetchAPI: true,
    corsEnabled: true,
  },
}]);

// ---------------------------------------------------------------------------
// File logging — GUI apps on Windows have no console; write to disk.
//
// Logs go to %APPDATA%/apgms-desktop/logs/ (USER_DATA is %APPDATA%/<appName>).
// main.log  — Electron main process output
// backend.log — API server stdout/stderr
// ---------------------------------------------------------------------------
const LOG_DIR = path.join(USER_DATA, 'logs');
fs.mkdirSync(LOG_DIR, { recursive: true });

// Initialize lifecycle logger (structured logging for process lifecycle events)
const lifecycleLog = pm.createLogger('main', LOG_DIR);
lifecycleLog.info(`APGMS starting (PID=${process.pid}, packaged=${IS_PACKAGED})`);

const mainLogPath = path.join(LOG_DIR, 'main.log');
const backendLogPath = path.join(LOG_DIR, 'backend.log');

// Rotate main.log if > 5 MB
try {
  const stat = fs.statSync(mainLogPath);
  if (stat.size > 5 * 1024 * 1024) {
    const rotated = mainLogPath + '.1';
    if (fs.existsSync(rotated)) fs.rmSync(rotated);
    fs.renameSync(mainLogPath, rotated);
  }
} catch {
  // File doesn't exist yet — fine
}

const mainLogStream = fs.createWriteStream(mainLogPath, { flags: 'a' });
const _origLog = console.log;
const _origError = console.error;
const _origWarn = console.warn;

// ---------------------------------------------------------------------------
// Error serialization — Error.message and .stack are non-enumerable, so
// JSON.stringify drops them. PrismaClientValidationError also has extra
// fields (clientVersion, meta) that need capturing.
// ---------------------------------------------------------------------------
function serializeError(err) {
  if (err === null || err === undefined) return String(err);
  if (typeof err === 'string') return err;

  const obj = {};
  if (err.message) obj.message = err.message;
  if (err.stack) obj.stack = err.stack;
  if (err.name) obj.name = err.name;

  for (const key of Object.keys(err)) {
    if (!(key in obj)) {
      obj[key] = err[key];
    }
  }

  return JSON.stringify(obj, null, 2);
}

function formatLog(level, args) {
  const ts = new Date().toISOString();
  const msg = args
    .map((a) => {
      if (typeof a === 'string') return a;
      if (a instanceof Error) return serializeError(a);
      try {
        return JSON.stringify(a, null, 2);
      } catch {
        return String(a);
      }
    })
    .join(' ');
  return `[${ts}] ${level} ${msg}\n`;
}

console.log = function (...args) {
  mainLogStream.write(formatLog('INFO', args));
  _origLog.apply(console, args);
};

console.error = function (...args) {
  mainLogStream.write(formatLog('ERROR', args));
  _origError.apply(console, args);
};

console.warn = function (...args) {
  mainLogStream.write(formatLog('WARN', args));
  _origWarn.apply(console, args);
};

// ---------------------------------------------------------------------------
// Global unhandled rejection handler — safety net for embedded-postgres
// exit hook bug and any other unhandled rejections.
// ---------------------------------------------------------------------------
process.on('unhandledRejection', (reason) => {
  if (reason instanceof TypeError && reason.message === 'done is not a function') {
    console.warn('[Desktop] Suppressed embedded-postgres exit hook error (done is not a function)');
    return;
  }
  console.error('[Desktop] Unhandled rejection:', reason);
});

// ---------------------------------------------------------------------------
// Cross-platform safe spawn
//
// On Windows, npm/npx/pnpm are .cmd batch files. Two traps exist:
//
//   1. shell:true  — Node concatenates args into a flat string for cmd.exe,
//      which splits on unquoted spaces. Paths like "C:\Program Files\…" get
//      truncated to "C:\Program".
//
//   2. shell:false + spawn('npx.cmd') — CreateProcessW cannot execute .cmd
//      batch files directly. libuv's internal cmd.exe /c retry constructs a
//      malformed command line → EINVAL.
//
// Solution: spawn cmd.exe (a real .exe) ourselves with /c, keeping
// shell:false. We quote only arguments that contain spaces.
//
// windowsVerbatimArguments:true is critical — without it Node auto-quotes
// every argument, making the first char after /c a '"'. This triggers
// cmd.exe's special rule: when /c is followed by '"', it strips the FIRST
// and LAST '"' from the entire command line, destroying individually quoted
// arguments. With verbatim args, we control quoting ourselves.
// ---------------------------------------------------------------------------
function safeSpawn(file, args, options) {
  if (process.platform === 'win32') {
    const escaped = [file, ...args].map((a) =>
      typeof a === 'string' && a.includes(' ') ? `"${a}"` : a,
    );
    return spawn(
      process.env.comspec || 'cmd.exe',
      ['/c', ...escaped],
      { ...options, shell: false, windowsVerbatimArguments: true },
    );
  }
  return spawn(file, args, { ...options, shell: false });
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let mainWindow = null;
let splashWindow = null;
let embeddedPg = null;
let weStartedPostgres = false; // true only if THIS instance started PG
let isCleaningUp = false;
let apiExited = null; // null while running, { code, signal, stderr } after exit
let tray = null;
let notificationPoller = null;
let obligationPoller = null;
let desktopSettings = null;
const seenAlertIds = new Set();
const seenObligationIds = new Set();

// ---------------------------------------------------------------------------
// Read tail of a log file for error dialogs
// ---------------------------------------------------------------------------
function readLogTail(logPath, lines) {
  try {
    const content = fs.readFileSync(logPath, 'utf8');
    const all = content.trim().split('\n');
    return all.slice(-lines).join('\n');
  } catch {
    return '(no log available)';
  }
}

// ---------------------------------------------------------------------------
// Startup binary validation
// ---------------------------------------------------------------------------
function validateStartupRequirements() {
  console.log('[Desktop] Resolved paths:');
  console.log(`  IS_PACKAGED  = ${IS_PACKAGED}`);
  console.log(`  ROOT         = ${ROOT}`);
  console.log(`  API_DIR      = ${API_DIR}`);
  console.log(`  WEBAPP_DIR   = ${WEBAPP_DIR}`);
  console.log(`  PRISMA_DIR   = ${PRISMA_DIR}`);
  console.log(`  USER_DATA    = ${USER_DATA}`);
  console.log(`  LOG_DIR      = ${LOG_DIR}`);
  console.log(`  PID          = ${process.pid}`);

  const issues = [];

  // Check webapp
  const webappIndex = path.join(WEBAPP_DIR, 'index.html');
  if (!fs.existsSync(webappIndex)) {
    issues.push(`Webapp not found: ${webappIndex}`);
  }

  // Check API server entry — bundled in packaged builds, .ts in dev
  const serverEntry = IS_PACKAGED
    ? path.join(API_DIR, 'server.js')
    : path.join(API_DIR, 'src', 'server.ts');
  if (!fs.existsSync(serverEntry)) {
    issues.push(`API server not found: ${serverEntry}`);
  }

  // Check Prisma schema
  const schema = path.join(PRISMA_DIR, 'schema.prisma');
  if (!fs.existsSync(schema)) {
    issues.push(`Prisma schema not found: ${schema}`);
  }

  // In packaged builds, verify Prisma Client is installed in api-dist
  if (IS_PACKAGED) {
    const prismaClient = path.join(API_DIR, 'node_modules', '.prisma', 'client', 'index.js');
    if (!fs.existsSync(prismaClient)) {
      issues.push(`Prisma Client not found: ${prismaClient}`);
    }

    // Verify Windows query engine binary exists
    if (process.platform === 'win32') {
      const engineDir = path.join(API_DIR, 'node_modules', '.prisma', 'client');
      let engineFound = false;
      try {
        const files = fs.readdirSync(engineDir);
        const engineFile = files.find((f) =>
          f.startsWith('query_engine-') && f.includes('windows'),
        );
        if (engineFile) {
          engineFound = true;
          console.log(`  Query engine: ${engineFile}`);
        }
      } catch {
        // Directory doesn't exist — handled by prismaClient check above
      }
      if (!engineFound) {
        issues.push(`Windows query engine not found in: ${engineDir}`);
      }
    }
  }

  // In packaged builds, verify embedded-postgres binaries are unpacked
  if (IS_PACKAGED) {
    const appAsar = app.getAppPath();
    const unpackedDir = appAsar.replace(/app\.asar$/, 'app.asar.unpacked');
    const platformPkg = process.platform === 'win32'
      ? 'windows-x64'
      : `${process.platform}-${process.arch}`;
    const binDir = path.join(
      unpackedDir,
      'node_modules',
      '@embedded-postgres',
      platformPkg,
      'native',
      'bin',
    );

    const ext = process.platform === 'win32' ? '.exe' : '';
    const requiredBins = ['initdb', 'postgres', 'pg_ctl'];

    for (const bin of requiredBins) {
      const binPath = path.join(binDir, bin + ext);
      if (!fs.existsSync(binPath)) {
        issues.push(`PostgreSQL binary not unpacked: ${binPath}`);
      }
    }
  }

  if (issues.length > 0) {
    const msg =
      'Startup validation failed:\n\n' +
      issues.map((i) => `  - ${i}`).join('\n') +
      '\n\nThe application may not have been built correctly.\n' +
      'Run "npm run build" in the desktop-app directory and repackage.';
    console.error('[Desktop] ' + msg);
    return msg;
  }

  console.log('[Desktop] Startup validation passed');
  return null;
}

// ---------------------------------------------------------------------------
// Splash screen
// ---------------------------------------------------------------------------
function createSplash() {
  splashWindow = new BrowserWindow({
    width: 520,
    height: 480,
    frame: false,
    resizable: false,
    transparent: true,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    hasShadow: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  splashWindow.once('ready-to-show', () => splashWindow.show());
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  splashWindow.center();
  console.log('[Desktop] Splash window created');
}

/**
 * Push a status update to the splash screen. Updates the progress bar width,
 * descriptive status text, and (on first call) the display version number
 * via executeJavaScript (no IPC needed).
 */
function updateSplashStatus(percent, text) {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  splashWindow.webContents.executeJavaScript(
    `document.getElementById('progress-fill').style.width='${percent}%';` +
    `document.getElementById('status').textContent=${JSON.stringify(text)};` +
    `document.getElementById('version').textContent='Version ${DISPLAY_VERSION}';`,
  ).catch(() => {});
}

// ---------------------------------------------------------------------------
// Windows admin privilege detection
//
// PostgreSQL refuses to start when the process has administrative privileges.
// Detect this early and fail with a clear message instead of a cryptic
// undefined rejection from embedded-postgres.
// ---------------------------------------------------------------------------
function checkNotAdmin() {
  if (process.platform !== 'win32') return;
  try {
    const { execFileSync } = require('child_process');
    execFileSync('net', ['session'], { stdio: 'ignore' });
    throw new Error(
      'APGMS cannot run with administrative privileges.\n\n' +
      'PostgreSQL (the embedded database) refuses to start under an\n' +
      'elevated process for security reasons.\n\n' +
      'Please launch APGMS from the Desktop or Start Menu shortcut\n' +
      '(not from an "Run as Administrator" terminal).',
    );
  } catch (err) {
    if (err.message && err.message.includes('administrative privileges')) throw err;
    // "net session" failed → we're NOT admin → continue normally.
  }
}

// ---------------------------------------------------------------------------
// PostgreSQL binary extraction (Windows packaged builds)
//
// Problem: embedded-postgres binaries live in app.asar.unpacked/ inside
// C:\Program Files\, which is write-protected for non-admin users.
// The library calls chmod (EPERM) and initdb writes to the data dir.
//
// Solution: on first run (or after app update), copy the entire native/
// directory (bin/*.exe, bin/*.dll, share/timezone/*, etc.) to a
// user-writable location under %APPDATA%. Then redirect all spawn/stat
// calls from the original path to the copy.
// ---------------------------------------------------------------------------
function preparePgBinaries() {
  if (!IS_PACKAGED || process.platform !== 'win32') return;

  const asarPath = app.getAppPath();
  const unpackedBase = asarPath.replace(/app\.asar$/, 'app.asar.unpacked');
  const nativeSource = path.join(
    unpackedBase,
    'node_modules',
    '@embedded-postgres',
    'windows-x64',
    'native',
  );
  const nativeDest = path.join(USER_DATA, 'pg-native');

  const versionMarker = path.join(nativeDest, '.version');
  let appVersion;
  try {
    appVersion = require('./package.json').version;
  } catch {
    appVersion = 'unknown';
  }

  let needsCopy = true;
  try {
    if (
      fs.existsSync(versionMarker) &&
      fs.readFileSync(versionMarker, 'utf8').trim() === appVersion
    ) {
      const pgExe = path.join(nativeDest, 'bin', 'postgres.exe');
      const initdbExe = path.join(nativeDest, 'bin', 'initdb.exe');
      if (fs.existsSync(pgExe) && fs.existsSync(initdbExe)) {
        needsCopy = false;
      }
    }
  } catch {
    // Marker read failed — needs copy
  }

  if (needsCopy) {
    console.log(`[Desktop] Extracting PostgreSQL binaries to ${nativeDest}...`);
    console.log(`[Desktop]   Source: ${nativeSource}`);

    if (!fs.existsSync(nativeSource)) {
      throw new Error(
        `PostgreSQL native binaries not found at:\n  ${nativeSource}\n\n` +
        'The application package may be corrupted. Please reinstall APGMS.',
      );
    }

    if (fs.existsSync(nativeDest)) {
      fs.rmSync(nativeDest, { recursive: true, force: true });
    }
    fs.cpSync(nativeSource, nativeDest, { recursive: true });
    fs.writeFileSync(versionMarker, appVersion);

    console.log('[Desktop] PostgreSQL binaries extracted successfully');
  } else {
    console.log('[Desktop] PostgreSQL binaries up to date (version matches)');
  }

  _pgRedirectFrom = nativeSource;
  _pgRedirectTo = nativeDest;
  console.log(`[Desktop] PG binary redirect active:`);
  console.log(`[Desktop]   From: ${_pgRedirectFrom}`);
  console.log(`[Desktop]   To:   ${_pgRedirectTo}`);
}

// ---------------------------------------------------------------------------
// PG binary version detection
//
// Runs `postgres --version` to determine the major version of the embedded
// PostgreSQL binary. Used by the pgdata version guard to detect when the
// data directory was created by a different PG major version.
// ---------------------------------------------------------------------------
function getEmbeddedPgMajorVersion() {
  try {
    if (!IS_PACKAGED) return null;

    const ext = process.platform === 'win32' ? '.exe' : '';
    let pgExe;

    if (_pgRedirectTo) {
      // Packaged Windows: binaries copied to user-writable dir
      pgExe = path.join(_pgRedirectTo, 'bin', 'postgres' + ext);
    } else {
      // Packaged non-Windows: binaries in app.asar.unpacked
      const unpackedBase = app.getAppPath().replace(/app\.asar$/, 'app.asar.unpacked');
      const platformPkg = `${process.platform}-${process.arch}`;
      pgExe = path.join(
        unpackedBase, 'node_modules', '@embedded-postgres', platformPkg, 'native', 'bin', 'postgres' + ext,
      );
    }

    if (!fs.existsSync(pgExe)) {
      console.warn(`[Desktop] Cannot find postgres binary at ${pgExe}`);
      return null;
    }

    const { execFileSync } = require('child_process');
    const output = execFileSync(pgExe, ['--version'], { encoding: 'utf8', timeout: 5000 });
    // Output: "postgres (PostgreSQL) 16.11" or "postgres (PostgreSQL) 18.1"
    const match = output.match(/(\d+)\.\d/);
    if (match) {
      console.log(`[Desktop] Embedded PostgreSQL binary version: ${output.trim()} (major=${match[1]})`);
      return match[1];
    }
    return null;
  } catch (err) {
    console.warn(`[Desktop] Could not determine PG binary version: ${err.message}`);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Embedded PostgreSQL
// ---------------------------------------------------------------------------
async function startPostgres() {
  // Ensure port is free — kill stale owner if necessary
  const portFree = await pm.ensurePortFree(PG_PORT, 'postgres');
  if (!portFree) {
    throw new Error(
      `Port ${PG_PORT} is still in use after attempting to free it.\n` +
      'Another application may be using this port. Check for conflicting PostgreSQL instances.',
    );
  }

  console.log(`[Desktop] Port ${PG_PORT} is free — starting embedded PostgreSQL (PID=${process.pid})`);

  // -------------------------------------------------------------------------
  // PG Data Directory Version Guard
  //
  // If pgdata was created by a different PG major version (e.g., user
  // upgraded from a build shipping PG 18 to one shipping PG 16), the server
  // will refuse to start with "unrecognized configuration parameter" or
  // "incompatible data directory version". Detect this and wipe pgdata for
  // a clean re-initialization.
  //
  // PG_VERSION contains just the major version number (e.g., "16" or "18").
  // We compare it against `postgres --version` output from the binary.
  // -------------------------------------------------------------------------
  const dataDir = path.join(USER_DATA, 'pgdata');
  const pgVersionFile = path.join(dataDir, 'PG_VERSION');

  if (fs.existsSync(pgVersionFile)) {
    const dataVersion = fs.readFileSync(pgVersionFile, 'utf8').trim();
    const binaryVersion = getEmbeddedPgMajorVersion();

    if (!binaryVersion) {
      console.warn('[Desktop] PG version guard skipped — could not determine embedded binary version');
      console.warn('[Desktop]   If PostgreSQL fails to start, try deleting: ' + dataDir);
    } else if (dataVersion !== binaryVersion) {
      console.log(`[Desktop] PG version mismatch detected:`);
      console.log(`[Desktop]   Data directory version: PG ${dataVersion}`);
      console.log(`[Desktop]   Embedded binary version: PG ${binaryVersion}`);
      console.log(`[Desktop]   Wiping incompatible pgdata for clean re-init...`);
      lifecycleLog.warn(
        `PG version mismatch: data=PG${dataVersion}, binary=PG${binaryVersion} — wiping pgdata`,
      );
      fs.rmSync(dataDir, { recursive: true, force: true });
      console.log('[Desktop] Incompatible pgdata removed — will re-initialize');
    } else {
      console.log(`[Desktop] pgdata version OK (PG ${dataVersion})`);
    }
  }

  const { default: EmbeddedPostgres } = await import('embedded-postgres');

  // Unhook async-exit-hook events — we handle cleanup ourselves
  try {
    const asyncExitHook = require('async-exit-hook');
    const hookedEvents = asyncExitHook.hookedEvents();
    for (const event of hookedEvents) {
      asyncExitHook.unhookEvent(event);
    }
    console.log(`[Desktop] Unhooked async-exit-hook events: ${hookedEvents.join(', ')}`);
  } catch (unhookErr) {
    console.warn('[Desktop] Could not unhook async-exit-hook:', unhookErr.message);
  }

  embeddedPg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: DB_USER,
    password: DB_PASS,
    port: PG_PORT,
    persistent: true,
    initdbFlags: ['--lc-messages=C', '--encoding=UTF8', '--locale=C'],
  });

  // Only initialise (initdb) if not already done.
  if (fs.existsSync(dataDir) && !fs.existsSync(pgVersionFile)) {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
  if (!fs.existsSync(pgVersionFile)) {
    await embeddedPg.initialise();
  }

  try {
    await embeddedPg.start();
  } catch (startErr) {
    if (startErr && startErr.message) throw startErr;
    throw new Error(
      'PostgreSQL failed to start (the embedded-postgres library returned no details).\n' +
      'Common causes:\n' +
      '  - Running with administrative/elevated privileges\n' +
      `  - Port ${PG_PORT} already in use\n` +
      '  - Corrupted data directory (try deleting ' + dataDir + ')',
    );
  }

  weStartedPostgres = true;
  console.log(`[Desktop] Embedded PostgreSQL started (PID=${process.pid}, port=${PG_PORT})`);
  // Note: If PG logs show "database system was not properly shut down; automatic recovery
  // in progress" above, this is normal — PG performs WAL recovery automatically after an
  // unclean shutdown (e.g., force-quit, power loss) and the database is fully intact.

  // Register the postgres process in the process manager by PID.
  // embedded-postgres doesn't expose its ChildProcess handle, so we detect
  // the PID via port ownership and register it for PID file tracking.
  // This ensures --shutdown can find and kill postgres.
  const pgPid = await pm.getPortOwnerPid(PG_PORT);
  if (pgPid) {
    pm.registerPid('postgres', pgPid);
    console.log(`[Desktop] PostgreSQL registered in process manager (PID=${pgPid})`);
  } else {
    console.warn('[Desktop] Could not detect PostgreSQL PID — it will not be tracked in PID file');
  }

  try {
    await embeddedPg.createDatabase(DB_NAME);
  } catch {
    // Database already exists — fine
  }
}

// ---------------------------------------------------------------------------
// SQL statement splitter — respects comments, strings, and dollar-quotes
//
// Splits SQL on semicolons that are actual statement boundaries, ignoring
// semicolons inside:
//   - Single-line comments (-- ... \n)
//   - String literals ('...')
//   - Dollar-quoted blocks ($tag$ ... $tag$, commonly $$ ... $$)
//
// This is critical because migration SQL contains comments with semicolons
// (e.g., "-- Keep the filter in the query; the planner...") and function
// bodies with semicolons inside $$ blocks.
// ---------------------------------------------------------------------------
function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let i = 0;
  let inDollarQuote = null; // null or the tag string (e.g. "$$" or "$guard$")
  let inLineComment = false;
  let inString = false;

  while (i < sql.length) {
    // --- Line comment: -- until end of line ---
    if (inLineComment) {
      current += sql[i];
      if (sql[i] === '\n') {
        inLineComment = false;
      }
      i++;
      continue;
    }

    // --- String literal: '...' with '' escape ---
    if (inString) {
      current += sql[i];
      if (sql[i] === "'" && sql[i + 1] === "'") {
        // Escaped quote inside string — consume both
        current += sql[i + 1];
        i += 2;
      } else if (sql[i] === "'") {
        inString = false;
        i++;
      } else {
        i++;
      }
      continue;
    }

    // --- Dollar-quoted block ---
    if (inDollarQuote) {
      if (sql[i] === '$' && sql.slice(i, i + inDollarQuote.length) === inDollarQuote) {
        current += inDollarQuote;
        i += inDollarQuote.length;
        inDollarQuote = null;
      } else {
        current += sql[i];
        i++;
      }
      continue;
    }

    // --- Outside all quoting: check for new quote/comment starts ---

    // Start of line comment
    if (sql[i] === '-' && sql[i + 1] === '-') {
      inLineComment = true;
      current += sql[i];
      i++;
      continue;
    }

    // Start of string literal
    if (sql[i] === "'") {
      inString = true;
      current += sql[i];
      i++;
      continue;
    }

    // Start of dollar-quote
    if (sql[i] === '$') {
      const tagMatch = sql.slice(i).match(/^\$([a-zA-Z0-9_]*)\$/);
      if (tagMatch) {
        inDollarQuote = tagMatch[0];
        current += inDollarQuote;
        i += inDollarQuote.length;
        continue;
      }
    }

    // Semicolon = statement boundary
    if (sql[i] === ';') {
      const trimmed = current.trim();
      if (trimmed.length > 0) {
        statements.push(trimmed);
      }
      current = '';
      i++;
      continue;
    }

    current += sql[i];
    i++;
  }

  // Last statement (may not end with semicolon)
  const trimmed = current.trim();
  if (trimmed.length > 0) {
    statements.push(trimmed);
  }

  return statements;
}

// ---------------------------------------------------------------------------
// In-process migration runner
// ---------------------------------------------------------------------------
async function runMigrations() {
  const migrationsDir = path.join(PRISMA_DIR, 'migrations');
  if (!fs.existsSync(migrationsDir)) {
    console.log('[Desktop] No migrations directory found, skipping');
    return;
  }

  const prismaClientPath = IS_PACKAGED
    ? path.join(API_DIR, 'node_modules', '@prisma', 'client')
    : '@prisma/client';

  console.log(`[Desktop] Loading Prisma Client from: ${prismaClientPath}`);

  if (IS_PACKAGED) {
    const engineDir = path.join(API_DIR, 'node_modules', '.prisma', 'client');
    try {
      const files = fs.readdirSync(engineDir).filter((f) =>
        f.startsWith('query_engine-') || f.startsWith('libquery_engine-'),
      );
      console.log(`[Desktop] Query engine files: ${files.join(', ') || '(none found)'}`);
    } catch (e) {
      console.error(`[Desktop] Could not list engine dir ${engineDir}: ${e.message}`);
    }
  }

  let PrismaClient;
  try {
    const mod = require(prismaClientPath);
    PrismaClient = mod.PrismaClient;
  } catch (requireErr) {
    throw new Error(
      `Failed to load Prisma Client from ${prismaClientPath}:\n\n` +
      `${requireErr.message}\n\n` +
      (requireErr.code === 'MODULE_NOT_FOUND'
        ? 'The Prisma Client module is missing. The build may be incomplete.'
        : 'Check that the Prisma Client was generated correctly during the build.'),
    );
  }

  const engineEnv = {};
  if (IS_PACKAGED && process.platform === 'win32') {
    const engineDir = path.join(API_DIR, 'node_modules', '.prisma', 'client');
    try {
      const files = fs.readdirSync(engineDir);
      const engineFile = files.find((f) =>
        f.startsWith('query_engine-') && f.includes('windows'),
      );
      if (engineFile) {
        engineEnv.PRISMA_QUERY_ENGINE_LIBRARY = path.join(engineDir, engineFile);
        console.log(`[Desktop] PRISMA_QUERY_ENGINE_LIBRARY = ${engineEnv.PRISMA_QUERY_ENGINE_LIBRARY}`);
      }
    } catch {
      // Best effort
    }
  }

  if (engineEnv.PRISMA_QUERY_ENGINE_LIBRARY) {
    process.env.PRISMA_QUERY_ENGINE_LIBRARY = engineEnv.PRISMA_QUERY_ENGINE_LIBRARY;
  }

  let prisma;
  try {
    prisma = new PrismaClient({
      datasources: { db: { url: DATABASE_URL } },
      log: ['warn', 'error'],
    });
  } catch (initErr) {
    throw new Error(
      `Failed to create Prisma Client instance:\n\n` +
      `${initErr.message || serializeError(initErr)}\n\n` +
      `DATABASE_URL: ${DATABASE_URL.replace(/:[^:@]+@/, ':***@')}\n` +
      `Client path: ${prismaClientPath}`,
    );
  }

  try {
    await prisma.$connect();
    console.log('[Desktop] Connected to database for migrations');

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id"                    VARCHAR(36)  PRIMARY KEY NOT NULL,
        "checksum"              VARCHAR(64)  NOT NULL,
        "finished_at"           TIMESTAMPTZ,
        "migration_name"        VARCHAR(255) NOT NULL,
        "logs"                  TEXT,
        "rolled_back_at"        TIMESTAMPTZ,
        "started_at"            TIMESTAMPTZ  NOT NULL DEFAULT now(),
        "applied_steps_count"   INTEGER      NOT NULL DEFAULT 0
      )
    `);

    const applied = await prisma.$queryRawUnsafe(
      `SELECT "migration_name" FROM "_prisma_migrations"
       WHERE "rolled_back_at" IS NULL AND "finished_at" IS NOT NULL`,
    );
    const appliedSet = new Set(applied.map((r) => r.migration_name));

    const migrationDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
      .sort((a, b) => a.name.localeCompare(b.name));

    let appliedCount = 0;
    for (const dir of migrationDirs) {
      if (appliedSet.has(dir.name)) continue;

      const sqlPath = path.join(migrationsDir, dir.name, 'migration.sql');
      if (!fs.existsSync(sqlPath)) {
        console.warn(`[Desktop] Migration ${dir.name} has no migration.sql, skipping`);
        continue;
      }

      const sql = fs.readFileSync(sqlPath, 'utf8');
      const id = crypto.randomUUID();
      const checksum = crypto.createHash('sha256').update(sql).digest('hex');

      // PostgreSQL's prepared statement protocol (used by Prisma) rejects
      // multi-statement queries. Migration files contain many DDL statements
      // separated by semicolons. Split into individual statements, but
      // respect dollar-quoted blocks ($$ ... $$) which contain semicolons
      // inside function/trigger bodies (e.g., BEGIN ... END;).
      const statements = splitSqlStatements(sql);

      // Wrap all statements + the tracking INSERT in a single transaction.
      // PostgreSQL supports transactional DDL, so if any statement fails the
      // entire migration is rolled back cleanly. This prevents the partial-apply
      // problem where some objects exist but the migration isn't recorded,
      // causing duplicate-object errors on next launch.
      console.log(`[Desktop] Applying migration: ${dir.name} (${statements.length} statements)`);
      await prisma.$transaction(async (tx) => {
        for (const stmt of statements) {
          await tx.$executeRawUnsafe(stmt);
        }
        await tx.$executeRawUnsafe(
          `INSERT INTO "_prisma_migrations"
           ("id", "checksum", "migration_name", "finished_at", "applied_steps_count")
           VALUES ($1, $2, $3, NOW(), 1)`,
          id,
          checksum,
          dir.name,
        );
      }, { timeout: Math.max(60000, statements.length * 5000) });

      appliedCount++;
    }

    if (appliedCount > 0) {
      console.log(`[Desktop] Applied ${appliedCount} migration(s)`);
    } else {
      console.log('[Desktop] Database is up to date (no new migrations)');
    }
  } catch (migrationErr) {
    const errName = migrationErr?.constructor?.name || 'Unknown';
    const errMsg = migrationErr?.message || '(no message)';
    const errStack = migrationErr?.stack || '(no stack)';

    console.error(`[Desktop] Migration error [${errName}]:`);
    console.error(`[Desktop]   Message: ${errMsg}`);
    console.error(`[Desktop]   Stack: ${errStack}`);

    for (const key of Object.keys(migrationErr || {})) {
      if (!['message', 'stack', 'name'].includes(key)) {
        console.error(`[Desktop]   ${key}: ${JSON.stringify(migrationErr[key])}`);
      }
    }

    throw new Error(
      `Database migration failed (${errName}):\n\n${errMsg}\n\n` +
      `Prisma Client: ${prismaClientPath}\n` +
      `DATABASE_URL: ${DATABASE_URL.replace(/:[^:@]+@/, ':***@')}\n` +
      `Logs: ${LOG_DIR}`,
    );
  } finally {
    try {
      await prisma.$disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }
}

// ---------------------------------------------------------------------------
// API server
// ---------------------------------------------------------------------------
function startApi() {
  apiExited = null; // Reset for fresh health check
  const env = {
    ...process.env,
    DATABASE_URL,
    PORT: String(API_PORT),
    HOST: '127.0.0.1',
    NODE_ENV: 'development',
    JWT_SECRET,
    ENCRYPTION_KEY,
    CONNECTOR_SECRET_KEY,
    CACHE_ENABLED: 'false',
    CORS_ORIGIN: 'true',
    DEMO_MODE: 'true',
    TRUST_AUTH_HEADERS: 'true',
  };

  if (process.env.PRISMA_QUERY_ENGINE_LIBRARY) {
    env.PRISMA_QUERY_ENGINE_LIBRARY = process.env.PRISMA_QUERY_ENGINE_LIBRARY;
  }

  // Diagnostic: log key env vars (redact secrets)
  console.log('[Desktop] API environment:');
  console.log(`  DATABASE_URL = ${env.DATABASE_URL.replace(/:[^:@]+@/, ':***@')}`);
  console.log(`  PORT = ${env.PORT}`);
  console.log(`  HOST = ${env.HOST}`);
  console.log(`  NODE_ENV = ${env.NODE_ENV}`);
  console.log(`  CORS_ORIGINS = ${env.CORS_ORIGINS}`);
  console.log(`  PRISMA_QUERY_ENGINE_LIBRARY = ${env.PRISMA_QUERY_ENGINE_LIBRARY || '(not set)'}`);
  console.log(`  ELECTRON_RUN_AS_NODE = ${IS_PACKAGED ? '1' : '(not set — dev mode)'}`);
  console.log(`  API_DIR (cwd) = ${API_DIR}`);

  let apiProcess;

  if (IS_PACKAGED) {
    const serverEntry = path.join(API_DIR, 'server.js');
    const entryExists = fs.existsSync(serverEntry);
    console.log(`[Desktop] API command: ${process.execPath} ${serverEntry}`);
    console.log(`[Desktop] Server entry exists: ${entryExists}`);
    console.log(`[Desktop] process.execPath: ${process.execPath}`);

    if (!entryExists) {
      let listing = '';
      try {
        const apiFiles = fs.readdirSync(API_DIR);
        listing = `\nFiles in API_DIR: ${apiFiles.join(', ')}`;
      } catch (e) {
        listing = `\nCannot list API_DIR: ${e.message}`;
      }
      throw new Error(
        `API entry point not found: ${serverEntry}\n` +
        'The application may not have been built correctly.\n' +
        'Run "node scripts/build.js" in the desktop-app directory and repackage.' +
        listing,
      );
    }

    apiProcess = spawn(process.execPath, [serverEntry], {
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      cwd: API_DIR,
      stdio: 'pipe',
      shell: false,
    });
  } else {
    const serverEntry = path.join(API_DIR, 'src', 'server.ts');
    const cmd = 'npx';
    const args = ['tsx', serverEntry];

    console.log(`[Desktop] API command: ${cmd} ${args.join(' ')}`);

    apiProcess = safeSpawn(cmd, args, {
      env,
      cwd: ROOT,
      stdio: 'pipe',
    });
  }

  console.log(`[Desktop] API process spawned (PID=${apiProcess.pid || 'unknown'})`);

  // Register in process manager for tracked shutdown
  pm.register('api-server', apiProcess);

  // Pipe API output to backend.log and console
  const backendLog = fs.createWriteStream(backendLogPath, { flags: 'a' });
  backendLog.write(`\n--- API server started at ${new Date().toISOString()} (PID=${apiProcess.pid}) ---\n`);
  backendLog.write(`--- Command: ${IS_PACKAGED ? process.execPath : 'npx tsx'} ---\n`);
  backendLog.write(`--- CWD: ${IS_PACKAGED ? API_DIR : ROOT} ---\n`);
  backendLog.write(`--- PORT=${env.PORT} HOST=${env.HOST} ---\n`);

  apiProcess.stdout?.on('data', (d) => {
    const msg = d.toString();
    backendLog.write(msg);
    const trimmed = msg.trim();
    if (trimmed) _origLog.call(console, `[API] ${trimmed}`);
  });

  const recentStderr = [];
  apiProcess.stderr?.on('data', (d) => {
    const msg = d.toString();
    backendLog.write(msg);
    const trimmed = msg.trim();
    if (trimmed) {
      _origError.call(console, `[API] ${trimmed}`);
      recentStderr.push(trimmed);
      if (recentStderr.length > 20) recentStderr.shift();
    }
  });

  apiProcess.on('error', (err) => {
    console.error('[API] Failed to spawn:', err);
    backendLog.write(`--- SPAWN ERROR: ${serializeError(err)} ---\n`);
    apiExited = { code: -1, signal: null, stderr: err.message };
  });

  apiProcess.on('exit', (code, signal) => {
    console.log(`[API] Process exited (code=${code}, signal=${signal})`);
    backendLog.write(`--- API server exited (code=${code}, signal=${signal}) ---\n`);
    backendLog.end();
    apiExited = { code, signal, stderr: recentStderr.join('\n') };
    if (code !== null && code !== 0) {
      console.error(`[Desktop] API server crashed with exit code ${code} — check ${backendLogPath}`);
    }
  });

  // Update PID file with child info
  pm.writePidFile();
}

// ---------------------------------------------------------------------------
// Health check — wait for the API to be ready
// ---------------------------------------------------------------------------
function waitForApi(maxRetries = 60, intervalMs = 500) {
  return new Promise((resolve, reject) => {
    let attempt = 0;
    const check = () => {
      // Early abort if API process already exited
      if (apiExited) {
        const detail = apiExited.stderr ? `\n\n${apiExited.stderr}` : '';
        return reject(new Error(
          `API server exited before becoming healthy (code=${apiExited.code}, signal=${apiExited.signal}).` +
          `\nCheck ${backendLogPath} for details.${detail}`,
        ));
      }
      attempt++;
      const req = http.get(`http://127.0.0.1:${API_PORT}/health`, (res) => {
        if (res.statusCode === 200) return resolve();
        if (attempt >= maxRetries) return reject(new Error('API did not become healthy'));
        setTimeout(check, intervalMs);
      });
      req.on('error', () => {
        if (attempt >= maxRetries) return reject(new Error('API did not become healthy'));
        setTimeout(check, intervalMs);
      });
      req.end();
    };
    check();
  });
}

// ---------------------------------------------------------------------------
// Main window — load the pre-built webapp
// ---------------------------------------------------------------------------
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    icon: path.join(__dirname, 'icons', 'icon.png'),
    title: 'APGMS — Australian PAYGW & GST Management System',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false, // Required: sandboxed preload can't resolve package.json inside asar
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: [
        `--app-version=${APP_VERSION}`,
        `--display-version=${DISPLAY_VERSION}`,
        `--api-port=${API_PORT}`,
      ],
    },
  });

  // Use the custom 'app' protocol registered in app.whenReady().
  // This serves files from WEBAPP_DIR with SPA fallback to index.html.
  mainWindow.loadURL('app://-/');

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Re-enable DevTools shortcut (Ctrl+Shift+I / Cmd+Option+I) since we
  // removed the default menu which normally provides the accelerator.
  mainWindow.webContents.on('before-input-event', (_event, input) => {
    const devToolsShortcut =
      (input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i';
    if (devToolsShortcut && input.type === 'keyDown') {
      mainWindow.webContents.toggleDevTools();
    }
  });

  // Close-to-tray: hide instead of closing when tray is active
  mainWindow.on('close', (e) => {
    if (desktopSettings?.minimizeToTray && tray && !app.isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ---------------------------------------------------------------------------
// System tray
// ---------------------------------------------------------------------------
function createTray() {
  const iconPath = path.join(__dirname, 'icons', 'icon.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('APGMS \u2014 ClearCompliance');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Check Now',
      click: () => {
        pollAlerts();
        pollObligations();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });

  console.log('[Desktop] System tray created');
}

// ---------------------------------------------------------------------------
// Auto-start (login item)
// ---------------------------------------------------------------------------
function setAutoLaunch(enabled) {
  app.setLoginItemSettings({
    openAtLogin: enabled,
    args: enabled ? ['--minimized'] : [],
  });
  console.log(`[Desktop] Auto-launch ${enabled ? 'enabled' : 'disabled'}`);
}

function getAutoLaunch() {
  const settings = app.getLoginItemSettings();
  return settings.openAtLogin;
}

// ---------------------------------------------------------------------------
// Notification helpers
// ---------------------------------------------------------------------------
function isInQuietHours() {
  const qs = desktopSettings?.notifications?.quietHoursStart;
  const qe = desktopSettings?.notifications?.quietHoursEnd;
  if (!qs || !qe) return false;

  const now = new Date();
  const [sh, sm] = qs.split(':').map(Number);
  const [eh, em] = qe.split(':').map(Number);
  const current = now.getHours() * 60 + now.getMinutes();
  const start = sh * 60 + sm;
  const end = eh * 60 + em;

  if (start <= end) {
    return current >= start && current < end;
  }
  // Wraps midnight (e.g. 22:00 - 07:00)
  return current >= start || current < end;
}

function showNotification(title, body) {
  if (!desktopSettings?.notifications?.enabled) return;
  if (isInQuietHours()) return;

  const iconPath = path.join(__dirname, 'icons', 'icon.png');
  const n = new Notification({ title, body, icon: iconPath });
  n.on('click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  n.show();
}

// ---------------------------------------------------------------------------
// Alert polling — checks for new unacknowledged alerts
// ---------------------------------------------------------------------------
function pollAlerts() {
  if (!desktopSettings?.notifications?.enabled) return;

  const url = `http://127.0.0.1:${API_PORT}/v1/alerts?acknowledged=false&limit=20`;
  const req = http.get(url, { headers: { 'X-Organisation-Id': 'default', 'X-User-Id': 'system', 'X-User-Role': 'OWNER' } }, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      try {
        const parsed = JSON.parse(data);
        const alerts = parsed.alerts || parsed.data || [];
        for (const alert of alerts) {
          if (seenAlertIds.has(alert.id)) continue;
          seenAlertIds.add(alert.id);

          const severity = (alert.severity || '').toUpperCase();
          if (severity === 'CRITICAL' && desktopSettings.notifications.criticalAlerts) {
            showNotification(`Critical Alert: ${alert.title || 'Compliance Alert'}`, alert.description || alert.message || '');
          } else if (severity === 'WARNING' && desktopSettings.notifications.warningAlerts) {
            showNotification(`Warning: ${alert.title || 'Compliance Warning'}`, alert.description || alert.message || '');
          }
        }
      } catch {
        // Silently ignore parse errors from alert polling
      }
    });
  });
  req.on('error', () => { /* API not ready yet — ignore */ });
  req.end();
}

// ---------------------------------------------------------------------------
// Obligation polling — checks for upcoming deadlines
// ---------------------------------------------------------------------------
function pollObligations() {
  if (!desktopSettings?.notifications?.basDeadlines) return;

  const url = `http://127.0.0.1:${API_PORT}/v1/obligations?status=PENDING&limit=20`;
  const req = http.get(url, { headers: { 'X-Organisation-Id': 'default', 'X-User-Id': 'system', 'X-User-Role': 'OWNER' } }, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      try {
        const parsed = JSON.parse(data);
        const obligations = parsed.obligations || parsed.data || [];
        const now = new Date();
        const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

        for (const ob of obligations) {
          if (seenObligationIds.has(ob.id)) continue;
          const dueDate = new Date(ob.dueDate);
          const diff = dueDate.getTime() - now.getTime();
          if (diff > 0 && diff <= threeDaysMs) {
            seenObligationIds.add(ob.id);
            const daysLeft = Math.ceil(diff / (24 * 60 * 60 * 1000));
            showNotification(
              `Upcoming Deadline: ${ob.name || ob.type || 'Obligation'}`,
              `Due in ${daysLeft} day${daysLeft === 1 ? '' : 's'} (${dueDate.toLocaleDateString()})`,
            );
          }
        }
      } catch {
        // Silently ignore parse errors from obligation polling
      }
    });
  });
  req.on('error', () => { /* API not ready yet — ignore */ });
  req.end();
}

function startNotificationPoller() {
  if (notificationPoller) return;
  // Poll alerts every 60 seconds
  notificationPoller = setInterval(pollAlerts, 60 * 1000);
  // Poll obligations every 5 minutes
  obligationPoller = setInterval(pollObligations, 5 * 60 * 1000);
  // Initial poll after a short delay
  setTimeout(() => { pollAlerts(); pollObligations(); }, 5000);
  console.log('[Desktop] Notification poller started (alerts: 60s, obligations: 5m)');
}

function stopNotificationPoller() {
  if (notificationPoller) {
    clearInterval(notificationPoller);
    notificationPoller = null;
  }
  if (obligationPoller) {
    clearInterval(obligationPoller);
    obligationPoller = null;
  }
  console.log('[Desktop] Notification poller stopped');
}

// ---------------------------------------------------------------------------
// IPC handlers for desktop settings
// ---------------------------------------------------------------------------
function registerIpcHandlers() {
  ipcMain.handle('desktop:getSettings', () => {
    return desktopSettings;
  });

  ipcMain.handle('desktop:setSettings', (_event, newSettings) => {
    desktopSettings = {
      ...desktopSettings,
      ...newSettings,
      notifications: {
        ...desktopSettings.notifications,
        ...(newSettings.notifications || {}),
      },
    };
    saveDesktopSettings(USER_DATA);

    // Apply minimize-to-tray immediately (no restart needed)
    // Apply notification changes immediately (poller reads from desktopSettings)
    return desktopSettings;
  });

  ipcMain.handle('desktop:getAutoLaunch', () => {
    return getAutoLaunch();
  });

  ipcMain.handle('desktop:setAutoLaunch', (_event, enabled) => {
    setAutoLaunch(enabled);
    desktopSettings.launchAtStartup = enabled;
    saveDesktopSettings(USER_DATA);
    return enabled;
  });

  console.log('[Desktop] IPC handlers registered');
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------
app.whenReady().then(async () => {
  if (!gotTheLock) {
    console.error('[Desktop] whenReady fired without instance lock — aborting');
    app.exit(1);
    return;
  }

  // Remove the default Electron menu bar entirely. Copy/paste/undo/redo
  // keyboard shortcuts (Ctrl+C/V/X/Z/Y, Cmd on macOS) are handled natively
  // by Chromium in all input fields and textareas — no menu required.
  Menu.setApplicationMenu(null);

  console.log(`[Desktop] ========================================`);
  console.log(`[Desktop] APGMS starting (PID=${process.pid})`);
  console.log(`[Desktop] Instance lock acquired: ${gotTheLock}`);
  console.log(`[Desktop] ========================================`);

  // Load or generate persistent secrets before any service starts
  initSecrets(USER_DATA);

  // Load desktop settings (tray, auto-start, notifications)
  loadDesktopSettings(USER_DATA);

  // Register IPC handlers before any window is created
  registerIpcHandlers();

  // Set isQuitting flag for close-to-tray logic
  app.isQuitting = false;

  createSplash();

  try {
    // Step 1: Clean up orphaned processes from previous crashed sessions
    updateSplashStatus(5, 'Checking for previous sessions');
    console.log('[Desktop] Cleaning up orphaned processes...');
    await pm.cleanupOrphans([PREFERRED_PG_PORT, PREFERRED_API_PORT]);

    // Step 1b: Discover available ports (after orphan cleanup, before starting services)
    updateSplashStatus(8, 'Finding available ports');
    PG_PORT = await findAvailablePort(PREFERRED_PG_PORT, 'PostgreSQL');
    API_PORT = await findAvailablePort(PREFERRED_API_PORT, 'API');
    DATABASE_URL = `postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:${PG_PORT}/${DB_NAME}?client_encoding=UTF8`;
    console.log(`[Desktop] Ports resolved: PG=${PG_PORT}, API=${API_PORT}`);

    // Step 2: Validate all required files/binaries exist
    updateSplashStatus(10, 'Validating installation files');
    const validationError = validateStartupRequirements();
    if (validationError) {
      throw new Error(validationError);
    }

    // Step 3: Admin check (Windows only)
    checkNotAdmin();

    // Step 4: Extract PG binaries (Windows packaged builds)
    updateSplashStatus(20, 'Preparing database engine');
    console.log('[Desktop] Preparing PostgreSQL binaries...');
    preparePgBinaries();

    // Step 5: Write PID file (before starting children, so --shutdown can find us)
    pm.writePidFile();

    // Step 6: Start PostgreSQL (with port conflict resolution)
    updateSplashStatus(30, 'Starting embedded database');
    console.log('[Desktop] Starting embedded PostgreSQL...');
    await startPostgres();

    // Update PID file with postgres PID
    pm.writePidFile();

    // Step 7: Run migrations
    updateSplashStatus(50, 'Applying database updates');
    console.log('[Desktop] Running database migrations...');
    await runMigrations();

    // Step 8: Start API server
    updateSplashStatus(65, 'Starting application server');
    console.log('[Desktop] Starting API server...');
    startApi();

    // Step 9: Wait for health check
    updateSplashStatus(80, 'Verifying server health');
    console.log('[Desktop] Waiting for API health check...');
    await waitForApi();

    // Step 10: Register 'app' protocol handler for SPA-aware file serving
    protocol.handle('app', async (request) => {
      const url = new URL(request.url);
      const decodedPath = decodeURIComponent(url.pathname);
      const filePath = path.join(WEBAPP_DIR, decodedPath);

      // Prevent path traversal outside WEBAPP_DIR
      const relative = path.relative(WEBAPP_DIR, filePath);
      if (relative.startsWith('..') || path.isAbsolute(relative)) {
        return new Response('Not Found', { status: 404 });
      }

      try {
        const stat = fs.statSync(filePath);
        if (stat.isFile()) {
          return net.fetch(pathToFileURL(filePath).toString());
        }
      } catch { /* file not found — fall through to SPA fallback */ }

      // SPA fallback — serve index.html for any unmatched route
      return net.fetch(pathToFileURL(path.join(WEBAPP_DIR, 'index.html')).toString());
    });

    // Step 11: Launch UI
    updateSplashStatus(95, 'Loading interface');
    console.log('[Desktop] API is ready — launching UI');
    createMainWindow();

    // Step 12: Create system tray
    createTray();

    // Step 13: Handle --minimized flag (auto-start goes to tray, not window)
    if (process.argv.includes('--minimized')) {
      console.log('[Desktop] Launched with --minimized flag — hiding to tray');
      if (mainWindow) mainWindow.hide();
    }

    // Step 14: Start notification poller
    startNotificationPoller();

    // Step 15: Start watchdog — monitors child processes and ports
    console.log('[Desktop] Starting process watchdog...');
    pm.watchdog.start({ intervalMs: 10000, ports: [PG_PORT, API_PORT] });

    pm.watchdog.on('child-died', (name, pid) => {
      console.error(`[Desktop] Watchdog: child process ${name} (PID=${pid}) died unexpectedly`);
      lifecycleLog.error(`Watchdog detected child death: ${name} (PID=${pid})`);
      if (name === 'postgres') {
        dialog.showErrorBox(
          'APGMS — Database Crashed',
          `The embedded database process has stopped unexpectedly.\n\n` +
          `The application will now close. Please restart APGMS.\n\n` +
          `Logs: ${LOG_DIR}`,
        );
        app.quit();
      }
    });

    pm.watchdog.on('port-lost', (port) => {
      console.warn(`[Desktop] Watchdog: port ${port} stopped responding`);
      lifecycleLog.warn(`Watchdog detected port loss: ${port}`);
    });

    if (splashWindow) {
      splashWindow.close();
      splashWindow = null;
    }
  } catch (err) {
    console.error('[Desktop] Startup failed:', err);

    if (err && typeof err === 'object') {
      console.error('[Desktop] Error details:');
      console.error(`[Desktop]   name: ${err.name || '(none)'}`);
      console.error(`[Desktop]   message: ${err.message || '(none)'}`);
      console.error(`[Desktop]   stack: ${err.stack || '(none)'}`);
      for (const key of Object.keys(err)) {
        if (!['name', 'message', 'stack'].includes(key)) {
          try {
            console.error(`[Desktop]   ${key}: ${JSON.stringify(err[key])}`);
          } catch {
            console.error(`[Desktop]   ${key}: [unserializable]`);
          }
        }
      }
    }

    if (splashWindow) splashWindow.close();

    const message = err && err.message
      ? err.message
      : 'An unknown error occurred during startup. Check the logs for details.';

    const isAdminError = typeof message === 'string' &&
      message.includes('administrative privileges');
    const isPrismaError = err && (
      err.name === 'PrismaClientValidationError' ||
      err.name === 'PrismaClientInitializationError' ||
      err.name === 'PrismaClientKnownRequestError' ||
      (typeof message === 'string' && message.includes('migration failed'))
    );
    const isApiError = typeof message === 'string' &&
      message.includes('API did not become healthy');

    let hint = '';
    if (isAdminError) {
      hint = '\n\nHint: PostgreSQL cannot run with elevated privileges.\n' +
        'Please launch APGMS from the Desktop or Start Menu shortcut\n' +
        '(not from an Administrator terminal).';
    } else if (isPrismaError) {
      hint = '\n\nThis is a database schema error. Possible causes:\n' +
        '  - Corrupted database (delete %APPDATA%\\apgms-desktop\\pgdata)\n' +
        '  - Mismatched Prisma Client version\n' +
        '  - Missing query engine binary';
      const tail = readLogTail(mainLogPath, 40);
      hint += '\n\n--- Last 40 lines of main.log ---\n' + tail;
    } else if (isApiError) {
      const tail = readLogTail(backendLogPath, 30);
      hint = '\n\n--- Last 30 lines of backend.log ---\n' + tail;
    }

    hint += `\n\nLogs: ${LOG_DIR}`;

    dialog.showErrorBox(
      'APGMS — Startup Error',
      `Failed to start the application:\n\n${message}${hint}`,
    );
    app.quit();
  }
});

app.on('window-all-closed', () => {
  // Don't quit if tray is active — app runs in background
  if (tray && desktopSettings?.minimizeToTray) return;
  app.quit();
});

app.on('before-quit', (event) => {
  app.isQuitting = true;
  if (isCleaningUp) return;
  isCleaningUp = true;
  event.preventDefault();

  const forceQuitTimer = setTimeout(() => app.exit(1), 8000);

  performCleanup().finally(() => {
    clearTimeout(forceQuitTimer);
    app.quit();
  });
});

async function performCleanup() {
  console.log(`[Desktop] Performing cleanup (PID=${process.pid}, weStartedPostgres=${weStartedPostgres})`);
  lifecycleLog.info('Shutdown sequence initiated');

  // Stop notification pollers
  stopNotificationPoller();

  // Destroy tray
  if (tray) {
    tray.destroy();
    tray = null;
  }

  // Stop watchdog first — prevents it from firing during cleanup
  pm.watchdog.stop();

  // Delegate to the shutdown controller (8-phase orchestrated shutdown)
  const result = await pm.shutdown({
    BrowserWindow,
    embeddedPg,
    weStartedPg: weStartedPostgres,
    ports: [PG_PORT, API_PORT],
    graceMs: 2000,
  });

  pm.removePidFile();
  lifecycleLog.info(`Shutdown complete: ${result.clean ? 'CLEAN' : `DIRTY — ${result.issues.join('; ')}`}`);
  lifecycleLog.close();

  if (!result.clean) {
    console.warn(`[Desktop] Post-cleanup issues: ${result.issues.join('; ')}`);
  }
  console.log('[Desktop] Cleanup complete');
}

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});
