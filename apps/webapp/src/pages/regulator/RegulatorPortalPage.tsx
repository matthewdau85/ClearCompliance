import { useEffect, useState } from 'react';

/**
 * Regulator Portal Page (H1)
 *
 * Read-only view for regulatory oversight.
 * Shows periods, audit trail, evidence packs, and compliance status.
 */
export function RegulatorPortalPage() {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Regulator Portal</h1>
          <p className="text-muted-foreground mt-1">
            Read-only regulatory oversight — all data is view-only
          </p>
        </div>
        <span className="inline-flex items-center rounded-md bg-yellow-50 px-2 py-1 text-xs font-medium text-yellow-800 ring-1 ring-inset ring-yellow-600/20">
          READ-ONLY ACCESS
        </span>
      </div>

      {/* Compliance Overview */}
      <div className="rounded-lg border bg-card p-6">
        <h2 className="text-xl font-semibold mb-4">Compliance Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Open Periods</p>
            <p className="text-2xl font-bold">—</p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Evidence Packs</p>
            <p className="text-2xl font-bold">—</p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Active Alerts</p>
            <p className="text-2xl font-bold">—</p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Obligations Due</p>
            <p className="text-2xl font-bold">—</p>
          </div>
        </div>
      </div>

      {/* Audit Trail */}
      <div className="rounded-lg border bg-card p-6">
        <h2 className="text-xl font-semibold mb-4">Recent Audit Events</h2>
        <p className="text-muted-foreground text-sm">
          Connect to the API to view real-time audit events. Use regulator tokens for authenticated
          access.
        </p>
      </div>

      {/* Evidence Packs */}
      <div className="rounded-lg border bg-card p-6">
        <h2 className="text-xl font-semibold mb-4">Evidence Packs</h2>
        <p className="text-muted-foreground text-sm">
          Cryptographically signed evidence packs for locked periods are available for download and
          independent verification.
        </p>
      </div>

      {/* Period Status */}
      <div className="rounded-lg border bg-card p-6">
        <h2 className="text-xl font-semibold mb-4">Period Status</h2>
        <p className="text-muted-foreground text-sm">
          View current and historical period states, lock events, and reconciliation results.
        </p>
      </div>
    </div>
  );
}
