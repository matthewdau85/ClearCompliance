/**
 * Startup Wizard
 *
 * First-run onboarding: welcome, connect software, auto-ingest, PayTo setup, education, go!
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/contexts/AuthContext';
import { useApiClient } from '@/api/context';
import { useConnectors } from '@/api/hooks/useIntegrations';
import { useUpdateOrgSettings } from '@/api/hooks/useOrgSettings';
import { RefreshCw } from 'lucide-react';
import type { ConnectorInfo } from '@/api/client';

const STEPS = ['Welcome', 'Connect', 'Auto-Ingest', 'PayTo Setup', 'Education', 'Ready'];

export function StartupWizard() {
  const navigate = useNavigate();
  const { organisation } = useAuth();
  const client = useApiClient();
  const updateSettings = useUpdateOrgSettings(client);
  const { data: connectorsData } = useConnectors(client);
  const [step, setStep] = useState(0);
  const [learnEnabled, setLearnEnabled] = useState(true);
  const [payToEnabled, setPayToEnabled] = useState(false);
  const [payToProvider, setPayToProvider] = useState('MONOOVA');
  const [payToBSB, setPayToBSB] = useState('');
  const [payToAccount, setPayToAccount] = useState('');
  const [autoIngestEnabled, setAutoIngestEnabled] = useState(false);
  const [sweepFrequency, setSweepFrequency] = useState('MONTHLY');
  const [enabledTaxTypes, setEnabledTaxTypes] = useState<string[]>([]);

  const connectors = connectorsData?.connectors || [];

  const handleComplete = async () => {
    await updateSettings.mutateAsync({
      learnModuleEnabled: learnEnabled,
      payToEnabled,
      ...(payToEnabled && payToBSB ? { trustAccountBSB: payToBSB } : {}),
      ...(payToEnabled && payToAccount ? { trustAccountNumber: payToAccount } : {}),
      autoIngestEnabled,
      sweepFrequency,
      enabledTaxTypes,
      autoSweepEnabled: autoIngestEnabled,
      wizardCompletedAt: new Date().toISOString(),
    });
    navigate('/');
  };

  const handleSkip = async () => {
    await updateSettings.mutateAsync({
      wizardCompletedAt: new Date().toISOString(),
    });
    navigate('/');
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

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <img
        src={`${import.meta.env.BASE_URL}ClearCompliance.png`}
        alt="ClearCompliance"
        className="h-40 w-auto mb-6"
      />

      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                i <= step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}
            >
              {i + 1}
            </div>
            {i < STEPS.length - 1 && (
              <div className={`w-8 h-0.5 ${i < step ? 'bg-primary' : 'bg-muted'}`} />
            )}
          </div>
        ))}
      </div>

      <Card className="max-w-2xl w-full">
        {/* Step 1: Welcome */}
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
                This wizard will guide you through connecting your accounting software, setting up
                automatic tax payments, enabling training modules, and getting your compliance
                dashboard ready.
              </p>
              <div className="flex justify-end gap-2 pt-4">
                <Button onClick={() => setStep(1)}>Get Started</Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 2: Connect Software */}
        {step === 1 && (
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
                    {items.map((connector) => (
                      <div
                        key={connector.type}
                        className="rounded-lg border p-3 flex items-center justify-between"
                      >
                        <div>
                          <p className="text-sm font-medium">{connector.name}</p>
                          <p className="text-xs text-muted-foreground">{connector.description}</p>
                        </div>
                        <Badge variant="outline" className="text-xs shrink-0 ml-2">
                          {connector.authMethod === 'OAUTH2'
                            ? 'OAuth'
                            : connector.authMethod === 'API_KEY'
                              ? 'API Key'
                              : 'Credential'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <p className="text-xs text-muted-foreground">
                You can connect integrations later from Settings &gt; Integrations.
              </p>

              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setStep(0)}>
                  Back
                </Button>
                <Button onClick={() => setStep(2)}>Continue</Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 3: Auto-Ingest */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RefreshCw className="h-5 w-5" />
                Automated Ingestion
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Automatically fetch transactions from connected software and sweep calculated tax
                obligations into designated trust accounts on a schedule.
              </p>

              <div className="rounded-lg border p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Enable Auto-Ingest</h4>
                    <p className="text-xs text-muted-foreground">
                      Sync connectors and sweep tax obligations automatically
                    </p>
                  </div>
                  <Button
                    variant={autoIngestEnabled ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setAutoIngestEnabled(!autoIngestEnabled)}
                  >
                    {autoIngestEnabled ? 'Enabled' : 'Disabled'}
                  </Button>
                </div>

                {autoIngestEnabled && (
                  <div className="space-y-4 pt-3 border-t">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">
                        Ingestion Frequency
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
                        Tax Types to Auto-Sweep
                      </label>
                      <div className="flex gap-4 mt-2">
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
                          { value: 'PAYROLL_TAX', label: 'Payroll Tax' },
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
                        Leave all unchecked to sweep all tax types.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setStep(3)}>Continue</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: PayTo Setup */}
        {step === 3 && (
          <>
            <CardHeader>
              <CardTitle>PayTo Automatic Payments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground text-sm">
                PayTo uses the NPP (New Payments Platform) to automatically pay your BAS obligations
                when they&apos;re due. Authorize a variable-amount mandate so ClearCompliance can
                debit the exact tax amount each period.
              </p>

              <div className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Enable PayTo</h4>
                    <p className="text-xs text-muted-foreground">
                      Automatic BAS payments via NPP mandate
                    </p>
                  </div>
                  <Button
                    variant={payToEnabled ? 'default' : 'outline'}
                    size="sm"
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
                        className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                        value={payToProvider}
                        onChange={(e) => setPayToProvider(e.target.value)}
                      >
                        <option value="MONOOVA">Monoova</option>
                        <option value="ZEPTO">Zepto</option>
                        <option value="MOCK">Mock (Demo)</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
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
                    <p className="text-xs text-muted-foreground">
                      You can create the PayTo mandate later from the PayTo page.
                    </p>
                  </div>
                )}
              </div>

              <p className="text-xs text-muted-foreground">
                You can change this setting anytime from Settings &gt; Payments.
              </p>

              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button onClick={() => setStep(4)}>Continue</Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 5: Education Module */}
        {step === 4 && (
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
                <Button variant="outline" onClick={() => setStep(3)}>
                  Back
                </Button>
                <Button onClick={() => setStep(5)}>Continue</Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 6: Ready */}
        {step === 5 && (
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
                  <span className="text-muted-foreground">Connectors</span>
                  <span className="text-xs text-muted-foreground">
                    Configure from Integrations page
                  </span>
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setStep(4)}>
                  Back
                </Button>
                <Button
                  onClick={handleComplete}
                  disabled={updateSettings.isPending}
                  loading={updateSettings.isPending}
                >
                  Go to Dashboard
                </Button>
              </div>
            </CardContent>
          </>
        )}
      </Card>

      <Button variant="ghost" onClick={handleSkip} className="mt-4 text-muted-foreground">
        Skip Setup
      </Button>
    </div>
  );
}
