import React from 'react';
import FFCard from './FFCard';

export interface FFProgressItem {
  label: string;
  value: number;
  max: number;
}

/**
 * Several scores as one card of compact rows: label, "3/20", a thin bar (FF-176 D1). Replaces one tall card per
 * score (five 130 px cards for "0 out of 20").
 */
const FFProgressList: React.FC<{ items: FFProgressItem[] }> = ({ items }) => (
  <FFCard className="divide-y divide-black/5">
    {items.map((item) => {
      const percent = item.max > 0 ? Math.min(100, Math.round((item.value / item.max) * 100)) : 0;
      return (
        <div key={item.label} className="px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-sm font-semibold text-primary">{item.label}</span>
            <span className="font-numbers text-sm font-bold text-primary">{item.value}/{item.max}</span>
          </div>
          <div
            className="mt-1.5 h-2 rounded-full bg-slate-100"
            role="progressbar"
            aria-label={item.label}
            aria-valuemin={0}
            aria-valuemax={item.max}
            aria-valuenow={item.value}
          >
            <div className="h-2 rounded-full bg-accent" style={{ width: `${percent}%` }} />
          </div>
        </div>
      );
    })}
  </FFCard>
);

export default FFProgressList;
