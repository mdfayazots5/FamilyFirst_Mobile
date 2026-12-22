import React from 'react';
import { ChevronRight } from 'lucide-react';
import FFCard from './FFCard';

/** One card that holds a whole list: compact divided rows, no card per item (FF-171). */
export const FFListCard: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <FFCard className="divide-y divide-black/5">{children}</FFCard>
);

/**
 * One list row: avatar or icon, the name (wraps, never cut off), one short line, an optional badge and a chevron.
 * Tapping it opens the item's Details page. No buttons or forms inside a row.
 */
const FFListRow: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  leading?: React.ReactNode;
  badge?: React.ReactNode;
  /** Omit for a read-only row (no chevron, not tappable). */
  onClick?: () => void;
}> = ({ title, subtitle, leading, badge, onClick }) => {
  const Wrapper = (onClick ? 'button' : 'div') as 'button';
  return (
  <Wrapper
    {...(onClick ? { type: 'button' as const, onClick } : {})}
    className={`flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors ${onClick ? 'hover:bg-primary/5' : ''}`}
  >
    {leading ? <span className="flex shrink-0 items-center">{leading}</span> : null}
    <span className="min-w-0 flex-1">
      <span className="block break-words font-display text-sm font-semibold leading-tight text-primary">{title}</span>
      {subtitle ? <span className="block break-words font-body text-xs leading-tight text-slate-600">{subtitle}</span> : null}
    </span>
    {badge ? <span className="shrink-0">{badge}</span> : null}
    {onClick ? <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /> : null}
  </Wrapper>
  );
};

export default FFListRow;
