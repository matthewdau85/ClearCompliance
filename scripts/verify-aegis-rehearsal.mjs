// Proprietary and confidential. Unauthorized copying is prohibited.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { report: r, practiceReview } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
// Independent fixed benchmarks in AUD cents. No application imports.
const cases = new Map([
  ['funded', [900000, 740000]],
  ['shortfall', [530000, 740000]],
  ['correction', [900000, 780000]],
  ['exception', [900000, null]],
]);
assert(cases.has(r.scenario));
const [reserve, due] = cases.get(r.scenario);
const w = r.withdrawalCents;
assert(Number.isSafeInteger(w) && w >= 0 && w <= reserve);
assert(['override', 'cancel', 'retain'].includes(r.decision));
assert(['pending', 'exception', 'checked'].includes(practiceReview));
if (due === null) assert.notEqual(practiceReview, 'checked');
const applied = r.decision === 'override';
if (applied)
  assert(due !== null && w > 0 && ['payroll', 'supplier', 'emergency'].includes(r.reason));
const after = applied ? reserve - w : reserve;
assert.deepEqual(r, {
  simulation: true,
  version: 1,
  asOf: '2026-09-30',
  scenario: r.scenario,
  gstCollected: 620000,
  gstCredits: r.scenario === 'correction' ? 80000 : 120000,
  paygw: due === null ? null : 240000,
  due,
  reserve,
  withdrawalCents: w,
  projected: reserve - w,
  projectedGap: due === null ? null : Math.max(0, due - reserve + w),
  decision: r.decision,
  reason: applied ? r.reason : null,
  after,
  remainingGap: due === null ? null : Math.max(0, due - after),
  available: due === null ? null : Math.max(0, after - due),
});
console.log(
  'Synthetic worksheet matches benchmark arithmetic. Origin and reviewer identity are unverified.',
);
