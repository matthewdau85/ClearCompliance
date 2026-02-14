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
 *   4. Copies webapp-dist into desktop-app for packaging
 *   5. Copies the Prisma schema + migrations for runtime migrate deploy
 *   6. Bundles the API server into a single file via esbuild (all deps inlined
 *      except @prisma/client which has native binaries)
 *   7. Installs @prisma/client in api-dist with the Windows query engine
 *   8. Obfuscates the bundled API server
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
// 2. Build API gateway (tsc → apps/api-gateway/dist/)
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
// 6. Bundle API server with esbuild
//
// All dependencies are inlined EXCEPT @prisma/client (native query engine
// binary can't be bundled). Workspace packages (@clearcompliance/shared,
// plugins, connectors) export .ts files — esbuild handles them natively.
// ---------------------------------------------------------------------------
console.log('\n=== Step 6: Bundle API server with esbuild ===');

const apiDistDir = path.join(DESKTOP, 'api-dist');
if (fs.existsSync(apiDistDir)) {
  fs.rmSync(apiDistDir, { recursive: true });
}
fs.mkdirSync(apiDistDir, { recursive: true });

const entryPoint = path.join(ROOT, 'apps', 'api-gateway', 'dist', 'server.js');
const outfile = path.join(apiDistDir, 'server.bundle.mjs');

const esbuild = require('esbuild');
esbuild.buildSync({
  entryPoints: [entryPoint],
  bundle: true,
  outfile,
  format: 'esm',
  platform: 'node',
  target: 'node18',
  // @prisma/client has native binaries — keep external, resolve from api-dist/node_modules/
  external: ['@prisma/client'],
  logLevel: 'warning',
});

const bundleSize = (fs.statSync(outfile).size / 1024).toFixed(0);
console.log(`  Bundled API server → api-dist/server.bundle.mjs (${bundleSize} KB)`);

// ---------------------------------------------------------------------------
// 7. Install @prisma/client in api-dist with Windows query engine
//
// Create a minimal package.json, install @prisma/client, then run
// prisma generate to download the Windows query engine binary.
// The schema has binaryTargets = ["native", "linux-musl-openssl-3.0.x", "windows"]
// so prisma generate downloads engines for all three targets.
// ---------------------------------------------------------------------------
console.log('\n=== Step 7: Install Prisma Client for desktop ===');

// Minimal package.json for api-dist with both prisma CLI and @prisma/client.
// Both at the same version prevents prisma generate's auto-install behavior.
fs.writeFileSync(
  path.join(apiDistDir, 'package.json'),
  JSON.stringify(
    {
      name: 'apgms-api-dist',
      private: true,
      version: '0.0.0',
      dependencies: {
        '@prisma/client': '5.22.0',
        'prisma': '5.22.0',
      },
    },
    null,
    2,
  ),
);

run('npm install', { cwd: apiDistDir });

// Generate Prisma client. The prisma CLI resolves @prisma/client relative
// to the schema file, NOT the CWD. To ensure it finds api-dist's local copy
// (not the monorepo-root pnpm symlink), put the schema INSIDE api-dist so
// node_modules resolution walks through api-dist/node_modules/ first.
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
// Clean up the temp schema copy (the real copy is in desktop-app/prisma/)
fs.rmSync(apiSchemaDir, { recursive: true });

// Verify the generated client exists
const generatedClient = path.join(apiDistDir, 'node_modules', '.prisma', 'client', 'index.js');
if (!fs.existsSync(generatedClient)) {
  throw new Error(`Prisma Client was not generated at: ${generatedClient}`);
}

// Remove non-Windows query engines to save space in the package.
// Prisma 5.x engine naming: query_engine-<target>.dll.node (Windows),
// libquery_engine-<target>.so.node (Linux), libquery_engine-<target>.dylib.node (macOS).
const prismaClientDir = path.join(apiDistDir, 'node_modules', '.prisma', 'client');
const entries = fs.readdirSync(prismaClientDir);
for (const entry of entries) {
  // Remove Linux engines (lib prefix)
  if (entry.startsWith('libquery_engine-')) {
    fs.rmSync(path.join(prismaClientDir, entry), { force: true });
    console.log(`  Removed non-Windows engine: ${entry}`);
  }
  // Remove non-Windows query-engine or query_engine variants (hyphen and underscore)
  if (
    (entry.startsWith('query-engine-') || entry.startsWith('query_engine-')) &&
    !entry.includes('windows')
  ) {
    fs.rmSync(path.join(prismaClientDir, entry), { force: true });
    console.log(`  Removed non-Windows engine: ${entry}`);
  }
}

// Verify the Windows query engine binary survived the cleanup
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
console.log('  Prisma Client installed with Windows query engine');

// ---------------------------------------------------------------------------
// 8. Obfuscate the bundled API server
// ---------------------------------------------------------------------------
console.log('\n=== Step 8: Obfuscate API bundle ===');

try {
  const JavaScriptObfuscator = require('javascript-obfuscator');
  const code = fs.readFileSync(outfile, 'utf8');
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
  fs.writeFileSync(outfile, result.getObfuscatedCode());

  const obfSize = (fs.statSync(outfile).size / 1024).toFixed(0);
  console.log(`  Obfuscated server.bundle.mjs (${obfSize} KB)`);
} catch (err) {
  console.warn('  Warning: javascript-obfuscator not available, skipping. Run: npm install');
}

// ---------------------------------------------------------------------------
// 9. Final verification — ensure all packaged artifacts exist
// ---------------------------------------------------------------------------
console.log('\n=== Step 9: Verify packaged artifacts ===');

const verifyPaths = [
  [path.join(apiDistDir, 'server.bundle.mjs'), 'API bundle'],
  [path.join(apiDistDir, 'node_modules', '.prisma', 'client', 'index.js'), 'Prisma Client'],
  [path.join(apiDistDir, 'node_modules', '@prisma', 'client', 'index.js'), '@prisma/client'],
  [path.join(prismaDestDir, 'schema.prisma'), 'Prisma schema'],
  [path.join(prismaDestDir, 'migrations'), 'Prisma migrations dir'],
  [path.join(DESKTOP, 'webapp-dist', 'index.html'), 'Webapp index.html'],
];

// Find Windows query engine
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
  const icon = exists ? '✓' : '✗';
  console.log(`  ${icon} ${label}: ${path.relative(DESKTOP, p)}`);
  if (!exists) allOk = false;
}

if (!allOk) {
  throw new Error('Build verification FAILED — some artifacts are missing. See above.');
}

console.log('  All artifacts verified');

console.log('\n=== Build complete ===');
console.log('Run "npm run package" to create distributable packages.');
console.log('Run "npm start" to launch in development mode.');
