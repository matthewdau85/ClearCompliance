// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AI input sanitisation — strip TFN-like patterns before any text leaves
 * Australia for an AI provider.
 *
 * WHY: the first-party AI path sends client data to Anthropic in the USA
 * (see services/aiService.ts and docs/assessments/AI_US_PATH_AND_BEDROCK.md).
 * The consent notice tells users not to type TFNs, but free text is
 * transmitted verbatim — a user who types a TFN anyway sends it. This
 * module is the backstop: every outbound AI call passes its free-text
 * inputs through here (single choke point: `callClaudeAPI` in aiService.ts
 * plus structural sanitising at the categorise site).
 *
 * WHAT IS MASKED:
 *  - A 9-digit run (3-3-3, optional spaces/dashes) that PASSES the TFN
 *    check-digit algorithm. The checksum gate keeps ordinary 9-digit
 *    numbers (amounts, references) out of the masker: only ~1 in 11
 *    random 9-digit runs pass, and a real TFN always passes.
 *  - Any digit run explicitly labelled as a TFN ("TFN 123 456 782",
 *    "tax file number: 123456782"), regardless of checksum.
 *  - 8-digit legacy TFNs ONLY when explicitly labelled (an unlabelled
 *    8-digit run is far too common — dates, amounts — to mask blindly).
 *
 * WHAT IS NOT MASKED (honest limits):
 *  - This is pattern-based, not a guarantee. A TFN split across lines,
 *    with dots, or otherwise obfuscated will pass through. It is a
 *    backstop, not a substitute for the "do not enter TFNs" notice, for
 *    per-client consent (which does not exist yet), or for moving the AI
 *    path to Bedrock AU.
 *  - ABNs (11 digits) are NOT masked: an ABN is a public identifier.
 *  - Numbers are never touched: sanitising is string-only, so structured
 *    amounts (amountCents etc.) pass through unchanged.
 *
 * The checksum implementation mirrors TfnService.isValidTFN
 * (services/tfnService.ts) — that is the source of truth; if the ATO
 * algorithm ever changes, update both places.
 */

export const TFN_REDACTED = '[TFN-REDACTED]';

const TFN_WEIGHTS = [1, 4, 3, 7, 5, 8, 6, 9, 10];

/** TFN check-digit test for a 9-digit string (no spaces). */
export function passesTfnChecksum(digits9: string): boolean {
  if (!/^\d{9}$/.test(digits9)) return false;
  const nums = digits9.split('').map(Number);
  const sum = nums.reduce((acc, d, i) => acc + d * TFN_WEIGHTS[i]!, 0);
  return sum % 11 === 0;
}

// 9 digits in 3-3-3 groups, with optional single spaces/dashes between groups.
const TFN_9_PATTERN = /\b\d{3}[\s-]?\d{3}[\s-]?\d{3}\b/g;
// Explicitly labelled TFN (any 8–9 digit run after the label).
const TFN_LABELLED_PATTERN = /\b(?:tfn|tax\s*file\s*(?:number|no\.?))\s*[:#-]?\s*(\d[\d\s-]{6,11}\d)/gi;

export interface SanitizeResult {
  text: string;
  /** Number of TFN-like patterns replaced. */
  redactedCount: number;
}

/**
 * Mask TFN-like patterns in free text. Returns the masked text and how
 * many patterns were replaced (the count is safe to log; the text is not).
 */
export function sanitizeText(input: string): SanitizeResult {
  let redactedCount = 0;
  let text = input;

  // 1. Labelled TFNs first (label is the signal; checksum not required).
  text = text.replace(TFN_LABELLED_PATTERN, (match, digits: string) => {
    redactedCount += 1;
    return match.replace(digits, TFN_REDACTED);
  });

  // 2. Unlabelled 9-digit runs — only when the checksum passes.
  text = text.replace(TFN_9_PATTERN, (match) => {
    const digits = match.replace(/[\s-]/g, '');
    if (passesTfnChecksum(digits)) {
      redactedCount += 1;
      return TFN_REDACTED;
    }
    return match;
  });

  return { text, redactedCount };
}

/**
 * Recursively sanitise a structured value (object / array / string).
 * Strings are masked with sanitizeText; numbers, booleans and null pass
 * through untouched (so amounts are never corrupted). Returns a new
 * value; the input is not mutated.
 */
export function sanitizeForAi(value: unknown): { value: unknown; redactedCount: number } {
  let redactedCount = 0;
  const walk = (node: unknown): unknown => {
    if (typeof node === 'string') {
      const result = sanitizeText(node);
      redactedCount += result.redactedCount;
      return result.text;
    }
    if (Array.isArray(node)) return node.map(walk);
    if (node !== null && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(node as Record<string, unknown>)) {
        out[key] = walk(entry);
      }
      return out;
    }
    return node;
  };
  return { value: walk(value), redactedCount };
}
