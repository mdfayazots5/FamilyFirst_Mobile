import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface FFPageHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  variant?: 'home' | 'detail';
  /** Kept for compatibility: the app header already names the app and the role, so it is not repeated here. */
  roleLabel?: string;
}

/**
 * In-page title row, drawn on the cream page background under the one white app header (AppNavShell).
 * It replaced a square navy band that doubled the header on every screen and repeated "FamilyFirst" on
 * home screens (premium design review, founder choice 2026-12-22).
 *
 * Header actions were written for the old navy band (`text-white`, `border-white/25`). The action slot
 * recolours its buttons and links to the primary ink so no screen needs editing.
 */
// Only unfilled actions are recoloured: a filled FFButton (bg-primary / bg-accent / bg-alert) keeps its own
// contrasting text. Recolouring every button turned "Add goal" navy-on-navy (FF-125 retest, 2026-12-22).
const actionSlotClass =
  'flex flex-shrink-0 items-center gap-1 ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert)]:text-primary! ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert)]:border-primary/15! ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert):hover]:bg-primary/5! ' +
  '[&_a]:text-primary!';

const FFPageHeader: React.FC<FFPageHeaderProps> = ({
  title,
  subtitle,
  showBack = false,
  onBack,
  rightAction,
  variant = 'detail',
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) onBack();
    else navigate(-1);
  };

  if (variant === 'home') {
    // Home screens open with their own greeting card: only the action (e.g. Refresh) is kept, right-aligned.
    if (!rightAction) return null;
    return (
      <div className="flex justify-end">
        <div className={actionSlotClass}>{rightAction}</div>
      </div>
    );
  }

  return (
    <header className="flex min-h-14 items-center justify-between gap-3 py-1">
      <div className="flex min-w-0 items-center gap-3">
        {showBack && (
          <button
            type="button"
            onClick={handleBack}
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white text-primary shadow-card transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            aria-label="Go back"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0">
          {title && (
            <h1 className="truncate font-display text-xl font-bold leading-tight tracking-tight text-primary">
              {title}
            </h1>
          )}
          {subtitle && <p className="mt-0.5 truncate font-body text-sm text-slate-600">{subtitle}</p>}
        </div>
      </div>

      {rightAction && <div className={actionSlotClass}>{rightAction}</div>}
    </header>
  );
};

export default FFPageHeader;
