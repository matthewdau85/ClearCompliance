#!/usr/bin/env node
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.


/**
 * ClearCompliance Desktop — Source Code Obfuscation
 *
 * Obfuscates JS source files so the installed app cannot be trivially
 * read for business logic. Targets:
 *   - main.js (Electron main process)
 *   - preload.js
 *   - lib/*.js (process manager etc.)
 *   - api-dist/ (compiled API server — excludes third-party node_modules)
 *   - api-dist/node_modules/@clearcompliance/ (workspace packages)
 *
 * Run AFTER npm install (needs javascript-obfuscator in node_modules).
 * clean-build.sh backs up main.js/preload.js before this and restores after packaging.
 */

const JavaScriptObfuscator = require('javascript-obfuscator');
const fs = require('fs');
const path = require('path');

const DESKTOP = path.resolve(__dirname, '..');

// Safe obfuscation settings — enough to prevent casual reading,
// not aggressive enough to risk runtime breakage.
const OBF_OPTIONS = {
  compact: true,
  controlFlowFlattening: false,
  deadCodeInjection: false,
  debugProtection: false,
  identifierNamesGenerator: 'hexadecimal',
  numbersToExpressions: true,
  renameGlobals: false,
  selfDefending: false,
  simplify: true,
  stringArray: true,
  stringArrayCallsTransform: true,
  stringArrayEncoding: ['base64'],
  stringArrayThreshold: 0.75,
  target: 'node',
  unicodeEscapeSequence: false,
  log: false,
};

let fileCount = 0;
let errorCount = 0;

function obfuscateFile(filePath) {
  try {
    const code = fs.readFileSync(filePath, 'utf8');
    if (!code.trim()) return; // skip empty files
    const result = JavaScriptObfuscator.obfuscate(code, OBF_OPTIONS);
    fs.writeFileSync(filePath, result.getObfuscatedCode());
    fileCount++;
  } catch (err) {
    console.error(`  WARN: Failed to obfuscate ${path.relative(DESKTOP, filePath)}: ${err.message}`);
    errorCount++;
  }
}

/**
 * Recursively obfuscate all .js files in a directory.
 * Skips node_modules except @clearcompliance packages.
 */
function obfuscateDir(dir) {
  if (!fs.existsSync(dir)) return;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') {
        // Only descend into @clearcompliance inside node_modules
        const ccDir = path.join(full, '@clearcompliance');
        if (fs.existsSync(ccDir)) {
          obfuscateDir(ccDir);
        }
        continue;
      }
      // Skip .prisma — generated Prisma Client code that must stay intact
      if (entry.name === '.prisma') continue;
      obfuscateDir(full);
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
      obfuscateFile(full);
    }
  }
}

// ─── Main ────────────────────────────────────────────────────────

console.log('\n=== Obfuscating source code ===');

// 1. Main process files (backed up by clean-build.sh)
const mainFiles = ['main.js', 'preload.js'];
for (const f of mainFiles) {
  const fp = path.join(DESKTOP, f);
  if (fs.existsSync(fp)) {
    process.stdout.write(`  Obfuscating ${f}...`);
    obfuscateFile(fp);
    console.log(' done');
  }
}

// 2. lib/ directory (process manager etc.)
const libDir = path.join(DESKTOP, 'lib');
if (fs.existsSync(libDir)) {
  process.stdout.write('  Obfuscating lib/...');
  obfuscateDir(libDir);
  console.log(' done');
}

// 3. API server code (compiled JS + workspace packages, skip third-party deps)
const apiDistDir = path.join(DESKTOP, 'api-dist');
if (fs.existsSync(apiDistDir)) {
  process.stdout.write('  Obfuscating api-dist/...');
  obfuscateDir(apiDistDir);
  console.log(' done');
}

console.log(`  Obfuscated ${fileCount} files${errorCount > 0 ? ` (${errorCount} warnings)` : ''}`);
console.log('=== Obfuscation complete ===\n');
