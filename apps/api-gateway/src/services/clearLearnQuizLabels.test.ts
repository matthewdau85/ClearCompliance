// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearLearn quiz-label regression guard (item 5, 30 Nov 2026).
 *
 * ATO-verified BAS labels (ato.gov.au, "Pay as you go (PAYG) withholding",
 * accessed 30 Nov 2026):
 *  - W1 — Total salary, wages and other payments
 *  - W2 — Amounts withheld from salaries or wages and other payments shown at W1
 *  - W4 — Amounts withheld where no ABN is quoted
 *  - W3 — Other amounts withheld (excluding any amount shown at W2 or W4)
 *  - W5 — Total amounts withheld (W2 + W4 + W3)
 * SG rate (ATO, "Super guarantee", accessed 30 Nov 2026):
 *  - 12% from 1 July 2025 (2025-26); 11.5% in 2024-25.
 *  - The $450-per-month SG threshold was removed on 1 July 2022.
 *
 * History: the original demo quiz asked "Which BAS label reports total
 * PAYGW amounts withheld?" with options W1/W2/W4/G1 and W4 marked correct.
 * That was unanswerable — the total is W5, which was not an option.
 * Patent-conflicts patch 0001 reworded the question to ask for W2 and
 * answered W2, which is correct for the reworded question, but its
 * explanation ("W4 is the total of W2 + W3") is wrong — W4 is no-ABN
 * withholding; W5 is the total. Patch 0001 was NOT applied as written.
 * This PR fixes the question by adding W5 as the correct answer to the
 * original question, keeps a W2 question for salary/wages withholding,
 * and corrects the false W4/W5 definitions in the BAS Field Reference
 * and "What is PAYGW?" lessons. It does NOT change basService / SBR
 * mapping, which uses its own internal W4/W5 meanings — that mismatch
 * is flagged for a registered tax agent (see PR body).
 *
 * This test reads files from disk only; it needs no database, network,
 * or running server.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_FILE = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(THIS_FILE), '../../../..');

function read(rel: string): string {
  return readFileSync(path.join(REPO_ROOT, rel), 'utf8');
}

function quizAnswer(
  text: string,
  question: string,
): { options: string[]; correct: string } {
  const escaped = question.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = text.match(
    new RegExp(
      `question: '${escaped}',\\s*options: \\[([^\\]]+)\\],\\s*correctIndex: (\\d+)`,
    ),
  );
  expect(m).not.toBeNull();
  const options = [...(m as RegExpMatchArray)[1].matchAll(/'([^']+)'/g)].map(
    (g) => g[1],
  );
  const correctIndex = Number((m as RegExpMatchArray)[2]);
  return { options, correct: options[correctIndex] };
}

describe('ClearLearn BAS-label and SG-rate quiz answers', () => {
  it('answers W5 for total PAYGW amounts withheld (W5 = W2 + W4 + W3)', () => {
    const demoData = read('apps/webapp/src/api/demoData.ts');
    const { options, correct } = quizAnswer(
      demoData,
      'Which BAS label reports total PAYGW amounts withheld?',
    );
    expect(options).toContain('W5');
    expect(correct).toBe('W5');
  });

  it('answers W2 for amounts withheld from salary and wages', () => {
    const demoData = read('apps/webapp/src/api/demoData.ts');
    const { correct } = quizAnswer(
      demoData,
      'Which BAS label reports amounts withheld from salary and wages?',
    );
    expect(correct).toBe('W2');
  });

  it('answers 12% for the SG rate for FY2025-26', () => {
    const demoData = read('apps/webapp/src/api/demoData.ts');
    const { correct } = quizAnswer(demoData, 'What is the SG rate for FY2025-26?');
    expect(correct).toBe('12%');
  });

  it('teaches the ATO W3/W4/W5 definitions in the BAS Field Reference', () => {
    const service = read('apps/api-gateway/src/services/clearLearnService.ts');
    expect(service).toContain(
      '| W3 | Other amounts withheld (excluding W2/W4)',
    );
    expect(service).toContain(
      '| W4 | Amounts withheld where no ABN is quoted',
    );
    expect(service).toContain(
      '| W5 | Total amounts withheld (W2 + W4 + W3)',
    );
    expect(service).not.toContain('| W4 | Total PAYGW withheld');
    expect(service).not.toContain('| W5 | Voluntary agreement amounts');
  });

  it('does not call W4 the total in the "What is PAYGW?" lesson', () => {
    const service = read('apps/api-gateway/src/services/clearLearnService.ts');
    expect(service).not.toContain('**W4**: Total PAYGW withheld');
    expect(service).toContain('**W5**: Total amounts withheld (W2 + W4 + W3)');
  });

  it('does not teach the $450-per-month SG threshold as current', () => {
    const demoData = read('apps/webapp/src/api/demoData.ts');
    expect(demoData).not.toContain('earning $450+ per month');
  });
});
