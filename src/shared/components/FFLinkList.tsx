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
  <FFCard className="divide-y divide-separator">
    {items.map((item) => (
      <button
        key={item.label}
        type="button"
        onClick={item.onClick}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-tint-text/5"
      >
        {item.icon ? (
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-ff-sm bg-accent/10 text-gold-text [&_svg]:h-[18px] [&_svg]:w-[18px]">
            {item.icon}
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block font-display text-sm font-semibold text-label">{item.label}</span>
          {item.description ? <span className="block font-body text-xs text-label-2">{item.description}</span> : null}
        </span>
        <ChevronRight className="h-4 w-4 flex-shrink-0 text-label-3" />
      </button>
    ))}
  </FFCard>
);

export default FFLinkList;
