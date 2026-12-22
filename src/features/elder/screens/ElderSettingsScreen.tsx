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
          <div className="grid gap-3">
            {fontSizes.map((size) => (
              <FFCard
                key={size.value}
                hoverable
                onClick={() => setFontSize(size.value)}
                className={`p-4 shadow-card ${fontSize === size.value ? 'border-primary/30 bg-[#FDF9F4]' : ''}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-display text-lg font-semibold text-primary">{size.label}</p>
                    <p className="mt-1 font-body text-sm text-slate-500">{size.description}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-body text-xs ${
                      fontSize === size.value ? 'bg-success/10 text-success' : 'bg-primary/5 text-primary'
                    }`}
                  >
                    {fontSize === size.value ? 'Selected' : 'Choose'}
                  </span>
                </div>
              </FFCard>
            ))}
          </div>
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
