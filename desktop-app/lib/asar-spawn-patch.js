// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ASAR Spawn Patch
 *
 * Monkey-patches child_process.spawn / spawnSync / execFile / execFileSync
 * so that any executable path containing "app.asar" is transparently rewritten
 * to "app.asar.unpacked".
 *
 * WHY: Electron packs node_modules into app.asar (a virtual archive).
 * Node's `fs` module is patched to read from app.asar transparently, but
 * child_process.spawn is NOT patched — the OS cannot execute a binary that
 * lives inside a tar-like archive. electron-builder's `asarUnpack` extracts
 * matching files to app.asar.unpacked/, but the library code still resolves
 * paths pointing into app.asar. This patch bridges that gap.
 *
 * MUST be required before any module that spawns binaries (e.g. embedded-postgres).
 */

'use strict';

const childProcess = require('child_process');
const path = require('path');

const ASAR_RE = /[/\\]app\.asar[/\\]/;
const ASAR_REPLACE = path.sep + 'app.asar' + path.sep;
const ASAR_UNPACKED_REPLACE = path.sep + 'app.asar.unpacked' + path.sep;

function rewriteAsarPath(p) {
  if (typeof p === 'string' && ASAR_RE.test(p)) {
    return p.replace(ASAR_REPLACE, ASAR_UNPACKED_REPLACE);
  }
  return p;
}

// Patch spawn
const originalSpawn = childProcess.spawn;
childProcess.spawn = function patchedSpawn(command, args, options) {
  return originalSpawn.call(this, rewriteAsarPath(command), args, options);
};

// Patch spawnSync
const originalSpawnSync = childProcess.spawnSync;
childProcess.spawnSync = function patchedSpawnSync(command, args, options) {
  return originalSpawnSync.call(this, rewriteAsarPath(command), args, options);
};

// Patch execFile
const originalExecFile = childProcess.execFile;
childProcess.execFile = function patchedExecFile(file, args, options, callback) {
  return originalExecFile.call(this, rewriteAsarPath(file), args, options, callback);
};

// Patch execFileSync
const originalExecFileSync = childProcess.execFileSync;
childProcess.execFileSync = function patchedExecFileSync(file, args, options) {
  return originalExecFileSync.call(this, rewriteAsarPath(file), args, options);
};

module.exports = { rewriteAsarPath };
