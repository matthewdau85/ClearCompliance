# ClearCompliance Desktop — Distribution Guide

## Overview

ClearCompliance Desktop is a standalone Electron application that bundles the full stack:

- **Embedded PostgreSQL** — auto-starts on a local port (5499), data stored in the OS user-data directory
- **Fastify API server** — runs on `http://127.0.0.1:3210`
- **React webapp** — served via `electron-serve` inside the Electron window
- **Prisma migrations** — run automatically on every launch to keep the schema current

No external database or server setup is required.

## Prerequisites

| Tool   | Version  | Notes                              |
| ------ | -------- | ---------------------------------- |
| Node   | >= 18    | LTS recommended                    |
| pnpm   | >= 8     | Workspace package manager          |
| Python | >= 3.10  | Only for icon regeneration         |

## Project Structure

```
desktop-app/
├── main.js           # Electron main process (PG + API + webapp lifecycle)
├── preload.js        # Context bridge (exposes desktop version info)
├── splash.html       # Animated splash screen shown during startup
├── scripts/
│   └── build.js      # Build pipeline (shared → API → webapp → copy artefacts)
├── icons/
│   ├── icon.png      # 512×512 PNG (macOS, Linux)
│   ├── icon-512.png  # 512×512 PNG (source)
│   ├── icon-256.png  # 256×256 PNG
│   └── icon.ico      # Multi-size ICO (Windows: 16/32/48/64/128/256)
├── package.json      # Electron + electron-builder config
├── webapp-dist/      # (generated) Vite build output
├── api-dist/         # (generated) Compiled API server
└── prisma/           # (generated) Schema + migrations
```

## Build Instructions

### 1. Install dependencies (from repo root)

```bash
pnpm install
```

### 2. Install desktop-app dependencies

```bash
cd desktop-app
npm install
```

### 3. Build all artefacts

```bash
npm run build
```

This runs `scripts/build.js`, which:
1. Builds `packages/shared` (TypeScript)
2. Builds `apps/api-gateway` (TypeScript)
3. Builds `apps/webapp` (Vite, with `VITE_API_URL=http://localhost:3210`)
4. Copies webapp dist, API dist, and Prisma files into `desktop-app/`

### 4. Run in development mode

```bash
npm start
```

The app will:
1. Show a splash screen
2. Start embedded PostgreSQL (data at `~/.config/clearcompliance-desktop/pgdata`)
3. Run Prisma migrations
4. Start the API on port 3210
5. Load the webapp in the Electron window

### 5. Package for distribution

```bash
# All platforms (current OS)
npm run package

# Platform-specific
npm run package:mac     # .dmg + .zip
npm run package:win     # NSIS installer + portable .exe
npm run package:linux   # AppImage + .deb
```

Output goes to `desktop-app/dist/`.

## Platform Notes

### macOS
- Produces `.dmg` and `.zip`
- Category: `public.app-category.business`
- Icon: `icons/icon.png` (512×512 PNG, auto-converted to `.icns`)
- Code signing: Set `CSC_LINK` and `CSC_KEY_PASSWORD` env vars for distribution outside the Mac App Store

### Windows
- Produces NSIS installer and portable `.exe`
- Icon: `icons/icon.ico` (multi-size)
- Code signing: Set `CSC_LINK` and `CSC_KEY_PASSWORD` for Authenticode signing

### Linux
- Produces AppImage and `.deb`
- Icon: `icons/icon.png` (512×512 PNG)
- Category: Office

## Configuration

The desktop app generates ephemeral secrets on every launch:

| Setting              | Value                        |
| -------------------- | ---------------------------- |
| PostgreSQL port      | 5499                         |
| API port             | 3210                         |
| Database name        | `clearcompliance`            |
| JWT secret           | Random 32-byte hex per launch |
| Encryption key       | Random 32-byte base64 per launch |
| Demo mode            | Enabled (`VITE_DEMO_MODE=true`) |

Data persists across launches in the OS user-data directory (`userData/pgdata`).

## Regenerating Icons

If you need to regenerate the desktop icons from a new source logo:

```bash
pip install Pillow
python3 -c "
from PIL import Image
img = Image.open('apps/webapp/public/logo.png')
# ... see desktop-app/icons/ for the generation script
"
```

Source logo: `apps/webapp/public/logo.png` (299×96 wide logo, centered on 512×512 dark background #0f172a).

## Troubleshooting

| Issue                          | Solution                                                  |
| ------------------------------ | --------------------------------------------------------- |
| Port 5499 already in use       | Kill the existing PostgreSQL process or change `PG_PORT` in `main.js` |
| Port 3210 already in use       | Kill the existing process or change `API_PORT` in `main.js` |
| Prisma migration fails         | Ensure `infra/prisma/migrations/` is intact; delete `userData/pgdata` to reset |
| Blank white screen             | Check DevTools (Ctrl+Shift+I) console; ensure webapp built correctly |
| API health check timeout       | Check `[API]` logs in the terminal; ensure PostgreSQL started |
| `embedded-postgres` fails      | Platform may not be supported; check [embedded-postgres](https://github.com/nicedoc/embedded-postgres) compatibility |
