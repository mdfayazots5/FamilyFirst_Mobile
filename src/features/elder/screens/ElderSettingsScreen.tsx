import React from 'react';
import {
  Bell,
  LogOut,
  Phone,
  Type,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import { useElderSettings } from '../providers/ElderSettingsProvider';

const fontSizes = [
  { label: 'Standard', value: '1.0', description: 'Compact and balanced' },
  { label: 'Comfort', value: '1.3', description: 'Easy to read' },
  { label: 'Large', value: '1.6', description: 'Maximum readability' },
];

const ElderSettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { fontSize, setFontSize } = useElderSettings();

  return (
    <div>
      <FFPageHeader title="Elder settings" subtitle="Readable, calm, and easy to use" showBack />

      <main className="flex w-full flex-col gap-4">

        <section className="space-y-4">
          <FFSectionHeader icon={<Type />} title="Text size" />
          {/* A radio group (not clickable cards) so the choice is announced and reachable (FF-131). */}
          <div role="radiogroup" aria-label="Text size" className="grid gap-2">
            {fontSizes.map((size) => {
              const selected = fontSize === size.value;
              return (
                <button
                  key={size.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setFontSize(size.value)}
                  className={`flex min-h-14 items-center justify-between gap-3 rounded-ff border px-4 py-3 text-left transition-colors ${
                    selected ? 'border-primary bg-[#FDF9F4]' : 'border-black/5 bg-white'
                  }`}
                >
                  <span>
                    <span className="block font-display text-base font-semibold text-primary">{size.label}</span>
                    <span className="block font-body text-sm text-slate-500">{size.description}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-primary' : 'border-slate-300'}`}
                  >
                    {selected ? <span className="size-3 rounded-full bg-primary" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="font-body text-sm text-slate-600">The text on every Elder screen changes as soon as you choose.</p>
        </section>

        <section className="space-y-4">
          <FFSectionHeader icon={<Bell />} title="Helpful links" />
          <div className="grid gap-3 md:grid-cols-2">
            <FFCard
              hoverable
              onClick={() => navigate('/notifications/preferences')}
              className="p-4 shadow-card"
            >
              <p className="font-display text-lg font-semibold text-primary">Notifications</p>
              <p className="mt-2 font-body text-sm text-slate-500">
                Review reminder and alert preferences.
              </p>
            </FFCard>
            <FFCard
              hoverable
              onClick={() => {
                window.location.href = 'tel:112';
              }}
              className="p-4 shadow-card"
            >
              <div className="flex items-center gap-3">
                <Phone size={18} className="text-alert" />
                <p className="font-display text-lg font-semibold text-primary">Emergency call</p>
              </div>
              <p className="mt-2 font-body text-sm text-slate-500">
                Start a phone call to emergency services.
              </p>
            </FFCard>
          </div>
        </section>

        <FFButton
          variant="alert"
          className="w-full"
          icon={<LogOut size={16} />}
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          Log out
        </FFButton>
      </main>
    </div>
  );
};

export default ElderSettingsScreen;
