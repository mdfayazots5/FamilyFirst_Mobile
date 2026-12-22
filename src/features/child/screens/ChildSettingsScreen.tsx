import React, { useState } from 'react';
import {
  Bell,
  Lock,
  Palette,
  Volume2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';

const ChildSettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedAvatar, setSelectedAvatar] = useState('A');

  return (
    <div>
      <FFPageHeader title="Child settings" subtitle="Personal choices and safe controls" showBack />

      <main className="flex w-full flex-col gap-3">
        <FFCard className="shadow-card p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <FFAvatar name={user?.name ?? 'Child'} size="xl" />
            <div>
              <h1 className="font-display text-lg font-bold text-primary">{user?.name ?? 'Child'}</h1>
              <p className="mt-1 font-body text-sm text-slate-500">
                Make this space feel fun, clear, and easy to use every day.
              </p>
            </div>
          </div>
        </FFCard>

        <section className="space-y-4">
          <FFSectionHeader icon={<Palette />} title="Avatar style" />
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
            {['A', 'B', 'C', 'D', 'E', 'F'].map((avatar) => (
              <button
                key={avatar}
                type="button"
                onClick={() => setSelectedAvatar(avatar)}
                className={`rounded-ff border p-3 transition-colors ${
                  selectedAvatar === avatar ? 'border-accent bg-accent/10' : 'border-black/5 bg-white'
                }`}
              >
                <FFAvatar name={`${user?.name ?? 'Child'} ${avatar}`} size="md" />
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <FFSectionHeader icon={<Bell />} title="Preferences" />

          <FFCard className="shadow-card p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="rounded-ff-sm bg-primary/5 p-3 text-primary">
                  <Volume2 size={18} />
                </span>
                <div>
                  <p className="font-display text-base font-semibold text-primary">Sounds</p>
                  <p className="mt-1 font-body text-sm text-slate-500">
                    Turn task and reward sounds on or off.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSoundEnabled((value) => !value)}
                className={`min-h-12 rounded-full px-4 font-body text-sm font-bold ${
                  soundEnabled ? 'bg-success text-white' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {soundEnabled ? 'On' : 'Off'}
              </button>
            </div>
          </FFCard>
        </section>

        <section className="space-y-4">
          <FFSectionHeader icon={<Lock />} title="PIN safety" />
          {/* The in-app "Change PIN" editor was removed with demo mode (2026-11-21): it never saved anything.
              [VERIFY] Re-add it wired to POST /auth/set-pin (AuthRepository has no setPin yet). */}
          <FFCard className="shadow-card p-4">
            <p className="font-display text-base font-semibold text-primary">Child PIN</p>
            <p className="mt-1 font-body text-sm text-slate-500">
              Ask a parent to help if you want to change the PIN for this account.
            </p>
          </FFCard>
        </section>

        <FFButton variant="outline" onClick={() => navigate('/child')}>
          Back to my day
        </FFButton>
      </main>
    </div>
  );
};

export default ChildSettingsScreen;
