#!/usr/bin/env tsx
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Health Check Script
 *
 * Verifies that all services are running and healthy.
 *
 * Usage: pnpm exec tsx scripts/health-check.ts
 */

interface HealthResult {
  service: string;
  status: 'ok' | 'error';
  message?: string;
  latencyMs?: number;
}

async function checkApi(baseUrl: string): Promise<HealthResult> {
  const start = Date.now();
  try {
    const response = await fetch(`${baseUrl}/health`);
    const latencyMs = Date.now() - start;

    if (response.ok) {
      return { service: 'API Gateway', status: 'ok', latencyMs };
    }
    return {
      service: 'API Gateway',
      status: 'error',
      message: `HTTP ${response.status}`,
      latencyMs,
    };
  } catch (error) {
    return {
      service: 'API Gateway',
      status: 'error',
      message: (error as Error).message,
    };
  }
}

async function checkDatabase(): Promise<HealthResult> {
  const start = Date.now();
  try {
    // Import Prisma dynamically
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();

    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - start;

    await prisma.$disconnect();
    return { service: 'Database', status: 'ok', latencyMs };
  } catch (error) {
    return {
      service: 'Database',
      status: 'error',
      message: (error as Error).message,
    };
  }
}

async function checkWebapp(baseUrl: string): Promise<HealthResult> {
  const start = Date.now();
  try {
    const response = await fetch(baseUrl);
    const latencyMs = Date.now() - start;

    if (response.ok) {
      return { service: 'Webapp', status: 'ok', latencyMs };
    }
    return {
      service: 'Webapp',
      status: 'error',
      message: `HTTP ${response.status}`,
      latencyMs,
    };
  } catch (error) {
    return {
      service: 'Webapp',
      status: 'error',
      message: (error as Error).message,
    };
  }
}

async function main() {
  console.log('ClearCompliance Health Check\n');
  console.log('='.repeat(50));

  const apiUrl = process.env.API_URL || 'http://localhost:3000';
  const webappUrl = process.env.WEBAPP_URL || 'http://localhost:5173';

  const results: HealthResult[] = [];

  // Check database
  console.log('\nChecking Database...');
  const dbResult = await checkDatabase();
  results.push(dbResult);
  printResult(dbResult);

  // Check API
  console.log('\nChecking API Gateway...');
  const apiResult = await checkApi(apiUrl);
  results.push(apiResult);
  printResult(apiResult);

  // Check Webapp (optional, may not be running in dev)
  console.log('\nChecking Webapp...');
  const webappResult = await checkWebapp(webappUrl);
  results.push(webappResult);
  printResult(webappResult);

  // Summary
  console.log('\n' + '='.repeat(50));
  const healthy = results.filter((r) => r.status === 'ok').length;
  const total = results.length;

  console.log(`\nHealth Check Complete: ${healthy}/${total} services healthy`);

  if (healthy < total) {
    console.log('\nUnhealthy services:');
    results
      .filter((r) => r.status === 'error')
      .forEach((r) => console.log(`  - ${r.service}: ${r.message}`));
    process.exit(1);
  }

  process.exit(0);
}

function printResult(result: HealthResult) {
  const status = result.status === 'ok' ? '✓' : '✗';
  const latency = result.latencyMs ? ` (${result.latencyMs}ms)` : '';
  const message = result.message ? `: ${result.message}` : '';
  console.log(`  ${status} ${result.service}${latency}${message}`);
}

main().catch((error) => {
  console.error('Health check failed:', error);
  process.exit(1);
});
