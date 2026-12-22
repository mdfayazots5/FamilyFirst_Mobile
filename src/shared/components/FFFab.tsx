import React from 'react';
import { Plus } from 'lucide-react';

/**
 * The one "Add" button of a list page (FF-171): a floating + at the bottom-right, above the bottom nav.
 * Never in the header and never inside the list. Give the list page `pb-20` so the last row stays reachable.
 */
const FFFab: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    style={{ bottom: 'calc(var(--ff-bottom-nav-height) + 1rem)' }}
    className="fixed right-4 z-40 flex size-14 items-center justify-center rounded-full bg-accent text-primary shadow-elevated transition-transform active:scale-95 md:bottom-6!"
  >
    <Plus className="h-6 w-6" aria-hidden="true" />
  </button>
);

export default FFFab;
