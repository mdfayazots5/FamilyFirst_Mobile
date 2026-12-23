import { isAxiosError } from 'axios';
import { type FormEvent, useRef, useState } from 'react';
import type { ApiResponse } from '../../../core/network/apiTypes';
import FFButton from '../../../shared/components/FFButton';
import FFErrorState from '../../../shared/components/FFErrorState';
import { PIN_LENGTH, pinProblem, toPinDigits } from '../../../core/utils/pin';
import { FamilyRepository, type FamilyMember } from '../repositories/FamilyRepository';

interface Props {
  familyId: string;
  member: FamilyMember;
  memberId: string;
  onCancel: () => void;
  onSaved: () => void;
}

const fieldClass =
  'mt-1 w-full rounded-xl border border-primary/20 bg-white px-3 text-center font-numbers text-lg tracking-[0.5em] text-primary';

/**
 * The FamilyAdmin sets or resets any member's 6-digit sign-in PIN (FF-174)
 * (PUT /families/{familyId}/members/{memberId}/pin), then shares it. Saving also unlocks the account, and the member
 * may change the PIN at once (the once-a-day limit starts with their own first change).
 */
export default function MemberPinEditor({ familyId, member, memberId, onCancel, onSaved }: Props) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const memberName = member.displayName || member.name;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = pinProblem(pin) ?? (pin !== confirmPin ? 'The two PINs do not match.' : null);
    if (problem) {
      setError(problem);
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await FamilyRepository.setMemberPin(familyId, memberId, pin);
      setPin('');
      setConfirmPin('');
      onSaved();
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.[0]?.message || response?.message || 'Could not save the PIN. Please try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(event) => void save(event)} className="mt-3 space-y-3 border-t border-primary/10 pt-3" noValidate>
      <p className="text-sm text-slate-600">
        Set a {PIN_LENGTH}-digit PIN for <span className="font-semibold text-primary">{memberName}</span> and share it with them.
        They sign in with their mobile number and this PIN, and can change it in Profile. Saving also unlocks the account if it was locked.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block font-body text-[13px] font-semibold text-primary">
          New PIN
          <input
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={PIN_LENGTH}
            value={pin}
            onChange={(event) => { setPin(toPinDigits(event.target.value)); setError(''); }}
            className={fieldClass}
            aria-label={`New PIN for ${memberName}`}
          />
        </label>
        <label className="block font-body text-[13px] font-semibold text-primary">
          Confirm PIN
          <input
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={PIN_LENGTH}
            value={confirmPin}
            onChange={(event) => { setConfirmPin(toPinDigits(event.target.value)); setError(''); }}
            className={fieldClass}
            aria-label={`Confirm PIN for ${memberName}`}
          />
        </label>
      </div>
      {error ? <FFErrorState title="PIN not saved" message={error} /> : null}
      <div className="flex gap-3">
        <FFButton type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={saving}>
          Cancel
        </FFButton>
        <FFButton type="submit" className="flex-1" isLoading={saving}>
          Save PIN
        </FFButton>
      </div>
    </form>
  );
}
