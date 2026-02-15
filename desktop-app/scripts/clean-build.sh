#!/usr/bin/env bash
# clean-build.sh — Deterministic platform-targeted desktop build
#
# Usage:
#   ./scripts/clean-build.sh win     # Windows NSIS installer
#   ./scripts/clean-build.sh linux   # AppImage + deb
#   ./scripts/clean-build.sh mac     # DMG + zip
#   ./scripts/clean-build.sh         # Auto-detect from current OS
#
# When cross-compiling (e.g. building Windows from WSL):
#   This script force-installs the correct platform package and removes
#   foreign-platform packages before invoking electron-builder.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DESKTOP_DIR="$REPO_ROOT/desktop-app"

# Determine target platform
TARGET="${1:-auto}"
case "$TARGET" in
  win|windows|win32)   EB_FLAG="--win";   PLATFORM="win32";  EP_PKG="windows-x64" ;;
  linux)               EB_FLAG="--linux"; PLATFORM="linux";  EP_PKG="linux-x64"   ;;
  mac|macos|darwin)    EB_FLAG="--mac";   PLATFORM="darwin"
    if [ "$(uname -m)" = "arm64" ]; then
      EP_PKG="darwin-arm64"
    else
      EP_PKG="darwin-x64"
    fi
    ;;
  auto)
    case "$(uname -s)" in
      Linux*)   EB_FLAG="--linux"; PLATFORM="linux";  EP_PKG="linux-x64"   ;;
      Darwin*)  EB_FLAG="--mac";   PLATFORM="darwin"
        if [ "$(uname -m)" = "arm64" ]; then
          EP_PKG="darwin-arm64"
        else
          EP_PKG="darwin-x64"
        fi
        ;;
      MINGW*|MSYS*|CYGWIN*) EB_FLAG="--win"; PLATFORM="win32"; EP_PKG="windows-x64" ;;
      *)
        echo "ERROR: Cannot auto-detect platform from $(uname -s)"
        echo "Usage: $0 {win|linux|mac}"
        exit 1
        ;;
    esac
    ;;
  *)
    echo "Usage: $0 {win|linux|mac|auto}"
    exit 1
    ;;
esac

echo "=== APGMS Desktop Clean Build ==="
echo "Target platform: $PLATFORM"
echo "Electron-builder flag: $EB_FLAG"
echo "Required package: @embedded-postgres/$EP_PKG"
echo ""

# ── Phase 1: Clean ──────────────────────────────────────────────
echo "=== PHASE 1: CLEAN ==="
rm -rf "$DESKTOP_DIR/dist"
rm -rf "$DESKTOP_DIR/node_modules"
rm -rf "$DESKTOP_DIR/webapp-dist"
rm -rf "$DESKTOP_DIR/api-dist"
rm -rf "$DESKTOP_DIR/prisma"
# Remove lock file so npm resolves optional deps fresh (prevents cross-platform
# optional deps from being marked "resolved" without extracting files)
rm -f "$DESKTOP_DIR/package-lock.json"
echo "Cleaned dist/, node_modules/, lock file, and build artifacts."

# ── Phase 2: Build app sources ──────────────────────────────────
echo ""
echo "=== PHASE 2: BUILD APP SOURCES ==="
cd "$REPO_ROOT"
pnpm --filter shared build
pnpm --filter api-gateway build
VITE_API_URL=http://localhost:3210 VITE_DEMO_MODE=true VITE_BASE_PATH=./ pnpm --filter webapp build
echo "App sources built."

# ── Phase 3: Copy build artifacts ───────────────────────────────
echo ""
echo "=== PHASE 3: COPY BUILD ARTIFACTS ==="
node "$DESKTOP_DIR/scripts/build.js"
echo "Build artifacts copied."

# ── Phase 4: Install dependencies (platform-targeted) ──────────
echo ""
echo "=== PHASE 4: INSTALL DEPENDENCIES ==="
cd "$DESKTOP_DIR"

# Detect if we're cross-compiling (target OS != current OS)
CURRENT_OS="$(uname -s)"
CROSS_COMPILE=false
case "$PLATFORM" in
  win32)  [[ "$CURRENT_OS" != MINGW* && "$CURRENT_OS" != MSYS* && "$CURRENT_OS" != CYGWIN* ]] && CROSS_COMPILE=true ;;
  darwin) [[ "$CURRENT_OS" != Darwin* ]] && CROSS_COMPILE=true ;;
  linux)  [[ "$CURRENT_OS" != Linux* ]] && CROSS_COMPILE=true ;;
esac

# npm rejects packages whose "os" field doesn't match the host OS,
# so --force is required when cross-compiling (e.g. Windows target from WSL)
if [ "$CROSS_COMPILE" = true ]; then
  echo "Cross-compile detected ($CURRENT_OS -> $PLATFORM): using --force"
  npm install --force
else
  npm install
fi

# Ensure correct platform package is installed.
# npm may skip extracting cross-platform optional deps even with --force,
# so we fall back to npm pack + tar to directly download and extract.
if [ ! -d "node_modules/@embedded-postgres/$EP_PKG" ]; then
  echo "Installing target platform package: @embedded-postgres/$EP_PKG"
  if [ "$CROSS_COMPILE" = true ]; then
    npm install "@embedded-postgres/$EP_PKG" --force --no-package-lock
  else
    npm install "@embedded-postgres/$EP_PKG"
  fi
fi

# Fallback: if npm still didn't extract the package, download the tarball directly.
# npm pack outputs notice lines mixed with the filename, so we construct
# the expected tarball name ourselves instead of parsing npm output.
if [ ! -d "node_modules/@embedded-postgres/$EP_PKG" ]; then
  echo "npm skipped extraction — downloading tarball directly..."
  EP_VERSION="16.11.0-beta.16"
  TARBALL_NAME="embedded-postgres-${EP_PKG}-${EP_VERSION}.tgz"
  npm pack "@embedded-postgres/$EP_PKG@$EP_VERSION" --pack-destination /tmp >/dev/null 2>&1
  if [ -f "/tmp/$TARBALL_NAME" ]; then
    mkdir -p "node_modules/@embedded-postgres/$EP_PKG"
    tar -xzf "/tmp/$TARBALL_NAME" --strip-components=1 -C "node_modules/@embedded-postgres/$EP_PKG"
    rm -f "/tmp/$TARBALL_NAME"
    echo "  Extracted @embedded-postgres/$EP_PKG from tarball"
  else
    echo "ERROR: Failed to download @embedded-postgres/$EP_PKG tarball"
    echo "Expected: /tmp/$TARBALL_NAME"
    echo "Try: npm install @embedded-postgres/$EP_PKG --force"
    exit 1
  fi
fi

# Remove ALL foreign platform packages
ALL_PLATFORMS=("darwin-arm64" "darwin-x64" "linux-arm" "linux-arm64" "linux-ia32" "linux-ppc64" "linux-x64" "windows-x64")
for pkg in "${ALL_PLATFORMS[@]}"; do
  if [ "$pkg" != "$EP_PKG" ] && [ -d "node_modules/@embedded-postgres/$pkg" ]; then
    echo "Removing foreign platform: @embedded-postgres/$pkg"
    rm -rf "node_modules/@embedded-postgres/$pkg"
  fi
done
echo "Dependencies installed for $PLATFORM."

# ── Phase 5: Validate ──────────────────────────────────────────
echo ""
echo "=== PHASE 5: PRE-PACKAGE VALIDATION ==="
node scripts/validate-platform.js "$PLATFORM"

# ── Phase 6: Obfuscate source code ────────────────────────────
# Prevents reading business logic from the installed app.
# Back up source files that live in the repo so we can restore them
# after electron-builder has bundled the obfuscated versions.
echo ""
echo "=== PHASE 6: OBFUSCATE ==="
cp main.js main.js.src
cp preload.js preload.js.src
if [ -d lib ]; then cp -r lib lib.src; fi
node scripts/obfuscate.js

# Restore originals after packaging (in a trap so it runs even on failure)
restore_sources() {
  cd "$DESKTOP_DIR"
  [ -f main.js.src ] && mv main.js.src main.js
  [ -f preload.js.src ] && mv preload.js.src preload.js
  [ -d lib.src ] && rm -rf lib && mv lib.src lib
}
trap restore_sources EXIT

# ── Phase 7: Package ───────────────────────────────────────────
echo ""
echo "=== PHASE 7: PACKAGE ==="
npx electron-builder $EB_FLAG
echo "Packaging complete."

# ── Phase 8: Post-package verification ─────────────────────────
echo ""
echo "=== PHASE 8: VERIFY ==="

ERRORS=0

# Check for foreign binaries
case "$PLATFORM" in
  win32)
    SO_COUNT=$(find "$DESKTOP_DIR/dist/win-unpacked" -name "*.so" -o -name "*.so.*" 2>/dev/null | grep -v electron | grep -v chrome | wc -l || true)
    if [ "$SO_COUNT" -gt 0 ]; then
      echo "FAIL: Found $SO_COUNT .so files in Windows build!"
      find "$DESKTOP_DIR/dist/win-unpacked" -name "*.so" -o -name "*.so.*" 2>/dev/null | grep -v electron | grep -v chrome
      ERRORS=1
    fi
    ;;
  linux)
    DLL_COUNT=$(find "$DESKTOP_DIR/dist/linux-unpacked" -name "*.dll" 2>/dev/null | wc -l || true)
    if [ "$DLL_COUNT" -gt 0 ]; then
      echo "FAIL: Found $DLL_COUNT .dll files in Linux build!"
      ERRORS=1
    fi
    ;;
  darwin)
    SO_COUNT=$(find "$DESKTOP_DIR/dist/mac"* -name "*.so" -o -name "*.so.*" 2>/dev/null | grep -v electron | grep -v chrome | wc -l || true)
    if [ "$SO_COUNT" -gt 0 ]; then
      echo "FAIL: Found $SO_COUNT .so files in macOS build!"
      ERRORS=1
    fi
    ;;
esac

if [ "$ERRORS" -eq 0 ]; then
  echo ""
  echo "SUCCESS: $PLATFORM build is clean — no foreign-platform artifacts detected."
  echo ""
  echo "Output: $DESKTOP_DIR/dist/"
  ls -lh "$DESKTOP_DIR/dist/" | grep -v "^total"
else
  echo ""
  echo "FAILURE: Build contains foreign-platform artifacts. See errors above."
  exit 1
fi
