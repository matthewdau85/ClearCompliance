// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Monitor Dashboard
 *
 * Owner-only page for monitoring ATO page changes, health status,
 * event history, and managing custom monitored URLs.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useMemo, useRef } from 'react';
import {
  Radar,
  Play,
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Globe,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { HelpPanel } from '@/components/shared';
import { useAuth } from '@/contexts/AuthContext';
import { useApiClient } from '@/api/context';
import {
  useAtoMonitorStatus,
  useAtoMonitorEvents,
  useTriggerAtoMonitorCheck,
  useAddAtoMonitorUrl,
  useUpdateAtoMonitorUrl,
  useDeleteAtoMonitorUrl,
  useSeedAtoMonitorDefaults,
} from '@/api/hooks';
import { useToast } from '@/components/shared';
import type { AtoMonitor, AtoMonitorEvent } from '@/api/client';
import { useFocusTrap } from '@/hooks/useFocusTrap';

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 0 || date.getTime() === 0) return 'Never';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function StatusBadge({ monitor }: { monitor: AtoMonitor }) {
  if (!monitor.enabled) {
    return <Badge className="bg-gray-100 text-gray-600">Disabled</Badge>;
  }
  if (!monitor.lastStatusCode || monitor.lastStatusCode === 0) {
    return <Badge className="bg-blue-100 text-blue-700">Pending</Badge>;
  }
  if (monitor.lastStatusCode >= 200 && monitor.lastStatusCode < 300) {
    return <Badge className="bg-green-100 text-green-700">Healthy</Badge>;
  }
  if (monitor.lastStatusCode >= 500) {
    return <Badge className="bg-red-100 text-red-700">Error</Badge>;
  }
  return <Badge className="bg-amber-100 text-amber-700">Warning</Badge>;
}

function EventTypeBadge({ eventType }: { eventType: string }) {
  switch (eventType) {
    case 'CHECK_OK':
      return (
        <span className="inline-flex items-center gap-1 text-green-600 text-sm">
          <CheckCircle2 className="h-3.5 w-3.5" /> OK
        </span>
      );
    case 'CHANGE_DETECTED':
      return (
        <span className="inline-flex items-center gap-1 text-amber-600 text-sm font-medium">
          <AlertTriangle className="h-3.5 w-3.5" /> Changed
        </span>
      );
    case 'CHECK_FAILED':
      return (
        <span className="inline-flex items-center gap-1 text-red-600 text-sm">
          <XCircle className="h-3.5 w-3.5" /> Failed
        </span>
      );
    case 'CREATED':
      return (
        <span className="inline-flex items-center gap-1 text-blue-600 text-sm">
          <Plus className="h-3.5 w-3.5" /> Created
        </span>
      );
    case 'DELETED':
      return (
        <span className="inline-flex items-center gap-1 text-gray-500 text-sm">
          <Trash2 className="h-3.5 w-3.5" /> Deleted
        </span>
      );
    default:
      return <span className="text-sm text-muted-foreground">{eventType}</span>;
  }
}

export function AtoMonitorPage() {
  const { user } = useAuth();
  const client = useApiClient();
  const { success: showSuccess, error: showError } = useToast();

  const { data: statusData, isLoading } = useAtoMonitorStatus(client);
  const { data: eventsData } = useAtoMonitorEvents(client, undefined, 100);
  const triggerCheck = useTriggerAtoMonitorCheck(client);
  const addUrl = useAddAtoMonitorUrl(client);
  const updateUrl = useUpdateAtoMonitorUrl(client);
  const deleteUrl = useDeleteAtoMonitorUrl(client);
  const seedDefaults = useSeedAtoMonitorDefaults(client);

  const monitors = statusData?.monitors || [];
  const events = eventsData?.events || [];

  const [expandedMonitor, setExpandedMonitor] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editMonitor, setEditMonitor] = useState<AtoMonitor | null>(null);
  const [formUrl, setFormUrl] = useState('');
  const [formName, setFormName] = useState('');
  const [formFrequency, setFormFrequency] = useState('daily');
  const [formEnabled, setFormEnabled] = useState(true);

  const addModalRef = useRef<HTMLDivElement>(null);
  useFocusTrap(addModalRef, !!showAddModal, () => setShowAddModal(false));

  // Summary stats
  const stats = useMemo(() => {
    const total = monitors.length;
    const healthy = monitors.filter(
      (m) => m.enabled && m.lastStatusCode && m.lastStatusCode >= 200 && m.lastStatusCode < 300,
    ).length;
    const changed = events.filter((e) => e.eventType === 'CHANGE_DETECTED').length;
    const errors = monitors.filter(
      (m) => m.enabled && m.lastStatusCode && (m.lastStatusCode >= 400 || m.lastStatusCode === 0),
    ).length;
    return { total, healthy, changed, errors };
  }, [monitors, events]);

  // Events grouped by monitorId
  const eventsByMonitor = useMemo(() => {
    const map = new Map<string, AtoMonitorEvent[]>();
    for (const evt of events) {
      const list = map.get(evt.monitorId) || [];
      list.push(evt);
      map.set(evt.monitorId, list);
    }
    return map;
  }, [events]);

  // Access guard
  if (user.role !== 'OWNER') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Radar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-semibold">Access Restricted</h2>
          <p className="text-muted-foreground mt-2">
            The ATO Monitor is only available to organisation owners.
          </p>
        </div>
      </div>
    );
  }

  const handleRunAll = async () => {
    try {
      const result = await triggerCheck.mutateAsync(undefined);
      showSuccess('Check Complete', `Checked ${result.checked} URLs, ${result.changed} changed.`);
    } catch {
      showError('Check Failed', 'Failed to run monitor checks.');
    }
  };

  const handleCheckSingle = async (id: string) => {
    try {
      await triggerCheck.mutateAsync(id);
      showSuccess('Check Complete', 'URL checked successfully.');
    } catch {
      showError('Check Failed', 'Failed to check this URL.');
    }
  };

  const handleSeed = async () => {
    try {
      const result = await seedDefaults.mutateAsync();
      showSuccess('Seed Complete', `${result.seeded} default URLs seeded.`);
    } catch {
      showError('Seed Failed', 'Failed to seed default URLs.');
    }
  };

  const openAddModal = () => {
    setFormUrl('');
    setFormName('');
    setFormFrequency('daily');
    setFormEnabled(true);
    setEditMonitor(null);
    setShowAddModal(true);
  };

  const openEditModal = (monitor: AtoMonitor) => {
    setFormUrl(monitor.url);
    setFormName(monitor.name);
    setFormFrequency(monitor.checkFrequency);
    setFormEnabled(monitor.enabled);
    setEditMonitor(monitor);
    setShowAddModal(true);
  };

  const handleSaveUrl = async () => {
    if (editMonitor) {
      try {
        await updateUrl.mutateAsync({
          id: editMonitor.id,
          data: { name: formName, checkFrequency: formFrequency, enabled: formEnabled },
        });
        showSuccess('Updated', 'Monitor settings updated.');
        setShowAddModal(false);
      } catch {
        showError('Update Failed', 'Failed to update monitor.');
      }
    } else {
      if (!formUrl || !formName) return;
      try {
        await addUrl.mutateAsync({ url: formUrl, name: formName, checkFrequency: formFrequency });
        showSuccess('Added', 'Custom URL added to monitor.');
        setShowAddModal(false);
      } catch {
        showError('Add Failed', 'Failed to add URL. It may already be monitored.');
      }
    }
  };

  const handleDelete = async (monitor: AtoMonitor) => {
    if (!monitor.isCustom) {
      showError('Cannot Delete', 'Built-in monitor URLs cannot be deleted.');
      return;
    }
    try {
      await deleteUrl.mutateAsync(monitor.id);
      showSuccess('Deleted', `"${monitor.name}" removed from monitoring.`);
    } catch {
      showError('Delete Failed', 'Failed to delete monitor.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <Radar className="h-8 w-8" />
            ATO Monitor
          </h1>
          <p className="text-muted-foreground">
            Track ATO page changes, check health status, and manage monitored URLs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="ato-monitor" />
          {monitors.length === 0 && (
            <Button variant="outline" onClick={handleSeed} loading={seedDefaults.isPending}>
              Seed Defaults
            </Button>
          )}
          <Button variant="outline" onClick={openAddModal}>
            <Plus className="h-4 w-4 mr-1" />
            Add URL
          </Button>
          <Button onClick={handleRunAll} loading={triggerCheck.isPending}>
            <Play className="h-4 w-4 mr-1" />
            Run All Checks
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Globe className="h-8 w-8 text-blue-500" />
              <div>
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-sm text-muted-foreground">Total URLs</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-8 w-8 text-green-500" />
              <div>
                <p className="text-2xl font-bold">{stats.healthy}</p>
                <p className="text-sm text-muted-foreground">Healthy</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-8 w-8 text-amber-500" />
              <div>
                <p className="text-2xl font-bold">{stats.changed}</p>
                <p className="text-sm text-muted-foreground">Changes</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <XCircle className="h-8 w-8 text-red-500" />
              <div>
                <p className="text-2xl font-bold">{stats.errors}</p>
                <p className="text-sm text-muted-foreground">Errors</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monitor Table */}
      <Card>
        <CardHeader>
          <CardTitle>Monitored URLs</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading monitors...
            </p>
          ) : monitors.length === 0 ? (
            <div className="text-center py-8">
              <Radar className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground mb-4">
                No monitored URLs. Seed the defaults or add a custom URL.
              </p>
              <Button onClick={handleSeed} loading={seedDefaults.isPending}>
                Seed Default URLs
              </Button>
            </div>
          ) : (
            <div className="space-y-1">
              {monitors.map((monitor) => {
                const isExpanded = expandedMonitor === monitor.id;
                const monitorEvents = eventsByMonitor.get(monitor.id) || [];

                return (
                  <div key={monitor.id} className="border rounded-lg">
                    {/* Monitor Row */}
                    <div
                      className="flex items-center gap-4 p-4 cursor-pointer hover:bg-muted/50"
                      onClick={() => setExpandedMonitor(isExpanded ? null : monitor.id)}
                    >
                      <div className="shrink-0">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{monitor.name}</span>
                          {!monitor.isCustom && (
                            <Badge variant="outline" className="text-xs">
                              Built-in
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">{monitor.url}</p>
                      </div>
                      <div className="hidden sm:block">
                        <StatusBadge monitor={monitor} />
                      </div>
                      <div className="hidden md:block text-sm text-muted-foreground w-16 text-right">
                        {monitor.lastResponseMs != null ? `${monitor.lastResponseMs}ms` : '—'}
                      </div>
                      <div className="hidden md:block text-sm text-muted-foreground w-20 text-right">
                        <div className="flex items-center gap-1 justify-end">
                          <Clock className="h-3 w-3" />
                          {formatRelativeTime(monitor.lastChecked)}
                        </div>
                      </div>
                      <div className="hidden lg:block text-sm text-muted-foreground w-16 text-center">
                        {monitor.checkFrequency}
                      </div>
                      <div className="hidden lg:block text-sm w-16 text-center">
                        <span
                          className={
                            monitor.uptimePercent >= 95
                              ? 'text-green-600'
                              : monitor.uptimePercent >= 80
                                ? 'text-amber-600'
                                : 'text-red-600'
                          }
                        >
                          {monitor.uptimePercent}%
                        </span>
                      </div>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCheckSingle(monitor.id)}
                          disabled={triggerCheck.isPending}
                          title="Check now"
                        >
                          <Play className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(monitor)}
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        {monitor.isCustom && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(monitor)}
                            title="Delete"
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <a
                          href={monitor.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center h-8 w-8 rounded-md hover:bg-muted"
                          title="Open URL"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                        </a>
                      </div>
                    </div>

                    {/* Expanded Event Timeline */}
                    {isExpanded && (
                      <div className="border-t bg-muted/30 p-4">
                        <h4 className="text-sm font-medium mb-3">Recent Events</h4>
                        {monitorEvents.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No events recorded yet. Run a check to get started.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {monitorEvents.slice(0, 10).map((evt) => (
                              <div
                                key={evt.id}
                                className="flex items-center gap-4 text-sm py-1.5 border-b border-muted last:border-0"
                              >
                                <div className="w-24">
                                  <EventTypeBadge eventType={evt.eventType} />
                                </div>
                                <div className="text-muted-foreground w-20">
                                  {evt.statusCode ? `HTTP ${evt.statusCode}` : '—'}
                                </div>
                                <div className="text-muted-foreground w-16 text-right">
                                  {evt.responseMs != null ? `${evt.responseMs}ms` : '—'}
                                </div>
                                {evt.eventType === 'CHANGE_DETECTED' && (
                                  <div className="text-xs text-amber-600 font-mono truncate flex-1">
                                    {evt.previousHash?.slice(0, 8)}... &rarr;{' '}
                                    {evt.newHash?.slice(0, 8)}...
                                  </div>
                                )}
                                {evt.errorMessage && (
                                  <div className="text-xs text-red-600 truncate flex-1">
                                    {evt.errorMessage}
                                  </div>
                                )}
                                {evt.eventType === 'CHECK_OK' && <div className="flex-1" />}
                                <div className="text-muted-foreground text-xs w-24 text-right">
                                  {formatRelativeTime(evt.createdAt)}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit URL Modal */}
      {showAddModal && (
        <div
          ref={addModalRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={editMonitor ? 'Edit Monitor' : 'Add Monitor URL'}
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowAddModal(false)} />
          <Card className="relative z-10 max-w-lg w-full mx-4">
            <CardHeader>
              <CardTitle>{editMonitor ? 'Edit Monitor' : 'Add Monitored URL'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!editMonitor && (
                <div>
                  <label htmlFor="monitor-url" className="block text-sm font-medium mb-1">
                    URL
                  </label>
                  <input
                    id="monitor-url"
                    type="url"
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="https://www.ato.gov.au/..."
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                    aria-required="true"
                  />
                </div>
              )}
              <div>
                <label htmlFor="monitor-name" className="block text-sm font-medium mb-1">
                  Name
                </label>
                <input
                  id="monitor-name"
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Super Guarantee Rate"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                />
              </div>
              <div>
                <label htmlFor="monitor-frequency" className="block text-sm font-medium mb-1">
                  Check Frequency
                </label>
                <select
                  id="monitor-frequency"
                  value={formFrequency}
                  onChange={(e) => setFormFrequency(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                >
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
              {editMonitor && (
                <div className="flex items-center gap-2">
                  <input
                    id="monitor-enabled"
                    type="checkbox"
                    checked={formEnabled}
                    onChange={(e) => setFormEnabled(e.target.checked)}
                    className="rounded"
                  />
                  <label htmlFor="monitor-enabled" className="text-sm">
                    Enabled
                  </label>
                </div>
              )}
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveUrl}
                  disabled={
                    (!editMonitor && (!formUrl || !formName)) ||
                    addUrl.isPending ||
                    updateUrl.isPending
                  }
                  loading={addUrl.isPending || updateUrl.isPending}
                >
                  {editMonitor ? 'Save' : 'Add'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
