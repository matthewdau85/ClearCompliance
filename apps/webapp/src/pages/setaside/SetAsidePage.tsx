// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Set Aside Page — the single screen for the set-aside idea.
 *
 * WHY this page exists: the set-aside idea was split across five screens
 * — Allocations (recommended transfers), Accounts (ledger accounts),
 * Trust Accounts, PayTo, and the BAS page — so no single screen could
 * answer "how much tax money have I set aside for this period, how much
 * is still to set aside, and which account is it sitting in?" This page
 * answers that in one place, per period, with one "Pay the ATO" action.
 *
 * What this page is and is not:
 * - It reuses the existing allocation engine (calculate / execute) and
 *   the tax-account balances — no new money-movement API. `/allocations`
 *   now redirects here.
 * - Bank-account linking lives here (the trust account the money sits
 *   in), not buried in Settings — the trust-account fields are still
 *   stored via org settings, just surfaced where the money is.
 * - The one-way rule is stated on screen in plain language. That is the
 *   product rule as presented today: allocation design moves funds only
 *   into designated tax accounts. There is no database-level one-way
 *   constraint yet — that is a follow-up, and this page must not claim
 *   technical enforcement it does not have.
 *
 * @module @clearcompliance/webapp
 */

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SIMULATION_MODE, SIMULATED_ACTION_NOTE } from '@/lib/trialConfig';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ATOBanner, ATO_PAGE_CONTEXT, LegalDisclaimer, useToast } from '@/components/shared';
import {
  usePeriods,
  useCalculateAllocations,
  useExecuteAllocations,
  useTaxAccountBalances,
  useOrgSettings,
  useApiClient,
} from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/utils';
import { deriveSetAsideSummary } from './setAsideSummary';

/** Mask a bank account number to its last four digits. */
export function maskAccountNumber(number: string | null | undefined): string {
  if (!number) return '';
  const digits = number.replace(/\D/g, '');
  return digits.length > 4 ? `•••• ${digits.slice(-4)}` : number;
}

export default function SetAsidePage() {
  const client = useApiClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const isReadOnly = useIsReadOnly();

  const [showConfirm, setShowConfirm] = useState(false);
  const confirmDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(showConfirm, confirmDialogRef);

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const openPeriods = (periodsData?.periods ?? []).filter((p: any) => p.status === 'OPEN');

  const periodId = searchParams.get('periodId') ?? openPeriods[0]?.id ?? '';
  const period = openPeriods.find((p: any) => p.id === periodId) ?? openPeriods[0];

  useEffect(() => {
    if (periodId) setSearchParams({ periodId }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodId]);

  const { data: allocationData, isLoading: allocationLoading } = useCalculateAllocations(
    client,
    periodId,
  );
  const { data: balancesData, isLoading: balancesLoading } = useTaxAccountBalances(client);
  const { data: orgSettingsData } = useOrgSettings(client);
  const executeMutation = useExecuteAllocations(client);

  const summary = deriveSetAsideSummary(
    allocationData?.allocation,
    balancesData?.balances,
  );

  const settings = orgSettingsData?.settings;
  const trustAccountLinked = Boolean(settings?.trustAccountBSB && settings?.trustAccountNumber);

  const handleMoveRemaining = () => {
    if (!allocationData?.allocation || !periodId) return;
    executeMutation.mutate(
      {
        periodId,
        allocations: allocationData.allocation.recommendations
          .filter((r: any) => r.recommendedAllocationCents > 0)
          .map((r: any) => ({
            taxType: r.taxType,
            amountCents: r.recommendedAllocationCents,
            targetAccountId: r.targetAccountId,
          })),
      },
      {
        onSuccess: () => {
          setShowConfirm(false);
          toast({
            title: 'Funds moved to tax accounts',
            description: `${formatCurrency(allocationData.allocation.totalGapCents)} set aside for this period.`,
          });
        },
        onError: (error) => {
          toast({
            title: 'Failed to move funds',
            description: error.message || 'An unexpected error occurred.',
            variant: 'destructive',
          });
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link
            to="/workflow"
            className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Workflow
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">Set Aside</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            The tax money you have set aside for each period, which account it is sitting in,
            and what is still to set aside — all on one screen.
          </p>
        </div>
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.allocations.title}
        message={ATO_PAGE_CONTEXT.allocations.message}
        atoLink={ATO_PAGE_CONTEXT.allocations.atoLink}
      />

      {/* One-way rule, in plain language, on the screen itself. */}
      <div
        role="note"
        className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
      >
        <strong>Set-aside rule:</strong> money in a tax account is reserved for the ATO only.
        It can only move to the ATO when the BAS is lodged — never to operating expenses, wages
        or anything else.
      </div>

      {/* Period selector */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Select period">
        {periodsLoading && <p className="text-sm text-muted-foreground">Loading periods…</p>}
        {!periodsLoading && openPeriods.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No open periods. Create a period to start setting aside tax.
          </p>
        )}
        {openPeriods.map((p: any) => (
          <Button
            key={p.id}
            variant={p.id === periodId ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSearchParams({ periodId: p.id })}
          >
            {p.name ?? p.label ?? p.id}
          </Button>
        ))}
      </div>

      {periodId && (
        <>
          {/* Summary cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Amount set aside
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" aria-label="Amount set aside">
                  {allocationLoading || balancesLoading
                    ? '…'
                    : formatCurrency(summary.totalAllocatedCents)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  of {formatCurrency(summary.totalExpectedCents)} tax owed this period
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Still to set aside
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" aria-label="Amount still to set aside">
                  {allocationLoading ? '…' : formatCurrency(summary.totalStillToSetAsideCents)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {summary.isFullySetAside
                    ? 'Fully set aside for this period.'
                    : 'Move the remaining funds below.'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Where it sits
                </CardTitle>
              </CardHeader>
              <CardContent>
                {trustAccountLinked ? (
                  <>
                    <p className="text-lg font-semibold">
                      {settings?.trustAccountName ?? 'Trust account'}
                    </p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      BSB {settings?.trustAccountBSB} ·{' '}
                      {maskAccountNumber(settings?.trustAccountNumber)}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-lg font-semibold">No bank account linked yet</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Link the trust account the set-aside money sits in.
                    </p>
                  </>
                )}
                <Link
                  to="/settings"
                  className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  {trustAccountLinked ? 'Change bank account' : 'Link a bank account'}
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Per-account breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Set aside by account</CardTitle>
            </CardHeader>
            <CardContent>
              {allocationLoading || balancesLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : summary.accounts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No source transactions found for this period yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" aria-label="Set aside by account">
                    <thead>
                      <tr className="border-b">
                        <th className="py-3 text-left font-medium">Account</th>
                        <th className="py-3 text-right font-medium">Set aside (balance)</th>
                        <th className="py-3 text-right font-medium">Still to set aside</th>
                        <th className="py-3 text-right font-medium">Tax owed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.accounts.map((row) => (
                        <tr key={row.accountId} className="border-b">
                          <td className="py-3 font-mono text-xs">{row.accountCode}</td>
                          <td className="py-3 text-right">{formatCurrency(row.balanceCents)}</td>
                          <td
                            className={`py-3 text-right font-medium ${
                              row.stillToSetAsideCents > 0 ? 'text-amber-600' : 'text-green-600'
                            }`}
                          >
                            {formatCurrency(row.stillToSetAsideCents)}
                          </td>
                          <td className="py-3 text-right">{formatCurrency(row.expectedCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* The two actions for the period */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              disabled={
                summary.totalStillToSetAsideCents <= 0 ||
                allocationLoading ||
                executeMutation.isPending ||
                isReadOnly
              }
              onClick={() => setShowConfirm(true)}
            >
              Move {formatCurrency(summary.totalStillToSetAsideCents)} to tax accounts
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate(`/workflow?periodId=${periodId}`)}
            >
              Pay the ATO
            </Button>
            {summary.isFullySetAside && (
              <Badge className="self-center">Fully set aside — ready to pay</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            &ldquo;Pay the ATO&rdquo; takes you to the workflow, where the BAS is reviewed and
            lodged and the payment is made from the set-aside accounts.
          </p>
        </>
      )}

      {/* Confirm dialog */}
      {showConfirm && allocationData?.allocation && (
        <div
          ref={confirmDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm set aside"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowConfirm(false)} />
          <Card className="relative z-10 mx-4 w-full max-w-md">
            <CardHeader>
              <CardTitle>Move funds to tax accounts?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This will move{' '}
                <span className="font-semibold">
                  {formatCurrency(allocationData.allocation.totalGapCents)}
                </span>{' '}
                into your dedicated tax accounts for{' '}
                {period?.name ?? period?.label ?? 'this period'}. Once moved, that money is
                reserved for the ATO only.
              </p>
              {SIMULATION_MODE && (
                <p className="rounded-md bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-950/20 dark:text-indigo-300">
                  {SIMULATED_ACTION_NOTE}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowConfirm(false)}>
                  Cancel
                </Button>
                <Button onClick={handleMoveRemaining} disabled={executeMutation.isPending} loading={executeMutation.isPending}>
                  Move funds
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <LegalDisclaimer />
    </div>
  );
}
