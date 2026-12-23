import React from 'react';
import { CalendarDays, CheckCircle2, ShieldCheck } from 'lucide-react';
import FFButton from '../../../shared/components/FFButton';
import FFSheet from '../../../shared/components/FFSheet';

const seenKey = 'ff_welcome_seen';
const points = [
  { icon: <CheckCircle2 />, title: 'Daily tasks', text: 'Children see their day. Parents approve with one tap.' },
  { icon: <CalendarDays />, title: 'One family calendar', text: 'School, birthdays and plans in one place.' },
  { icon: <ShieldCheck />, title: 'Safety first', text: 'SOS, safe zones and emergency details when it matters.' },
];

/** First run only: what the app does, then straight to sign-in. */
const WelcomeSheet: React.FC = () => {
  const [open, setOpen] = React.useState(() => !localStorage.getItem(seenKey));
  const close = React.useCallback(() => {
    localStorage.setItem(seenKey, '1');
    setOpen(false);
  }, []);
  if (!open) return null;
  return (
    <FFSheet label="welcome" onClose={close}>
      <div className="mx-auto max-w-md space-y-5 pb-2">
        <h2 className="text-center font-display text-2xl font-bold text-label">What’s in FamilyFirst</h2>
        <ul className="space-y-4">
          {points.map((point) => (
            <li key={point.title} className="flex items-start gap-4">
              <span className="text-tint-text [&_svg]:size-8">{point.icon}</span>
              <span>
                <span className="block font-body text-[15px] font-semibold text-label">{point.title}</span>
                <span className="block font-body text-[15px] text-label-2">{point.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <FFButton size="lg" className="w-full" onClick={close}>Continue</FFButton>
      </div>
    </FFSheet>
  );
};

export default WelcomeSheet;
