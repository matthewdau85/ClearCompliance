// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Binary Path Resolver
 *
 * Resolves executable paths that work in both development and packaged
 * Electron builds. In production, paths inside app.asar are rewritten
 * to app.asar.unpacked where electron-builder extracts them.
 *
 * Usage:
 *   const { resolveBinaryPath, validateBinaries } = require('./lib/resolveBinaryPath');
 *   const initdb = resolveBinaryPath('node_modules/@embedded-postgres/linux-x64/native/bin/initdb');
 */

'use strict';

const path = require('path');
const fs = require('fs');
const { app } = require('electron');

const IS_PACKAGED = app.isPackaged;

/**
 * Resolve a binary path that works in both dev and packaged builds.
 *
 * @param {string} nameOrRelativePath - Relative path from the app root,
 *   or an absolute path that may contain "app.asar".
 * @returns {string} Resolved absolute path to the executable.
 * @throws {Error} If the resolved binary does not exist on disk.
 */
function resolveBinaryPath(nameOrRelativePath) {
  let resolved;

  if (path.isAbsolute(nameOrRelativePath)) {
    // Absolute path — rewrite app.asar -> app.asar.unpacked if needed
    resolved = nameOrRelativePath.replace(
      /([/\\])app\.asar([/\\])/,
      '$1app.asar.unpacked$2',
    );
  } else if (IS_PACKAGED) {
    // Relative path in packaged build — look in app.asar.unpacked
    resolved = path.join(
      path.dirname(app.getAppPath()), // directory containing app.asar
      'app.asar.unpacked',
      nameOrRelativePath,
    );
  } else {
    // Development — resolve relative to the desktop-app directory
    resolved = path.resolve(__dirname, '..', nameOrRelativePath);
  }

  if (!fs.existsSync(resolved)) {
    throw new Error(
      `Binary not found: ${resolved}\n` +
      `  Requested: ${nameOrRelativePath}\n` +
      `  Packaged: ${IS_PACKAGED}\n` +
      `  App path: ${app.getAppPath()}\n` +
      `  Hint: Ensure asarUnpack includes this file in electron-builder config.`,
    );
  }

  if (!IS_PACKAGED) {
    console.log(`[resolveBinaryPath] ${nameOrRelativePath} -> ${resolved}`);
  }

  return resolved;
}

/**
 * Validate that all required binaries exist at startup.
 * Returns an array of { name, path, exists } objects.
 *
 * @param {string[]} binaryPaths - Array of relative paths to check.
 * @returns {{ name: string, path: string, exists: boolean }[]}
 */
function validateBinaries(binaryPaths) {
  const results = [];

  for (const bp of binaryPaths) {
    let resolved;
    try {
      resolved = resolveBinaryPath(bp);
      results.push({ name: path.basename(bp), path: resolved, exists: true });
    } catch {
      // Build best-guess path for diagnostic
      const guessPath = IS_PACKAGED
        ? path.join(path.dirname(app.getAppPath()), 'app.asar.unpacked', bp)
        : path.resolve(__dirname, '..', bp);
      results.push({ name: path.basename(bp), path: guessPath, exists: false });
    }
  }

  return results;
}

/**
 * Run startup validation and throw a readable diagnostic if any binary
 * is missing.
 *
 * @param {string[]} binaryPaths - Array of relative paths to check.
 * @throws {Error} With formatted diagnostic table if any binary missing.
 */
function validateOrThrow(binaryPaths) {
  const results = validateBinaries(binaryPaths);
  const missing = results.filter((r) => !r.exists);

  if (missing.length > 0) {
    const table = results
      .map((r) => `  ${r.exists ? 'OK' : 'MISSING'}  ${r.name}\n           ${r.path}`)
      .join('\n');

    throw new Error(
      `Startup binary validation failed.\n\n` +
      `${missing.length} of ${results.length} required binaries are missing:\n\n` +
      `${table}\n\n` +
      `If packaged: ensure asarUnpack includes these paths in electron-builder config.\n` +
      `If dev: run "npm install" in the desktop-app directory.`,
    );
  }
}

module.exports = { resolveBinaryPath, validateBinaries, validateOrThrow };
