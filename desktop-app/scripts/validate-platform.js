#!/usr/bin/env node
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

'use strict';

/**
 * Pre-packaging validation: ensures node_modules contains the correct
 * platform-specific embedded-postgres binaries and no foreign-platform artifacts.
 *
 * Usage:
 *   node scripts/validate-platform.js          # auto-detect from process.platform
 *   node scripts/validate-platform.js win32     # explicit target
 *   node scripts/validate-platform.js darwin
 *   node scripts/validate-platform.js linux
 */

const fs = require('fs');
const path = require('path');

const TARGET = process.argv[2] || process.platform;

const PLATFORM_MAP = {
  win32: 'windows-x64',
  darwin: process.arch === 'arm64' ? 'darwin-arm64' : 'darwin-x64',
  linux: `linux-${process.arch}`,
};

const FOREIGN_EXTENSIONS = {
  win32: ['.so', '.dylib'],
  darwin: ['.so', '.dll'],
  linux: ['.dll', '.dylib'],
};

const ALL_PLATFORMS = [
  'darwin-arm64',
  'darwin-x64',
  'linux-arm',
  'linux-arm64',
  'linux-ia32',
  'linux-ppc64',
  'linux-x64',
  'windows-x64',
];

const epDir = path.join(__dirname, '..', 'node_modules', '@embedded-postgres');

// Check 0: embedded-postgres directory exists
if (!fs.existsSync(epDir)) {
  console.error('ERROR: @embedded-postgres not found in node_modules.');
  console.error('Run: npm install');
  process.exit(1);
}

// Check 1: Required platform package exists
const required = PLATFORM_MAP[TARGET];
if (!required) {
  console.error(`Unknown target platform: ${TARGET}`);
  console.error(`Supported: win32, darwin, linux`);
  process.exit(1);
}

const requiredPath = path.join(epDir, required);
if (!fs.existsSync(requiredPath)) {
  console.error(`MISSING: @embedded-postgres/${required}`);
  console.error(`This platform package is required for ${TARGET} builds.`);
  console.error(`Run: npm install @embedded-postgres/${required}`);
  process.exit(1);
}

// Check 2: No foreign platform packages installed
const foreignPlatforms = ALL_PLATFORMS.filter(p => p !== required);
const installed = [];
try {
  const dirs = fs.readdirSync(epDir, { withFileTypes: true });
  for (const entry of dirs) {
    if (entry.isDirectory() && foreignPlatforms.includes(entry.name)) {
      installed.push(entry.name);
    }
  }
} catch (e) {
  // Directory read failed — will be caught by other checks
}

if (installed.length > 0) {
  console.error(`FOREIGN PLATFORM PACKAGES DETECTED:`);
  for (const pkg of installed) {
    console.error(`  @embedded-postgres/${pkg}`);
  }
  console.error('');
  console.error(`These will bloat the ${TARGET} build with unusable binaries.`);
  console.error(`Remove with:`);
  console.error(`  ${installed.map(d => `rm -rf node_modules/@embedded-postgres/${d}`).join(' && ')}`);
  process.exit(1);
}

// Check 3: Required binaries exist inside the platform package
const binDir = path.join(requiredPath, 'native', 'bin');
const expectedBinaries = TARGET === 'win32'
  ? ['postgres.exe', 'initdb.exe', 'pg_ctl.exe']
  : ['postgres', 'initdb', 'pg_ctl'];

const missingBinaries = expectedBinaries.filter(
  bin => !fs.existsSync(path.join(binDir, bin))
);

if (missingBinaries.length > 0) {
  console.error(`MISSING BINARIES in @embedded-postgres/${required}/native/bin/:`);
  for (const bin of missingBinaries) {
    console.error(`  ${bin}`);
  }
  console.error('');
  console.error('The platform package may be corrupted. Try:');
  console.error(`  rm -rf node_modules/@embedded-postgres/${required} && npm install`);
  process.exit(1);
}

// Check 4: No foreign binary extensions in the native/ directory
const foreignExts = FOREIGN_EXTENSIONS[TARGET] || [];

function scanDir(dir) {
  const violations = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return violations;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      violations.push(...scanDir(full));
    } else if (entry.isFile() || entry.isSymbolicLink()) {
      if (foreignExts.some(ext => entry.name.endsWith(ext))) {
        violations.push(full);
      }
    }
  }
  return violations;
}

const nativeDir = path.join(requiredPath, 'native');
const violations = scanDir(nativeDir);
if (violations.length > 0) {
  console.error(`FOREIGN BINARIES in @embedded-postgres/${required}/native/:`);
  for (const v of violations) {
    console.error(`  ${path.relative(nativeDir, v)}`);
  }
  process.exit(1);
}

console.log(`Platform validation PASSED`);
console.log(`  Target:   ${TARGET}`);
console.log(`  Package:  @embedded-postgres/${required}`);
console.log(`  Binaries: ${expectedBinaries.join(', ')}`);
console.log(`  Foreign:  none detected`);
