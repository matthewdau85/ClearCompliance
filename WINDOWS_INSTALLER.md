# Windows Installer — Build & Distribution Guide

## Overview

ClearCompliance ships a Windows desktop installer built with **Electron 33** and **electron-builder** using the **NSIS** (Nullsoft Scriptable Install System) target. The installer bundles the full stack into a single `.exe`:

- Embedded PostgreSQL 16 (port 5499)
- Fastify API server (port 3210)
- React webapp (pre-built static files)
- Prisma migrations (run automatically on launch)

No external database, Node.js, or server setup is required by the end user.

## Quick Build

```bash
cd desktop-app
./scripts/clean-build.sh win
```

Output: `desktop-app/dist/APGMS Setup <version>.exe`

### From WSL (Cross-Compilation)

```bash
cd desktop-app
./scripts/clean-build.sh win
```

The script auto-detects WSL and uses `--force` for npm to accept Windows-specific native binaries on a Linux host.

## Build Pipeline

`clean-build.sh win` executes 7 phases:

| Phase | What | Details |
|-------|------|---------|
| 1 | Clean | Removes `dist/`, `node_modules/`, `webapp-dist/`, `api-dist/`, `prisma/` |
| 2 | Build sources | Compiles `packages/shared` → `apps/api-gateway` → `apps/webapp` (with `VITE_API_URL=http://localhost:3210`) |
| 3 | Assemble artifacts | Runs `build.js` — copies compiled JS, webapp dist, Prisma schema + migrations |
| 4 | Install deps | `npm install` in `api-dist/` with production deps only; generates Prisma Client with Windows query engine; strips non-Windows engines |
| 5 | Validate | Runs `validate-platform.js` — checks correct `@embedded-postgres/windows-x64` is present, no foreign platform packages, required binaries exist |
| 6 | Obfuscate | Runs `obfuscate.js` — applies javascript-obfuscator to `main.js`, `preload.js`, `lib/*.js`, and `@clearcompliance/*` packages |
| 7 | Package | Runs `electron-builder --win` → produces NSIS `.exe` installer |

### Post-Build Verification

`after-pack.js` (electron-builder hook) runs automatically and:
- Scans for foreign-platform binaries (`.so`, `.dylib` in a Windows build)
- Verifies Prisma Client, Windows query engine, API server bundle, webapp `index.html`, and schema are present

## NSIS Installer Details

### Configuration (`package.json` → `build.nsis`)

```json
{
  "oneClick": false,
  "perMachine": false,
  "allowToChangeInstallationDirectory": true,
  "createDesktopShortcut": true,
  "createStartMenuShortcut": true,
  "shortcutName": "APGMS",
  "include": "installer.nsh"
}
```

- **Per-user install** — no admin/UAC prompt required
- **User-selectable install directory**
- **Desktop + Start Menu shortcuts** created automatically

### Custom Installer Hooks (`installer.nsh`)

The `installer.nsh` script handles the hardest problem in desktop app updates: **gracefully shutting down a running instance** that has child processes (PostgreSQL, API server).

#### 6-Phase Shutdown Strategy

When the user runs the installer while APGMS is already running:

| Phase | Method | Target |
|-------|--------|--------|
| 1 | IPC shutdown | Sends `APGMS.exe --shutdown` — the running app receives this via its IPC listener and initiates graceful shutdown (closes DB connections, stops API server, terminates PG) |
| 2 | Process tree kill | `taskkill /F /T /IM APGMS.exe` — force-kills the main process and all children |
| 3 | Named process kill | `taskkill /F /IM postgres.exe`, `pg_ctl.exe`, `initdb.exe` — catches orphaned database processes |
| 4 | Port-based kill | Finds PIDs listening on ports 5499 and 3210 via `netstat`, kills them with `taskkill` |
| 5 | Handle-based kill | Uses `WMIC` to find processes with open file handles in the install directory, kills them |
| 6 | Wait + verify | Waits 4 seconds for handles to release, then verifies no processes remain (retries 3 times) |

#### Install Actions

- Hides resource directories (`api-dist`, `webapp-dist`, `prisma`, `app.asar`) using `attrib +h`
- These directories contain server code and database files that should not be user-visible

#### Uninstall Actions

- Runs the same 6-phase shutdown before removing files
- Custom `customRemoveFiles` macro ensures database processes are stopped before deleting `pgdata/`

## Installer Artifacts

After a successful build:

```
desktop-app/dist/
├── APGMS Setup 1.36.0.exe           # NSIS installer (~180MB)
├── APGMS Setup 1.36.0.exe.blockmap  # Delta update metadata
└── latest.yml                        # Auto-update manifest
```

## Runtime Architecture

### Install Layout

```
C:\Users\<user>\AppData\Local\Programs\apgms-desktop\
├── APGMS.exe                    # Electron shell
├── resources/
│   ├── app.asar                 # Packaged Electron app (main.js, preload.js, lib/)
│   ├── app.asar.unpacked/       # Native binaries extracted from ASAR
│   │   └── node_modules/
│   │       └── @embedded-postgres/
│   │           └── windows-x64/
│   │               └── native/  # postgres.exe, initdb.exe, pg_ctl.exe
│   ├── api-dist/                # Compiled API server + node_modules
│   ├── webapp-dist/             # Pre-built React SPA
│   └── prisma/                  # Schema + migrations
└── ...
```

### User Data

```
%APPDATA%\apgms-desktop\
├── secrets.json              # JWT secret, encryption key (generated once)
├── desktop-settings.json     # Tray, auto-start, notification preferences
├── pgdata/                   # PostgreSQL data directory
├── logs/
│   ├── main.log              # Electron main process log (5MB rotation)
│   ├── backend.log           # API server stdout/stderr
│   └── lifecycle.log         # Process lifecycle events
└── apgms.pid                 # PID file for orphan detection
```

### Startup Sequence

1. Show splash screen with progress bar
2. Load `desktop-settings.json` and register IPC handlers
3. Clean up orphaned processes from previous crashed sessions (via `apgms.pid`)
4. Extract PG binaries to user-writable temp directory (ASAR workaround)
5. Validate PG version guard (`PG_VERSION` match check)
6. Start embedded PostgreSQL on port 5499
7. Run Prisma migrations (in-process SQL executor, no CLI engine)
8. Start API server on port 3210 (via `ELECTRON_RUN_AS_NODE=1`)
9. Poll `/health` until API responds (abort if process exits)
10. Load webapp in BrowserWindow via `app://` protocol
11. Create system tray icon (Open / Check Now / Quit)
12. Start notification pollers (alerts every 60s, obligations every 5min)
13. Start process watchdog (10s health check interval)

### Shutdown Sequence

8-phase orchestrated shutdown (handled by `shutdown-controller.js`):

1. Close all BrowserWindows (release GPU/renderer handles)
2. SIGTERM all registered child processes (parallel)
3. Grace period (2 seconds)
4. SIGKILL survivors (parallel)
5. Stop embedded PostgreSQL via library API
6. Port-based kill fallback (5499, 3210)
7. Verify clean state (no lingering processes or ports)
8. Nuclear force cleanup if verification fails

## Code Signing

To sign the installer for Windows SmartScreen trust:

```bash
# Set environment variables before building
export CSC_LINK=/path/to/certificate.pfx
export CSC_KEY_PASSWORD=your-certificate-password

cd desktop-app
./scripts/clean-build.sh win
```

electron-builder will automatically sign the `.exe` installer and all embedded executables.

Without code signing, users will see a Windows SmartScreen warning on first launch.

## Auto-Updates

The build produces `latest.yml` alongside the installer. To enable auto-updates:

1. Host the installer and `latest.yml` on a static file server or GitHub Releases
2. Configure `electron-updater` in `main.js` with the update feed URL
3. The app will check for updates on launch and prompt the user

Currently auto-updates are not enabled — updates require downloading and running the new installer manually.

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | >= 20 | Build toolchain |
| pnpm | >= 9 | Workspace package manager |
| npm | >= 9 | Desktop app dependencies (flat `node_modules` required by Electron) |
| Git | any | Source control |
| WSL (optional) | any | Cross-compile from Linux to Windows |

## Troubleshooting

| Issue | Solution |
|-------|---------|
| `EBADPLATFORM` during `npm install` | Use `clean-build.sh` which handles cross-compilation flags |
| `.so` or `.dylib` files in Windows build | `after-pack.js` should catch these; verify it runs |
| SmartScreen blocks installer | Sign with a code signing certificate (see Code Signing section) |
| Installer hangs during upgrade | Previous instance shutdown failed — open Task Manager, kill `APGMS.exe`, `postgres.exe`, `node.exe`, then retry |
| PG version mismatch on launch | Delete `%APPDATA%\apgms-desktop\pgdata\` — app will reinitialize |
| Port 5499 or 3210 in use | Kill the process using the port, or reboot |
| Blank white screen after install | Open DevTools (Ctrl+Shift+I) and check console for errors |
| API health check timeout | Check `%APPDATA%\apgms-desktop\logs\backend.log` |
