// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Inline Evidence Trigger
 *
 * "Generate Evidence Pack" button with progress indicator.
 * Used in workflow step 5 for in-page evidence generation.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileCheck, ArrowRight, Loader2, CheckCircle, AlertCircle, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useApiClient, useGenerateEvidence, useEvidencePacks } from '@/api/hooks';

interface InlineEvidenceTriggerProps {
  periodId: string;
  basId: string;
  hasBasLodged: boolean;
  atoReferenceNumber: string | null;
}

export function InlineEvidenceTrigger({
  periodId,
  basId,
  hasBasLodged,
  atoReferenceNumber,
}: InlineEvidenceTriggerProps) {
  const client = useApiClient();
  const generateEvidence = useGenerateEvidence(client);
  const { data: evidenceData } = useEvidencePacks(client, periodId);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const existingPacks = evidenceData?.packs ?? [];
  const hasExistingPack = existingPacks.length > 0;

  const handleGenerate = async () => {
    setResult(null);
    try {
      await generateEvidence.mutateAsync(periodId);
      setResult({ ok: true, message: 'Evidence pack generated successfully' });
    } catch (err) {
      setResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to generate evidence pack',
      });
    }
  };

  return (
    <section className="space-y-3" aria-label="Evidence and lodgement">
      <h3 className="sr-only">Evidence and Lodgement</h3>
      {/* Lodge status */}
      <div className="flex items-center gap-3">
        {hasBasLodged ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400 px-3 py-1 text-sm font-medium">
            <CheckCircle className="h-4 w-4" />
            BAS Lodged
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-1 text-sm font-medium">
            <Send className="h-4 w-4" />
            Ready to Lodge
          </span>
        )}
        {atoReferenceNumber && (
          <span className="text-sm text-muted-foreground">ATO Ref: {atoReferenceNumber}</span>
        )}
      </div>

      {/* Evidence pack generation */}
      {hasBasLodged && (
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant={hasExistingPack ? 'outline' : 'default'}
            onClick={handleGenerate}
            disabled={generateEvidence.isPending}
          >
            {generateEvidence.isPending ? (
              <>
                <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <FileCheck className="mr-1.5 h-3 w-3" />
                {hasExistingPack ? 'Regenerate Evidence Pack' : 'Generate Evidence Pack'}
              </>
            )}
          </Button>
          {result && (
            <span
              className={`text-xs flex items-center gap-1 ${
                result.ok ? 'text-green-600' : 'text-red-600'
              }`}
            >
              {result.ok ? (
                <CheckCircle className="h-3 w-3" />
              ) : (
                <AlertCircle className="h-3 w-3" />
              )}
              {result.message}
            </span>
          )}
        </div>
      )}

      {/* Existing evidence packs */}
      {hasExistingPack && (
        <p className="text-xs text-muted-foreground">
          {existingPacks.length} evidence pack{existingPacks.length !== 1 ? 's' : ''} generated
        </p>
      )}

      {/* Lodge link for unlodged BAS */}
      {!hasBasLodged && (
        <Link to={`/bas?basId=${basId}&from=workflow`}>
          <Button size="sm">
            <Send className="mr-1.5 h-3 w-3" />
            Lodge BAS
            <ArrowRight className="ml-1.5 h-3 w-3" />
          </Button>
        </Link>
      )}

      {/* Evidence page link */}
      <Link to={`/evidence?periodId=${periodId}&from=workflow`}>
        <Button size="sm" variant="outline">
          <FileCheck className="mr-1.5 h-3 w-3" />
          View Evidence
          <ArrowRight className="ml-1.5 h-3 w-3" />
        </Button>
      </Link>
    </section>
  );
}
