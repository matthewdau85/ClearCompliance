#!/usr/bin/env node
// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Evidence Pack Verification CLI (Phase G)
 *
 * Usage: pnpm evidence:verify <zipPath>
 *
 * Outputs:
 * - JSON result to stdout (machine-readable)
 * - Human summary to stderr
 * - Exit code 0 = valid, 1 = invalid, 2 = error
 */

import { readFile, stat } from 'fs/promises';
import { join } from 'path';
import { mkdtemp, rm, readdir } from 'fs/promises';
import { tmpdir } from 'os';
import {
  verifyEvidencePack,
  formatVerificationSummary,
  type EvidencePackContents,
} from './verifier.js';
import type {
  EvidenceManifest,
  EvidencePeriod,
  EvidenceLedgerSnapshot,
  EvidenceAuditChain,
  EvidenceRunMetadata,
} from './types.js';

// For ZIP extraction we'll use a simple approach
// In production, consider using 'adm-zip' or 'jszip'
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function extractZip(zipPath: string, destDir: string): Promise<void> {
  // Use system unzip command (available on most systems)
  try {
    await execAsync(`unzip -o "${zipPath}" -d "${destDir}"`);
  } catch (error) {
    // Fallback: try with 7z if available
    try {
      await execAsync(`7z x "${zipPath}" -o"${destDir}" -y`);
    } catch {
      throw new Error(
        `Failed to extract ZIP. Ensure 'unzip' or '7z' is installed. Original error: ${error}`,
      );
    }
  }
}

async function loadEvidencePack(zipPath: string): Promise<EvidencePackContents> {
  // Check file exists
  const stats = await stat(zipPath);
  if (!stats.isFile()) {
    throw new Error(`Not a file: ${zipPath}`);
  }

  // Create temp directory for extraction
  const tempDir = await mkdtemp(join(tmpdir(), 'evidence-'));

  try {
    // Extract ZIP
    await extractZip(zipPath, tempDir);

    // Read all files
    const rawFiles = new Map<string, Buffer>();
    const files = await readdir(tempDir, { recursive: true });

    for (const file of files) {
      const filePath = join(tempDir, file.toString());
      const fileStat = await stat(filePath);
      if (fileStat.isFile()) {
        const content = await readFile(filePath);
        // Use relative path as key
        rawFiles.set(file.toString(), content);
      }
    }

    // Parse required JSON files
    const manifestContent = rawFiles.get('manifest.json');
    if (!manifestContent) {
      throw new Error('manifest.json not found in ZIP');
    }
    const manifest: EvidenceManifest = JSON.parse(manifestContent.toString('utf-8'));

    const periodContent = rawFiles.get('period.json');
    const period: EvidencePeriod = periodContent
      ? JSON.parse(periodContent.toString('utf-8'))
      : {
          id: '',
          organisationId: '',
          periodType: '',
          startDate: '',
          endDate: '',
          status: 'OPEN',
          version: 0,
          lockedAt: null,
          lockedByUserId: null,
        };

    const ledgerContent = rawFiles.get('ledger_snapshot.json');
    const ledgerSnapshot: EvidenceLedgerSnapshot = ledgerContent
      ? JSON.parse(ledgerContent.toString('utf-8'))
      : { periodId: '', snapshotAt: '', rootHash: '', entries: [], balances: [] };

    const auditContent = rawFiles.get('audit_chain.json');
    const auditChain: EvidenceAuditChain = auditContent
      ? JSON.parse(auditContent.toString('utf-8'))
      : {
          organisationId: '',
          exportedAt: '',
          totalEvents: 0,
          firstHash: null,
          lastHash: null,
          events: [],
        };

    const runMetadataContent = rawFiles.get('run_metadata.json');
    const runMetadata: EvidenceRunMetadata = runMetadataContent
      ? JSON.parse(runMetadataContent.toString('utf-8'))
      : {
          generatorVersion: '',
          generatedAt: '',
          generatedBy: null,
          environment: '',
          checksumAlgorithm: 'SHA-256',
        };

    return {
      manifest,
      period,
      ledgerSnapshot,
      auditChain,
      runMetadata,
      rawFiles,
    };
  } finally {
    // Clean up temp directory
    await rm(tempDir, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.error(`
Evidence Pack Verification CLI

Usage: pnpm evidence:verify <zipPath>

Arguments:
  zipPath    Path to the evidence pack ZIP file

Output:
  stdout     JSON verification result (machine-readable)
  stderr     Human-readable summary

Exit codes:
  0          Pack is valid
  1          Pack is invalid
  2          Error (e.g., file not found, extraction failed)

Example:
  pnpm evidence:verify ./evidence-pack-2026-Q1.zip
`);
    process.exit(2);
  }

  const zipPath = args[0]!;

  try {
    // Load and parse the evidence pack
    console.error(`Loading evidence pack: ${zipPath}`);
    const pack = await loadEvidencePack(zipPath);

    // Verify the pack
    console.error('Verifying...\n');
    const result = verifyEvidencePack(pack, zipPath);

    // Output JSON result to stdout
    console.log(JSON.stringify(result, null, 2));

    // Output human summary to stderr
    console.error(formatVerificationSummary(result));

    // Exit with appropriate code
    process.exit(result.valid ? 0 : 1);
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(2);
  }
}

// Run if executed directly
main();
