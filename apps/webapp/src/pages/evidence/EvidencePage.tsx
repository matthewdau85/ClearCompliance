// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Evidence Page
 *
 * Generate and download evidence packs for locked periods.
 * Lists previously generated packs with verification status.
 *
 * @module @clearcompliance/webapp
 */

import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Download,
  FileCheck,
  Shield,
  AlertCircle,
  FileJson,
  FileArchive,
  CheckCircle2,
  XCircle,
  PackageOpen,
  ArrowLeft,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  useToast,
  HelpPanel,
  ATOBanner,
  LegalDisclaimer,
  ATO_PAGE_CONTEXT,
  DetailPanel,
  DetailRow,
} from '@/components/shared';
import { usePeriods, useGenerateEvidence, useEvidencePacks, useApiClient } from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatDate } from '@/lib/utils';

interface EvidenceManifest {
  periodId: string;
  generatedAt: string;
  periodType: string;
  startDate: string;
  endDate: string;
  hash: string;
  previousHash: string | null;
  entryCount: number;
  totalDebitsCents: number;
  totalCreditsCents: number;
  snapshotHash: string;
}

interface EvidencePack {
  manifest: EvidenceManifest;
  entries: unknown[];
  snapshot: unknown;
  signatures: unknown[];
}

export function EvidencePage() {
  const client = useApiClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [generatedPack, setGeneratedPack] = useState<EvidencePack | null>(null);
  const [selectedPack, setSelectedPack] = useState<EvidencePack | null>(null);
  const toast = useToast();
  const isReadOnly = useIsReadOnly();

  const { data: periodsData, isLoading: periodsLoading } = usePeriods(client);
  const generateEvidence = useGenerateEvidence(client);
  const { data: evidencePacksData, isLoading: packsLoading } = useEvidencePacks(client);

  const evidencePacks = evidencePacksData?.packs || [];
  const fromWorkflow = searchParams.get('from') === 'workflow';

  // Show locked periods (+ archived when from workflow)
  const evidencePeriods = useMemo(() => {
    if (!periodsData?.periods) return [];
    return fromWorkflow
      ? periodsData.periods.filter((p) => ['LOCKED', 'ARCHIVED'].includes(p.status))
      : periodsData.periods.filter((p) => p.status === 'LOCKED');
  }, [periodsData, fromWorkflow]);

  useEffect(() => {
    const periodIdFromQuery = searchParams.get('periodId');
    if (periodIdFromQuery && selectedPeriodId !== periodIdFromQuery) {
      if (evidencePeriods.some((p) => p.id === periodIdFromQuery)) {
        setSelectedPeriodId(periodIdFromQuery);
        return;
      }
    }
    // Auto-select most recent period if none selected
    if (!selectedPeriodId && evidencePeriods.length > 0) {
      const sorted = [...evidencePeriods].sort(
        (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      );
      setSelectedPeriodId(sorted[0].id);
    }
  }, [evidencePeriods, searchParams, selectedPeriodId]);

  const selectedPeriod = useMemo(() => {
    return evidencePeriods.find((p) => p.id === selectedPeriodId);
  }, [evidencePeriods, selectedPeriodId]);

  const handlePeriodSelect = (periodId: string) => {
    setSelectedPeriodId(periodId);
    setSearchParams({ periodId });
    setGeneratedPack(null);
  };

  const handleGenerate = async () => {
    if (!selectedPeriodId) return;

    try {
      const result = await generateEvidence.mutateAsync(selectedPeriodId);
      setGeneratedPack(result as unknown as EvidencePack);
      toast.success('Evidence pack generated', 'Your evidence pack is ready for download.');
    } catch (error) {
      toast.error(
        'Failed to generate evidence pack',
        (error as Error).message || 'An unexpected error occurred.',
      );
    }
  };

  const [downloadFormat, setDownloadFormat] = useState<'json' | 'zip'>('zip');
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownloadJson = useCallback(() => {
    if (!generatedPack) return;

    try {
      const blob = new Blob([JSON.stringify(generatedPack, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `evidence-pack-${selectedPeriodId}-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Download started', 'JSON evidence pack is being downloaded.');
    } catch {
      toast.error('Download failed', 'Could not download the evidence pack.');
    }
  }, [generatedPack, selectedPeriodId, toast]);

  const handleDownloadZip = useCallback(
    async (periodId?: string) => {
      const targetPeriodId = periodId || selectedPeriodId;
      if (!targetPeriodId) return;
      setIsDownloading(true);
      try {
        const response = await fetch(
          `${(typeof window !== 'undefined' && window.desktop?.apiUrl) || import.meta.env.VITE_API_URL || ''}/v1/periods/${targetPeriodId}/evidence/download`,
          { credentials: 'include' },
        );
        if (!response.ok) throw new Error('ZIP download failed');
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `evidence-pack-${targetPeriodId}-${new Date().toISOString().split('T')[0]}.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success('Download started', 'ZIP evidence pack is being downloaded.');
      } catch {
        toast.error('Download failed', 'Could not download the ZIP evidence pack.');
      } finally {
        setIsDownloading(false);
      }
    },
    [selectedPeriodId, toast],
  );

  const handleDownload = useCallback(() => {
    if (downloadFormat === 'zip') {
      handleDownloadZip();
    } else {
      handleDownloadJson();
    }
  }, [downloadFormat, handleDownloadJson, handleDownloadZip]);

  return (
    <div className="space-y-8" data-tour="evidence-content">
      {fromWorkflow && (
        <Link
          to={`/workflow${selectedPeriodId ? `?periodId=${selectedPeriodId}` : ''}`}
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to BAS Workflow
        </Link>
      )}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Evidence Packs</h1>
          <p className="text-muted-foreground">
            Generate and download tamper-evident evidence packs for compliance audits.
          </p>
        </div>
        <HelpPanel pageId="evidence" />
      </div>

      <ATOBanner
        variant="info"
        title={ATO_PAGE_CONTEXT.evidence.title}
        message={ATO_PAGE_CONTEXT.evidence.message}
        atoLink={ATO_PAGE_CONTEXT.evidence.atoLink}
      />

      {/* Previously Generated Packs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <PackageOpen className="h-5 w-5" />
            Generated Evidence Packs
          </CardTitle>
          <CardDescription>
            Previously generated packs are listed below. Click Download to retrieve a pack.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {packsLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading evidence packs...
            </p>
          ) : evidencePacks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <PackageOpen className="h-10 w-10 text-muted-foreground/50 mb-3" />
              <p className="text-muted-foreground font-medium">No evidence packs generated yet.</p>
              <p className="text-sm text-muted-foreground mt-1">
                Generate your first pack below by selecting a locked period.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Evidence packs">
                <caption className="sr-only">
                  Evidence packs with period, format, file count, and verification status
                </caption>
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-3 font-medium text-muted-foreground">
                      Period
                    </th>
                    <th className="text-left py-2 px-3 font-medium text-muted-foreground">
                      Generated
                    </th>
                    <th className="text-left py-2 px-3 font-medium text-muted-foreground">
                      Format
                    </th>
                    <th className="text-left py-2 px-3 font-medium text-muted-foreground">Files</th>
                    <th className="text-center py-2 px-3 font-medium text-muted-foreground">
                      Verified
                    </th>
                    <th className="text-right py-2 px-3 font-medium text-muted-foreground">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {evidencePacks.map((pack) => (
                    <tr key={pack.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="py-2.5 px-3 font-medium">{pack.periodLabel}</td>
                      <td className="py-2.5 px-3 text-muted-foreground">
                        {formatDate(pack.generatedAt)}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant="outline" className="text-xs">
                          {pack.format}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">{pack.fileCount}</td>
                      <td className="py-2.5 px-3 text-center">
                        {pack.verified ? (
                          <CheckCircle2 className="h-4 w-4 text-green-600 inline-block" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-500 inline-block" />
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadZip(pack.periodId)}
                          disabled={isDownloading}
                        >
                          <Download className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                          Download
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Period Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Generate New Evidence Pack</CardTitle>
          <CardDescription>Select a locked period to generate a new evidence pack.</CardDescription>
        </CardHeader>
        <CardContent>
          {periodsLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading periods...
            </p>
          ) : evidencePeriods.length === 0 ? (
            <div className="flex items-start gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-medium text-yellow-800">No locked periods</p>
                <p className="text-sm text-yellow-700">
                  Lock a period first before generating an evidence pack.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {evidencePeriods.map((period) => (
                <Button
                  key={period.id}
                  variant={selectedPeriodId === period.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handlePeriodSelect(period.id)}
                >
                  {period.periodType} - {formatDate(period.startDate)}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Generate Evidence */}
      {selectedPeriod && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Generate Evidence Pack</CardTitle>
            <CardDescription>
              {selectedPeriod.periodType} Period: {formatDate(selectedPeriod.startDate)} -{' '}
              {formatDate(selectedPeriod.endDate)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <Shield className="h-5 w-5 text-blue-600 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-medium text-blue-800">Digitally Verified</p>
                <p className="text-sm text-blue-700">
                  The evidence pack includes digital signatures to prove records haven't been
                  changed.
                </p>
              </div>
            </div>

            <Button
              onClick={handleGenerate}
              loading={generateEvidence.isPending}
              disabled={isReadOnly || generateEvidence.isPending}
              title={isReadOnly ? 'Read-only mode' : undefined}
            >
              <FileCheck className="h-4 w-4 mr-2" aria-hidden="true" />
              Generate Evidence Pack
            </Button>

            {generateEvidence.isError && (
              <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
                <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" aria-hidden="true" />
                <div role="alert">
                  <p className="font-medium text-red-800">Generation Failed</p>
                  <p className="text-sm text-red-700">
                    {(generateEvidence.error as Error)?.message ||
                      'An error occurred while generating the evidence pack.'}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Generated Pack */}
      {generatedPack && (
        <Card
          className="cursor-pointer hover:bg-muted/50 transition-colors"
          onClick={() => setSelectedPack(generatedPack)}
        >
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileCheck className="h-5 w-5 text-green-600" aria-hidden="true" />
              Evidence Pack Generated
            </CardTitle>
            <CardDescription>
              Generated at{' '}
              {formatDate(generatedPack.manifest?.generatedAt || new Date().toISOString())}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Manifest Summary */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Period Type</p>
                <p className="text-lg font-semibold">
                  {generatedPack.manifest?.periodType || 'N/A'}
                </p>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Entry Count</p>
                <p className="text-lg font-semibold">{generatedPack.manifest?.entryCount || 0}</p>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Snapshot Hash</p>
                <p className="text-sm font-mono truncate">
                  {generatedPack.manifest?.snapshotHash?.substring(0, 16) || 'N/A'}...
                </p>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Chain Hash</p>
                <p className="text-sm font-mono truncate">
                  {generatedPack.manifest?.hash?.substring(0, 16) || 'N/A'}...
                </p>
              </div>
            </div>

            {/* Generation Status */}
            <div className="flex items-center gap-4">
              <Badge variant="outline" role="status">
                Digitally Verified
              </Badge>
              <Badge variant="outline" role="status">
                Snapshot Created
              </Badge>
              <Badge variant="default" role="status">
                Ready for Download
              </Badge>
            </div>

            {/* Download Controls */}
            <div className="flex items-center gap-3">
              <div className="flex rounded-md border overflow-hidden">
                <button
                  className={`flex items-center gap-1.5 px-3 py-2 text-sm transition-colors ${
                    downloadFormat === 'zip'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-background hover:bg-muted'
                  }`}
                  onClick={() => setDownloadFormat('zip')}
                >
                  <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
                  ZIP
                </button>
                <button
                  className={`flex items-center gap-1.5 px-3 py-2 text-sm border-l transition-colors ${
                    downloadFormat === 'json'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-background hover:bg-muted'
                  }`}
                  onClick={() => setDownloadFormat('json')}
                >
                  <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                  JSON
                </button>
              </div>
              <Button onClick={handleDownload} disabled={isDownloading}>
                <Download className="h-4 w-4 mr-2" aria-hidden="true" />
                {isDownloading ? 'Downloading...' : `Download ${downloadFormat.toUpperCase()}`}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {downloadFormat === 'zip'
                ? 'ZIP includes manifest, period data, ledger entries (JSON + CSV), audit trail, and README.'
                : 'JSON includes the full evidence pack in a single file.'}
            </p>

            {/* Raw Manifest */}
            <div>
              <h4 className="font-medium mb-2">Manifest Details</h4>
              <pre className="p-4 bg-muted rounded-lg overflow-x-auto text-sm">
                {JSON.stringify(generatedPack.manifest, null, 2)}
              </pre>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">About Evidence Packs</CardTitle>
        </CardHeader>
        <CardContent className="prose prose-sm max-w-none">
          <p className="text-muted-foreground">
            Evidence packs are digitally signed documents that contain:
          </p>
          <ul className="list-disc list-inside space-y-2 text-muted-foreground mt-4">
            <li>
              <strong>Ledger entries</strong> - All transactions for the period
            </li>
            <li>
              <strong>Period snapshot</strong> - Permanent record of the period when it was closed
            </li>
            <li>
              <strong>Verification chain</strong> - Digital proof that records haven't been altered
            </li>
            <li>
              <strong>Contents index</strong> - Summary with verification details
            </li>
          </ul>
          <p className="text-muted-foreground mt-4">
            These packs can be provided to auditors as tamper-evident proof of your compliance
            records.
          </p>
        </CardContent>
      </Card>

      {/* Detail Panel */}
      <DetailPanel
        open={!!selectedPack}
        onClose={() => setSelectedPack(null)}
        title="Evidence Pack Detail"
      >
        {selectedPack && (
          <dl>
            <DetailRow
              label="Period"
              value={
                selectedPeriod
                  ? `${selectedPeriod.periodType} — ${formatDate(selectedPeriod.startDate)} to ${formatDate(selectedPeriod.endDate)}`
                  : selectedPack.manifest?.periodType || 'N/A'
              }
            />
            <DetailRow label="Status" value={<Badge variant="success">Generated</Badge>} />
            <DetailRow
              label="Created"
              value={formatDate(selectedPack.manifest?.generatedAt || new Date().toISOString())}
            />
            <DetailRow
              label="Entry Count"
              value={(selectedPack.manifest?.entryCount || 0).toString()}
            />
            <DetailRow label="Manifest Hash" value={selectedPack.manifest?.hash || 'N/A'} mono />
            <DetailRow
              label="Snapshot Hash"
              value={selectedPack.manifest?.snapshotHash || 'N/A'}
              mono
            />
            {selectedPack.manifest?.previousHash && (
              <DetailRow label="Previous Hash" value={selectedPack.manifest.previousHash} mono />
            )}
            <DetailRow
              label="Download"
              value={
                <Button
                  size="sm"
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                    handleDownload();
                  }}
                >
                  <Download className="h-3 w-3 mr-1" aria-hidden="true" />
                  Download
                </Button>
              }
            />
            <DetailRow
              label="Evidence Pack ID"
              value={selectedPack.manifest?.periodId || 'N/A'}
              mono
            />
          </dl>
        )}
      </DetailPanel>

      <LegalDisclaimer />
    </div>
  );
}
