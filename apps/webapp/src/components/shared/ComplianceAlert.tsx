// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Compliance Alert Component (UX-C5)
 *
 * Displays explainable alerts with:
 * - Rule violated
 * - Evidence inputs
 * - Required remediation
 * - Acknowledgement flow (recorded as audit event)
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import {
  AlertTriangle,
  AlertCircle,
  Info,
  XCircle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export type AlertSeverity = 'info' | 'warning' | 'error' | 'critical';

export interface ComplianceRule {
  id: string;
  name: string;
  description?: string;
}

export interface AlertEvidence {
  label: string;
  expected?: string;
  actual?: string;
  variance?: string;
  threshold?: string;
  [key: string]: string | undefined;
}

export interface ComplianceAlertProps {
  rule: ComplianceRule;
  severity: AlertSeverity;
  evidence: AlertEvidence[];
  remediation: string;
  timestamp?: string;
  onAcknowledge?: (reason: string) => Promise<void>;
  acknowledged?: boolean;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  acknowledgedReason?: string;
}

const severityConfig: Record<
  AlertSeverity,
  {
    icon: typeof AlertTriangle;
    bgClass: string;
    borderClass: string;
    titleClass: string;
    textClass: string;
  }
> = {
  info: {
    icon: Info,
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
    titleClass: 'text-blue-800',
    textClass: 'text-blue-700',
  },
  warning: {
    icon: AlertTriangle,
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    titleClass: 'text-amber-800',
    textClass: 'text-amber-700',
  },
  error: {
    icon: AlertCircle,
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
    titleClass: 'text-red-800',
    textClass: 'text-red-700',
  },
  critical: {
    icon: XCircle,
    bgClass: 'bg-red-100',
    borderClass: 'border-red-300',
    titleClass: 'text-red-900',
    textClass: 'text-red-800',
  },
};

export function ComplianceAlert({
  rule,
  severity,
  evidence,
  remediation,
  timestamp,
  onAcknowledge,
  acknowledged = false,
  acknowledgedAt,
  acknowledgedBy,
  acknowledgedReason,
}: ComplianceAlertProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showAckForm, setShowAckForm] = useState(false);
  const [ackReason, setAckReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [ackError, setAckError] = useState('');

  const config = severityConfig[severity];
  const Icon = config.icon;

  const handleAcknowledge = async () => {
    if (!onAcknowledge || !ackReason.trim()) return;

    setIsSubmitting(true);
    setAckError('');
    try {
      await onAcknowledge(ackReason);
      setShowAckForm(false);
      setAckReason('');
    } catch (error) {
      setAckError(error instanceof Error ? error.message : 'Failed to record acknowledgement');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={cn('rounded-lg border p-4', config.bgClass, config.borderClass)}>
      {/* Header */}
      <div className="flex items-start gap-3">
        <Icon className={cn('h-5 w-5 mt-0.5 flex-shrink-0', config.titleClass)} />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className={cn('font-medium', config.titleClass)}>{rule.name}</p>
              <p className={cn('text-xs', config.textClass)}>{rule.id}</p>
            </div>
            <div className="flex items-center gap-2">
              {acknowledged && (
                <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded">
                  <CheckCircle className="h-3 w-3" />
                  Acknowledged
                </span>
              )}
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className={cn('p-1 rounded hover:bg-black/5', config.textClass)}
              >
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {rule.description && (
            <p className={cn('text-sm mt-1', config.textClass)}>{rule.description}</p>
          )}

          {timestamp && (
            <p className={cn('text-xs mt-1 opacity-75', config.textClass)}>
              {new Date(timestamp).toLocaleString()}
            </p>
          )}
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-black/10 space-y-4">
          {/* Evidence */}
          <div>
            <h4 className={cn('text-sm font-medium mb-2', config.titleClass)}>Evidence</h4>
            <div className="space-y-2">
              {evidence.map((item, idx) => (
                <div key={idx} className="bg-white/50 rounded p-3 text-sm space-y-1">
                  <p className={cn('font-medium', config.titleClass)}>{item.label}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {item.expected && (
                      <div>
                        <span className="text-muted-foreground">Expected:</span>{' '}
                        <span className="font-mono">{item.expected}</span>
                      </div>
                    )}
                    {item.actual && (
                      <div>
                        <span className="text-muted-foreground">Actual:</span>{' '}
                        <span className="font-mono">{item.actual}</span>
                      </div>
                    )}
                    {item.variance && (
                      <div>
                        <span className="text-muted-foreground">Variance:</span>{' '}
                        <span className="font-mono">{item.variance}</span>
                      </div>
                    )}
                    {item.threshold && (
                      <div>
                        <span className="text-muted-foreground">Threshold:</span>{' '}
                        <span className="font-mono">{item.threshold}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Remediation */}
          <div>
            <h4 className={cn('text-sm font-medium mb-2', config.titleClass)}>
              Required Remediation
            </h4>
            <p className={cn('text-sm', config.textClass)}>{remediation}</p>
          </div>

          {/* Acknowledgement Section */}
          {acknowledged ? (
            <div className="bg-green-50 border border-green-200 rounded p-3">
              <h4 className="text-sm font-medium text-green-800 mb-1">Acknowledgement Recorded</h4>
              <p className="text-xs text-green-700">
                Acknowledged by {acknowledgedBy || 'User'} on{' '}
                {acknowledgedAt ? new Date(acknowledgedAt).toLocaleString() : 'N/A'}
              </p>
              {acknowledgedReason && (
                <p className="text-sm text-green-700 mt-2 italic">"{acknowledgedReason}"</p>
              )}
            </div>
          ) : (
            onAcknowledge && (
              <div>
                {showAckForm ? (
                  <div className="space-y-3">
                    <textarea
                      value={ackReason}
                      onChange={(e) => setAckReason(e.target.value)}
                      placeholder="Enter reason for acknowledgement (will be recorded in audit log)..."
                      className="w-full p-2 text-sm border rounded resize-none"
                      rows={2}
                    />
                    {ackError && <p className="text-xs text-destructive">{ackError}</p>}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={handleAcknowledge}
                        disabled={!ackReason.trim() || isSubmitting}
                      >
                        {isSubmitting ? 'Recording...' : 'Submit Acknowledgement'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setShowAckForm(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setShowAckForm(true)}>
                    Acknowledge Alert
                  </Button>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

// Utility component for displaying multiple alerts
export interface ComplianceAlertListProps {
  alerts: ComplianceAlertProps[];
  onAcknowledge?: (alertId: string, reason: string) => Promise<void>;
}

export function ComplianceAlertList({ alerts, onAcknowledge }: ComplianceAlertListProps) {
  if (alerts.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No compliance alerts</div>;
  }

  return (
    <div className="space-y-3">
      {alerts.map((alert, idx) => (
        <ComplianceAlert
          key={`${alert.rule.id}-${idx}`}
          {...alert}
          onAcknowledge={
            onAcknowledge ? (reason) => onAcknowledge(alert.rule.id, reason) : undefined
          }
        />
      ))}
    </div>
  );
}
