// Proprietary and confidential. Unauthorized copying is prohibited.
import { useState } from 'react';
import type { ApiClient, ReserveReport } from '@/api/client';
const money = (n: number | null) =>
  n === null
    ? 'Unknown'
    : new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(n / 100);
const button = 'rounded-md border px-3 py-2 font-medium disabled:opacity-50';
export function ReserveRehearsal({ client }: { client: Pick<ApiClient, 'rehearseReserve'> }) {
  const [scenario, choose] = useState('shortfall');
  const [amount, setAmount] = useState('1500.00');
  const [reason, setReason] = useState('');
  const [report, show] = useState<ReserveReport | null>(null);
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const [review, setReview] = useState('pending');
  function reset() {
    show(null);
    fail('');
    setReason('');
    setReview('pending');
  }
  async function run(decision: string) {
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(amount)) {
      fail('Enter a dollar amount up to 9000 with at most two decimals.');
      return;
    }
    const withdrawalCents = Math.round(Number(amount) * 100);
    wait(true);
    fail('');
    try {
      const result = await client.rehearseReserve({
        scenario,
        withdrawalCents,
        decision,
        ...(decision === 'override' ? { reason } : {}),
      });
      if (result.simulation !== true) throw new Error();
      show(result);
    } catch {
      fail(
        'Could not calculate this example. Check the amount, reserve balance and rehearsal service.',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="rounded-xl border p-5 space-y-4" aria-label="Aegis reserve rehearsal">
      <div className="text-sm font-semibold text-teal-700">AEGIS · SYNTHETIC DATA ONLY</div>
      <h2 className="text-xl font-bold">Will the tax reserve cover this quarter?</h2>
      <p>No transfer or lodgement. Decisions stay in this tab until reset or refresh.</p>
      <fieldset disabled={busy} className="flex flex-wrap items-end gap-3">
        <label>
          September quarter 2026
          <select
            className="block border rounded p-2 bg-background"
            value={scenario}
            onChange={(e) => {
              reset();
              choose(e.target.value);
            }}
          >
            <option value="funded">Fully funded</option>
            <option value="shortfall">Underfunded</option>
            <option value="correction">Corrected GST credits</option>
            <option value="exception">Missing payroll</option>
          </select>
        </label>
        <label>
          Proposed withdrawal (AUD)
          <input
            className="block border rounded p-2 bg-background"
            inputMode="decimal"
            value={amount}
            onChange={(e) => {
              reset();
              setAmount(e.target.value);
            }}
          />
        </label>
        <button type="button" className={button} onClick={() => run('preview')}>
          Preview impact
        </button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {busy
          ? 'Calculating…'
          : report && (
              <>
                <p>
                  Example as of {report.asOf} · GST collected {money(report.gstCollected)} less
                  credits {money(report.gstCredits)} plus PAYGW {money(report.paygw)}.
                </p>
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 my-4">
                  {Object.entries({
                    'Estimated due': report.due,
                    'Opening reserve': report.reserve,
                    'If withdrawn': report.projected,
                    'Projected shortfall': report.projectedGap,
                    'Recorded balance': report.after,
                    'Remaining shortfall': report.remainingGap,
                    'Above estimate': report.available,
                  }).map(([label, value]) => (
                    <div key={label} className="rounded bg-muted p-3">
                      <dt className="text-sm">{label}</dt>
                      <dd className="text-xl font-semibold">{money(value)}</dd>
                    </div>
                  ))}
                </dl>
                <p>
                  {report.due === null
                    ? 'Payroll is missing. Ask your BAS agent to reconcile withholding before proceeding.'
                    : report.projectedGap
                      ? 'The proposed withdrawal leaves a gap. Keep the reserve intact and review funding with your agent.'
                      : 'The estimate is covered. Check for other liabilities before using the surplus.'}
                </p>
              </>
            )}
      </div>
      {report && report.decision === 'preview' && (
        <fieldset disabled={busy} className="flex flex-wrap gap-3 items-end">
          <button className={button} onClick={() => run('cancel')}>
            Cancel withdrawal
          </button>
          <button className={button} onClick={() => run('retain')}>
            Keep reserve
          </button>
          {report.due !== null && report.withdrawalCents > 0 && (
            <>
              <label>
                Override reason
                <select
                  className="block bg-background p-2 border"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                >
                  <option value="">Select reason</option>
                  <option value="payroll">Payroll</option>
                  <option value="supplier">Supplier</option>
                  <option value="emergency">Emergency</option>
                </select>
              </label>
              <button disabled={!reason} className={button} onClick={() => run('override')}>
                Simulate withdrawal
              </button>
            </>
          )}
        </fieldset>
      )}
      {report && report.decision !== 'preview' && (
        <div className="space-y-3">
          <p>
            Decision · {report.decision} {report.reason}
          </p>
          <label>
            Practice agent review{' '}
            <select
              className="bg-background p-2 border"
              value={review}
              onChange={(e) => setReview(e.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="exception">Needs correction</option>
              {report.due !== null && <option value="checked">Calculation checked</option>}
            </select>
          </label>
          <a
            className="block underline"
            download="aegis-simulation.json"
            href={
              'data:application/json;charset=utf-8,' +
              encodeURIComponent(JSON.stringify({ report, practiceReview: review }, null, 2))
            }
          >
            Download unsigned practice worksheet
          </a>
          <button className={button} onClick={reset}>
            Reset example
          </button>
        </div>
      )}
    </section>
  );
}
