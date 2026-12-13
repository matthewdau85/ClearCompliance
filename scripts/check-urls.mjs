#!/usr/bin/env node
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * check-urls.mjs
 *
 * URL checker for ClearCompliance APGMS link inventories.
 * - Extracts URLs in backticks from a markdown/text file
 * - Probes each URL (HEAD then GET fallback)
 * - Outputs JSON + CSV + MD summary
 *
 * Requirements:
 * - Node 18+ (built-in fetch)
 *
 * Usage:
 *   node check-urls.mjs link-inventory.md
 *
 * Optional env:
 *   TIMEOUT_MS=15000
 *   CONCURRENCY=8
 */

import fs from 'fs';
import path from 'path';
import { setTimeout as sleep } from 'timers/promises';

const INPUT = process.argv[2] || 'link-inventory.md';
const TIMEOUT_MS = parseInt(process.env.TIMEOUT_MS || '15000', 10);
const CONCURRENCY = parseInt(process.env.CONCURRENCY || '8', 10);

// Treat these as "expected blocked" if they return 401/403.
const EXPECT_BLOCKED_HOSTS = new Set([
  'identity.xero.com',
  'login.xero.com',
  'oauth.platform.intuit.com',
  'appcenter.intuit.com',
  'connect.squareup.com',
  'secure.myob.com',
  'oauth.employmenthero.com',
]);

// Exact URLs that commonly require auth / may block bots, treat 401/403 as "BLOCKED_OK".
const EXPECT_BLOCKED_URL_PREFIXES = [
  'https://identity.xero.com/',
  'https://oauth.platform.intuit.com/',
  'https://connect.squareup.com/',
  'https://secure.myob.com/',
  'https://oauth.employmenthero.com/',
];

// Skip these automatically (not meaningful to probe as public URLs)
function shouldSkip(url) {
  const u = new URL(url);

  // Local/dev
  if (u.hostname === 'localhost' || u.hostname.endsWith('.local')) return true;

  // Internal routes without scheme won't be extracted anyway, but just in case
  if (!u.protocol.startsWith('http')) return true;

  return false;
}

function extractBacktickedUrls(text) {
  // Matches `https://...` inside backticks
  const re = /`(https?:\/\/[^`\s]+)`/g;
  const urls = [];
  for (;;) {
    const m = re.exec(text);
    if (!m) break;
    urls.push(m[1]);
  }
  return urls;
}

function uniqueSorted(arr) {
  return Array.from(new Set(arr)).sort((a, b) => a.localeCompare(b));
}

function withTimeout(promise, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(new Error('Timeout')), ms);
  return {
    promise: promise(ac.signal).finally(() => clearTimeout(t)),
    abortController: ac,
  };
}

function expectedBlocked(url) {
  try {
    const u = new URL(url);
    if (EXPECT_BLOCKED_HOSTS.has(u.hostname)) return true;
    for (const p of EXPECT_BLOCKED_URL_PREFIXES) {
      if (url.startsWith(p)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function probeOnce(url, method) {
  const { promise } = withTimeout(async (signal) => {
    const res = await fetch(url, {
      method,
      redirect: 'follow',
      signal,
      headers: {
        // Some servers behave better with an explicit UA + accept
        'user-agent': 'ClearCompliance-LinkChecker/1.0',
        accept: '*/*',
      },
    });

    // We also record the final URL after redirects
    const finalUrl = res.url || url;
    return {
      ok: true,
      status: res.status,
      statusText: res.statusText || '',
      finalUrl,
      method,
    };
  }, TIMEOUT_MS);

  return await promise;
}

async function probe(url) {
  // HEAD first (fast), fallback to GET if server rejects HEAD
  try {
    const head = await probeOnce(url, 'HEAD');
    // Some servers reply 405 to HEAD; treat as retry with GET
    if (head.status === 405 || head.status === 501) {
      const get = await probeOnce(url, 'GET');
      return { ...get, headStatus: head.status };
    }
    return head;
  } catch (err) {
    // Retry with GET in case HEAD is blocked by WAF
    try {
      const get = await probeOnce(url, 'GET');
      return { ...get, headStatus: 'HEAD_FAILED' };
    } catch (err2) {
      return {
        ok: false,
        status: null,
        statusText: '',
        finalUrl: url,
        method: 'HEAD/GET',
        error: String(err2 && err2.message ? err2.message : err2),
      };
    }
  }
}

function classify(result) {
  if (!result.ok) return 'ERROR';
  const s = result.status;

  if (s >= 200 && s <= 299) return 'OK';
  if (s >= 300 && s <= 399) return 'REDIRECT';
  if (s === 401 || s === 403) return expectedBlocked(result.finalUrl) ? 'BLOCKED_OK' : 'BLOCKED';
  if (s === 404) return 'NOT_FOUND';
  if (s >= 400 && s <= 499) return 'CLIENT_ERROR';
  if (s >= 500 && s <= 599) return 'SERVER_ERROR';
  return 'OTHER';
}

function csvEscape(s) {
  const v = String(s ?? '');
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

async function run() {
  const inPath = path.resolve(process.cwd(), INPUT);
  if (!fs.existsSync(inPath)) {
    console.error(`Input file not found: ${inPath}`);
    console.error(`Create it (e.g. link-inventory.md) and paste your inventory text into it.`);
    process.exit(1);
  }

  const text = fs.readFileSync(inPath, 'utf8');
  const urls = uniqueSorted(extractBacktickedUrls(text));

  if (urls.length === 0) {
    console.error(
      'No backticked URLs found. This script extracts URLs like: `https://example.com`',
    );
    process.exit(1);
  }

  const targets = urls.filter((u) => {
    try {
      if (shouldSkip(u)) return false;
      // Must be a valid URL
      new URL(u);
      return true;
    } catch {
      return false;
    }
  });

  console.log(`Found ${urls.length} backticked URLs`);
  console.log(`Probing ${targets.length} URLs (skipping localhost/dev/etc.)`);
  console.log(`Timeout: ${TIMEOUT_MS}ms, Concurrency: ${CONCURRENCY}`);

  const results = [];
  let idx = 0;

  async function worker(workerId) {
    for (;;) {
      const myIdx = idx++;
      if (myIdx >= targets.length) return;
      const url = targets[myIdx];

      // Light jitter to reduce WAF bursts
      await sleep(Math.floor(Math.random() * 150));

      const r = await probe(url);
      const cls = classify(r);
      results.push({
        url,
        finalUrl: r.finalUrl,
        status: r.status,
        statusText: r.statusText,
        method: r.method,
        headStatus: r.headStatus ?? '',
        class: cls,
        expectedBlocked: expectedBlocked(url) ? 'yes' : 'no',
        error: r.error ?? '',
      });

      console.log(`[${workerId}] ${cls.padEnd(12)} ${r.status ?? ''} ${url}`);
    }
  }

  const workers = [];
  for (let i = 0; i < CONCURRENCY; i++) workers.push(worker(i + 1));
  await Promise.all(workers);

  // Sort results by severity then URL
  const severityRank = {
    ERROR: 0,
    NOT_FOUND: 1,
    SERVER_ERROR: 2,
    CLIENT_ERROR: 3,
    BLOCKED: 4,
    OTHER: 5,
    REDIRECT: 6,
    BLOCKED_OK: 7,
    OK: 8,
  };

  results.sort((a, b) => {
    const ra = severityRank[a.class] ?? 999;
    const rb = severityRank[b.class] ?? 999;
    if (ra !== rb) return ra - rb;
    return a.url.localeCompare(b.url);
  });

  const counts = {};
  for (const r of results) counts[r.class] = (counts[r.class] || 0) + 1;

  // Define "incorrect" as things that are genuinely wrong, not merely blocked by auth.
  const incorrect =
    (counts.NOT_FOUND || 0) +
    (counts.ERROR || 0) +
    (counts.SERVER_ERROR || 0) +
    (counts.CLIENT_ERROR || 0) +
    (counts.OTHER || 0) +
    (counts.BLOCKED || 0);

  const outJson = path.resolve(process.cwd(), 'url-report.json');
  const outCsv = path.resolve(process.cwd(), 'url-report.csv');
  const outMd = path.resolve(process.cwd(), 'url-report.md');

  fs.writeFileSync(
    outJson,
    JSON.stringify(
      { input: INPUT, generatedAt: new Date().toISOString(), counts, incorrect, results },
      null,
      2,
    ),
    'utf8',
  );

  const csvHeader = [
    'class',
    'status',
    'statusText',
    'method',
    'headStatus',
    'expectedBlocked',
    'url',
    'finalUrl',
    'error',
  ].join(',');

  const csvLines = [csvHeader];
  for (const r of results) {
    csvLines.push(
      [
        r.class,
        r.status ?? '',
        r.statusText ?? '',
        r.method ?? '',
        r.headStatus ?? '',
        r.expectedBlocked ?? '',
        r.url,
        r.finalUrl ?? '',
        r.error ?? '',
      ]
        .map(csvEscape)
        .join(','),
    );
  }
  fs.writeFileSync(outCsv, csvLines.join('\n') + '\n', 'utf8');

  const mdLines = [];
  mdLines.push(`# URL Check Report`);
  mdLines.push(``);
  mdLines.push(`Input: \`${INPUT}\``);
  mdLines.push(`Generated: \`${new Date().toISOString()}\``);
  mdLines.push(``);
  mdLines.push(`## Counts`);
  mdLines.push(``);
  for (const k of Object.keys(counts).sort(
    (a, b) => (severityRank[a] ?? 999) - (severityRank[b] ?? 999),
  )) {
    mdLines.push(`- **${k}**: ${counts[k]}`);
  }
  mdLines.push(``);
  mdLines.push(`## Incorrect count`);
  mdLines.push(``);
  mdLines.push(`**${incorrect}**`);
  mdLines.push(``);
  mdLines.push(
    `(Incorrect = NOT_FOUND + ERROR + SERVER_ERROR + CLIENT_ERROR + OTHER + BLOCKED (unexpected 401/403).)`,
  );
  mdLines.push(``);
  mdLines.push(`## Top failures`);
  mdLines.push(``);
  const topFailures = results
    .filter((r) =>
      ['ERROR', 'NOT_FOUND', 'SERVER_ERROR', 'CLIENT_ERROR', 'OTHER', 'BLOCKED'].includes(r.class),
    )
    .slice(0, 50);
  if (topFailures.length === 0) {
    mdLines.push(`No failures detected.`);
  } else {
    for (const r of topFailures) {
      const st = r.status === null ? '' : ` (${r.status})`;
      const extra = r.error
        ? ` — ${r.error}`
        : r.finalUrl && r.finalUrl !== r.url
          ? ` — final: ${r.finalUrl}`
          : '';
      mdLines.push(`- **${r.class}**${st}: \`${r.url}\`${extra}`);
    }
  }
  mdLines.push(``);
  mdLines.push(`## Notes`);
  mdLines.push(
    `- OAuth/token endpoints often return 401/403 to unauthenticated probes; those are classified as **BLOCKED_OK** when expected.`,
  );
  mdLines.push(`- Some sites disallow HEAD; script falls back to GET automatically.`);
  mdLines.push(``);

  fs.writeFileSync(outMd, mdLines.join('\n') + '\n', 'utf8');

  console.log('');
  console.log('Outputs written:');
  console.log(`- ${outJson}`);
  console.log(`- ${outCsv}`);
  console.log(`- ${outMd}`);
  console.log('');
  console.log(`Incorrect count = ${incorrect}`);
}

run().catch((e) => {
  console.error('Fatal:', e && e.stack ? e.stack : String(e));
  process.exit(1);
});
