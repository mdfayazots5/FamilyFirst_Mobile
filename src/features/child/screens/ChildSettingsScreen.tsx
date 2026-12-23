import React, { useState } from 'react';
import {
  Bell,
  Lock,
  Palette,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFLinkList from '../../../shared/components/FFLinkList';
import { FFFormCard, FFSwitchField } from '../../../shared/components/FFFormParts';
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
        <FFCard className="p-3">
          <div className="flex items-center gap-3">
            <FFAvatar name={user?.name ?? 'Child'} size="md" />
            <div>
              <h1 className="font-display text-lg font-bold text-label">{user?.name ?? 'Child'}</h1>
              <p className="mt-1 font-body text-sm text-label-2">
                Make this space feel fun, clear, and easy to use every day.
              </p>
            </div>
          </div>
        </FFCard>

        <section className="space-y-2">
          <FFSectionHeader icon={<Palette />} title="Avatar style" />
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
            {['A', 'B', 'C', 'D', 'E', 'F'].map((avatar) => (
              <button
                key={avatar}
                type="button"
                onClick={() => setSelectedAvatar(avatar)}
                className={`rounded-ff border p-3 transition-colors ${
                  selectedAvatar === avatar ? 'border-accent bg-accent/10' : 'border-separator bg-surface'
                }`}
              >
                <FFAvatar name={`${user?.name ?? 'Child'} ${avatar}`} size="md" />
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <FFSectionHeader icon={<Bell />} title="Preferences" />

          <FFFormCard>
            <FFSwitchField label="Sounds" hint="(task and reward sounds)" checked={soundEnabled} onChange={setSoundEnabled} ariaLabel="Sounds" />
          </FFFormCard>
        </section>

        <FFLinkList items={[
          { label: 'Notifications', description: 'Alerts and reminders', icon: <Bell />, onClick: () => navigate('/notifications/preferences') },
          { label: 'Change PIN', description: 'Change the 6-digit PIN you use to sign in', icon: <Lock />, onClick: () => navigate('/profile/pin') },
        ]} />

        <FFButton variant="outline" onClick={() => navigate('/child')}>
          Back to my day
        </FFButton>
      </main>
    </div>
  );
};

export default ChildSettingsScreen;
