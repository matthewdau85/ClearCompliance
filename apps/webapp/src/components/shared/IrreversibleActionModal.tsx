// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Irreversible Action Modal Component (UX-C3)
 *
 * Provides guardrails for irreversible actions like period locking.
 * Displays: Object scope, deterministic delta preview, "cannot be undone" warning,
 * and post-action link to the immutable audit event record.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle, ExternalLink, Loader2 } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

export interface ActionScope {
  periodId?: string;
  periodLabel?: string;
  entriesCount?: number;
  accountsCount?: number;
  totalDebitsCents?: number;
  totalCreditsCents?: number;
  snapshotHashPreview?: string;
}

export interface IrreversibleActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  scope: ActionScope;
  deltaPreview?: ReactNode;
  warningLevel?: 'warning' | 'critical';
  warningMessage: string;
  confirmLabel: string;
  cancelLabel?: string;
  requireCheckbox?: boolean;
  checkboxLabel?: string;
  onConfirm: () => Promise<{ auditEventId?: string } | void>;
}

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
  }).format(cents / 100);
}

function ScopeDisplay({ scope }: { scope: ActionScope }) {
  return (
    <div className="grid grid-cols-2 gap-3 text-sm">
      {scope.periodLabel && (
        <div className="col-span-2">
          <span className="text-muted-foreground">Period:</span>{' '}
          <span className="font-medium">{scope.periodLabel}</span>
        </div>
      )}
      {scope.entriesCount !== undefined && (
        <div>
          <span className="text-muted-foreground">Entries:</span>{' '}
          <span className="font-medium">{scope.entriesCount}</span>
        </div>
      )}
      {scope.accountsCount !== undefined && (
        <div>
          <span className="text-muted-foreground">Accounts:</span>{' '}
          <span className="font-medium">{scope.accountsCount}</span>
        </div>
      )}
      {scope.totalDebitsCents !== undefined && (
        <div>
          <span className="text-muted-foreground">Total Debits:</span>{' '}
          <span className="font-medium">{formatCurrency(scope.totalDebitsCents)}</span>
        </div>
      )}
      {scope.totalCreditsCents !== undefined && (
        <div>
          <span className="text-muted-foreground">Total Credits:</span>{' '}
          <span className="font-medium">{formatCurrency(scope.totalCreditsCents)}</span>
        </div>
      )}
      {scope.snapshotHashPreview && (
        <div className="col-span-2">
          <span className="text-muted-foreground">Snapshot Hash:</span>{' '}
          <span className="font-mono text-xs">{scope.snapshotHashPreview}...</span>
        </div>
      )}
    </div>
  );
}

export function IrreversibleActionModal({
  isOpen,
  onClose,
  title,
  description,
  scope,
  deltaPreview,
  warningLevel = 'warning',
  warningMessage,
  confirmLabel,
  cancelLabel = 'Cancel',
  requireCheckbox = false,
  checkboxLabel = 'I understand this action cannot be undone',
  onConfirm,
}: IrreversibleActionModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [auditEventId, setAuditEventId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleClose = () => {
    setAuditEventId(null);
    setIsChecked(false);
    setError(null);
    onClose();
  };

  useFocusTrap(dialogRef, isOpen, handleClose);

  if (!isOpen) return null;

  const canConfirm = !requireCheckbox || isChecked;

  const handleConfirm = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await onConfirm();
      if (result?.auditEventId) {
        setAuditEventId(result.auditEventId);
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  // Success state - show audit event link
  if (auditEventId) {
    return (
      <div
        ref={dialogRef}
        className="fixed inset-0 z-50 flex items-center justify-center"
        role="dialog"
        aria-modal="true"
        aria-label="Action Completed"
      >
        <div className="fixed inset-0 bg-black/50" onClick={handleClose} />
        <Card className="relative z-10 w-full max-w-md mx-4">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <CardTitle className="text-lg">Action Completed</CardTitle>
                <CardDescription>The action has been recorded</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              An immutable audit record has been created for this action.
            </p>
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <span className="text-sm">Audit Event ID:</span>
              <code className="text-xs font-mono">{auditEventId}</code>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={handleClose} className="flex-1">
                Close
              </Button>
              <Button
                onClick={() => window.open(`/audit?id=${auditEventId}`, '_blank')}
                className="flex-1"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                View Audit Record
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="irreversible-modal-title"
    >
      <div className="fixed inset-0 bg-black/50" onClick={handleClose} />
      <Card className="relative z-10 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <CardTitle id="irreversible-modal-title" className="text-xl">
            {title}
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Scope Section */}
          <div>
            <h4 className="text-sm font-medium mb-3">Action Scope</h4>
            <div className="p-3 bg-muted rounded-lg">
              <ScopeDisplay scope={scope} />
            </div>
          </div>

          {/* Delta Preview */}
          {deltaPreview && (
            <div>
              <h4 className="text-sm font-medium mb-3">Changes Preview</h4>
              <div className="p-3 bg-muted rounded-lg max-h-48 overflow-y-auto">{deltaPreview}</div>
            </div>
          )}

          {/* Warning */}
          <div
            className={cn(
              'p-4 rounded-lg border flex items-start gap-3',
              warningLevel === 'critical'
                ? 'bg-red-50 border-red-200'
                : 'bg-amber-50 border-amber-200',
            )}
          >
            <AlertTriangle
              className={cn(
                'h-5 w-5 mt-0.5 flex-shrink-0',
                warningLevel === 'critical' ? 'text-red-600' : 'text-amber-600',
              )}
            />
            <div>
              <p
                className={cn(
                  'font-medium',
                  warningLevel === 'critical' ? 'text-red-800' : 'text-amber-800',
                )}
              >
                {warningLevel === 'critical' ? 'Critical Warning' : 'Warning'}
              </p>
              <p
                className={cn(
                  'text-sm mt-1',
                  warningLevel === 'critical' ? 'text-red-700' : 'text-amber-700',
                )}
              >
                {warningMessage}
              </p>
            </div>
          </div>

          {/* Checkbox for critical actions */}
          {requireCheckbox && (
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isChecked}
                onChange={(e) => setIsChecked(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <span className="text-sm">{checkboxLabel}</span>
            </label>
          )}

          {/* Error */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={handleClose} disabled={isLoading} className="flex-1">
              {cancelLabel}
            </Button>
            <Button
              variant={warningLevel === 'critical' ? 'destructive' : 'default'}
              onClick={handleConfirm}
              disabled={isLoading || !canConfirm}
              className="flex-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                confirmLabel
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
