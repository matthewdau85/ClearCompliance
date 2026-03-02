#!/usr/bin/env node
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.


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
 *   4. Copies webapp-dist into desktop-app for packaging
 *   5. Copies the Prisma schema + migrations for runtime migrate deploy
 *   6. Copies compiled API server into api-dist
 *   7. Installs all production dependencies (including @prisma/client with
 *      Windows query engine) in api-dist/node_modules
 *   8. Copies workspace packages into api-dist/node_modules (after npm install)
 *   9. Verifies all packaged artifacts exist
 *
 * Architecture: The API server is shipped as compiled JS (NOT bundled).
 * Bundling Node.js backends with esbuild breaks dynamic require() used by
 * fastify, pino, and other ecosystem packages. Instead we ship the tsc
 * output + node_modules, launched via ELECTRON_RUN_AS_NODE=1.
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
// 2. Build API gateway (tsc -> apps/api-gateway/dist/)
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
    VITE_BASE_PATH: './',
  },
});

// Verify the build used the correct API URL
const builtJs = fs.readdirSync(path.join(ROOT, 'apps', 'webapp', 'dist', 'assets'))
  .find((f) => f.startsWith('index-') && f.endsWith('.js'));
if (builtJs) {
  const content = fs.readFileSync(
    path.join(ROOT, 'apps', 'webapp', 'dist', 'assets', builtJs),
    'utf8',
  );
  if (content.includes('localhost:3000')) {
    throw new Error(
      'Webapp build contains localhost:3000 — VITE_API_URL override did not take effect.\n' +
      'Check that apps/webapp/.env does not override VITE_API_URL with the dev value.',
    );
  }
  if (!content.includes('localhost:3210')) {
    console.warn('  WARNING: localhost:3210 not found in built JS — API URL may be wrong');
  } else {
    console.log('  Verified: webapp build targets localhost:3210');
  }
}

// ---------------------------------------------------------------------------
// 4. Copy webapp-dist into desktop-app
// ---------------------------------------------------------------------------
console.log('\n=== Step 4: Copy webapp build ===');

copyDir(
  path.join(ROOT, 'apps', 'webapp', 'dist'),
  path.join(DESKTOP, 'webapp-dist'),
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

fs.cpSync(
  path.join(ROOT, 'infra', 'prisma', 'schema.prisma'),
  path.join(prismaDestDir, 'schema.prisma'),
);

copyDir(
  path.join(ROOT, 'infra', 'prisma', 'migrations'),
  path.join(prismaDestDir, 'migrations'),
);

// ---------------------------------------------------------------------------
// 6. Copy compiled API server
//
// Instead of bundling (which breaks dynamic require in fastify/pino),
// we ship the tsc-compiled JS output. Workspace packages are copied
// AFTER npm install (Step 8) to avoid npm pruning them as extraneous.
// ---------------------------------------------------------------------------
const workspacePackages = ['shared', 'plugins', 'connectors'];

console.log('\n=== Step 6: Copy compiled API server ===');

const apiDistDir = path.join(DESKTOP, 'api-dist');
if (fs.existsSync(apiDistDir)) {
  fs.rmSync(apiDistDir, { recursive: true });
}
fs.mkdirSync(apiDistDir, { recursive: true });

// Copy compiled API gateway output (server.js + routes/ + services/ + etc.)
// Only copy .js and .mjs files — skip .d.ts, .d.ts.map, .js.map to prevent
// source maps from leaking into distributed builds (trade secret protection).
const apiCompiledDir = path.join(ROOT, 'apps', 'api-gateway', 'dist');
let apiJsCount = 0;
function copyApiDir(srcDir, destDir) {
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyApiDir(src, dest);
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
      fs.cpSync(src, dest);
      apiJsCount++;
    }
    // Skip .d.ts, .d.ts.map, .js.map — no source maps in distributed builds
  }
}
copyApiDir(apiCompiledDir, apiDistDir);
console.log(`  Copied compiled API server (${apiJsCount} JS files, source maps excluded)`);

// ---------------------------------------------------------------------------
// 7. Install production dependencies
//
// Merge all production deps from api-gateway + workspace packages into a
// single package.json. Run npm install to get a flat node_modules tree.
// Also install @prisma/client + prisma CLI and generate the Windows engine.
// ---------------------------------------------------------------------------
console.log('\n=== Step 7: Install production dependencies ===');

// Read all production dependencies
const apiGatewayPkg = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'apps', 'api-gateway', 'package.json'), 'utf8'),
);

const allDeps = {};

// API gateway dependencies (skip workspace: references)
for (const [name, version] of Object.entries(apiGatewayPkg.dependencies || {})) {
  if (!version.startsWith('workspace:')) {
    allDeps[name] = version;
  }
}

// Workspace package dependencies (e.g., shared depends on zod)
for (const pkg of workspacePackages) {
  const pkgJson = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'packages', pkg, 'package.json'), 'utf8'),
  );
  for (const [name, version] of Object.entries(pkgJson.dependencies || {})) {
    if (!version.startsWith('workspace:') && !allDeps[name]) {
      allDeps[name] = version;
    }
  }
}

// Ensure prisma CLI is included (same version as @prisma/client)
if (!allDeps.prisma) {
  allDeps.prisma = allDeps['@prisma/client'] || '5.22.0';
}

// Write api-dist/package.json. Must be ESM ("type": "module") to match
// the compiled API output which uses import/export syntax.
fs.writeFileSync(
  path.join(apiDistDir, 'package.json'),
  JSON.stringify(
    {
      name: 'apgms-api-dist',
      private: true,
      version: '0.0.0',
      type: 'module',
      dependencies: allDeps,
    },
    null,
    2,
  ),
);

console.log(`  Dependencies: ${Object.keys(allDeps).length} packages`);
console.log(`  ${Object.entries(allDeps).map(([n, v]) => `${n}@${v}`).join(', ')}`);

run('npm install', { cwd: apiDistDir });

// Generate Prisma Client with Windows query engine.
// Place schema inside api-dist so node_modules resolution finds the local copy.
const apiSchemaDir = path.join(apiDistDir, 'prisma');
fs.mkdirSync(apiSchemaDir, { recursive: true });
fs.cpSync(
  path.join(prismaDestDir, 'schema.prisma'),
  path.join(apiSchemaDir, 'schema.prisma'),
);
run(
  'npx prisma generate --schema prisma/schema.prisma',
  { cwd: apiDistDir },
);
fs.rmSync(apiSchemaDir, { recursive: true });

// Verify Prisma Client generated
const generatedClient = path.join(apiDistDir, 'node_modules', '.prisma', 'client', 'index.js');
if (!fs.existsSync(generatedClient)) {
  throw new Error(`Prisma Client was not generated at: ${generatedClient}`);
}

// Remove non-Windows query engines to save space
const prismaClientDir = path.join(apiDistDir, 'node_modules', '.prisma', 'client');
const engineEntries = fs.readdirSync(prismaClientDir);
for (const entry of engineEntries) {
  if (entry.startsWith('libquery_engine-')) {
    fs.rmSync(path.join(prismaClientDir, entry), { force: true });
    console.log(`  Removed non-Windows engine: ${entry}`);
  }
  if (
    (entry.startsWith('query-engine-') || entry.startsWith('query_engine-')) &&
    !entry.includes('windows')
  ) {
    fs.rmSync(path.join(prismaClientDir, entry), { force: true });
    console.log(`  Removed non-Windows engine: ${entry}`);
  }
}

// Verify Windows query engine survived
const remainingFiles = fs.readdirSync(prismaClientDir);
const windowsEngine = remainingFiles.find(
  (f) => (f.startsWith('query_engine-') || f.startsWith('query-engine-')) && f.includes('windows'),
);
if (!windowsEngine) {
  console.error('');
  console.error('  FATAL: Windows query engine NOT found after cleanup!');
  console.error('  Files in .prisma/client/:');
  remainingFiles.forEach((f) => console.error(`    ${f}`));
  throw new Error(
    'Windows query engine binary missing from generated Prisma Client.\n' +
    'Ensure schema.prisma includes "windows" in binaryTargets.',
  );
}
console.log(`  Windows query engine: ${windowsEngine}`);

// Also clean non-Windows engines from @prisma/engines and prisma CLI dirs.
// These are installed by npm as transitive deps and contain Linux/macOS binaries.
const extraEngineDirs = [
  path.join(apiDistDir, 'node_modules', '@prisma', 'engines'),
  path.join(apiDistDir, 'node_modules', 'prisma'),
];
for (const dir of extraEngineDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const entry of fs.readdirSync(dir)) {
    if (entry.startsWith('libquery_engine-') || entry.startsWith('libquery-engine-')) {
      fs.rmSync(path.join(dir, entry), { force: true });
      console.log(`  Removed non-Windows engine: ${path.basename(dir)}/${entry}`);
    }
    if (
      (entry.startsWith('query-engine-') || entry.startsWith('query_engine-')) &&
      !entry.includes('windows')
    ) {
      fs.rmSync(path.join(dir, entry), { force: true });
      console.log(`  Removed non-Windows engine: ${path.basename(dir)}/${entry}`);
    }
  }
}

// ---------------------------------------------------------------------------
// 8. Copy workspace packages into api-dist/node_modules
//
// Must happen AFTER npm install (Step 7) — npm prunes manually-placed
// packages that aren't in package.json dependencies.
// ---------------------------------------------------------------------------
console.log('\n=== Step 8: Copy workspace packages ===');
for (const pkg of workspacePackages) {
  const pkgSrc = path.join(ROOT, 'packages', pkg);
  const pkgDest = path.join(apiDistDir, 'node_modules', '@clearcompliance', pkg);
  fs.mkdirSync(pkgDest, { recursive: true });

  // Copy compiled JS output
  const distSrc = path.join(pkgSrc, 'dist');
  if (fs.existsSync(distSrc)) {
    fs.cpSync(distSrc, path.join(pkgDest, 'dist'), { recursive: true });
  }

  // Write a package.json that points to compiled output (not .ts source)
  const origPkg = JSON.parse(fs.readFileSync(path.join(pkgSrc, 'package.json'), 'utf8'));
  const runtimePkg = {
    name: origPkg.name,
    version: origPkg.version,
    type: origPkg.type,
    main: './dist/index.js',
    exports: { '.': './dist/index.js' },
  };
  fs.writeFileSync(
    path.join(pkgDest, 'package.json'),
    JSON.stringify(runtimePkg, null, 2),
  );

  console.log(`  Copied @clearcompliance/${pkg} (compiled dist + runtime package.json)`);
}

// ---------------------------------------------------------------------------
// 9. Final verification
// ---------------------------------------------------------------------------
console.log('\n=== Step 9: Verify packaged artifacts ===');

const verifyPaths = [
  [path.join(apiDistDir, 'server.js'), 'API server entry'],
  [path.join(apiDistDir, 'node_modules', '.prisma', 'client', 'index.js'), 'Prisma Client'],
  [path.join(apiDistDir, 'node_modules', '@prisma', 'client', 'index.js'), '@prisma/client'],
  [path.join(apiDistDir, 'node_modules', '@clearcompliance', 'shared', 'dist', 'index.js'), '@clearcompliance/shared'],
  [path.join(apiDistDir, 'node_modules', '@clearcompliance', 'plugins', 'dist', 'index.js'), '@clearcompliance/plugins'],
  [path.join(apiDistDir, 'node_modules', '@clearcompliance', 'connectors', 'dist', 'index.js'), '@clearcompliance/connectors'],
  [path.join(apiDistDir, 'node_modules', 'fastify', 'fastify.js'), 'fastify'],
  [path.join(prismaDestDir, 'schema.prisma'), 'Prisma schema'],
  [path.join(prismaDestDir, 'migrations'), 'Prisma migrations dir'],
  [path.join(DESKTOP, 'webapp-dist', 'index.html'), 'Webapp index.html'],
];

// Windows query engine
const clientDir = path.join(apiDistDir, 'node_modules', '.prisma', 'client');
const engineFiles = fs.readdirSync(clientDir).filter(
  (f) => (f.startsWith('query_engine-') || f.startsWith('query-engine-')) && f.includes('windows'),
);
if (engineFiles.length > 0) {
  verifyPaths.push([path.join(clientDir, engineFiles[0]), 'Windows query engine']);
} else {
  throw new Error('Windows query engine binary NOT found in .prisma/client/');
}

let allOk = true;
for (const [p, label] of verifyPaths) {
  const exists = fs.existsSync(p);
  const icon = exists ? '\u2713' : '\u2717';
  console.log(`  ${icon} ${label}: ${path.relative(DESKTOP, p)}`);
  if (!exists) allOk = false;
}

if (!allOk) {
  throw new Error('Build verification FAILED -- some artifacts are missing. See above.');
}

// Print api-dist size
let totalSize = 0;
function dirSize(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) dirSize(full);
    else totalSize += fs.statSync(full).size;
  }
}
dirSize(apiDistDir);
console.log(`  API dist total size: ${(totalSize / 1024 / 1024).toFixed(1)} MB`);
console.log('  All artifacts verified');

console.log('\n=== Build complete ===');
console.log('Run "npm run package" to create distributable packages.');
console.log('Run "npm start" to launch in development mode.');
