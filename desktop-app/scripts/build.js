#!/usr/bin/env node

/**
 * ClearCompliance Desktop — Build Script
 *
 * Usage:
 *   cd desktop-app && npm run build
 *
 * What it does:
 *   1. Builds the shared package (tsc)
 *   2. Builds the API gateway (tsc)
 *   3. Builds the webapp (vite build) with VITE_API_URL pointing to the embedded API
 *   4. Copies build artefacts into desktop-app for packaging
 *   5. Copies the Prisma schema + migrations for runtime migrate deploy
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const DESKTOP = path.resolve(__dirname, '..');

function run(cmd, opts = {}) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: ROOT, ...opts });
}

function copyDir(src, dest) {
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true });
  }
  fs.cpSync(src, dest, { recursive: true });
  console.log(`  Copied ${path.relative(ROOT, src)} -> ${path.relative(ROOT, dest)}`);
}

// ---------------------------------------------------------------------------
// 1. Build shared package
// ---------------------------------------------------------------------------
console.log('\n=== Step 1: Build shared package ===');
run('pnpm --filter shared build');

// ---------------------------------------------------------------------------
// 2. Build API gateway
// ---------------------------------------------------------------------------
console.log('\n=== Step 2: Build API gateway ===');
run('pnpm --filter api-gateway build');

// ---------------------------------------------------------------------------
// 3. Build webapp with embedded API URL
// ---------------------------------------------------------------------------
console.log('\n=== Step 3: Build webapp ===');
run('pnpm --filter webapp build', {
  env: {
    ...process.env,
    VITE_API_URL: 'http://localhost:3210',
    VITE_DEMO_MODE: 'true',
  },
});

// ---------------------------------------------------------------------------
// 4. Copy artefacts into desktop-app
// ---------------------------------------------------------------------------
console.log('\n=== Step 4: Copy build artefacts ===');

// Webapp dist
copyDir(
  path.join(ROOT, 'apps', 'webapp', 'dist'),
  path.join(DESKTOP, 'webapp-dist'),
);

// API dist (compiled JS)
copyDir(
  path.join(ROOT, 'apps', 'api-gateway', 'dist'),
  path.join(DESKTOP, 'api-dist', 'dist'),
);

// Copy API package.json for dependency resolution
fs.cpSync(
  path.join(ROOT, 'apps', 'api-gateway', 'package.json'),
  path.join(DESKTOP, 'api-dist', 'package.json'),
);

// ---------------------------------------------------------------------------
// 5. Copy Prisma schema + migrations
// ---------------------------------------------------------------------------
console.log('\n=== Step 5: Copy Prisma files ===');

const prismaDestDir = path.join(DESKTOP, 'prisma');
if (fs.existsSync(prismaDestDir)) {
  fs.rmSync(prismaDestDir, { recursive: true });
}
fs.mkdirSync(prismaDestDir, { recursive: true });

// Copy schema
fs.cpSync(
  path.join(ROOT, 'infra', 'prisma', 'schema.prisma'),
  path.join(prismaDestDir, 'schema.prisma'),
);

// Copy migrations directory
copyDir(
  path.join(ROOT, 'infra', 'prisma', 'migrations'),
  path.join(prismaDestDir, 'migrations'),
);

// ---------------------------------------------------------------------------
// 6. Obfuscate API JavaScript (makes source unreadable)
// ---------------------------------------------------------------------------
console.log('\n=== Step 6: Obfuscate API source ===');

try {
  const JavaScriptObfuscator = require('javascript-obfuscator');
  const apiDistDir = path.join(DESKTOP, 'api-dist', 'dist');

  function obfuscateDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    let count = 0;
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        count += obfuscateDir(fullPath);
      } else if (entry.name.endsWith('.js')) {
        const code = fs.readFileSync(fullPath, 'utf8');
        const result = JavaScriptObfuscator.obfuscate(code, {
          compact: true,
          controlFlowFlattening: false,
          deadCodeInjection: false,
          stringArray: true,
          stringArrayThreshold: 0.75,
          stringArrayEncoding: ['base64'],
          renameGlobals: false,
          selfDefending: false,
          identifierNamesGenerator: 'hexadecimal',
        });
        fs.writeFileSync(fullPath, result.getObfuscatedCode());
        count++;
      }
    }
    return count;
  }

  const obfuscated = obfuscateDir(apiDistDir);
  console.log(`  Obfuscated ${obfuscated} JavaScript files`);
} catch (err) {
  console.warn('  Warning: javascript-obfuscator not available, skipping. Run: npm install');
}

console.log('\n=== Build complete ===');
console.log('Run "npm run package" to create distributable packages.');
console.log('Run "npm start" to launch in development mode.');
