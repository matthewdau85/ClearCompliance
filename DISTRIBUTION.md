# ClearCompliance Desktop — Distribution Guide

## Overview

ClearCompliance Desktop is a standalone Electron application that bundles the full stack:

- **Embedded PostgreSQL** — auto-starts on port 5499, data stored in the OS user-data directory
- **Fastify API server** — runs on `http://127.0.0.1:3210`
- **React webapp** — served from pre-built static files inside the Electron window
- **Prisma migrations** — run automatically on every launch to keep the schema current

No external database or server setup is required. All menus are removed for a clean app experience; DevTools is accessible via **Ctrl+Shift+I**.

## Prerequisites

| Tool   | Version  | Notes                              |
| ------ | -------- | ---------------------------------- |
| Node   | >= 18    | LTS recommended                    |
| pnpm   | >= 8     | Workspace package manager          |
| npm    | >= 9     | Used for desktop-app dependencies  |

## Project Structure

```
desktop-app/
├── main.js              # Electron main process (PG + API + webapp lifecycle)
├── preload.js           # Context bridge (exposes desktop version info via argv)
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
2. Clean up orphaned processes from previous crashed sessions
3. Validate required binaries (PG version guard)
4. Extract PG binaries to user-writable directory (Windows ASAR workaround)
5. Ensure PG port (5499) is free; start embedded PostgreSQL
6. Run Prisma migrations (in-process SQL executor, no CLI engine needed)
7. Start the API server (via `ELECTRON_RUN_AS_NODE=1`)
8. Wait for `/health` to respond (early abort if API process exits)
9. Load the pre-built webapp in BrowserWindow

### API Server Architecture

The API server is shipped as **compiled JavaScript** (NOT bundled). Bundling Node.js backends with esbuild breaks `require()` used by fastify, pino, and other ecosystem packages. Instead, we ship:
- `api-dist/` — tsc-compiled JS from `apps/api-gateway/dist/`
- `api-dist/node_modules/` — production dependencies via npm install
- `api-dist/node_modules/@clearcompliance/` — workspace packages (shared, plugins, connectors)

### Preload Script

The preload runs in Electron's sandboxed environment (cannot require Node.js modules or JSON files). It exposes a minimal `window.desktop` API:

```js
window.desktop = {
  isDesktop: true,
  platform: 'win32' | 'darwin' | 'linux',
  version: '1.17.0',
}
```

Version is passed from the main process via `webPreferences.additionalArguments`.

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

The desktop app generates ephemeral secrets on every launch:

| Setting              | Value                          |
| -------------------- | ------------------------------ |
| PostgreSQL port      | 5499                           |
| API port             | 3210                           |
| Database name        | `clearcompliance`              |
| JWT secret           | Random 32-byte hex per launch  |
| Encryption key       | Random 32-byte base64 per launch |
| Demo mode            | Enabled (VITE_DEMO_MODE=true)  |

Data persists across launches in the OS user-data directory (`%APPDATA%/apgms-desktop/pgdata` on Windows).

**Note:** JWT tokens are invalidated on each app restart because the secret is regenerated. This is acceptable for a single-user desktop app.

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
