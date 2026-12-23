import React, { useState } from 'react';
import { isAxiosError } from 'axios';
import { useNavigate } from 'react-router-dom';
import { AuthRepository } from '../../../core/repositories/AuthRepository';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { PIN_LENGTH, pinProblem, toPinDigits } from '../../../core/utils/pin';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFormCard, FFFormMessage, labelClass } from '../../../shared/components/FFFormParts';

const pinField = 'mt-1 w-full rounded-xl border border-tint-text/20 bg-surface px-3 text-center font-numbers text-lg tracking-[0.35em] text-label outline-none focus:border-accent';

/**
 * Change your own PIN, for every role (FF-174, FF-054): /profile/pin. Current PIN + new PIN twice
 * (POST /auth/set-pin). The API allows one own change per 24 hours and answers with the time it opens again; it also
 * refuses a wrong current PIN and trivial PINs. If you forgot your PIN, the FamilyAdmin sets a new one for you.
 */
const ChangePinScreen: React.FC = () => {
  const navigate = useNavigate();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (currentPin.length !== PIN_LENGTH) { setError(`Enter your current ${PIN_LENGTH}-digit PIN.`); return; }
    const problem = pinProblem(newPin);
    if (problem) { setError(problem); return; }
    if (newPin !== confirmPin) { setError('The new PINs do not match.'); return; }
    if (newPin === currentPin) { setError('Choose a PIN that is different from your current one.'); return; }
    setIsSaving(true);
    setError('');
    try {
      await AuthRepository.setPin(newPin, currentPin);
      navigate('/profile', { replace: true });
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map((item) => item.message).join(' ') || response?.message || 'Your PIN could not be changed. Please try again.');
      setIsSaving(false);
    }
  };

  const pinInput = (label: string, value: string, set: (v: string) => void, autoComplete: string) => (
    <label className={labelClass}>{label}
      <input type="password" inputMode="numeric" autoComplete={autoComplete} maxLength={PIN_LENGTH} value={value}
        onChange={(event) => { set(toPinDigits(event.target.value)); setError(''); }} className={pinField} />
    </label>
  );

  return (
    <div className="page-enter">
      <FFPageHeader title="Change PIN" />
      <main>
        <form onSubmit={(event) => void save(event)} noValidate aria-label="Change PIN" className="space-y-3">
          <fieldset disabled={isSaving}>
            <FFFormCard>
              <p className="font-body text-xs text-label-2">
                Change the {PIN_LENGTH}-digit PIN you sign in with. You can change it once in 24 hours. Forgot it? Ask your family administrator to set a new one.
              </p>
              <div className="grid grid-cols-3 gap-2">
                {pinInput('Current', currentPin, setCurrentPin, 'current-password')}
                {pinInput('New', newPin, setNewPin, 'new-password')}
                {pinInput('Repeat', confirmPin, setConfirmPin, 'new-password')}
              </div>
            </FFFormCard>
          </fieldset>
          {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
          <div className="grid grid-cols-2 gap-2">
            <FFButton type="button" variant="outline" disabled={isSaving} onClick={() => navigate('/profile', { replace: true })}>Cancel</FFButton>
            <FFButton type="submit" isLoading={isSaving}>Save PIN</FFButton>
          </div>
        </form>
      </main>
    </div>
  );
};

export default ChangePinScreen;
