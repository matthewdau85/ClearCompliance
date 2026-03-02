// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Settings Page
 *
 * Organisation, user profile, application settings, and demo data management.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { HelpPanel, useToast } from '@/components/shared';
import { useAuth, useIsReadOnly } from '@/contexts/AuthContext';
import { useTour } from '@/components/tour/TourProvider';
import { useTaxSpec } from '@/contexts/TaxSpecContext';
import {
  useDemoDatasets,
  useResetDemoData,
  useApiClient,
  useOrgSettings,
  useUpdateOrgSettings,
} from '@/api/hooks';
import { useNavVisibility } from '@/components/layout/useNavVisibility';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import type { DemoDataset } from '@/api/client';
import { MfaSetupSection } from './MfaSetupSection';
import { DesktopSettingsCard } from './DesktopSettingsCard';
import { ProductionTransitionWizard } from '@/components/shared/ProductionTransitionWizard';

type Theme = 'light' | 'dark' | 'system';

function getStoredTheme(): Theme {
  return (localStorage.getItem('theme') as Theme) || 'system';
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  ) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  localStorage.setItem('theme', theme);
}

const roleLabels: Record<string, string> = {
  OWNER: 'Owner',
  ADMIN: 'Administrator',
  MEMBER: 'Member',
  REGULATOR_READONLY: 'Regulator (Read-only)',
  SYSTEM: 'System',
};

const roleBadgeVariants: Record<string, 'default' | 'secondary' | 'success' | 'warning'> = {
  OWNER: 'success',
  ADMIN: 'default',
  MEMBER: 'secondary',
  REGULATOR_READONLY: 'warning',
  SYSTEM: 'default',
};

function TaxSpecCard({
  client,
  showSuccess,
  showError,
}: {
  client: ReturnType<typeof useApiClient>;
  showSuccess: (title: string, msg: string) => void;
  showError: (title: string, msg: string) => void;
}) {
  const { data: allPluginsData } = useQuery({
    queryKey: ['taxPlugins'],
    queryFn: () => client.getTaxPlugins(),
  });
  const { data: orgSettingsData } = useOrgSettings(client);
  const updateOrgSettings = useUpdateOrgSettings(client);
  const { activeSpecs } = useTaxSpec();

  const allPlugins = allPluginsData?.plugins ?? [];
  const currentActiveIds = orgSettingsData?.settings?.activeTaxSpecIds ?? [];

  const handleToggleSpec = async (specId: string) => {
    const isActive = currentActiveIds.length === 0 ? true : currentActiveIds.includes(specId);
    let newIds: string[];
    if (currentActiveIds.length === 0) {
      // Currently "all active" — remove this one
      newIds = allPlugins.map((p) => p.id).filter((id) => id !== specId);
    } else if (isActive) {
      newIds = currentActiveIds.filter((id) => id !== specId);
    } else {
      newIds = [...currentActiveIds, specId];
    }
    try {
      await updateOrgSettings.mutateAsync({ activeTaxSpecIds: newIds });
      showSuccess('Financial Year Rules Updated', `Active rule sets updated.`);
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Financial Year Rules</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Select which financial year rule sets are active. Rates from the most recent active year
          are used across the platform. Empty selection activates all.
        </p>
        <div className="space-y-2">
          {allPlugins
            .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))
            .map((plugin) => {
              const spec = activeSpecs.find((s) => s.id === plugin.id);
              const isActive =
                currentActiveIds.length === 0 || currentActiveIds.includes(plugin.id);
              return (
                <button
                  key={plugin.id}
                  onClick={() => handleToggleSpec(plugin.id)}
                  aria-pressed={isActive}
                  className={`w-full text-left rounded-lg border-2 p-3 transition-all ${
                    isActive
                      ? 'border-primary bg-primary/5'
                      : 'border-transparent bg-muted/30 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-medium text-sm">{plugin.name}</span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {plugin.effectiveFrom} — {plugin.effectiveTo ?? 'current'}
                      </span>
                    </div>
                    <Badge variant={isActive ? 'success' : 'secondary'}>
                      {isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  {spec && (
                    <div className="flex gap-3 mt-1.5">
                      <span className="text-xs text-muted-foreground">
                        GST {spec.rates.gst * 100}%
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Super {spec.rates.super * 100}%
                      </span>
                      {spec.rates.fbt != null && (
                        <span className="text-xs text-muted-foreground">
                          FBT {spec.rates.fbt * 100}%
                        </span>
                      )}
                      {spec.rates.medicareLevy != null && (
                        <span className="text-xs text-muted-foreground">
                          Medicare {spec.rates.medicareLevy * 100}%
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
        </div>
      </CardContent>
    </Card>
  );
}

function SimplifiedNavCard() {
  const { simplifiedMode, toggleSimplifiedMode } = useNavVisibility();
  const [, forceUpdate] = useState(0);

  const handleToggle = () => {
    toggleSimplifiedMode();
    // Force re-render since simplified mode lives in localStorage
    forceUpdate((n) => n + 1);
    // Reload to ensure sidebar re-renders with new visibility
    window.location.reload();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Navigation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-medium">Simplified Navigation</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Show only essential pages (Dashboard, Workflow, Alerts, BAS, Evidence, Integrations,
              Settings). Advanced pages like Ledger, Allocations, and Tax Calculator are hidden.
            </p>
          </div>
          <Button variant={simplifiedMode ? 'default' : 'outline'} size="sm" onClick={handleToggle}>
            {simplifiedMode ? 'Enabled' : 'Disabled'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  const client = useApiClient();
  const { user, organisation, tenant, isDemoMode, togglePrototypeMode } = useAuth();
  const isReadOnly = useIsReadOnly();
  const [togglingPrototype, setTogglingPrototype] = useState(false);
  const [showTransitionWizard, setShowTransitionWizard] = useState(false);
  const { success: showSuccess, error: showError } = useToast();
  const tour = useTour();
  const [selectedDataset, setSelectedDataset] = useState<string>('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [theme, setTheme] = useState<Theme>(getStoredTheme);

  const handleThemeChange = (t: Theme) => {
    setTheme(t);
    applyTheme(t);
  };

  const { data: datasetsData } = useDemoDatasets(client);
  const resetDemo = useResetDemoData(client);

  const datasets: DemoDataset[] = datasetsData?.datasets || [];

  const handleReset = async () => {
    if (!selectedDataset) return;
    try {
      const result = await resetDemo.mutateAsync(selectedDataset);
      const total =
        result.seeded.ledgerEntries +
        result.seeded.obligations +
        result.seeded.alerts +
        result.seeded.incidents +
        result.seeded.basReturns +
        result.seeded.courses;
      showSuccess(
        'Demo Data Reset',
        `Loaded "${datasets.find((d) => d.id === selectedDataset)?.name}" with ${total} records across all modules.`,
      );
      setConfirmReset(false);
    } catch (err) {
      showError('Reset Failed', err instanceof Error ? err.message : 'Failed to reset demo data');
    }
  };

  const { data: orgSettingsData } = useOrgSettings(client);
  const updateOrgSettings = useUpdateOrgSettings(client);
  const learnEnabled =
    orgSettingsData?.settings?.learnModuleEnabled ?? organisation.learnModuleEnabled ?? true;
  const payToEnabled = orgSettingsData?.settings?.payToEnabled ?? false;
  const autoSweepEnabled = orgSettingsData?.settings?.autoSweepEnabled ?? false;

  const selected = datasets.find((d) => d.id === selectedDataset);

  const handleLearnToggle = async () => {
    const newValue = !learnEnabled;
    try {
      await updateOrgSettings.mutateAsync({ learnModuleEnabled: newValue });
      showSuccess('Feature Updated', `ClearLearn has been ${newValue ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update setting');
    }
  };

  const handlePayToToggle = async () => {
    const newValue = !payToEnabled;
    try {
      await updateOrgSettings.mutateAsync({ payToEnabled: newValue });
      showSuccess('Payments Updated', `PayTo has been ${newValue ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update setting');
    }
  };

  const handleAutoSweepToggle = async () => {
    const newValue = !autoSweepEnabled;
    try {
      await updateOrgSettings.mutateAsync({ autoSweepEnabled: newValue });
      showSuccess(
        'Tax Transfer Updated',
        `Automatic Tax Transfer has been ${newValue ? 'enabled' : 'disabled'}.`,
      );
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update setting');
    }
  };

  const updateOrgSettingField = async (
    data: Parameters<typeof updateOrgSettings.mutateAsync>[0],
    successTitle: string,
    successMessage: string,
  ) => {
    try {
      await updateOrgSettings.mutateAsync(data);
      showSuccess(successTitle, successMessage);
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update setting');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">
            Manage your organisation, profile, and application preferences.
          </p>
        </div>
        <HelpPanel pageId="settings" />
      </div>

      {/* Organisation */}
      <Card>
        <CardHeader>
          <CardTitle>Organisation</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="Organisation details">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Name</dt>
              <dd className="mt-1 text-sm">{organisation.name}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Account ID</dt>
              <dd className="mt-1 text-sm font-mono text-xs">{organisation.id}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Company Account</dt>
              <dd className="mt-1 text-sm">{tenant.name}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* User Profile */}
      <Card>
        <CardHeader>
          <CardTitle>User Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="User profile details">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Email</dt>
              <dd className="mt-1 text-sm">{user.email}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Role</dt>
              <dd className="mt-1">
                <Badge variant={roleBadgeVariants[user.role] || 'default'}>
                  {roleLabels[user.role] || user.role}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">User ID</dt>
              <dd className="mt-1 text-sm font-mono text-xs">{user.id}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Prototype / Production Mode Toggle (OWNER only) */}
      {user.role === 'OWNER' && (
        <Card
          className={
            isDemoMode
              ? 'border-amber-300 dark:border-amber-700'
              : 'border-green-300 dark:border-green-700'
          }
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Data Mode
              <Badge variant={isDemoMode ? 'warning' : 'success'}>
                {isDemoMode ? 'Prototype' : 'Production'}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {isDemoMode
                ? 'You are viewing mock prototype data. Switch to production to see live data from your connected systems.'
                : 'You are viewing live production data. Switch to prototype mode to explore the platform with sample data.'}
            </p>
            <p className="text-xs text-muted-foreground">
              This setting only affects your account. All other users always see production data.
            </p>
            <Button
              variant={isDemoMode ? 'default' : 'outline'}
              onClick={async () => {
                if (isDemoMode) {
                  setShowTransitionWizard(true);
                  return;
                }
                setTogglingPrototype(true);
                try {
                  await togglePrototypeMode();
                } catch (err) {
                  showError(
                    'Toggle Failed',
                    err instanceof Error ? err.message : 'Failed to toggle mode',
                  );
                  setTogglingPrototype(false);
                }
              }}
              disabled={togglingPrototype}
              loading={togglingPrototype}
            >
              {isDemoMode ? 'Switch to Production' : 'Switch to Prototype'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Two-Factor Authentication */}
      <MfaSetupSection />

      {/* Feature Modules */}
      {(user.role === 'OWNER' || user.role === 'ADMIN') && (
        <Card data-tour="settings-features">
          <CardHeader>
            <CardTitle>Feature Modules</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium">ClearLearn Education Module</h4>
                <p className="text-xs text-muted-foreground mt-1">
                  5 compliance training courses with interactive quizzes and certificates.
                </p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {['PAYGW', 'GST', 'Super', 'Evidence Packs', 'FBT'].map((c) => (
                    <Badge key={c} variant="secondary" className="text-[10px]">
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>
              <Button
                variant={learnEnabled ? 'default' : 'outline'}
                size="sm"
                onClick={handleLearnToggle}
                disabled={updateOrgSettings.isPending}
                loading={updateOrgSettings.isPending}
              >
                {learnEnabled ? 'Enabled' : 'Disabled'}
              </Button>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium">Automatic Tax Transfer</h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Automatically move enabled tax types into dedicated tax accounts when a period is
                  closed.
                </p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {(orgSettingsData?.settings?.enabledTaxTypes ?? ['PAYGW', 'GST', 'SUPER']).map(
                    (t: string) => (
                      <Badge key={t} variant="secondary" className="text-[10px]">
                        {t}
                      </Badge>
                    ),
                  )}
                </div>
              </div>
              <Button
                variant={autoSweepEnabled ? 'default' : 'outline'}
                size="sm"
                onClick={handleAutoSweepToggle}
                disabled={updateOrgSettings.isPending}
                loading={updateOrgSettings.isPending}
              >
                {autoSweepEnabled ? 'Enabled' : 'Disabled'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Automated Ingestion */}
      {(user.role === 'OWNER' || user.role === 'ADMIN') && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5" />
              Automatic Import
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Automatic Import & Tax Transfer</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Automatically import transactions from your connected software and move tax funds
                  to trust accounts on a schedule.
                </p>
              </div>
              <Button
                variant={orgSettingsData?.settings?.autoIngestEnabled ? 'default' : 'outline'}
                size="sm"
                onClick={() =>
                  void updateOrgSettingField(
                    {
                      autoIngestEnabled: !orgSettingsData?.settings?.autoIngestEnabled,
                      autoSweepEnabled:
                        !orgSettingsData?.settings?.autoIngestEnabled ||
                        orgSettingsData?.settings?.autoSweepEnabled,
                    },
                    'Automatic Import Updated',
                    `Automatic import has been ${orgSettingsData?.settings?.autoIngestEnabled ? 'disabled' : 'enabled'}.`,
                  )
                }
                disabled={isReadOnly}
              >
                {orgSettingsData?.settings?.autoIngestEnabled ? 'Enabled' : 'Disabled'}
              </Button>
            </div>

            {orgSettingsData?.settings?.autoIngestEnabled && (
              <div className="space-y-4 pt-3 border-t">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">How Often</label>
                    <select
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                      value={orgSettingsData?.settings?.sweepFrequency ?? 'MONTHLY'}
                      onChange={(e) =>
                        void updateOrgSettingField(
                          {
                            sweepFrequency: e.target.value as 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY',
                          },
                          'Transfer Schedule Updated',
                          `Transfer schedule set to ${e.target.value.toLowerCase()}.`,
                        )
                      }
                      disabled={isReadOnly}
                    >
                      <option value="WEEKLY">Weekly</option>
                      <option value="FORTNIGHTLY">Fortnightly</option>
                      <option value="MONTHLY">Monthly</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Tax Types</label>
                    <div className="flex flex-col gap-1 mt-1">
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
                            checked={
                              orgSettingsData?.settings?.enabledTaxTypes?.includes(value) ?? false
                            }
                            onChange={(e) => {
                              const current = orgSettingsData?.settings?.enabledTaxTypes ?? [];
                              const next = e.target.checked
                                ? [...current, value]
                                : current.filter((t: string) => t !== value);
                              void updateOrgSettingField(
                                { enabledTaxTypes: next },
                                'Tax Types Updated',
                                'Enabled tax types updated.',
                              );
                            }}
                            disabled={isReadOnly}
                            className="rounded"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Import</span>
                    <span>
                      {orgSettingsData?.settings?.lastIngestAt
                        ? new Date(orgSettingsData.settings.lastIngestAt).toLocaleString()
                        : 'Never'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Financial Year Rules */}
      {(user.role === 'OWNER' || user.role === 'ADMIN') && (
        <TaxSpecCard client={client} showSuccess={showSuccess} showError={showError} />
      )}

      {/* Payments */}
      {(user.role === 'OWNER' || user.role === 'ADMIN') && (
        <Card>
          <CardHeader>
            <CardTitle>Payments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium">PayTo Automatic Payments</h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Automatically pay your BAS using PayTo real-time payments.
                </p>
              </div>
              <Button
                variant={payToEnabled ? 'default' : 'outline'}
                size="sm"
                onClick={handlePayToToggle}
                disabled={updateOrgSettings.isPending}
                loading={updateOrgSettings.isPending}
              >
                {payToEnabled ? 'Enabled' : 'Disabled'}
              </Button>
            </div>
            {payToEnabled && (
              <div className="rounded-lg bg-muted/50 p-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Trust Account BSB</span>
                  <span className="font-mono text-xs">
                    {orgSettingsData?.settings?.trustAccountBSB || 'Not configured'}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Trust Account</span>
                  <span className="font-mono text-xs">
                    {orgSettingsData?.settings?.trustAccountNumber || 'Not configured'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground pt-1">
                  Manage agreements and payments from the PayTo page.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Desktop Settings (only visible in Electron) */}
      {window.desktop?.isDesktop && <DesktopSettingsCard />}

      {/* Simplified Navigation (OWNER, ADMIN, MEMBER) */}
      {(user.role === 'OWNER' || user.role === 'ADMIN' || user.role === 'MEMBER') && (
        <SimplifiedNavCard />
      )}

      {/* Guided Tour */}
      <Card>
        <CardHeader>
          <CardTitle>Guided Tour</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Restart the interactive platform tour to learn about key features and navigation.
          </p>
          <Button variant="outline" size="sm" onClick={() => tour.start()}>
            Restart Tour
          </Button>
        </CardContent>
      </Card>

      {/* Theme */}
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <CardContent>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-muted-foreground">Theme</legend>
            <div className="flex gap-2" role="group" aria-label="Theme selection">
              {(['light', 'dark', 'system'] as Theme[]).map((t) => (
                <Button
                  key={t}
                  variant={theme === t ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handleThemeChange(t)}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </Button>
              ))}
            </div>
          </fieldset>
        </CardContent>
      </Card>

      {/* Application */}
      <Card>
        <CardHeader>
          <CardTitle>Application</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="Application details">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Version</dt>
              <dd className="mt-1 text-sm">{__APP_VERSION__}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">API Endpoint</dt>
              <dd className="mt-1 text-sm font-mono text-xs">
                {window.desktop?.apiUrl || import.meta.env.VITE_API_URL || window.location.origin}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Demo Data Management */}
      <Card className="border-amber-200 dark:border-amber-900" data-tour="settings-demo">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              Demo Data
              <Badge variant="warning">Demo</Badge>
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Demo Workflow Reset */}
          <div className="flex items-center justify-between rounded-lg bg-muted/50 p-4">
            <div>
              <h4 className="text-sm font-medium">Demo Workflow Checklist</h4>
              <p className="text-xs text-muted-foreground mt-1">
                Reset all progress in the dashboard workflow guide so you can walk through it again.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                localStorage.removeItem('cc_demo_guide_dismissed');
                localStorage.removeItem('cc_demo_progress');
                window.dispatchEvent(new CustomEvent('demo-progress-updated'));
                showSuccess('Workflow Reset', 'Demo workflow checklist has been reset.');
              }}
            >
              Reset Workflow
            </Button>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Reset the demo environment with a pre-built dataset. This will replace all current
              demo data with the selected dataset.
            </p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span
                className={`inline-flex items-center gap-1.5 ${selectedDataset ? 'text-green-600 dark:text-green-400' : 'font-semibold text-foreground'}`}
              >
                <span
                  className={`inline-flex items-center justify-center h-5 w-5 rounded-full text-[10px] font-bold ${selectedDataset ? 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300' : 'bg-primary text-primary-foreground'}`}
                >
                  1
                </span>
                Select a dataset
              </span>
              <span className="text-muted-foreground/40" aria-hidden="true">
                &rarr;
              </span>
              <span
                className={`inline-flex items-center gap-1.5 ${selectedDataset && !confirmReset ? 'font-semibold text-foreground' : ''}`}
              >
                <span
                  className={`inline-flex items-center justify-center h-5 w-5 rounded-full text-[10px] font-bold ${confirmReset ? 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300' : selectedDataset ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                >
                  2
                </span>
                Apply &amp; confirm
              </span>
            </div>
          </div>

          {/* Dataset Selection */}
          <div className="grid gap-4 md:grid-cols-3">
            {datasets.map((ds) => (
              <button
                key={ds.id}
                onClick={() => {
                  setSelectedDataset(ds.id);
                  setConfirmReset(false);
                }}
                className={`text-left rounded-lg border-2 p-4 transition-all ${
                  selectedDataset === ds.id
                    ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
                    : 'border-transparent bg-muted/30 hover:bg-muted/60'
                }`}
                aria-label={`Select dataset: ${ds.name}`}
                aria-pressed={selectedDataset === ds.id}
              >
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-semibold text-sm">{ds.name}</h4>
                  {selectedDataset === ds.id && (
                    <Badge variant="default" className="text-[10px]">
                      Selected
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1 mb-3">{ds.description}</p>
                <div className="flex flex-wrap gap-1">
                  {ds.features.slice(0, 4).map((f) => (
                    <Badge key={f} variant="secondary" className="text-[10px]">
                      {f}
                    </Badge>
                  ))}
                  {ds.features.length > 4 && (
                    <Badge variant="secondary" className="text-[10px]">
                      +{ds.features.length - 4} more
                    </Badge>
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Selected Dataset — Apply & Confirm */}
          {selected ? (
            <div
              className={`rounded-lg p-4 space-y-3 ${confirmReset ? 'bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800' : 'bg-muted/50'}`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold">{selected.name}</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {selected.features.length} modules &middot; All existing demo data will be
                    replaced
                  </p>
                </div>
                {!confirmReset ? (
                  <Button onClick={() => setConfirmReset(true)} disabled={isReadOnly}>
                    Apply Dataset
                  </Button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-amber-600 dark:text-amber-400 font-medium">
                      Replace all data?
                    </span>
                    <Button variant="outline" size="sm" onClick={() => setConfirmReset(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="default"
                      onClick={handleReset}
                      disabled={resetDemo.isPending}
                      loading={resetDemo.isPending}
                    >
                      Confirm Reset
                    </Button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selected.features.map((f) => (
                  <Badge key={f} variant="secondary">
                    {f}
                  </Badge>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border-2 border-dashed border-muted-foreground/20 p-4 text-center">
              <p className="text-sm text-muted-foreground">
                Select a dataset above to see its contents and apply it.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
      {/* Production Transition Wizard */}
      {showTransitionWizard && (
        <ProductionTransitionWizard
          orgSettings={orgSettingsData?.settings}
          onConfirm={async () => {
            setShowTransitionWizard(false);
            setTogglingPrototype(true);
            try {
              await togglePrototypeMode();
            } catch (err) {
              showError(
                'Toggle Failed',
                err instanceof Error ? err.message : 'Failed to toggle mode',
              );
              setTogglingPrototype(false);
            }
          }}
          onCancel={() => setShowTransitionWizard(false)}
        />
      )}
    </div>
  );
}
