// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Desktop Settings Card
 *
 * System tray, auto-start, and notification preferences.
 * Only rendered when running inside Electron (window.desktop.isDesktop).
 */

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Monitor } from 'lucide-react';

export function DesktopSettingsCard() {
  const [settings, setSettings] = useState<DesktopSettings | null>(null);
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const s = await window.desktop?.getDesktopSettings?.();
        const al = await window.desktop?.getAutoLaunchEnabled?.();
        if (s) setSettings(s);
        if (al !== undefined) setAutoLaunch(al);
      } catch {
        // Not available — ignore
      }
      setLoading(false);
    }
    load();
  }, []);

  if (loading || !settings) return null;

  const update = async (patch: Partial<DesktopSettings>) => {
    try {
      const updated = await window.desktop?.setDesktopSettings?.(patch);
      if (updated) setSettings(updated);
    } catch {
      // Ignore
    }
  };

  const updateNotification = async (patch: Partial<DesktopSettings['notifications']>) => {
    try {
      const updated = await window.desktop?.setDesktopSettings?.({
        notifications: { ...settings.notifications, ...patch },
      });
      if (updated) setSettings(updated);
    } catch {
      // Ignore
    }
  };

  const toggleAutoLaunch = async () => {
    try {
      const newVal = !autoLaunch;
      await window.desktop?.setAutoLaunchEnabled?.(newVal);
      setAutoLaunch(newVal);
    } catch {
      // Ignore
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Monitor className="h-5 w-5" />
          Desktop Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Launch at Startup */}
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-medium">Launch at Startup</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Start ClearCompliance automatically when you log in to your computer.
            </p>
          </div>
          <Button variant={autoLaunch ? 'default' : 'outline'} size="sm" onClick={toggleAutoLaunch}>
            {autoLaunch ? 'Enabled' : 'Disabled'}
          </Button>
        </div>

        {/* Minimize to Tray */}
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-medium">Minimize to Tray</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Keep ClearCompliance running in the system tray when the window is closed.
            </p>
          </div>
          <Button
            variant={settings.minimizeToTray ? 'default' : 'outline'}
            size="sm"
            onClick={() => update({ minimizeToTray: !settings.minimizeToTray })}
          >
            {settings.minimizeToTray ? 'Enabled' : 'Disabled'}
          </Button>
        </div>

        {/* Notifications Section */}
        <div className="border-t pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-medium">Desktop Notifications</h4>
              <p className="text-xs text-muted-foreground mt-1">
                Show Windows notifications for compliance alerts and deadlines.
              </p>
            </div>
            <Button
              variant={settings.notifications.enabled ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateNotification({ enabled: !settings.notifications.enabled })}
            >
              {settings.notifications.enabled ? 'Enabled' : 'Disabled'}
            </Button>
          </div>

          {settings.notifications.enabled && (
            <div className="space-y-2 pl-4 border-l-2 border-muted">
              {[
                {
                  key: 'criticalAlerts' as const,
                  label: 'Critical Alerts',
                  desc: 'Compliance failures and critical issues',
                },
                {
                  key: 'warningAlerts' as const,
                  label: 'Warning Alerts',
                  desc: 'Potential compliance risks',
                },
                {
                  key: 'basDeadlines' as const,
                  label: 'BAS Deadlines',
                  desc: 'Upcoming obligation due dates',
                },
                {
                  key: 'paymentEvents' as const,
                  label: 'Payment Events',
                  desc: 'Payment successes and failures',
                },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-center justify-between">
                  <div>
                    <span className="text-sm">{label}</span>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <Button
                    variant={settings.notifications[key] ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => updateNotification({ [key]: !settings.notifications[key] })}
                  >
                    {settings.notifications[key] ? 'On' : 'Off'}
                  </Button>
                </div>
              ))}

              {/* Quiet Hours */}
              <div className="pt-2 space-y-2">
                <h4 className="text-sm font-medium">Quiet Hours</h4>
                <p className="text-xs text-muted-foreground">
                  Suppress notifications during these hours. Leave empty for always-on.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={settings.notifications.quietHoursStart || ''}
                    onChange={(e) =>
                      updateNotification({
                        quietHoursStart: e.target.value || null,
                      })
                    }
                    className="rounded-md border bg-background px-2 py-1 text-sm"
                  />
                  <span className="text-sm text-muted-foreground">to</span>
                  <input
                    type="time"
                    value={settings.notifications.quietHoursEnd || ''}
                    onChange={(e) =>
                      updateNotification({
                        quietHoursEnd: e.target.value || null,
                      })
                    }
                    className="rounded-md border bg-background px-2 py-1 text-sm"
                  />
                  {(settings.notifications.quietHoursStart ||
                    settings.notifications.quietHoursEnd) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateNotification({
                          quietHoursStart: null,
                          quietHoursEnd: null,
                        })
                      }
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
