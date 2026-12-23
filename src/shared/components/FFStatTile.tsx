import React from 'react';

type Tone = 'default' | 'accent' | 'success' | 'alert';

const toneClass: Record<Tone, string> = {
  default: 'bg-surface',
  accent: 'bg-accent/10',
  success: 'bg-success/10',
  alert: 'bg-alert/5',
};

interface FFStatTileProps {
  value: React.ReactNode;
  label: string;
  icon?: React.ReactNode;
  tone?: Tone;
  onClick?: () => void;
}

/**
 * One number with its label: number on top, label below (FF-126). Replaces the full-width stat cards that showed
 * one number per ~430 px card. Use inside FFStatRow.
 */
export const FFStatTile: React.FC<FFStatTileProps> = ({ value, label, icon, tone = 'default', onClick }) => {
  const content = (
    <>
      {icon ? <span className="mb-1 flex h-5 items-center text-gold-text [&_svg]:h-4 [&_svg]:w-4">{icon}</span> : null}
      <span className="ff-stat-value block text-label tabular-nums">{value}</span>
      <span className="mt-0.5 block font-body text-xs font-semibold leading-tight text-label-2">{label}</span>
    </>
  );
  const className = `min-w-0 rounded-ff border border-separator p-3 text-left shadow-card ${toneClass[tone]}`;
  return onClick ? (
    <button type="button" onClick={onClick} className={`${className} min-h-12 transition-colors hover:border-tint-text/15`}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
};

/** A row of stat tiles: 3 per row on a phone (2 when there are only 2 or 4 tiles). */
export const FFStatRow: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const count = React.Children.toArray(children).filter(Boolean).length;
  const columns = count === 2 || count === 4 ? 'grid-cols-2' : 'grid-cols-3';
  return <div className={`grid gap-2 ${columns}`}>{children}</div>;
};

export default FFStatTile;
