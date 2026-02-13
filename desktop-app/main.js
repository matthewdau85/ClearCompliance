/**
 * ClearCompliance Desktop — Electron Main Process
 *
 * Lifecycle:
 *   1. Show splash screen
 *   2. Start embedded PostgreSQL
 *   3. Run Prisma migrations
 *   4. Start the API server (Fastify)
 *   5. Wait for /health to respond
 *   6. Load the pre-built webapp
 */

const { app, BrowserWindow, dialog, shell } = require('electron');
const path = require('path');
const { spawn, execSync } = require('child_process');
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
// Splash screen
// ---------------------------------------------------------------------------
function createSplash() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 320,
    frame: false,
    resizable: false,
    transparent: true,
    alwaysOnTop: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  splashWindow.center();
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
  const fs = require('fs');
  const pgVersionFile = path.join(dataDir, 'PG_VERSION');
  if (fs.existsSync(dataDir) && !fs.existsSync(pgVersionFile)) {
    // Corrupted partial init — wipe and retry
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
  if (!fs.existsSync(pgVersionFile)) {
    await embeddedPg.initialise();
  }
  await embeddedPg.start();

  // Create the database if it doesn't exist (ignore errors if it already exists)
  try {
    await embeddedPg.createDatabase(DB_NAME);
  } catch {
    // Database already exists — fine
  }
}

// ---------------------------------------------------------------------------
// Prisma migrations
// ---------------------------------------------------------------------------
function runMigrations() {
  const env = { ...process.env, DATABASE_URL };

  // Use npx prisma from the monorepo if in dev, otherwise use bundled prisma
  const prismaCmd = IS_PACKAGED ? 'npx' : 'pnpm';
  const prismaArgs = IS_PACKAGED
    ? ['prisma', 'migrate', 'deploy', `--schema=${path.join(PRISMA_DIR, 'schema.prisma')}`]
    : ['exec', 'prisma', 'migrate', 'deploy', `--schema=${path.join(PRISMA_DIR, 'schema.prisma')}`];

  return new Promise((resolve, reject) => {
    const proc = spawn(prismaCmd, prismaArgs, {
      env,
      cwd: ROOT,
      stdio: 'pipe',
      shell: true,
    });

    let stderr = '';
    proc.stderr?.on('data', (d) => { stderr += d.toString(); });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Prisma migrate failed (code ${code}): ${stderr}`));
    });
    proc.on('error', reject);
  });
}

// ---------------------------------------------------------------------------
// API server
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
    ? path.join(API_DIR, 'dist', 'server.js')
    : path.join(API_DIR, 'src', 'server.ts');

  const cmd = IS_PACKAGED ? 'node' : 'npx';
  const args = IS_PACKAGED
    ? [serverEntry]
    : ['tsx', serverEntry];

  apiProcess = spawn(cmd, args, {
    env,
    cwd: IS_PACKAGED ? API_DIR : ROOT,
    stdio: 'pipe',
    shell: true,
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
    dialog.showErrorBox(
      'ClearCompliance — Startup Error',
      `Failed to start the application:\n\n${err.message}\n\nPlease check the logs and try again.`,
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
