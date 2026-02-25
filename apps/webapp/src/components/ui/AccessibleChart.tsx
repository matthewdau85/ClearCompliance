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
      <table className="sr-only">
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
  );
}
