/**
 * Startup Wizard
 *
 * First-run onboarding: welcome, connect software, enable/disable learn, go!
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
import type { ConnectorInfo } from '@/api/client';

const STEPS = ['Welcome', 'Connect', 'Education', 'Ready'];

export function StartupWizard() {
  const navigate = useNavigate();
  const { organisation } = useAuth();
  const client = useApiClient();
  const updateSettings = useUpdateOrgSettings(client);
  const { data: connectorsData } = useConnectors(client);
  const [step, setStep] = useState(0);
  const [learnEnabled, setLearnEnabled] = useState(true);

  const connectors = connectorsData?.connectors || [];

  const handleComplete = async () => {
    await updateSettings.mutateAsync({
      learnModuleEnabled: learnEnabled,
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
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <img src="/ClearCompliance.png" alt="ClearCompliance" className="h-16 w-auto mb-6" />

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
                This wizard will guide you through connecting your accounting software, enabling
                training modules, and getting your compliance dashboard ready.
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

        {/* Step 3: Education Module */}
        {step === 2 && (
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
                <Button variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setStep(3)}>Continue</Button>
              </div>
            </CardContent>
          </>
        )}

        {/* Step 4: Ready */}
        {step === 3 && (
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
                  <span className="text-muted-foreground">ClearLearn</span>
                  <Badge variant={learnEnabled ? 'success' : 'secondary'}>
                    {learnEnabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Connectors</span>
                  <span className="text-xs text-muted-foreground">
                    Configure from Integrations page
                  </span>
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setStep(2)}>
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
