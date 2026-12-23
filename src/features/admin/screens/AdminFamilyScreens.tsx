import { useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import { clearResourceCache } from '../../../core/cache/resourceCache';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { INDIA_COUNTRY_CODE, INDIAN_MOBILE_ERROR, INDIAN_MOBILE_LENGTH, isValidIndianMobile, toIndianMobileDigits } from '../../../core/utils/indianPhone';
import { PIN_LENGTH, pinProblem, toPinDigits } from '../../../core/utils/pin';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFieldGrid, FFFormCard, FFFormMessage, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { AdminRepository } from '../repositories/AdminRepository';

/**
 * SuperAdmin adds a family and its FamilyAdmin, and resets the FamilyAdmin's PIN (FF-174). Nobody creates a family on
 * their own: the SuperAdmin sets the FamilyAdmin's first PIN and shares it; the FamilyAdmin changes it in Profile.
 * Routes: /admin/families/new and /admin/families/:familyId/admin-pin.
 */

const apiMessage = (caught: unknown, fallback: string): string => {
  const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
  return response?.errors?.map((item) => item.message).join(' ') || response?.message || fallback;
};

const pinFieldClass = `${stackedFieldClass} tracking-[0.35em]`;

export function AdminAddFamilyScreen() {
  const navigate = useNavigate();
  const [familyName, setFamilyName] = useState('');
  const [city, setCity] = useState('');
  const [adminName, setAdminName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [added, setAdded] = useState<{ familyId: string; familyName: string; adminName: string } | null>(null);
  const pending = useRef(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    if (!familyName.trim() || !adminName.trim()) { setError('Enter the family name and the administrator name.'); return; }
    if (!isValidIndianMobile(phone)) { setError(INDIAN_MOBILE_ERROR); return; }
    const problem = pinProblem(pin);
    if (problem) { setError(problem); return; }
    pending.current = true;
    setIsSaving(true);
    setError('');
    try {
      const created = await AdminRepository.createFamily({ familyName: familyName.trim(), city: city.trim(), adminName: adminName.trim(), adminPhone: phone, pin });
      clearResourceCache();
      setAdded({ familyId: created.familyId, familyName: created.familyName, adminName: created.adminName });
    } catch (caught) {
      setError(apiMessage(caught, 'The family could not be added. Check the details and try again.'));
    } finally {
      pending.current = false;
      setIsSaving(false);
    }
  };

  if (added) {
    return (
      <div className="page-enter">
        <FFPageHeader title="Family added" />
        <main className="space-y-3">
          <FFFormCard>
            <p className="font-display text-base font-bold text-primary">{added.familyName} has been added</p>
            <p className="font-body text-sm text-slate-600">
              Share the {PIN_LENGTH}-digit PIN you set with {added.adminName}. They sign in with their mobile number and that PIN, and can change it in Profile.
            </p>
          </FFFormCard>
          <div className="grid grid-cols-2 gap-2">
            <FFButton variant="outline" onClick={() => navigate('/admin/families', { replace: true })}>Back to families</FFButton>
            <FFButton onClick={() => navigate(`/admin/families/${added.familyId}`, { replace: true })}>View family</FFButton>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="page-enter">
      <FFPageHeader title="Add family" />
      <main>
        <form onSubmit={(event) => void save(event)} noValidate aria-label="Add family" className="space-y-3">
          <fieldset disabled={isSaving}>
            <FFFormCard>
              <FFFieldGrid>
                <div>
                  <label htmlFor="familyName" className={labelClass}>Family name</label>
                  <input id="familyName" value={familyName} maxLength={200} onChange={(event) => { setFamilyName(event.target.value); setError(''); }} placeholder="Example: Sharma Family" className={stackedFieldClass} />
                </div>
                <div>
                  <label htmlFor="familyCity" className={labelClass}>City</label>
                  <input id="familyCity" value={city} maxLength={100} onChange={(event) => { setCity(event.target.value); setError(''); }} placeholder="Example: Pune" className={stackedFieldClass} />
                </div>
              </FFFieldGrid>
              <div>
                <label htmlFor="adminName" className={labelClass}>Administrator name</label>
                <input id="adminName" value={adminName} maxLength={200} onChange={(event) => { setAdminName(event.target.value); setError(''); }} placeholder="Example: Ravi Sharma" className={stackedFieldClass} />
              </div>
              <FFFieldGrid>
                <div>
                  <label htmlFor="adminPhone" className={labelClass}>Administrator mobile</label>
                  <div className="ff-field-wrap mt-1 flex w-full items-center rounded-xl border border-primary/20 bg-white transition focus-within:border-accent">
                    <span className="border-r border-black/10 px-3 text-sm font-semibold text-primary">{INDIA_COUNTRY_CODE}</span>
                    <input id="adminPhone" type="tel" inputMode="numeric" autoComplete="off" maxLength={INDIAN_MOBILE_LENGTH} value={phone}
                      onChange={(event) => { setPhone(toIndianMobileDigits(event.target.value)); setError(''); }} placeholder="98765 43210"
                      className="ff-field-free h-11 w-full rounded-r-xl bg-transparent px-3 text-sm text-primary outline-none" />
                  </div>
                </div>
                <div>
                  <label htmlFor="adminPin" className={labelClass}>First PIN ({PIN_LENGTH} digits)</label>
                  <input id="adminPin" type="text" inputMode="numeric" autoComplete="off" maxLength={PIN_LENGTH} value={pin}
                    onChange={(event) => { setPin(toPinDigits(event.target.value)); setError(''); }} placeholder="e.g. 482913" className={pinFieldClass} />
                </div>
              </FFFieldGrid>
              <p className="font-body text-xs text-slate-600">Share the PIN with the administrator. They can change it after they sign in.</p>
            </FFFormCard>
          </fieldset>
          {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
          <div className="grid grid-cols-2 gap-2">
            <FFButton type="button" variant="outline" disabled={isSaving} onClick={() => navigate('/admin/families', { replace: true })}>Cancel</FFButton>
            <FFButton type="submit" isLoading={isSaving}>Add family</FFButton>
          </div>
        </form>
      </main>
    </div>
  );
}

export function AdminFamilyAdminPinScreen() {
  const { familyId } = useParams();
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const pending = useRef(false);
  const back = `/admin/families/${familyId ?? ''}`;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current || !familyId) return;
    const problem = pinProblem(pin) ?? (pin !== confirm ? 'The two PINs do not match.' : null);
    if (problem) { setError(problem); return; }
    pending.current = true;
    setIsSaving(true);
    setError('');
    try {
      await AdminRepository.setFamilyAdminPin(familyId, pin);
      navigate(back, { replace: true });
    } catch (caught) {
      setError(apiMessage(caught, 'The PIN could not be saved. Please try again.'));
      setIsSaving(false);
    } finally {
      pending.current = false;
    }
  };

  return (
    <div className="page-enter">
      <FFPageHeader title="Reset administrator PIN" />
      <main>
        <form onSubmit={(event) => void save(event)} noValidate aria-label="Reset administrator PIN" className="space-y-3">
          <fieldset disabled={isSaving}>
            <FFFormCard>
              <p className="font-body text-xs text-slate-600">
                Set a new {PIN_LENGTH}-digit PIN for this family&apos;s administrator and share it with them. Saving also unlocks the account, and they can change the PIN at once in Profile.
              </p>
              <FFFieldGrid>
                <div>
                  <label htmlFor="newAdminPin" className={labelClass}>New PIN</label>
                  <input id="newAdminPin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={PIN_LENGTH} value={pin}
                    onChange={(event) => { setPin(toPinDigits(event.target.value)); setError(''); }} className={pinFieldClass} />
                </div>
                <div>
                  <label htmlFor="confirmAdminPin" className={labelClass}>Confirm PIN</label>
                  <input id="confirmAdminPin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={PIN_LENGTH} value={confirm}
                    onChange={(event) => { setConfirm(toPinDigits(event.target.value)); setError(''); }} className={pinFieldClass} />
                </div>
              </FFFieldGrid>
            </FFFormCard>
          </fieldset>
          {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
          <div className="grid grid-cols-2 gap-2">
            <FFButton type="button" variant="outline" disabled={isSaving} onClick={() => navigate(back, { replace: true })}>Cancel</FFButton>
            <FFButton type="submit" isLoading={isSaving}>Save PIN</FFButton>
          </div>
        </form>
      </main>
    </div>
  );
}
