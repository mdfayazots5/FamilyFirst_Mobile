import React, { useState } from 'react';
import { isAxiosError } from 'axios';
import { useNavigate } from 'react-router-dom';
import { AuthRepository } from '../../../core/repositories/AuthRepository';
import type { ApiResponse } from '../../../core/network/apiTypes';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFormCard, FFFormMessage, labelClass } from '../../../shared/components/FFFormParts';

const PIN_PATTERN = /^\d{4}$/;
const digits = (value: string) => value.replace(/\D/g, '').slice(0, 4);
const pinField = 'mt-1 w-full rounded-xl border border-primary/20 bg-white px-3 text-center font-numbers text-lg tracking-[0.5em] text-primary outline-none focus:border-accent';

/**
 * Change PIN on its own page (FF-171, FF-054): /child/settings/pin. Current PIN + new PIN twice
 * (POST /auth/set-pin). The API also refuses repeated digits (e.g. 1111) and a wrong current PIN.
 */
const ChildPinScreen: React.FC = () => {
  const navigate = useNavigate();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!PIN_PATTERN.test(currentPin) || !PIN_PATTERN.test(newPin)) { setError('Each PIN must be 4 digits.'); return; }
    if (newPin !== confirmPin) { setError('The new PINs do not match.'); return; }
    if (newPin === currentPin) { setError('Choose a PIN that is different from your current one.'); return; }
    setIsSaving(true);
    setError('');
    try {
      await AuthRepository.setPin(newPin, currentPin);
      navigate('/child/settings', { replace: true });
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map((item) => item.message).join(' ') || response?.message || 'Your PIN could not be changed. Please try again.');
      setIsSaving(false);
    }
  };

  const pinInput = (label: string, value: string, set: (v: string) => void, autoComplete: string) => (
    <label className={labelClass}>{label}
      <input type="password" inputMode="numeric" autoComplete={autoComplete} value={value}
        onChange={(event) => { set(digits(event.target.value)); setError(''); }} className={pinField} />
    </label>
  );

  return (
    <div className="page-enter">
      <FFPageHeader title="Change PIN" />
      <main>
        <form onSubmit={save} noValidate aria-label="Change PIN" className="space-y-3">
          <fieldset disabled={isSaving}>
            <FFFormCard>
              <p className="font-body text-xs text-slate-600">Change the 4-digit PIN you use to sign in.</p>
              <div className="grid grid-cols-3 gap-2">
                {pinInput('Current', currentPin, setCurrentPin, 'current-password')}
                {pinInput('New', newPin, setNewPin, 'new-password')}
                {pinInput('Repeat', confirmPin, setConfirmPin, 'new-password')}
              </div>
            </FFFormCard>
          </fieldset>
          {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
          <div className="grid grid-cols-2 gap-2">
            <FFButton type="button" variant="outline" disabled={isSaving} onClick={() => navigate('/child/settings', { replace: true })}>Cancel</FFButton>
            <FFButton type="submit" isLoading={isSaving}>Save PIN</FFButton>
          </div>
        </form>
      </main>
    </div>
  );
};

export default ChildPinScreen;
