// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Accessible Chart Wrapper
 *
 * Wraps Recharts visuals with a visually hidden data table so screen readers
 * can consume the same information. WCAG 2.1 AA — 1.1.1 Non-text Content.
 */

import type { ReactNode } from 'react';

export interface ChartTableRow {
  label: string;
  value: string | number;
}

interface AccessibleChartProps {
  label: string;
  summary?: string;
  tableData: ChartTableRow[];
  children: ReactNode;
}

export function AccessibleChart({ label, summary, tableData, children }: AccessibleChartProps) {
  return (
    <div role="figure" aria-label={label}>
      {children}
      {/* Screen-reader-only data table.
          The sr-only class must wrap the table in a block-level <div>:
          applied directly to a <table>, `display: table` ignores the
          height:1px clamp, so the table keeps its full height, sits at the
          bottom of the scrolled content, and stretches the page scroll. */}
      <div className="sr-only">
        <table>
          <caption>{summary || label}</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            {tableData.map((row, i) => (
              <tr key={i}>
                <td>{row.label}</td>
                <td>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Visible data table disclosure for keyboard/non-visual users */}
      <details className="mt-2">
        <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
          View chart data
        </summary>
        <table className="w-full text-xs mt-1 border-collapse">
          <caption className="sr-only">{summary || label}</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left py-1 px-2 border-b font-medium">
                Category
              </th>
              <th scope="col" className="text-right py-1 px-2 border-b font-medium">
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {tableData.map((row, i) => (
              <tr key={i} className="hover:bg-muted/50">
                <td className="py-1 px-2 border-b">{row.label}</td>
                <td className="py-1 px-2 border-b text-right">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
