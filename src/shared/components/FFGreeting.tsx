import React from 'react';
import { PageHeaderContext } from '../layouts/PageHeaderContext';
import { APP_LOCALE } from '../../core/utils/format';

interface FFGreetingProps {
  name?: string;
  /** One short line under the greeting, e.g. "2 tasks left today". */
  hint?: string;
  /** Overrides "Hi" (e.g. "Namaste" for Elder). */
  salutation?: string;
}

/** Compact home greeting (FF-126): one line with the date instead of a large navy hero card. */
const FFGreeting: React.FC<FFGreetingProps> = ({ name, hint, salutation = 'Hi' }) => {
  // Inside the app shell the header already greets the user with the date (UX-06), so only the hint remains.
  const inShell = React.useContext(PageHeaderContext) !== null;
  if (inShell) return hint ? <p className="font-body text-sm text-slate-600">{hint}</p> : null;
  const today = new Date().toLocaleDateString(APP_LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
  const firstName = name?.trim().split(/\s+/)[0];
  return (
    <div className="min-w-0">
      <p className="truncate font-display text-lg font-bold text-primary">
        {firstName ? `${salutation} ${firstName}` : salutation}
        <span className="font-body text-sm font-semibold text-slate-600"> · {today}</span>
      </p>
      {hint ? <p className="mt-0.5 font-body text-sm text-slate-600">{hint}</p> : null}
    </div>
  );
};

export default FFGreeting;
