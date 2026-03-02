// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Unsaved Changes Confirmation Dialog
 *
 * Renders when React Router's useBlocker intercepts navigation
 * while a form has unsaved changes.
 */

import type { Blocker } from 'react-router-dom';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';

interface UnsavedChangesDialogProps {
  blocker: Blocker;
}

export function UnsavedChangesDialog({ blocker }: UnsavedChangesDialogProps) {
  if (blocker.state !== 'blocked') return null;

  return (
    <Dialog
      isOpen
      onClose={() => blocker.reset?.()}
      title="Unsaved changes"
      description="You have unsaved changes that will be lost if you leave this page."
    >
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={() => blocker.reset?.()}>
          Stay on page
        </Button>
        <Button variant="destructive" onClick={() => blocker.proceed?.()}>
          Leave page
        </Button>
      </div>
    </Dialog>
  );
}
