/**
 * ClearCompliance Desktop — Electron Main Process
 *
 * Lifecycle:
 *   1. Show splash screen
 *   2. Validate required binaries
 *   3. Start embedded PostgreSQL
 *   4. Run Prisma migrations
 *   5. Start the API server (Fastify)
 *   6. Wait for /health to respond
 *   7. Load the pre-built webapp
 */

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
// ---------------------------------------------------------------------------
(function patchAsarPaths() {
  const childProcess = require('child_process');
  const _fs = require('fs');
  const _path = require('path');

  const ASAR_SEP = _path.sep + 'app.asar' + _path.sep;
  const UNPACKED_SEP = _path.sep + 'app.asar.unpacked' + _path.sep;
  const ASAR_RE = /[/\\]app\.asar[/\\]/;

  function rewrite(p) {
    if (typeof p === 'string' && ASAR_RE.test(p)) {
      return p.split(ASAR_SEP).join(UNPACKED_SEP);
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

  // Patch fs.chmod / fs.chmodSync (embedded-postgres calls ensureBinIsExecutable)
  const _chmod = _fs.chmod;
  _fs.chmod = function (p, mode, cb) {
    return _chmod.call(this, rewrite(p), mode, cb);
  };

  const _chmodSync = _fs.chmodSync;
  _fs.chmodSync = function (p, mode) {
    return _chmodSync.call(this, rewrite(p), mode);
  };

  // Patch fs.promises.chmod
  const _promisesChmod = _fs.promises.chmod;
  _fs.promises.chmod = function (p, mode) {
    return _promisesChmod.call(this, rewrite(p), mode);
  };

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
const { spawn } = require('child_process');
const http = require('http');
const crypto = require('crypto');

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

// ---------------------------------------------------------------------------
// Startup binary validation
// ---------------------------------------------------------------------------
function validateStartupRequirements() {
  // Log resolved paths for diagnostics (critical for debugging path-related issues)
  console.log('[Desktop] Resolved paths:');
  console.log(`  IS_PACKAGED  = ${IS_PACKAGED}`);
  console.log(`  ROOT         = ${ROOT}`);
  console.log(`  API_DIR      = ${API_DIR}`);
  console.log(`  WEBAPP_DIR   = ${WEBAPP_DIR}`);
  console.log(`  PRISMA_DIR   = ${PRISMA_DIR}`);
  console.log(`  USER_DATA    = ${USER_DATA}`);

  const issues = [];

  // Check webapp
  const webappIndex = path.join(WEBAPP_DIR, 'index.html');
  if (!fs.existsSync(webappIndex)) {
    issues.push(`Webapp not found: ${webappIndex}`);
  }

  // Check API server entry
  const serverEntry = IS_PACKAGED
    ? path.join(API_DIR, 'dist', 'server.js')
    : path.join(API_DIR, 'src', 'server.ts');
  if (!fs.existsSync(serverEntry)) {
    issues.push(`API server not found: ${serverEntry}`);
  }

  // Check Prisma schema
  const schema = path.join(PRISMA_DIR, 'schema.prisma');
  if (!fs.existsSync(schema)) {
    issues.push(`Prisma schema not found: ${schema}`);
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
// Embedded PostgreSQL
// ---------------------------------------------------------------------------
async function startPostgres() {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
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

  // Create the database if it doesn't exist (ignore errors if it already exists)
  try {
    await embeddedPg.createDatabase(DB_NAME);
  } catch {
    // Database already exists — fine
  }
}

// ---------------------------------------------------------------------------
// Prisma migrations — uses safeSpawn() for cross-platform safety.
// See the safeSpawn() comment block for details on Windows .cmd handling.
// ---------------------------------------------------------------------------
function runMigrations() {
  const env = { ...process.env, DATABASE_URL };
  const schemaPath = path.resolve(PRISMA_DIR, 'schema.prisma');

  // Verify schema exists before attempting migration
  if (!fs.existsSync(schemaPath)) {
    return Promise.reject(new Error(
      `Prisma schema not found at: ${schemaPath}\n` +
      'The application may not have been packaged correctly.',
    ));
  }

  // In packaged builds, use npx to run prisma (pinned to project version).
  // In dev, use the monorepo's pnpm exec.
  // --schema and schemaPath are SEPARATE array elements — never concatenated.
  // Bare command names (npx, pnpm) — safeSpawn routes through cmd.exe on Windows.
  const cmd = IS_PACKAGED ? 'npx' : 'pnpm';
  const args = IS_PACKAGED
    ? ['-y', 'prisma@5.22.0', 'migrate', 'deploy', '--schema', schemaPath]
    : ['exec', 'prisma', 'migrate', 'deploy', '--schema', schemaPath];

  console.log(`[Desktop] Migration command: ${cmd} ${args.join(' ')}`);
  console.log(`[Desktop] Schema path: ${schemaPath}`);

  return new Promise((resolve, reject) => {
    const proc = safeSpawn(cmd, args, {
      env,
      cwd: ROOT,
      stdio: 'pipe',
    });

    let stdout = '';
    let stderr = '';
    proc.stdout?.on('data', (d) => { stdout += d.toString(); });
    proc.stderr?.on('data', (d) => { stderr += d.toString(); });
    proc.on('close', (code) => {
      if (code === 0) {
        console.log('[Desktop] Migrations applied successfully');
        resolve();
      } else {
        console.error(`[Desktop] Migration stdout: ${stdout}`);
        console.error(`[Desktop] Migration stderr: ${stderr}`);
        reject(new Error(`Prisma migrate failed (code ${code}): ${stderr}`));
      }
    });
    proc.on('error', (err) => {
      console.error(`[Desktop] Migration spawn error: ${err.message}`);
      reject(err);
    });
  });
}

// ---------------------------------------------------------------------------
// API server — uses safeSpawn() for cross-platform safety.
// The serverEntry path may contain spaces (e.g. "C:\Program Files\").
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

  const serverEntry = IS_PACKAGED
    ? path.resolve(API_DIR, 'dist', 'server.js')
    : path.resolve(API_DIR, 'src', 'server.ts');

  // Bare command names — safeSpawn routes through cmd.exe on Windows,
  // handling both .exe (node) and .cmd (npx) transparently.
  const cmd = IS_PACKAGED ? 'node' : 'npx';
  const args = IS_PACKAGED
    ? [serverEntry]
    : ['tsx', serverEntry];

  console.log(`[Desktop] API command: ${cmd} ${args.join(' ')}`);

  apiProcess = safeSpawn(cmd, args, {
    env,
    cwd: IS_PACKAGED ? API_DIR : ROOT,
    stdio: 'pipe',
  });

  apiProcess.stdout?.on('data', (d) => {
    const msg = d.toString().trim();
    if (msg) console.log(`[API] ${msg}`);
  });

  apiProcess.stderr?.on('data', (d) => {
    const msg = d.toString().trim();
    if (msg) console.error(`[API] ${msg}`);
  });

  apiProcess.on('error', (err) => {
    console.error('[API] Failed to start:', err);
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
    if (splashWindow) splashWindow.close();

    const message = err && err.message
      ? err.message
      : 'An unknown error occurred during startup. Check the console for details.';

    // Detect specific error conditions and add helpful hints
    const isAdminError = typeof message === 'string' &&
      message.includes('administrative permissions');
    const isMigrationError = typeof message === 'string' &&
      message.includes('Prisma migrate failed');
    let hint = '';
    if (isAdminError) {
      hint = '\n\nHint: PostgreSQL cannot run with elevated privileges.\n' +
        'Please launch APGMS from the Desktop or Start Menu shortcut\n' +
        '(not from an Administrator terminal).';
    } else if (isMigrationError) {
      hint = '\n\nHint: If the path shown above is truncated, the install\n' +
        'directory may contain spaces. Reinstall APGMS to a path\n' +
        'without spaces (e.g. C:\\APGMS) or contact support.';
    }

    dialog.showErrorBox(
      'APGMS — Startup Error',
      `Failed to start the application:\n\n${message}${hint}\n\nPlease check the logs and try again.`,
    );
    app.quit();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('before-quit', async () => {
  // Graceful shutdown
  if (apiProcess && !apiProcess.killed) {
    apiProcess.kill('SIGTERM');
  }

  if (embeddedPg) {
    try {
      await embeddedPg.stop();
    } catch {
      // Best effort
    }
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});
