import React from 'react';
import FFCard from './FFCard';

export interface FFDetailRow {
  label: string;
  value: React.ReactNode;
}

/** Details page body (FF-171): every field of the item as a label / value row in one card. Empty values are skipped. */
const FFDetailRows: React.FC<{ rows: FFDetailRow[] }> = ({ rows }) => (
  <FFCard className="divide-y divide-black/5">
    {rows
      .filter((row) => row.value !== undefined && row.value !== null && row.value !== '')
      .map((row) => (
        <div key={row.label} className="flex items-start justify-between gap-4 px-3 py-2.5">
          <span className="shrink-0 font-body text-xs text-slate-600">{row.label}</span>
          <span className="min-w-0 break-words text-right font-body text-sm font-semibold text-primary">{row.value}</span>
        </div>
      ))}
  </FFCard>
);

export default FFDetailRows;
