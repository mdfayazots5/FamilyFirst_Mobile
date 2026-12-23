import React from 'react';
import { Plus } from 'lucide-react';

/**
 * The one "Add" button of a list page (FF-171): a floating + at the bottom-right, above the bottom nav.
 * Never in the header and never inside the list. Give the list page `pb-20` so the last row stays reachable.
 * `extended` shows the label next to the plus (FF-176 F3) where a bare "+" would not say what it adds.
 */
const FFFab: React.FC<{ label: string; onClick: () => void; extended?: boolean }> = ({ label, onClick, extended = false }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    data-fab
    style={{ bottom: 'calc(var(--ff-bottom-nav-height) + 1rem)' }}
    className={`fixed right-4 z-40 flex h-14 items-center justify-center gap-2 rounded-full bg-accent text-primary shadow-elevated transition-transform active:scale-95 md:bottom-6! ${extended ? 'px-5' : 'w-14'}`}
  >
    <Plus className="h-6 w-6" aria-hidden="true" />
    {extended ? <span className="font-body text-sm font-semibold">{label}</span> : null}
  </button>
);

export default FFFab;
