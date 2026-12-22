import React from 'react';
import { ChevronRight } from 'lucide-react';
import FFCard from './FFCard';

export interface FFLinkItem {
  label: string;
  description?: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

/**
 * Compact list of links in one card (FF-126). Replaces stacks of full-width buttons: one 56 px row per
 * destination, with an optional icon and one-line description.
 */
const FFLinkList: React.FC<{ items: FFLinkItem[] }> = ({ items }) => (
  <FFCard className="divide-y divide-black/5">
    {items.map((item) => (
      <button
        key={item.label}
        type="button"
        onClick={item.onClick}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-primary/5"
      >
        {item.icon ? (
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-ff-sm bg-accent/10 text-accent [&_svg]:h-[18px] [&_svg]:w-[18px]">
            {item.icon}
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block font-display text-sm font-semibold text-primary">{item.label}</span>
          {item.description ? <span className="block font-body text-xs text-slate-600">{item.description}</span> : null}
        </span>
        <ChevronRight className="h-4 w-4 flex-shrink-0 text-slate-400" />
      </button>
    ))}
  </FFCard>
);

export default FFLinkList;
