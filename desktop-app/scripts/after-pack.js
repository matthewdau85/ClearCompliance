#!/usr/bin/env node
'use strict';

/**
 * electron-builder afterPack hook.
 * Scans the packaged output directory for cross-platform binary contamination.
 * Fails the build if foreign-platform artifacts are found.
 */

const fs = require('fs');
const path = require('path');

const FORBIDDEN_PATTERNS = {
  win32: /\.(so|so\.\d[\d.]*|dylib)$/,
  darwin: /\.(so|so\.\d[\d.]*|dll)$/,
  linux: /\.(dll|dylib)$/,
};

// Directories that legitimately contain platform binaries (Electron itself)
const ALLOWED_PATHS = [
  'electron', 'chrome', 'swiftshader', 'locales',
];

function walk(dir) {
  const results = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full));
    } else if (entry.isFile() || entry.isSymbolicLink()) {
      results.push(full);
    }
  }
  return results;
}

exports.default = async function afterPack(context) {
  const platform = context.electronPlatformName; // 'win32', 'darwin', 'linux'
  const appDir = context.appOutDir;

  const pattern = FORBIDDEN_PATTERNS[platform];
  if (!pattern) {
    console.log(`[after-pack] Skipping audit for unknown platform: ${platform}`);
    return;
  }

  console.log(`[after-pack] Scanning ${platform} build for foreign binaries...`);

  const allFiles = walk(appDir);
  const violations = allFiles.filter(f => {
    if (!pattern.test(path.basename(f))) return false;
    // Exclude legitimate Electron framework files
    const rel = path.relative(appDir, f).toLowerCase();
    return !ALLOWED_PATHS.some(allowed => rel.includes(allowed));
  });

  if (violations.length > 0) {
    console.error('');
    console.error(`PLATFORM CONTAMINATION DETECTED in ${platform} build:`);
    console.error(`Found ${violations.length} foreign-platform binary file(s):`);
    console.error('');
    for (const v of violations) {
      const rel = path.relative(appDir, v);
      const stats = fs.statSync(v).size;
      const sizeMB = (stats / 1024 / 1024).toFixed(1);
      console.error(`  ${rel} (${sizeMB} MB)`);
    }
    console.error('');
    console.error('This typically means npm install was run on a different OS than the');
    console.error('packaging target. Re-run npm install on the target platform, or use');
    console.error('the clean-build script: node scripts/clean-build.js <platform>');
    throw new Error(
      `Build aborted: ${violations.length} foreign-platform binaries in ${platform} output`
    );
  }

  console.log(`[after-pack] Audit PASSED: no foreign binaries in ${platform} build`);
};
