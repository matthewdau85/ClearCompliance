#!/usr/bin/env node
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.


/**
 * Mobile App Build Script
 *
 * Builds the webapp for mobile deployment and syncs to Capacitor.
 *
 * Steps:
 * 1. Build shared package (TypeScript)
 * 2. Build webapp with mobile-specific environment
 * 3. Copy webapp dist → mobile-app/www/
 * 4. Sync Capacitor platforms
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const MOBILE_DIR = path.resolve(__dirname, '..');
const WEBAPP_DIST = path.join(ROOT, 'apps', 'webapp', 'dist');
const WWW_DIR = path.join(MOBILE_DIR, 'www');

function run(cmd, opts = {}) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: ROOT, ...opts });
}

function copyDir(src, dest) {
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true });
  }
  fs.cpSync(src, dest, { recursive: true });
}

console.log('\n=== Step 1: Build shared package ===\n');
run('pnpm --filter shared build');

console.log('\n=== Step 2: Build webapp for mobile ===\n');

// Mobile-specific environment
const env = {
  ...process.env,
  VITE_BASE_PATH: './',
  // Use VITE_API_URL from .env.mobile or default to production
  VITE_API_URL: process.env.VITE_API_URL || 'https://api.clearcompliance.com.au',
  VITE_DEMO_MODE: process.env.VITE_DEMO_MODE || 'false',
};

run('pnpm --filter webapp build', { env });

// Verify webapp build output
const indexHtml = path.join(WEBAPP_DIST, 'index.html');
if (!fs.existsSync(indexHtml)) {
  console.error('ERROR: Webapp build failed — no index.html found');
  process.exit(1);
}

console.log('\n=== Step 3: Copy webapp build to www/ ===\n');
copyDir(WEBAPP_DIST, WWW_DIR);
console.log(`  Copied ${WEBAPP_DIST} → ${WWW_DIR}`);

// Verify critical files
const checks = ['index.html', 'assets'];
for (const check of checks) {
  const p = path.join(WWW_DIR, check);
  if (!fs.existsSync(p)) {
    console.error(`  ERROR: Missing ${check} in www/`);
    process.exit(1);
  }
  console.log(`  ✓ ${check}`);
}

console.log('\n=== Step 4: Sync Capacitor platforms ===\n');
try {
  run('npx cap sync', { cwd: MOBILE_DIR });
} catch (e) {
  console.log('  Note: cap sync requires iOS/Android platforms to be added first.');
  console.log('  Run: cd mobile-app && npx cap add ios && npx cap add android');
}

console.log('\n=== Build complete ===');
console.log('To open in IDE:');
console.log('  iOS:     cd mobile-app && npx cap open ios');
console.log('  Android: cd mobile-app && npx cap open android');
console.log('');
console.log('To build APK (Android):');
console.log('  cd mobile-app/android && ./gradlew assembleRelease');
