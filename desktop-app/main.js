/**
 * ClearCompliance Desktop — Electron Main Process
 *
 * Lifecycle:
 *   1. Acquire single instance lock (exit immediately if another instance running)
 *   2. Show splash screen
 *   3. Validate required binaries
 *   4. Extract PG binaries to user-writable dir (Windows packaged builds)
 *   5. Detect if PG port already bound; start embedded PostgreSQL if not
 *   6. Run Prisma migrations (in-process, no CLI engine needed)
 *   7. Start the API server (via Electron's own Node runtime)
 *   8. Wait for /health to respond
 *   9. Load the pre-built webapp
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

const { app, BrowserWindow, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const { spawn } = require('child_process');
const http = require('http');
const crypto = require('crypto');

// ---------------------------------------------------------------------------
// Single instance lock — prevent multiple APGMS windows from launching.
// Each instance tries to start PostgreSQL on port 5499, causing conflicts.
//
// CRITICAL: app.quit() is asynchronous and does NOT stop JS execution.
// app.exit(0) is synchronous and kills the process immediately.
// Without app.exit(), the secondary instance continues executing all
// module-level code and registers app.whenReady() which fires and
// starts a second PostgreSQL — causing the port conflict.
// ---------------------------------------------------------------------------
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  // Another instance is already running. Kill this process immediately.
  // app.exit() is synchronous — no further JavaScript executes after this.
  app.exit(0);
}

// From this point forward, we are the sole instance.
// Register handler to focus existing window when a second instance tries to launch.
app.on('second-instance', () => {
  if (mainWindow) {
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
// File logging — GUI apps on Windows have no console; write to disk.
//
// Logs go to %APPDATA%/apgms-desktop/logs/ (USER_DATA is %APPDATA%/<appName>).
// main.log  — Electron main process output
// backend.log — API server stdout/stderr
// ---------------------------------------------------------------------------
const LOG_DIR = path.join(USER_DATA, 'logs');
fs.mkdirSync(LOG_DIR, { recursive: true });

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

  // Build an object with message + stack + all enumerable properties
  const obj = {};

  if (err.message) obj.message = err.message;
  if (err.stack) obj.stack = err.stack;
  if (err.name) obj.name = err.name;

  // Capture all own enumerable properties (e.g. clientVersion, meta, code)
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
  // Suppress embedded-postgres exit hook bug: gracefulShutdown(done) is called
  // without arguments on the 'exit' event, making done undefined.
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
// Configuration
// ---------------------------------------------------------------------------
const API_PORT = 3210;
const PG_PORT = 5499;
const DB_NAME = 'clearcompliance';
const DB_USER = 'clearcompliance';
const DB_PASS = 'clearcompliance';
const DATABASE_URL = `postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:${PG_PORT}/${DB_NAME}`;
const JWT_SECRET = crypto.randomBytes(32).toString('hex');
const ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let mainWindow = null;
let splashWindow = null;
let apiProcess = null;
let embeddedPg = null;
let weStartedPostgres = false; // true only if THIS instance started PG
let isCleaningUp = false;

// ---------------------------------------------------------------------------
// TCP port probe — check if something is already listening on a port.
// Used to detect an orphaned postgres from a previous crash, or a second
// instance that slipped through the lock (should not happen with app.exit).
// ---------------------------------------------------------------------------
function isPortListening(port, host = '127.0.0.1', timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    function done(result) {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    }

    socket.setTimeout(timeoutMs);
    socket.on('connect', () => done(true));
    socket.on('timeout', () => done(false));
    socket.on('error', () => done(false));
    socket.connect(port, host);
  });
}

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
    ? path.join(API_DIR, 'server.bundle.mjs')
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
    height: 440,
    frame: false,
    resizable: false,
    transparent: false,
    backgroundColor: '#ffffff',
    alwaysOnTop: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  splashWindow.center();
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
    // "net session" succeeds (exit 0) only in an elevated process.
    const { execFileSync } = require('child_process');
    execFileSync('net', ['session'], { stdio: 'ignore' });
    // If we reach here, we're elevated — abort immediately.
    throw new Error(
      'APGMS cannot run with administrative privileges.\n\n' +
      'PostgreSQL (the embedded database) refuses to start under an\n' +
      'elevated process for security reasons.\n\n' +
      'Please launch APGMS from the Desktop or Start Menu shortcut\n' +
      '(not from an "Run as Administrator" terminal).',
    );
  } catch (err) {
    // If the error is ours (the throw above), re-throw it.
    if (err.message && err.message.includes('administrative privileges')) throw err;
    // Otherwise "net session" failed → we're NOT admin → continue normally.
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

  // Use app version as the copy marker — re-extract on app updates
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
      // Also verify key binaries still exist (user might have deleted them)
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

    // Clean destination and copy fresh
    if (fs.existsSync(nativeDest)) {
      fs.rmSync(nativeDest, { recursive: true, force: true });
    }
    fs.cpSync(nativeSource, nativeDest, { recursive: true });
    fs.writeFileSync(versionMarker, appVersion);

    console.log('[Desktop] PostgreSQL binaries extracted successfully');
  } else {
    console.log('[Desktop] PostgreSQL binaries up to date (version matches)');
  }

  // Activate the redirect — all subsequent spawn/stat calls on PG binary
  // paths will be redirected from the read-only unpacked location to the
  // user-writable copy.
  _pgRedirectFrom = nativeSource;
  _pgRedirectTo = nativeDest;
  console.log(`[Desktop] PG binary redirect active:`);
  console.log(`[Desktop]   From: ${_pgRedirectFrom}`);
  console.log(`[Desktop]   To:   ${_pgRedirectTo}`);
}

// ---------------------------------------------------------------------------
// Embedded PostgreSQL
// ---------------------------------------------------------------------------
async function startPostgres() {
  // -------------------------------------------------------------------------
  // Port detection — check if PostgreSQL is already listening on PG_PORT.
  //
  // Scenarios where PG_PORT is already bound:
  //   1. Orphaned postgres.exe from a previous APGMS crash (most common)
  //   2. A second APGMS instance that somehow bypassed the lock (shouldn't
  //      happen with app.exit, but defense-in-depth)
  //   3. A standalone PostgreSQL installation on this port (unlikely — PG
  //      default is 5432, APGMS uses 5499)
  //
  // In all cases: reuse the existing database. We didn't start it, so we
  // won't stop it on exit (weStartedPostgres stays false).
  // -------------------------------------------------------------------------
  const alreadyListening = await isPortListening(PG_PORT);
  if (alreadyListening) {
    console.log(`[Desktop] PostgreSQL already listening on 127.0.0.1:${PG_PORT}`);
    console.log(`[Desktop]   PID=${process.pid} — reusing existing database, skipping embedded-postgres start`);
    console.log(`[Desktop]   This is likely an orphaned postgres from a previous session`);
    // Don't set embeddedPg — we didn't start it, we won't manage its lifecycle.
    // Migrations and API server will connect to it normally via DATABASE_URL.
    return;
  }

  console.log(`[Desktop] Port ${PG_PORT} is free — starting embedded PostgreSQL (PID=${process.pid})`);

  const { default: EmbeddedPostgres } = await import('embedded-postgres');

  // -------------------------------------------------------------------------
  // Unhook async-exit-hook events registered by the embedded-postgres module.
  //
  // The library registers gracefulShutdown(done) via AsyncExitHook. On the
  // process 'exit' event, async-exit-hook calls hooks synchronously (without
  // a callback). But gracefulShutdown always calls done() — which is undefined
  // on the exit path, causing "TypeError: done is not a function".
  //
  // We handle cleanup ourselves in performCleanup() via Electron's before-quit
  // event, so the library's exit hooks are redundant.
  // -------------------------------------------------------------------------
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

  const dataDir = path.join(USER_DATA, 'pgdata');

  embeddedPg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: DB_USER,
    password: DB_PASS,
    port: PG_PORT,
    persistent: true,
    // Override en_US.UTF-8 locale hardcoded by the library — it may not
    // be installed (e.g. minimal WSL2 / Docker images). The duplicate
    // flag is appended after the library's own --lc-messages and wins.
    initdbFlags: ['--lc-messages=C'],
  });

  // Only initialise (initdb) if not already done.
  // The library puts PG data directly in databaseDir (no subdirectory).
  const pgVersionFile = path.join(dataDir, 'PG_VERSION');
  if (fs.existsSync(dataDir) && !fs.existsSync(pgVersionFile)) {
    // Corrupted partial init — wipe and retry
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
  if (!fs.existsSync(pgVersionFile)) {
    await embeddedPg.initialise();
  }

  // embedded-postgres rejects with undefined when postgres exits abnormally
  // (e.g. admin privilege check). Wrap to provide a meaningful error.
  try {
    await embeddedPg.start();
  } catch (startErr) {
    if (startErr && startErr.message) throw startErr;
    throw new Error(
      'PostgreSQL failed to start (the embedded-postgres library returned no details).\n' +
      'Common causes:\n' +
      '  - Running with administrative/elevated privileges\n' +
      '  - Port 5499 already in use\n' +
      '  - Corrupted data directory (try deleting ' + dataDir + ')',
    );
  }

  // Mark that THIS instance owns the postgres process
  weStartedPostgres = true;
  console.log(`[Desktop] Embedded PostgreSQL started (PID=${process.pid}, port=${PG_PORT})`);

  // Create the database if it doesn't exist (ignore errors if it already exists)
  try {
    await embeddedPg.createDatabase(DB_NAME);
  } catch {
    // Database already exists — fine
  }
}

// ---------------------------------------------------------------------------
// In-process migration runner
//
// Replaces `npx prisma migrate deploy` to eliminate the need for:
//   1. System Node.js installation (end users won't have it)
//   2. Prisma CLI migration engine binary (platform-specific)
//   3. Internet access at runtime (npx downloads packages)
//
// Reads migration SQL files from the prisma/migrations/ directory and
// executes them directly via @prisma/client's $executeRawUnsafe().
// Maintains the standard _prisma_migrations table for compatibility.
// ---------------------------------------------------------------------------
async function runMigrations() {
  const migrationsDir = path.join(PRISMA_DIR, 'migrations');
  if (!fs.existsSync(migrationsDir)) {
    console.log('[Desktop] No migrations directory found, skipping');
    return;
  }

  // Require @prisma/client from api-dist's node_modules in packaged builds,
  // or from the monorepo's node_modules in dev.
  const prismaClientPath = IS_PACKAGED
    ? path.join(API_DIR, 'node_modules', '@prisma', 'client')
    : '@prisma/client';

  console.log(`[Desktop] Loading Prisma Client from: ${prismaClientPath}`);

  // In packaged builds, log the query engine for diagnostics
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

  // Resolve the Windows query engine path explicitly so Prisma doesn't
  // have to search for it — avoids path resolution issues in packaged builds.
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
      // Best effort — Prisma will try its own resolution
    }
  }

  // Set engine env var before creating the client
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

    // Create _prisma_migrations table if it doesn't exist.
    // This matches Prisma's own schema for the table.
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

    // Get already-applied migrations
    const applied = await prisma.$queryRawUnsafe(
      `SELECT "migration_name" FROM "_prisma_migrations"
       WHERE "rolled_back_at" IS NULL AND "finished_at" IS NOT NULL`,
    );
    const appliedSet = new Set(applied.map((r) => r.migration_name));

    // Read migration directories (sorted chronologically by name)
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

      console.log(`[Desktop] Applying migration: ${dir.name}`);

      // Execute migration SQL (may contain multiple statements)
      await prisma.$executeRawUnsafe(sql);

      // Record the migration
      await prisma.$executeRawUnsafe(
        `INSERT INTO "_prisma_migrations"
         ("id", "checksum", "migration_name", "finished_at", "applied_steps_count")
         VALUES ($1, $2, $3, NOW(), 1)`,
        id,
        checksum,
        dir.name,
      );

      appliedCount++;
    }

    if (appliedCount > 0) {
      console.log(`[Desktop] Applied ${appliedCount} migration(s)`);
    } else {
      console.log('[Desktop] Database is up to date (no new migrations)');
    }
  } catch (migrationErr) {
    // Enhance the error with diagnostic context
    const errName = migrationErr?.constructor?.name || 'Unknown';
    const errMsg = migrationErr?.message || '(no message)';
    const errStack = migrationErr?.stack || '(no stack)';

    console.error(`[Desktop] Migration error [${errName}]:`);
    console.error(`[Desktop]   Message: ${errMsg}`);
    console.error(`[Desktop]   Stack: ${errStack}`);

    // Capture all enumerable properties for Prisma-specific errors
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
//
// In packaged builds, we use Electron's own Node.js runtime via
// ELECTRON_RUN_AS_NODE=1 — no system Node.js installation required.
// The bundled server.bundle.mjs (CJS) is a single file with all deps
// inlined except @prisma/client (resolved from api-dist/node_modules/).
//
// In dev mode, we use npx tsx to run the TypeScript source directly.
// ---------------------------------------------------------------------------
function startApi() {
  const env = {
    ...process.env,
    DATABASE_URL,
    PORT: String(API_PORT),
    HOST: '127.0.0.1',
    NODE_ENV: 'development',
    JWT_SECRET,
    ENCRYPTION_KEY,
    CONNECTOR_SECRET_KEY: crypto.randomBytes(32).toString('hex'),
    CACHE_ENABLED: 'false',
    CORS_ORIGINS: `http://localhost:${API_PORT}`,
    VITE_DEMO_MODE: 'true',
  };

  // Pass query engine path to the API server process as well
  if (process.env.PRISMA_QUERY_ENGINE_LIBRARY) {
    env.PRISMA_QUERY_ENGINE_LIBRARY = process.env.PRISMA_QUERY_ENGINE_LIBRARY;
  }

  if (IS_PACKAGED) {
    // Packaged: use Electron's own binary as a Node.js runtime.
    // ELECTRON_RUN_AS_NODE=1 makes Electron's .exe act as plain Node.js.
    // spawn() directly (not safeSpawn) — process.execPath is a real .exe.
    const serverEntry = path.join(API_DIR, 'server.bundle.mjs');

    console.log(`[Desktop] API command: ${process.execPath} ${serverEntry}`);
    console.log('[Desktop] Using ELECTRON_RUN_AS_NODE=1');

    apiProcess = spawn(process.execPath, [serverEntry], {
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      cwd: API_DIR,
      stdio: 'pipe',
      shell: false,
    });
  } else {
    // Dev: use npx tsx to run TypeScript source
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

  // Pipe API output to backend.log and console
  const backendLog = fs.createWriteStream(backendLogPath, { flags: 'a' });
  backendLog.write(`\n--- API server started at ${new Date().toISOString()} (PID=${apiProcess.pid}) ---\n`);

  apiProcess.stdout?.on('data', (d) => {
    const msg = d.toString();
    backendLog.write(msg);
    const trimmed = msg.trim();
    if (trimmed) _origLog.call(console, `[API] ${trimmed}`);
  });

  apiProcess.stderr?.on('data', (d) => {
    const msg = d.toString();
    backendLog.write(msg);
    const trimmed = msg.trim();
    if (trimmed) _origError.call(console, `[API] ${trimmed}`);
  });

  apiProcess.on('error', (err) => {
    console.error('[API] Failed to start:', err);
  });

  apiProcess.on('exit', (code, signal) => {
    console.log(`[API] Process exited (code=${code}, signal=${signal})`);
    backendLog.write(`--- API server exited (code=${code}, signal=${signal}) ---\n`);
    backendLog.end();
  });
}

// ---------------------------------------------------------------------------
// Health check — wait for the API to be ready
// ---------------------------------------------------------------------------
function waitForApi(maxRetries = 60, intervalMs = 500) {
  return new Promise((resolve, reject) => {
    let attempt = 0;
    const check = () => {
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
  let serve;
  try {
    serve = require('electron-serve');
  } catch {
    serve = null;
  }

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
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  if (serve) {
    const loadURL = serve({ directory: WEBAPP_DIR });
    loadURL(mainWindow);
  } else {
    // Fallback: load index.html directly
    mainWindow.loadFile(path.join(WEBAPP_DIR, 'index.html'));
  }

  // Open external links in the default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------
app.whenReady().then(async () => {
  // Belt-and-suspenders guard: if app.exit(0) above didn't kill the process
  // synchronously for any reason, bail out before starting services.
  if (!gotTheLock) {
    console.error('[Desktop] whenReady fired without instance lock — aborting');
    app.exit(1);
    return;
  }

  console.log(`[Desktop] ========================================`);
  console.log(`[Desktop] APGMS starting (PID=${process.pid})`);
  console.log(`[Desktop] Instance lock acquired: ${gotTheLock}`);
  console.log(`[Desktop] ========================================`);

  createSplash();

  try {
    // Validate all required files/binaries exist before starting
    const validationError = validateStartupRequirements();
    if (validationError) {
      throw new Error(validationError);
    }

    // On Windows, abort early if running with admin privileges — PostgreSQL
    // will refuse to start and embedded-postgres gives an unhelpful undefined error.
    checkNotAdmin();

    // On Windows packaged builds, extract PG binaries to a user-writable
    // directory to avoid EPERM errors from chmod in Program Files.
    console.log('[Desktop] Preparing PostgreSQL binaries...');
    preparePgBinaries();

    console.log('[Desktop] Starting embedded PostgreSQL...');
    await startPostgres();

    console.log('[Desktop] Running database migrations...');
    await runMigrations();

    console.log('[Desktop] Starting API server...');
    startApi();

    console.log('[Desktop] Waiting for API health check...');
    await waitForApi();

    console.log('[Desktop] API is ready — launching UI');
    createMainWindow();

    if (splashWindow) {
      splashWindow.close();
      splashWindow = null;
    }
  } catch (err) {
    console.error('[Desktop] Startup failed:', err);

    // Log full error details for diagnostics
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

    // Detect specific error conditions and add helpful hints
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
      // Append last lines of main log for context
      const tail = readLogTail(mainLogPath, 40);
      hint += '\n\n--- Last 40 lines of main.log ---\n' + tail;
    } else if (isApiError) {
      const tail = readLogTail(backendLogPath, 30);
      hint = '\n\n--- Last 30 lines of backend.log ---\n' + tail;
    }

    // Always append log location
    hint += `\n\nLogs: ${LOG_DIR}`;

    dialog.showErrorBox(
      'APGMS — Startup Error',
      `Failed to start the application:\n\n${message}${hint}`,
    );
    app.quit();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('before-quit', (event) => {
  if (isCleaningUp) return; // Second pass after cleanup — let quit proceed
  isCleaningUp = true;
  event.preventDefault();

  // Force quit after 8 seconds even if cleanup hangs
  const forceQuitTimer = setTimeout(() => app.exit(1), 8000);

  performCleanup().finally(() => {
    clearTimeout(forceQuitTimer);
    app.quit(); // Re-triggers before-quit; isCleaningUp=true lets it through
  });
});

async function performCleanup() {
  console.log(`[Desktop] Performing cleanup (PID=${process.pid}, weStartedPostgres=${weStartedPostgres})`);

  // Kill API server process tree.
  // On Windows, safeSpawn() creates: cmd.exe → node.exe.
  // SIGTERM only kills cmd.exe; taskkill /T /PID kills the entire tree.
  if (apiProcess && apiProcess.pid && !apiProcess.killed) {
    try {
      if (process.platform === 'win32') {
        require('child_process').execSync(
          `taskkill /F /T /PID ${apiProcess.pid}`,
          { stdio: 'ignore', timeout: 5000 },
        );
      } else {
        apiProcess.kill('SIGTERM');
      }
    } catch {
      // Process may have already exited
    }
  }

  // Stop embedded PostgreSQL ONLY if this instance started it.
  // If we reused an already-running postgres (port was already bound),
  // we must NOT stop it — it may belong to a different session or be
  // an orphan that will be cleaned up by the NSIS installer.
  if (embeddedPg && weStartedPostgres) {
    try {
      console.log('[Desktop] Stopping embedded PostgreSQL...');
      await Promise.race([
        embeddedPg.stop(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('pg stop timeout')), 5000)),
      ]);
      console.log('[Desktop] PostgreSQL stopped');
    } catch {
      // Best effort — NSIS installer.nsh kills it by port as fallback
    }
  } else if (!weStartedPostgres) {
    console.log('[Desktop] Skipping PG shutdown — this instance did not start it');
  }
}

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});
