// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Production Transition Wizard
 *
 * 4-step modal that guides the owner through verifying their setup
 * before switching from prototype to production mode.
 *
 * Steps:
 *   1. Verify ABN
 *   2. Confirm integrations
 *   3. Review period data
 *   4. Confirm switch
 *
 * @module @clearcompliance/webapp
 */

import { useState, useEffect, useRef } from 'react';
import { CheckCircle, XCircle, Loader2, X, ArrowRight, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useApiClient, usePeriods } from '@/api/hooks';
import type { OrgSettings } from '@/api/client';

interface ProductionTransitionWizardProps {
  orgSettings?: OrgSettings | null;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

interface StepCheck {
  label: string;
  ok: boolean;
  detail: string;
}

export function ProductionTransitionWizard({
  orgSettings,
  onConfirm,
  onCancel,
}: ProductionTransitionWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const client = useApiClient();
  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const [integrations, setIntegrations] = useState<{ total: number; connected: number } | null>(
    null,
  );

  // Fetch integration count
  useEffect(() => {
    client
      .listIntegrations()
      .then((res) => {
        const all = res.integrations || [];
        const connected = all.filter((i) => i.status === 'CONNECTED').length;
        setIntegrations({ total: all.length, connected });
      })
      .catch(() => setIntegrations({ total: 0, connected: 0 }));
  }, [client]);

  const periods = periodsData?.periods || [];
  const lockedPeriods = periods.filter((p) => p.status === 'LOCKED');

  // Step 1: ABN
  const abnCheck: StepCheck = {
    label: 'ABN registered',
    ok: !!orgSettings?.abn,
    detail: orgSettings?.abn
      ? `ABN: ${orgSettings.abn}`
      : 'No ABN configured. Add your ABN in Organisation Settings.',
  };

  // Step 2: Integrations
  const integrationCheck: StepCheck = {
    label: 'Integrations connected',
    ok: (integrations?.connected ?? 0) > 0,
    detail: integrations
      ? `${integrations.connected} of ${integrations.total} integration${integrations.total !== 1 ? 's' : ''} connected`
      : 'Loading...',
  };

  // Step 3: Period data
  const periodCheck: StepCheck = {
    label: 'Period data available',
    ok: periods.length > 0,
    detail:
      periods.length > 0
        ? `${periods.length} period${periods.length !== 1 ? 's' : ''} (${lockedPeriods.length} locked)`
        : 'No periods created yet. You can still switch, but production will be empty.',
  };

  // Step 4: Confirm
  const allChecksPass = abnCheck.ok && integrationCheck.ok && periodCheck.ok;

  const steps = [
    { title: 'Verify ABN', checks: [abnCheck] },
    { title: 'Confirm Integrations', checks: [integrationCheck] },
    { title: 'Review Period Data', checks: [periodCheck] },
    { title: 'Confirm Switch', checks: [] },
  ];

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await onConfirm();
    } catch {
      setConfirming(false);
    }
  };

  const isLoading = periodsLoading || integrations === null;

  useFocusTrap(dialogRef, true, onCancel);

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="production-wizard-title"
    >
      <div className="relative w-full max-w-lg mx-4 bg-background rounded-xl border shadow-xl animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b">
          <h2 id="production-wizard-title" className="text-lg font-semibold">
            Switch to Production Mode
          </h2>
          <button
            onClick={onCancel}
            className="rounded-md p-1.5 hover:bg-muted transition-colors"
            aria-label="Close wizard"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-center gap-2 py-4 px-6">
          {steps.map((_s, i) => (
            <div key={i} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                  i < currentStep
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
                    : i === currentStep
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {i < currentStep ? <CheckCircle className="h-4 w-4" /> : i + 1}
              </div>
              {i < steps.length - 1 && (
                <div className={`w-8 h-0.5 ${i < currentStep ? 'bg-green-400' : 'bg-muted'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Step content */}
        <div className="px-6 pb-6">
          <h3 className="font-medium mb-3">{steps[currentStep]?.title}</h3>

          {isLoading ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading...
            </div>
          ) : currentStep < 3 ? (
            <div className="space-y-3">
              {steps[currentStep]?.checks.map((check, i) => (
                <Card
                  key={i}
                  className={
                    check.ok
                      ? 'border-green-200 dark:border-green-800/50'
                      : 'border-red-200 dark:border-red-800/50'
                  }
                >
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start gap-3">
                      {check.ok ? (
                        <CheckCircle className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-sm font-medium">{check.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{check.detail}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {allChecksPass
                  ? 'All checks passed. You are ready to switch to production mode.'
                  : 'Some checks did not pass. You can still proceed, but production data may be incomplete.'}
              </p>
              <div className="space-y-2">
                {[abnCheck, integrationCheck, periodCheck].map((check, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    {check.ok ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-500" />
                    )}
                    <span className={check.ok ? '' : 'text-muted-foreground'}>{check.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex items-center justify-between mt-6 pt-4 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={() => (currentStep === 0 ? onCancel() : setCurrentStep(currentStep - 1))}
              disabled={confirming}
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              {currentStep === 0 ? 'Cancel' : 'Back'}
            </Button>
            {currentStep < 3 ? (
              <Button size="sm" onClick={() => setCurrentStep(currentStep + 1)}>
                Next
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button size="sm" onClick={handleConfirm} loading={confirming} disabled={confirming}>
                Confirm Switch to Production
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
