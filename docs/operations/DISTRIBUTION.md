# ClearCompliance Desktop — Distribution Guide

## Overview

ClearCompliance Desktop is a standalone Electron application that bundles the full stack:

- **Embedded PostgreSQL** — auto-starts on port 5499, data stored in the OS user-data directory
- **Fastify API server** — runs on `http://127.0.0.1:3210`
- **React webapp** — served from pre-built static files inside the Electron window
- **Prisma migrations** — run automatically on every launch to keep the schema current

No external database or server setup is required. All menus are removed for a clean app experience; DevTools is accessible via **Ctrl+Shift+I**.

**Desktop-specific features:**
- **System tray** — app runs in the background with a tray icon (right-click for context menu)
- **Close-to-tray** — closing the window hides it to the tray instead of quitting (configurable)
- **Launch at startup** — optional auto-start when the user logs in (`--minimized` flag goes straight to tray)
- **Windows notifications** — toast notifications for critical alerts, warnings, upcoming BAS deadlines, and payment events
- **Quiet hours** — suppress notifications during configurable hours
- **Desktop settings** — persisted in `{userData}/desktop-settings.json`, configurable from Settings page

## Prerequisites

| Tool   | Version  | Notes                              |
| ------ | -------- | ---------------------------------- |
| Node   | >= 20    | LTS recommended                    |
| pnpm   | >= 9     | Workspace package manager          |
| npm    | >= 9     | Used for desktop-app dependencies  |

## Project Structure

```
desktop-app/
├── main.js              # Electron main process (PG + API + webapp lifecycle + tray + notifications)
├── preload.js           # Context bridge (desktop info + IPC settings bridge)
├── splash.html          # Animated splash screen shown during startup
├── installer.nsh        # NSIS installer hooks (shutdown + uninstaller cleanup)
├── scripts/
│   ├── build.js         # Build pipeline (shared → API → webapp → copy + verify)
│   ├── clean-build.sh   # Full deterministic build + package (recommended)
│   ├── validate-platform.js  # Pre-package platform validation
│   └── after-pack.js    # Post-build cleanup (removes foreign-platform artifacts)
├── icons/
│   ├── icon.png         # 512x512 PNG (macOS, Linux)
│   └── icon.ico         # Multi-size ICO (Windows: 16/32/48/64/128/256)
├── package.json         # Electron + electron-builder config
├── webapp-dist/         # (generated) Vite build output
├── api-dist/            # (generated) Compiled API server + node_modules
└── prisma/              # (generated) Schema + migrations
```

## Building

### Recommended: clean-build.sh

The `clean-build.sh` script handles the entire build lifecycle — clean, build, install deps, validate, package, and verify. It supports cross-compilation (e.g., building Windows from WSL).

```bash
cd desktop-app

# Build for Windows (from WSL or native)
./scripts/clean-build.sh win

# Build for Linux
./scripts/clean-build.sh linux

# Build for macOS
./scripts/clean-build.sh mac

# Auto-detect current platform
./scripts/clean-build.sh
```

**Phases:**
1. **Clean** — removes dist/, node_modules/, and build artifacts
2. **Build app sources** — shared, api-gateway, webapp (with `VITE_API_URL=http://localhost:3210`)
3. **Copy build artifacts** — runs `build.js` to assemble api-dist, webapp-dist, prisma/
4. **Install dependencies** — `npm install` (with `--force` when cross-compiling)
5. **Validate** — checks platform packages and engines are correct
6. **Package** — runs `electron-builder` for the target platform
7. **Verify** — checks for foreign-platform binaries in the output

Output goes to `desktop-app/dist/`.

### Manual: Step-by-Step

```bash
# From repo root
pnpm install

# Build all artifacts
cd desktop-app
npm install
npm run build

# Run in dev mode (no packaging)
npm start

# Package for distribution
npm run package:win     # NSIS installer
npm run package:mac     # .dmg + .zip
npm run package:linux   # AppImage + .deb
```

### Cross-Compilation (WSL to Windows)

Building Windows packages from WSL requires `--force` for npm to accept platform-specific packages. `clean-build.sh` handles this automatically by detecting the host OS vs target platform.

The build script also:
- Installs the correct `@embedded-postgres/<platform>` package
- Removes all foreign-platform `@embedded-postgres/*` packages
- Removes non-Windows Prisma query engines from `.prisma/client/`, `@prisma/engines/`, and `prisma/`
- Verifies the correct Windows query engine survives cleanup

### Build Verification

`build.js` includes a verification step that checks:
- API server entry point exists
- Prisma Client is generated with the Windows query engine
- All workspace packages (`@clearcompliance/shared`, `plugins`, `connectors`) are copied
- Webapp `index.html` exists with correct asset paths
- **Webapp build targets `localhost:3210`** (fails fast if dev URL `localhost:3000` leaks through)

## Architecture

### Startup Sequence

1. Show splash screen
2. Load desktop settings (`desktop-settings.json`) and register IPC handlers
3. Clean up orphaned processes from previous crashed sessions
4. Validate required binaries (PG version guard)
5. Extract PG binaries to user-writable directory (Windows ASAR workaround)
6. Ensure PG port (5499) is free; start embedded PostgreSQL
7. Run Prisma migrations (in-process SQL executor, no CLI engine needed)
8. Start the API server (via `ELECTRON_RUN_AS_NODE=1`)
9. Wait for `/health` to respond (early abort if API process exits)
10. Load the pre-built webapp in BrowserWindow
11. Create system tray icon with context menu (Open / Check Now / Quit)
12. If launched with `--minimized`, hide window to tray
13. Start notification pollers (alerts every 60s, obligations every 5m)
14. Start process watchdog

### API Server Architecture

The API server is shipped as **compiled JavaScript** (NOT bundled). Bundling Node.js backends with esbuild breaks `require()` used by fastify, pino, and other ecosystem packages. Instead, we ship:
- `api-dist/` — tsc-compiled JS from `apps/api-gateway/dist/`
- `api-dist/node_modules/` — production dependencies via npm install
- `api-dist/node_modules/@clearcompliance/` — workspace packages (shared, plugins, connectors)

### Preload Script

The preload runs in Electron's sandboxed environment (cannot require Node.js modules or JSON files). It exposes the `window.desktop` API:

```js
window.desktop = {
  isDesktop: true,
  platform: 'win32' | 'darwin' | 'linux',
  version: '1.41.0',
  displayVersion: '1.0',
  apiPort: 3210,
  apiUrl: 'http://localhost:3210',
  // IPC bridge methods (async)
  getDesktopSettings: () => Promise<DesktopSettings>,
  setDesktopSettings: (settings) => Promise<DesktopSettings>,
  getAutoLaunchEnabled: () => Promise<boolean>,
  setAutoLaunchEnabled: (enabled) => Promise<boolean>,
}
```

Version and API port are passed from the main process via `webPreferences.additionalArguments`. IPC methods use `ipcRenderer.invoke()` / `ipcMain.handle()` for desktop settings management.

## Platform Notes

### Windows
- NSIS installer (per-user install, no admin required)
- Shutdown hook: installer sends IPC shutdown before overwriting files
- Icon: `icons/icon.ico` (multi-size)
- Code signing: set `CSC_LINK` and `CSC_KEY_PASSWORD` env vars

### macOS
- DMG + zip
- Category: `public.app-category.business`
- Icon: auto-converted from `icons/icon.png` to `.icns`

### Linux
- AppImage + .deb
- Icon: `icons/icon.png` (512x512)
- Category: Office

## Configuration

The desktop app persists secrets and settings in the OS user-data directory:

| File | Purpose |
| --- | --- |
| `secrets.json` | JWT secret, encryption key, connector key (generated once, reused) |
| `desktop-settings.json` | Tray, auto-start, notification preferences |
| `pgdata/` | PostgreSQL data directory |
| `logs/` | main.log, backend.log |

| Setting              | Value                          |
| -------------------- | ------------------------------ |
| PostgreSQL port      | 5499 (fallback +1 up to 10 attempts) |
| API port             | 3210 (fallback +1 up to 10 attempts) |
| Database name        | `clearcompliance`              |
| JWT secret           | Random 32-byte hex (persisted in secrets.json) |
| Encryption key       | Random 32-byte base64 (persisted) |
| Demo mode            | Enabled (VITE_DEMO_MODE=true)  |
| Minimize to tray     | On by default |
| Launch at startup    | Off by default |
| Notifications        | On by default (critical, warnings, deadlines, payments) |

Data persists across launches in `%APPDATA%/apgms-desktop/` on Windows.

## Troubleshooting

| Issue | Solution |
|-------|---------|
| Port 5499 already in use | Kill existing PostgreSQL process or reboot |
| Port 3210 already in use | Kill existing process or reboot |
| Prisma migration fails | Delete `%APPDATA%/apgms-desktop/pgdata` to reset |
| Blank white screen | Open DevTools (Ctrl+Shift+I); check console for errors |
| API health check timeout | Check backend.log in `%APPDATA%/apgms-desktop/logs/` |
| Logo not loading | Ensure webapp was built with `VITE_BASE_PATH=./` |
| `embedded-postgres` fails | Ensure correct platform package is installed |
| PG version mismatch | Delete pgdata directory; app will reinitialize |
| EBADPLATFORM during build | Use `clean-build.sh` which handles cross-compilation |
| .so files in Windows build | After-pack script should clean these; check `after-pack.js` |
| F12 opens calculator | Use Ctrl+Shift+I for DevTools (F12 is not bound) |

## Logs

Log files are stored in the OS user-data directory:

- **main.log** — Electron main process (PG startup, migrations, API lifecycle)
- **backend.log** — API server stdout/stderr

On Windows: `%APPDATA%\apgms-desktop\logs\`
