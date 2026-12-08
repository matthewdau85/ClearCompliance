// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Guard test — the first-party Anthropic (US) AI path must stay deleted.
 *
 * Fails CI while:
 *  - `apps/api-gateway/src/services/aiService.ts` still exists, or
 *  - any live code, config, script, or updated doc in the scanned trees
 *    references the first-party Anthropic endpoint or its API key, or
 *  - any live code still imports the deleted `aiService` module.
 *
 * Scanned trees (live code/config/docs only):
 *  - `apps/api-gateway/src`, `apps/webapp/src/api`,
 *    `apps/webapp/src/components/ai`, `apps/webapp/src/pages/ai`
 *  - `scripts`, `.env.example`
 *  - `docs/ai`, `docs/compliance/sub-processor-list.md`,
 *    `docs/compliance/AU_HOSTING_DESIGN_DECISION.md`
 *
 * Deliberately NOT scanned here (tracked as follow-up in the item-4 PR body):
 *  - `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` — DSA-001 re-issue
 *    still open; it still names the retired key in one mitigation row.
 *  - Historical `docs/assessments/` and `docs/legal/` — frozen records of
 *    the old US path, not live code or config.
 *  - `docs/governance/privacy-policy.md` — PP-001 still needs its own
 *    update (APP 8 wording + the ADM disclosure due 10 Dec 2026).
 *
 * The only file allowed to contain the forbidden strings is this test
 * itself (it has to name what it forbids).
 */

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// apps/api-gateway/src/services/ai/ -> repo root (5 levels up).
const REPO_ROOT =
  process.env.CC_REPO_ROOT ?? path.resolve(HERE, '..', '..', '..', '..', '..');

const FORBIDDEN = ['api.anthropic.com', 'ANTHROPIC_API_KEY'];

const SCAN_ROOTS = [
  'apps/api-gateway/src',
  'apps/webapp/src/api',
  'apps/webapp/src/components/ai',
  'apps/webapp/src/pages/ai',
  'scripts',
  '.env.example',
  'docs/ai',
  'docs/compliance/sub-processor-list.md',
  'docs/compliance/AU_HOSTING_DESIGN_DECISION.md',
];

function collectFiles(root: string, out: string[] = []): string[] {
  if (!existsSync(root)) return out;
  const stat = statSync(root);
  if (stat.isFile()) {
    out.push(root);
    return out;
  }
  for (const entry of readdirSync(root)) {
    collectFiles(path.join(root, entry), out);
  }
  return out;
}

function scanTree(): Array<{ file: string; needle: string }> {
  const hits: Array<{ file: string; needle: string }> = [];
  const thisFile = fileURLToPath(import.meta.url);
  for (const rel of SCAN_ROOTS) {
    for (const file of collectFiles(path.join(REPO_ROOT, rel))) {
      if (path.resolve(file) === path.resolve(thisFile)) continue;
      const text = readFileSync(file, 'utf8');
      for (const needle of FORBIDDEN) {
        if (text.includes(needle)) hits.push({ file: path.relative(REPO_ROOT, file), needle });
      }
    }
  }
  return hits;
}

describe('no direct Anthropic path', () => {
  it('should have deleted apps/api-gateway/src/services/aiService.ts', () => {
    expect(existsSync(path.join(REPO_ROOT, 'apps/api-gateway/src/services/aiService.ts'))).toBe(
      false,
    );
  });

  it('should not reference the first-party Anthropic endpoint or key in live code/config/docs', () => {
    const hits = scanTree();
    expect(hits).toEqual([]);
  });

  it('should not import the deleted aiService module from live code', () => {
    const offenders: string[] = [];
    const thisFile = fileURLToPath(import.meta.url);
    for (const file of collectFiles(path.join(REPO_ROOT, 'apps/api-gateway/src'))) {
      if (path.resolve(file) === path.resolve(thisFile)) continue;
      if (!file.endsWith('.ts')) continue;
      const text = readFileSync(file, 'utf8');
      // bedrockAiService.js is the replacement, not the deleted module.
      const importsOld = /from\s+['"][^'"]*(?<!bedrock)aiService\.js['"]/.test(text);
      if (importsOld) offenders.push(path.relative(REPO_ROOT, file));
    }
    expect(offenders).toEqual([]);
  });
});
