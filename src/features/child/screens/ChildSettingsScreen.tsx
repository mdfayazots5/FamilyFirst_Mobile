import React, { useState } from 'react';
import {
  Bell,
  Lock,
  Palette,
  Volume2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { useAuth } from '../../../core/auth/AuthContext';
import { AuthRepository } from '../../../core/repositories/AuthRepository';
import type { ApiResponse } from '../../../core/network/apiTypes';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';

const PIN_PATTERN = /^\d{4}$/;

/** Current PIN + new PIN twice. The API also refuses repeated digits (e.g. 1111) and a wrong current PIN. */
const ChangePinCard: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const digits = (value: string) => value.replace(/\D/g, '').slice(0, 4);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!PIN_PATTERN.test(currentPin) || !PIN_PATTERN.test(newPin)) { setError('Each PIN must be 4 digits.'); return; }
    if (newPin !== confirmPin) { setError('The new PINs do not match.'); return; }
    if (newPin === currentPin) { setError('Choose a PIN that is different from your current one.'); return; }
    setIsSaving(true);
    setError('');
    try {
      await AuthRepository.setPin(newPin, currentPin);
      setDone(true);
      setOpen(false);
      setCurrentPin(''); setNewPin(''); setConfirmPin('');
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map((item) => item.message).join(' ') || response?.message || 'Your PIN could not be changed. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const field = 'mt-1 w-full rounded-xl border border-black/10 bg-white px-3 text-center font-numbers text-lg tracking-[0.5em] text-primary outline-none focus:border-accent';
  return (
    <FFCard className="shadow-card space-y-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display text-base font-semibold text-primary">Child PIN</p>
          <p className="mt-0.5 font-body text-sm text-slate-500">{done ? 'Your PIN was changed.' : 'Change the 4-digit PIN you use to sign in.'}</p>
        </div>
        {!open ? <FFButton size="sm" variant="outline" onClick={() => { setOpen(true); setDone(false); }}>Change PIN</FFButton> : null}
      </div>
      {open ? (
        <form onSubmit={save} noValidate className="space-y-3" aria-label="Change PIN">
          <fieldset disabled={isSaving} className="grid grid-cols-3 gap-2">
            <label className="font-body text-[13px] font-semibold text-primary">Current
              <input type="password" inputMode="numeric" autoComplete="current-password" value={currentPin} onChange={(e) => setCurrentPin(digits(e.target.value))} className={field} />
            </label>
            <label className="font-body text-[13px] font-semibold text-primary">New
              <input type="password" inputMode="numeric" autoComplete="new-password" value={newPin} onChange={(e) => setNewPin(digits(e.target.value))} className={field} />
            </label>
            <label className="font-body text-[13px] font-semibold text-primary">Repeat
              <input type="password" inputMode="numeric" autoComplete="new-password" value={confirmPin} onChange={(e) => setConfirmPin(digits(e.target.value))} className={field} />
            </label>
          </fieldset>
          {error ? <p role="alert" className="font-body text-sm text-alert">{error}</p> : null}
          <div className="grid grid-cols-2 gap-2">
            <FFButton type="button" variant="outline" disabled={isSaving} onClick={() => { setOpen(false); setError(''); }}>Cancel</FFButton>
            <FFButton type="submit" isLoading={isSaving}>Save PIN</FFButton>
          </div>
        </form>
      ) : null}
    </FFCard>
  );
};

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
          {/* FF-054: the child changes their own PIN on the live API (POST /auth/set-pin with the current PIN). */}
          <ChangePinCard />
        </section>

        <FFButton variant="outline" onClick={() => navigate('/child')}>
          Back to my day
        </FFButton>
      </main>
    </div>
  );
};

export default ChildSettingsScreen;
