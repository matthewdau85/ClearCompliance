// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Startup Wizard
 *
 * 8-step onboarding: Welcome, Business Identity, Connect, Auto-Ingest,
 * PayTo Setup, Terms & Consent, Education, Ready.
 */

import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/contexts/AuthContext';
import { useApiClient } from '@/api/context';
import {
  useConnectors,
  useIntegrations,
  useCreateIntegration,
  useAuthorizeIntegration,
} from '@/api/hooks/useIntegrations';
import { useUpdateOrgSettings } from '@/api/hooks/useOrgSettings';
import { RefreshCw, Database, CheckCircle2 } from 'lucide-react';
import type { ConnectorInfo } from '@/api/client';
import { ConnectorConnectModal } from '../integrations/ConnectorConnectModal';
import { validateAbn, validateAcn } from '@/lib/abnValidation';
import { SimulatedBadge } from '@/components/shared';
import { SIMULATION_MODE } from '@/lib/trialConfig';

const STEPS = [
  'Welcome',
  'Business Identity',
  'Connect',
  'Auto-Ingest',
  'PayTo Setup',
  'Terms & Consent',
  'Education',
  'Ready',
];

export function StartupWizard() {
  const navigate = useNavigate();
  const { organisation } = useAuth();
  const client = useApiClient();
  const updateSettings = useUpdateOrgSettings(client);
  const { data: connectorsData } = useConnectors(client);
  const { data: integrationsData, refetch: refetchIntegrations } = useIntegrations(client);
  const createIntegration = useCreateIntegration(client);
  const authorizeIntegration = useAuthorizeIntegration(client);

  // Step navigation
  const [step, setStep] = useState(0);
  const [transitioning, setTransitioning] = useState(false);

  // Step 1: Business Identity
  const [abn, setAbn] = useState('');
  const [acn, setAcn] = useState('');
  const [abnError, setAbnError] = useState('');
  const [acnError, setAcnError] = useState('');

  // Step 2: Connect
  const [connectingConnector, setConnectingConnector] = useState<ConnectorInfo | null>(null);

  // Step 3: Auto-Ingest
  const [autoIngestEnabled, setAutoIngestEnabled] = useState(false);
  const [sweepFrequency, setSweepFrequency] = useState('MONTHLY');
  const [enabledTaxTypes, setEnabledTaxTypes] = useState<string[]>([]);

  // Step 4: PayTo
  const [payToEnabled, setPayToEnabled] = useState(false);
  // During the simulation trial the payment rail is mocked — force the demo
  // provider so a participant can never arm a real direct debit.
  const [payToProvider, setPayToProvider] = useState(SIMULATION_MODE ? 'MOCK' : 'MONOOVA');
  const [payToBSB, setPayToBSB] = useState('');
  const [payToAccount, setPayToAccount] = useState('');
  const [trustAccountName, setTrustAccountName] = useState('');
  const [paymentTimingStrategy, setPaymentTimingStrategy] = useState('IMMEDIATE');
  const [payToConsent, setPayToConsent] = useState(false);

  // Step 5: Terms & Consent
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [aiConsentAccepted, setAiConsentAccepted] = useState(false);

  // Step 6: Education
  const [learnEnabled, setLearnEnabled] = useState(true);

  // Welcome: Sample data
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [sampleDataLoaded, setSampleDataLoaded] = useState(false);
  const [sampleDataError, setSampleDataError] = useState('');

  // MFA prompt (after completion)
  const [showMfaPrompt, setShowMfaPrompt] = useState(false);

  // Skip warning
  const [skipWarning, setSkipWarning] = useState('');

  const connectors = connectorsData?.connectors || [];
  const integrations = integrationsData?.integrations || [];

  const abnCompleted = abn.replace(/\s/g, '').length === 11 && validateAbn(abn).valid;
  const termsCompleted = termsAccepted && privacyAccepted;

  const handleComplete = async () => {
    await updateSettings.mutateAsync({
      ...(abn ? { abn: abn.replace(/\s/g, '') } : {}),
      ...(acn ? { acn: acn.replace(/\s/g, '') } : {}),
      learnModuleEnabled: learnEnabled,
      payToEnabled,
      ...(payToEnabled && payToBSB ? { trustAccountBSB: payToBSB } : {}),
      ...(payToEnabled && payToAccount ? { trustAccountNumber: payToAccount } : {}),
      ...(payToEnabled && trustAccountName ? { trustAccountName } : {}),
      ...(payToEnabled ? { paymentTimingStrategy } : {}),
      ...(payToConsent ? { payToConsentAt: new Date().toISOString() } : {}),
      ...(aiConsentAccepted ? { aiDataConsentAt: new Date().toISOString() } : {}),
      autoIngestEnabled,
      sweepFrequency,
      enabledTaxTypes,
      autoSweepEnabled: autoIngestEnabled,
      termsAcceptedAt: new Date().toISOString(),
      termsVersion: '1.0.0',
      wizardCompletedAt: new Date().toISOString(),
    });
    setShowMfaPrompt(true);
  };

  const handleSkip = async () => {
    if (!abnCompleted || !termsCompleted) {
      setSkipWarning('Please complete Business Identity and Terms acceptance before skipping.');
      return;
    }
    await updateSettings.mutateAsync({
      ...(abn ? { abn: abn.replace(/\s/g, '') } : {}),
      termsAcceptedAt: new Date().toISOString(),
      termsVersion: '1.0.0',
      wizardCompletedAt: new Date().toISOString(),
    });
    navigate('/');
  };

  const goToStep = useCallback((nextStep: number) => {
    setTransitioning(true);
    setSkipWarning('');
    setTimeout(() => {
      setStep(nextStep);
      setTransitioning(false);
    }, 150);
  }, []);

  const handleLoadSampleData = async () => {
    setIsLoadingSample(true);
    setSampleDataError('');
    try {
      const demoCapableClient = client as {
        resetDemoData?: (scenario: string) => Promise<unknown>;
      };
      if (!demoCapableClient.resetDemoData) {
        throw new Error('Sample data is not available in this environment.');
      }
      // Call as a method so `this` stays bound to the client — resetDemoData
      // internally uses `this.request(...)`, and detaching it (const reset =
      // client.resetDemoData) lost the binding, causing
      // "Cannot read properties of undefined (reading 'request')".
      await demoCapableClient.resetDemoData('full-compliance');
      setSampleDataLoaded(true);
    } catch (err) {
      // Do NOT mark as loaded on failure — surface the error and keep retryable
      // so the user is never told the workspace is seeded when it is not.
      setSampleDataError(
        err instanceof Error ? err.message : 'Could not load sample data. Please try again.',
      );
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleAbnBlur = () => {
    if (abn.replace(/\s/g, '').length > 0) {
      const result = validateAbn(abn);
      setAbnError(result.error || '');
    }
  };

  const handleAcnBlur = () => {
    if (acn.replace(/\s/g, '').length > 0) {
      const result = validateAcn(acn);
      setAcnError(result.error || '');
    }
  };

  // Connector connect handler (mirrors IntegrationsPage)
  const handleConnect = async (connector: ConnectorInfo, credentials?: Record<string, string>) => {
    try {
      const result = await createIntegration.mutateAsync({
        connectorType: connector.type,
        displayName: connector.name,
        ...(credentials ? { credentials } : {}),
      });
      if (connector.authMethod === 'OAUTH2' && result?.integration?.id) {
        await authorizeIntegration.mutateAsync({
          integrationId: result.integration.id,
          redirectUri: window.location.origin + '/integrations/callback',
        });
      }
      setConnectingConnector(null);
      refetchIntegrations();
    } catch {
      // Error handled by mutation
    }
  };

  const isConnected = (connectorType: string): boolean => {
    return integrations.some((i) => i.connectorType === connectorType && i.status === 'CONNECTED');
  };

  // Group connectors by category
  const grouped = connectors.reduce(
    (acc, c) => {
      if (!acc[c.category]) acc[c.category] = [];
      acc[c.category].push(c);
      return acc;
    },
    {} as Record<string, ConnectorInfo[]>,
  );

  const categoryLabels: Record<string, string> = {
    BANK_FEED: 'Bank Feeds',
    ACCOUNTING_SOFTWARE: 'Accounting Software',
    PAYROLL_SYSTEM: 'Payroll Systems',
    ATO_PORTAL: 'ATO Services',
    PAYMENT_GATEWAY: 'Payment Gateways',
  };

  // MFA prompt modal
  if (showMfaPrompt) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <Card className="max-w-md w-full shadow-lg">
          <CardHeader>
            <CardTitle>Secure Your Account</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              We recommend setting up multi-factor authentication to protect your financial data.
            </p>
            <div className="flex flex-col gap-2">
              <Button onClick={() => navigate('/settings#mfa')} className="w-full">
                Set Up MFA Now
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  localStorage.setItem('mfaPromptDismissedAt', new Date().toISOString());
                  navigate('/');
                }}
                className="w-full"
              >
                Remind Me Later
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <img
        src={`${import.meta.env.BASE_URL}ClearCompliance.png`}
        alt="ClearCompliance"
        className="h-40 w-auto mb-6"
      />

      {/* Step progress indicator with labels */}
      <div className="flex items-start gap-1 mb-6 overflow-x-auto max-w-full px-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-1">
            <div className="flex flex-col items-center">
              <div
                className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-medium transition-colors duration-200 ${
                  i < step
                    ? 'bg-primary text-primary-foreground'
                    : i === step
                      ? 'bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-2'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {i < step ? '\u2713' : i + 1}
              </div>
              <span
                className={`text-[9px] mt-1 whitespace-nowrap ${
                  i <= step ? 'text-foreground font-medium' : 'text-muted-foreground'
                }`}
              >
                {s}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`w-4 h-0.5 mt-3.5 -translate-y-3 transition-colors duration-200 ${
                  i < step ? 'bg-primary' : 'bg-muted'
                }`}
              />
            )}
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div className="max-w-2xl w-full mb-4">
        <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-300 ease-in-out"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
        <p className="text-xs text-muted-foreground mt-1 text-right">
          Step {step + 1} of {STEPS.length}
        </p>
      </div>

      <div
        className={`transition-opacity duration-150 ease-in-out ${
          transitioning ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <Card className="max-w-2xl w-full shadow-lg">
          {/* Step 0: Welcome */}
          {step === 0 && (
            <>
              <CardHeader>
                <CardTitle>Welcome to ClearCompliance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">
                  Let&apos;s set up your compliance workspace for{' '}
                  <span className="font-semibold text-foreground">{organisation.name}</span>.
                </p>
                <p className="text-muted-foreground text-sm">
                  This wizard will guide you through verifying your business identity, connecting
                  your accounting software, setting up automatic tax payments, and getting your
                  compliance dashboard ready.
                </p>

                <div className="rounded-lg border border-dashed p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Database className="h-4 w-4" />
                    Try with Sample Data
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Load a full set of demo accounts, periods, ledger entries, and BAS returns to
                    explore the platform immediately.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleLoadSampleData}
                    disabled={isLoadingSample || sampleDataLoaded}
                    className="min-w-[140px]"
                  >
                    {isLoadingSample
                      ? 'Loading...'
                      : sampleDataLoaded
                        ? 'Sample Data Loaded'
                        : sampleDataError
                          ? 'Retry Load Sample Data'
                          : 'Load Sample Data'}
                  </Button>
                  {sampleDataError && (
                    <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                      {sampleDataError}
                    </p>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button onClick={() => goToStep(1)} className="min-w-[120px]">
                    Get Started
                  </Button>
                </div>
              </CardContent>
            </>
          )}

          {/* Step 1: Business Identity */}
          {step === 1 && (
            <>
              <CardHeader>
                <CardTitle>Business Identity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Your ABN is required for all ATO interactions and tax reporting. ACN is optional.
                </p>

                <div>
                  <label htmlFor="abn" className="block text-sm font-medium mb-1">
                    ABN (Australian Business Number) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="abn"
                    type="text"
                    value={abn}
                    onChange={(e) => {
                      setAbn(e.target.value);
                      setAbnError('');
                    }}
                    onBlur={handleAbnBlur}
                    placeholder="51 824 753 556"
                    maxLength={14}
                    aria-invalid={!!abnError || undefined}
                    aria-describedby={abnError ? 'abn-error' : undefined}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                  {abnError && (
                    <p id="abn-error" role="alert" className="text-xs text-red-500 mt-1">
                      {abnError}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="acn" className="block text-sm font-medium mb-1">
                    ACN (Australian Company Number)
                  </label>
                  <input
                    id="acn"
                    type="text"
                    value={acn}
                    onChange={(e) => {
                      setAcn(e.target.value);
                      setAcnError('');
                    }}
                    onBlur={handleAcnBlur}
                    placeholder="Optional — 9 digits"
                    maxLength={11}
                    aria-invalid={!!acnError || undefined}
                    aria-describedby={acnError ? 'acn-error' : undefined}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                  {acnError && (
                    <p id="acn-error" role="alert" className="text-xs text-red-500 mt-1">
                      {acnError}
                    </p>
                  )}
                </div>

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => goToStep(0)} className="min-w-[100px]">
                    Back
                  </Button>
                  <Button
                    onClick={() => {
                      const abnResult = validateAbn(abn);
                      if (!abnResult.valid) {
                        setAbnError(abnResult.error || 'ABN is required');
                        return;
                      }
                      if (acn) {
                        const acnResult = validateAcn(acn);
                        if (!acnResult.valid) {
                          setAcnError(acnResult.error || '');
                          return;
                        }
                      }
                      goToStep(2);
                    }}
                    className="min-w-[120px]"
                  >
                    Continue
                  </Button>
                </div>
              </CardContent>
            </>
          )}

          {/* Step 2: Connect Software */}
          {step === 2 && (
            <>
              <CardHeader>
                <CardTitle>Connect Your Software</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <p className="text-muted-foreground text-sm">
                  Connect your accounting software and bank feeds to automatically import
                  transactions. You can also set these up later from the Integrations page.
                </p>

                {Object.entries(grouped).map(([category, items]) => (
                  <div key={category} className="space-y-2">
                    <h3 className="text-sm font-medium">{categoryLabels[category] || category}</h3>
                    <div className="grid gap-2 md:grid-cols-2">
                      {items.map((connector) => {
                        const connected = isConnected(connector.type);
                        return (
                          <div
                            key={connector.type}
                            className="rounded-lg border p-3 flex items-center justify-between"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-sm font-medium">{connector.name}</p>
                                {connected && (
                                  <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground truncate">
                                {connector.description}
                              </p>
                            </div>
                            {connected ? (
                              <Badge variant="success" className="text-xs shrink-0 ml-2">
                                Connected
                              </Badge>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="shrink-0 ml-2"
                                onClick={() => setConnectingConnector(connector)}
                                disabled={createIntegration.isPending}
                              >
                                Connect
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <p className="text-xs text-muted-foreground">
                  You can connect integrations later from Settings &gt; Integrations.
                </p>

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => goToStep(1)} className="min-w-[100px]">
                    Back
                  </Button>
                  <Button onClick={() => goToStep(3)} className="min-w-[120px]">
                    Continue
                  </Button>
                </div>
              </CardContent>
            </>
          )}

          {/* Step 3: Auto-Ingest */}
          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <RefreshCw className="h-5 w-5" />
                  Automatic Import
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Automatically import transactions from your connected software and move calculated
                  tax amounts into your trust accounts on a schedule.
                </p>

                <div className="rounded-lg border p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Enable Automatic Import</h4>
                      <p className="text-xs text-muted-foreground">
                        Automatically import data and transfer tax funds on a schedule
                      </p>
                    </div>
                    <Button
                      variant={autoIngestEnabled ? 'default' : 'outline'}
                      size="sm"
                      role="switch"
                      aria-checked={autoIngestEnabled}
                      aria-label="Enable Automatic Import"
                      onClick={() => setAutoIngestEnabled(!autoIngestEnabled)}
                    >
                      {autoIngestEnabled ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>

                  {autoIngestEnabled && (
                    <div className="space-y-4 pt-3 border-t">
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">
                          How Often to Import
                        </label>
                        <select
                          className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                          value={sweepFrequency}
                          onChange={(e) => setSweepFrequency(e.target.value)}
                        >
                          <option value="WEEKLY">Weekly</option>
                          <option value="FORTNIGHTLY">Fortnightly</option>
                          <option value="MONTHLY">Monthly</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-medium text-muted-foreground">
                          Tax Types to Transfer Automatically
                        </label>
                        <div className="flex flex-wrap gap-4 mt-2">
                          {[
                            { value: 'PAYGW', label: 'PAYG Withholding' },
                            { value: 'GST', label: 'GST' },
                            { value: 'SUPER', label: 'Super Guarantee' },
                            { value: 'FBT', label: 'Fringe Benefits Tax' },
                            { value: 'MEDICARE', label: 'Medicare Levy' },
                            { value: 'PAYGI', label: 'PAYG Instalments' },
                            { value: 'FTC', label: 'Fuel Tax Credits' },
                            { value: 'WET', label: 'Wine Equalisation Tax' },
                            { value: 'LCT', label: 'Luxury Car Tax' },
                          ].map(({ value, label }) => (
                            <label key={value} className="flex items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={enabledTaxTypes.includes(value)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setEnabledTaxTypes([...enabledTaxTypes, value]);
                                  } else {
                                    setEnabledTaxTypes(enabledTaxTypes.filter((t) => t !== value));
                                  }
                                }}
                                className="rounded"
                              />
                              {label}
                            </label>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Leave all unchecked to transfer all tax types.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => goToStep(2)} className="min-w-[100px]">
                    Back
                  </Button>
                  <Button onClick={() => goToStep(4)} className="min-w-[120px]">
                    Continue
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 4: PayTo Setup */}
          {step === 4 && (
            <>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {SIMULATION_MODE
                    ? 'Set up automatic payments (preview)'
                    : 'PayTo Automatic Payments'}
                  <SimulatedBadge label="Preview" />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {SIMULATION_MODE ? (
                  <div
                    className="rounded-lg border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/20 dark:border-indigo-800 p-3 text-sm text-indigo-900 dark:text-indigo-200"
                    role="note"
                  >
                    <p className="font-medium">Demo payments — no money will move.</p>
                    <p className="mt-1 text-indigo-800 dark:text-indigo-300">
                      This is a preview of how automatic ATO payments (PayTo) would work. During the
                      simulation trial the payment rail is mocked: nothing you enter here authorises
                      a real direct debit, and no funds will ever leave your bank account.
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    PayTo is a real-time payment service that automatically pays your ATO tax bills
                    directly from your nominated bank account.
                  </p>
                )}

                <div className="rounded-lg border p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">
                        {SIMULATION_MODE ? 'Preview automatic payments' : 'Enable PayTo'}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {SIMULATION_MODE
                          ? 'Simulated BAS payments via PayTo (no real debit)'
                          : 'Automatic BAS payments via PayTo'}
                      </p>
                    </div>
                    <Button
                      variant={payToEnabled ? 'default' : 'outline'}
                      size="sm"
                      role="switch"
                      aria-checked={payToEnabled}
                      aria-label={SIMULATION_MODE ? 'Preview automatic payments' : 'Enable PayTo'}
                      onClick={() => setPayToEnabled(!payToEnabled)}
                    >
                      {payToEnabled ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>

                  {payToEnabled && (
                    <div className="space-y-3 pt-2 border-t">
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">
                          Payment Provider
                        </label>
                        <select
                          className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-70"
                          value={payToProvider}
                          onChange={(e) => setPayToProvider(e.target.value)}
                          disabled={SIMULATION_MODE}
                          aria-describedby={SIMULATION_MODE ? 'payToProviderNote' : undefined}
                        >
                          {SIMULATION_MODE ? (
                            <option value="MOCK">Demo (no real payments)</option>
                          ) : (
                            <>
                              <option value="MONOOVA">Monoova</option>
                              <option value="ZEPTO">Zepto</option>
                              <option value="MOCK">Mock (Demo)</option>
                            </>
                          )}
                        </select>
                        {SIMULATION_MODE && (
                          <p id="payToProviderNote" className="mt-1 text-xs text-muted-foreground">
                            Locked to the demo provider for the simulation trial.
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-xs font-medium text-muted-foreground">
                          Trust Account Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                          placeholder="Your Company Tax Trust Account"
                          value={trustAccountName}
                          onChange={(e) => setTrustAccountName(e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">BSB</label>
                          <input
                            type="text"
                            className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                            placeholder="063021"
                            maxLength={6}
                            value={payToBSB}
                            onChange={(e) => setPayToBSB(e.target.value.replace(/\D/g, ''))}
                          />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">
                            Account Number
                          </label>
                          <input
                            type="text"
                            className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                            placeholder="12345678"
                            value={payToAccount}
                            onChange={(e) => setPayToAccount(e.target.value)}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-medium text-muted-foreground">
                          Payment Timing
                        </label>
                        <select
                          className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                          value={paymentTimingStrategy}
                          onChange={(e) => setPaymentTimingStrategy(e.target.value)}
                        >
                          <option value="IMMEDIATE">Immediate (on BAS lodgment)</option>
                          <option value="DUE_DATE">On due date</option>
                          <option value="MANUAL">Manual approval</option>
                        </select>
                      </div>

                      <div className="rounded-lg bg-muted/50 p-3 space-y-2">
                        <div className="flex items-start gap-2">
                          <input
                            id="payToConsent"
                            type="checkbox"
                            checked={payToConsent}
                            onChange={(e) => setPayToConsent(e.target.checked)}
                            className="mt-1 h-4 w-4 rounded border"
                          />
                          <label htmlFor="payToConsent" className="text-sm">
                            {SIMULATION_MODE
                              ? 'I understand this is a preview only. No real direct debit is set up and no money will be debited from my account during the simulation trial.'
                              : 'I authorise ClearCompliance to debit my nominated account for tax payments as they become due.'}
                          </label>
                        </div>
                        {payToEnabled && !payToConsent && (
                          <p className="text-xs text-amber-600">
                            {SIMULATION_MODE
                              ? 'Please acknowledge this is a simulated preview to continue.'
                              : 'Consent is required to enable PayTo automatic payments.'}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <p className="text-xs text-muted-foreground">
                  You can change this setting anytime from Settings &gt; Payments.
                </p>

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => goToStep(3)} className="min-w-[100px]">
                    Back
                  </Button>
                  <Button
                    onClick={() => goToStep(5)}
                    disabled={payToEnabled && !payToConsent}
                    className="min-w-[120px]"
                  >
                    Continue
                  </Button>
                </div>
              </CardContent>
            </>
          )}

          {/* Step 5: Terms & Legal Consent */}
          {step === 5 && (
            <>
              <CardHeader>
                <CardTitle>Terms & Legal Consent</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Please review and accept the following to continue.
                </p>

                <div className="rounded-lg border p-4 space-y-3">
                  <h4 className="font-medium text-sm">Terms of Service</h4>
                  <div className="max-h-32 overflow-y-auto rounded bg-muted/50 p-3 text-xs text-muted-foreground">
                    <p>
                      By using ClearCompliance, you agree to comply with all applicable Australian
                      tax laws and regulations. The platform provides tools to assist with tax
                      compliance but does not constitute tax advice. You are responsible for the
                      accuracy of data entered and the timely lodgment of BAS returns.
                      ClearCompliance acts as a facilitator for tax obligation management and
                      payment processing.
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <input
                      id="termsAccepted"
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border"
                    />
                    <label htmlFor="termsAccepted" className="text-sm">
                      I agree to the Terms of Service
                    </label>
                  </div>
                </div>

                <div className="rounded-lg border p-4 space-y-3">
                  <h4 className="font-medium text-sm">Privacy Policy</h4>
                  <div className="max-h-32 overflow-y-auto rounded bg-muted/50 p-3 text-xs text-muted-foreground">
                    <p>
                      ClearCompliance collects and processes business financial data including
                      transaction records, tax obligations, and payment information. Data is
                      encrypted at rest and in transit. We do not share your data with third parties
                      except as required for payment processing (PayTo providers) and ATO lodgment.
                      You may request data export or deletion at any time.
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <input
                      id="privacyAccepted"
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border"
                    />
                    <label htmlFor="privacyAccepted" className="text-sm">
                      I agree to the Privacy Policy
                    </label>
                  </div>
                </div>

                <div className="rounded-lg border border-dashed p-4 space-y-3">
                  <h4 className="font-medium text-sm">AI Data Processing (Optional)</h4>
                  <div className="max-h-32 overflow-y-auto rounded bg-muted/50 p-3 text-xs text-muted-foreground">
                    <p>
                      AI features (Chatbot, Search, Categorization) process data using Anthropic's
                      Claude API, hosted in the United States. Your identified business financial
                      information (account balances, BAS/period figures, ledger context) and any
                      text you type are sent — this is not de-identified. The product does not
                      include Tax File Numbers, but anything you type yourself is transmitted, so do
                      not enter TFNs. Data is encrypted in transit (TLS).
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <input
                      id="aiConsentAccepted"
                      type="checkbox"
                      checked={aiConsentAccepted}
                      onChange={(e) => setAiConsentAccepted(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border"
                    />
                    <label htmlFor="aiConsentAccepted" className="text-sm">
                      I consent to cross-border AI data processing under Australian Privacy
                      Principle 8 (APP 8)
                    </label>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Optional — you can enable AI features later from the AI Insights page.
                  </p>
                </div>

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => goToStep(4)} className="min-w-[100px]">
                    Back
                  </Button>
                  <Button
                    onClick={() => goToStep(6)}
                    disabled={!termsAccepted || !privacyAccepted}
                    className="min-w-[120px]"
                  >
                    Continue
                  </Button>
                </div>
              </CardContent>
            </>
          )}

          {/* Step 6: Education Module */}
          {step === 6 && (
            <>
              <CardHeader>
                <CardTitle>ClearLearn Education Module</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  ClearLearn provides compliance training courses for your team covering PAYGW, GST,
                  Superannuation, Evidence Packs, and FBT.
                </p>

                <div className="rounded-lg border p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Enable ClearLearn</h4>
                      <p className="text-xs text-muted-foreground">
                        5 courses with interactive quizzes and certificates
                      </p>
                    </div>
                    <Button
                      variant={learnEnabled ? 'default' : 'outline'}
                      size="sm"
                      role="switch"
                      aria-checked={learnEnabled}
                      aria-label="Enable ClearLearn"
                      onClick={() => setLearnEnabled(!learnEnabled)}
                    >
                      {learnEnabled ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[
                      'PAYGW Fundamentals',
                      'GST Compliance',
                      'Super Guarantee',
                      'Evidence Packs',
                      'FBT Overview',
                    ].map((course) => (
                      <Badge key={course} variant="secondary" className="text-xs">
                        {course}
                      </Badge>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  You can change this setting anytime from Settings &gt; Feature Modules.
                </p>

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => goToStep(5)} className="min-w-[100px]">
                    Back
                  </Button>
                  <Button onClick={() => goToStep(7)} className="min-w-[120px]">
                    Continue
                  </Button>
                </div>
              </CardContent>
            </>
          )}

          {/* Step 7: Ready */}
          {step === 7 && (
            <>
              <CardHeader>
                <CardTitle>You&apos;re All Set!</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Your compliance workspace is ready. Here&apos;s a summary:
                </p>

                <div className="rounded-lg bg-muted/50 p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Organisation</span>
                    <span className="font-medium">{organisation.name}</span>
                  </div>
                  {abn && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">ABN</span>
                      <span className="font-mono text-xs">{abn}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">PayTo Payments</span>
                    <Badge variant={payToEnabled ? 'success' : 'secondary'}>
                      {payToEnabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">ClearLearn</span>
                    <Badge variant={learnEnabled ? 'success' : 'secondary'}>
                      {learnEnabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Auto-Ingest</span>
                    <span
                      className={
                        autoIngestEnabled ? 'text-green-600 font-medium' : 'text-muted-foreground'
                      }
                    >
                      {autoIngestEnabled
                        ? `${sweepFrequency.charAt(0) + sweepFrequency.slice(1).toLowerCase()}`
                        : 'Disabled'}
                    </span>
                  </div>
                  {autoIngestEnabled && enabledTaxTypes.length > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Tax Types</span>
                      <span className="text-xs">{enabledTaxTypes.join(', ')}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Terms Accepted</span>
                    <Badge variant="success">Yes</Badge>
                  </div>
                  {sampleDataLoaded && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Sample Data</span>
                      <Badge variant="success">Loaded</Badge>
                    </div>
                  )}
                </div>

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => goToStep(6)} className="min-w-[100px]">
                    Back
                  </Button>
                  <Button
                    onClick={handleComplete}
                    disabled={updateSettings.isPending}
                    loading={updateSettings.isPending}
                    className="min-w-[140px]"
                  >
                    Go to Dashboard
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      handleComplete().then(() => navigate('/integrations'));
                    }}
                  >
                    Connect First Integration
                  </Button>
                  {payToEnabled && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        handleComplete().then(() => navigate('/payto'));
                      }}
                    >
                      Complete PayTo Setup
                    </Button>
                  )}
                </div>
              </CardContent>
            </>
          )}
        </Card>
      </div>

      {/* Skip Setup button */}
      <div className="mt-4 flex flex-col items-center gap-1">
        <Button variant="ghost" onClick={handleSkip} className="text-muted-foreground">
          Skip Setup
        </Button>
        {skipWarning && (
          <p className="text-xs text-amber-600 max-w-md text-center">{skipWarning}</p>
        )}
      </div>

      {/* Connector Connect Modal */}
      {connectingConnector && (
        <ConnectorConnectModal
          connector={connectingConnector}
          onConnect={handleConnect}
          onClose={() => setConnectingConnector(null)}
          isPending={createIntegration.isPending}
        />
      )}
    </div>
  );
}
