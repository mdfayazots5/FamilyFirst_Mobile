import React from 'react';
import FFCard from './FFCard';

/**
 * Compact form pieces (FF-170, the Safe zone rules layout): one card per form, label and field on one row for
 * short values, two columns for short fields. Field height (44 px) and text size (14 px) come from index.css.
 */

/** Section / field label. */
export const labelClass = 'block font-body text-[13px] font-semibold text-primary';
/** A full-width field that sits under its label. */
export const stackedFieldClass = 'mt-1 w-full rounded-xl border border-primary/20 bg-white px-3 font-body text-sm text-primary';
/** A field that sits beside its label on one row (width set by the caller, e.g. w-16 or w-36). */
export const inlineFieldClass = 'shrink-0 rounded-xl border border-primary/20 bg-white px-2 text-center font-body text-sm text-primary';

/** The one card that holds a whole form. */
export const FFFormCard: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <FFCard className={`space-y-3 p-3 ${className}`.trim()}>{children}</FFCard>
);

/** A titled block inside the form card. */
export const FFFormSection: React.FC<{ title?: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode }> = ({ title, hint, children }) => (
  <div>
    {title ? <p className={`${labelClass} mb-1`}>{title}{hint ? <span className="font-normal text-slate-600"> {hint}</span> : null}</p> : null}
    {children}
  </div>
);

/** Label on the left, control on the right, one row (min 44 px). */
export const FFInlineField: React.FC<{ label: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="flex min-h-11 items-center justify-between gap-3 font-body text-[13px] leading-tight text-primary">
    <span><span className="font-semibold">{label}</span>{hint ? <> {hint}</> : null}</span>
    {children}
  </label>
);

/** Two equal columns for short fields. */
export const FFFieldGrid: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`grid grid-cols-2 gap-x-4 gap-y-1.5 ${className}`.trim()}>{children}</div>
);

/** One checkbox row for FFCheckGrid (the whole row is the tap target). */
export const FFCheckRow: React.FC<{ checked: boolean; onChange: (checked: boolean) => void; children: React.ReactNode }> = ({ checked, onChange, children }) => (
  <label className="flex min-h-11 items-center gap-2 font-body text-[13px] leading-tight text-primary">
    <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    {children}
  </label>
);

/** Two columns of checkbox rows; names wrap, never truncate. */
export const FFCheckGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="grid grid-cols-2 gap-x-4">{children}</div>
);

/** Result line under the form ("Saved." / the API reason). */
export const FFFormMessage: React.FC<{ ok: boolean; children: React.ReactNode }> = ({ ok, children }) => (
  <p role={ok ? 'status' : 'alert'} className={`font-body text-sm ${ok ? 'text-success' : 'text-alert'}`}>{children}</p>
);

/** A row with a label on the left and an on/off switch on the right. */
export const FFSwitchField: React.FC<{ label: React.ReactNode; hint?: React.ReactNode; checked: boolean; onChange: (checked: boolean) => void; ariaLabel?: string }> = ({ label, hint, checked, onChange, ariaLabel }) => (
  <FFInlineField label={label} hint={hint}>
    <input type="checkbox" role="switch" className="size-5 shrink-0 accent-primary" checked={checked} aria-label={ariaLabel}
      onChange={(event) => onChange(event.target.checked)} />
  </FFInlineField>
);

/** One choice button (44 px) for a FFPillGrid. */
export const FFPill: React.FC<{ selected: boolean; onClick: () => void; children: React.ReactNode; tone?: 'primary' | 'accent' }> = ({ selected, onClick, children, tone = 'primary' }) => (
  <button type="button" aria-pressed={selected} onClick={onClick}
    className={`min-h-11 rounded-xl border px-1 font-body text-[13px] font-semibold leading-tight transition-colors ${
      selected ? (tone === 'accent' ? 'border-accent bg-accent text-primary' : 'border-primary bg-primary text-white') : 'border-black/10 bg-white text-primary'
    }`}>
    {children}
  </button>
);

/** Choice buttons side by side (2, 3 or 4 columns). */
export const FFPillGrid: React.FC<{ children: React.ReactNode; columns?: 2 | 3 | 4 }> = ({ children, columns = 3 }) => (
  <div className={`grid gap-1.5 ${columns === 2 ? 'grid-cols-2' : columns === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>{children}</div>
);
