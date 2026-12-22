import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeaderContext } from '../layouts/PageHeaderContext';

interface FFPageHeaderProps {
  title?: string;
  subtitle?: string;
  /** Kept for compatibility. Inside the app shell the back button is decided centrally: none on bottom-nav tabs. */
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  variant?: 'home' | 'detail';
  /** Kept for compatibility; the role is not repeated in the header. */
  roleLabel?: string;
}

// Only unfilled actions are recoloured: a filled FFButton (bg-primary / bg-accent / bg-alert) keeps its own
// contrasting text. Recolouring every button turned "Add goal" navy-on-navy (FF-125 retest, 2026-12-22).
export const headerActionSlotClass =
  'flex flex-shrink-0 items-center gap-1 ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert)]:text-primary! ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert)]:border-primary/15! ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert):hover]:bg-primary/5! ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert)_svg]:text-primary! ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert)_span]:text-primary! ' +
  '[&_button:not(.bg-primary):not(.bg-accent):not(.bg-alert)]:bg-transparent! ' +
  '[&_a]:text-primary! ' +
  // DSN-007: on a phone, header actions with an icon show the icon only, so the screen title keeps its room.
  // The label stays in the DOM (font-size 0 / sr-only), so it is still the button's accessible name.
  'max-sm:[&_button:has(svg)]:text-[0px] max-sm:[&_button:has(svg)]:gap-0 max-sm:[&_button:has(svg)]:min-w-12 max-sm:[&_button:has(svg)]:px-3 ' +
  'max-sm:[&_button:has(svg)_span:not(:has(svg))]:sr-only';

/**
 * Screen title. Inside the app shell it publishes title, subtitle and action to the one app header (FF-126:
 * no second title row, no brand text, no back button on tab screens). Outside the shell (login, splash, public
 * share links) it renders a simple title row itself.
 */
const FFPageHeader: React.FC<FFPageHeaderProps> = ({ title, subtitle, showBack = false, onBack, rightAction, variant = 'detail' }) => {
  const host = React.useContext(PageHeaderContext);
  const ownerRef = React.useRef(Symbol('page-header'));
  const navigate = useNavigate();

  // Publish on every render so the header always shows the screen's current title and action handlers.
  React.useLayoutEffect(() => {
    if (!host) return undefined;
    const owner = ownerRef.current;
    host.setHeader(owner, { title: variant === 'home' ? undefined : title, subtitle, rightAction, onBack });
    return () => host.setHeader(owner, null);
  });

  if (host) return null;

  return (
    <header className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
      <div className="flex min-w-0 items-center gap-2">
        {showBack && (
          <button
            type="button"
            onClick={() => (onBack ? onBack() : navigate(-1))}
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            aria-label="Go back"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0">
          {title && <h1 className="truncate font-display text-lg font-bold leading-tight text-primary">{title}</h1>}
          {subtitle && <p className="truncate font-body text-sm text-slate-600">{subtitle}</p>}
        </div>
      </div>
      {rightAction && <div className={headerActionSlotClass}>{rightAction}</div>}
    </header>
  );
};

export default FFPageHeader;
