import React, { useState } from 'react';
import axios from 'axios';
import { CircleAlert, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { AuthRepository } from '../../core/repositories/AuthRepository';
import { useAuth } from '../../core/auth/AuthContext';
import {
  INDIA_COUNTRY_CODE,
  INDIAN_MOBILE_ERROR,
  INDIAN_MOBILE_LENGTH,
  isValidIndianMobile,
  toIndianMobileDigits,
} from '../../core/utils/indianPhone';
import PinPad from './components/PinPad';

/**
 * Child and elder sign-in (FF-173, route /child-login): their own mobile number and 4-digit PIN, on the login page's
 * "Child or elder?" link. A Parent or FamilyAdmin sets the PIN (Family members → member → Set PIN). There is no
 * hand-over from a parent's phone any more. The API gives one message for a wrong number, an adult's number or a wrong
 * PIN, and locks the account after repeated wrong PINs.
 */
const ChildLoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const { handleAuthResponse } = useAuth();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (finalPin: string) => {
    if (!isValidIndianMobile(phone)) {
      setPin('');
      setError(INDIAN_MOBILE_ERROR);
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await AuthRepository.verifyPinByPhone(phone, INDIA_COUNTRY_CODE, finalPin);
      handleAuthResponse(response);
      navigate('/', { replace: true });
    } catch (caught: unknown) {
      // Show the API's own message (wrong PIN / locked out), never Axios' "Request failed with status code 401".
      const apiData = axios.isAxiosError<{ message?: string; errors?: { message?: string }[] }>(caught) ? caught.response?.data : undefined;
      setError(apiData?.errors?.[0]?.message || apiData?.message || 'That mobile number and PIN did not match. Please try again.');
      setPin('');
      setIsSubmitting(false);
    }
  };

  const handlePinChange = (next: string) => {
    if (isSubmitting) return;
    setPin(next);
    setError(null);
    if (next.length === 4) void submit(next);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-bg-cream page-enter">
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="space-y-5">
          <div className="flex flex-col items-center gap-3 text-center">
            <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-2xl bg-primary text-accent shadow-card">
              <Home size={28} fill="currentColor" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold text-primary">Child or elder sign in</h1>
              <p className="mt-1 font-body text-sm text-slate-600">Enter your mobile number and your 4-digit PIN</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="childPhone" className="block text-[13px] font-semibold text-slate-600">Mobile number</label>
            <div className="ff-field-wrap flex w-full items-center rounded-xl border border-black/10 bg-white transition focus-within:border-accent">
              <span className="border-r border-black/10 px-3 text-sm font-semibold text-primary">{INDIA_COUNTRY_CODE}</span>
              <input
                id="childPhone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                autoFocus
                maxLength={INDIAN_MOBILE_LENGTH}
                placeholder="98765 43210"
                value={phone}
                disabled={isSubmitting}
                onChange={(event) => { setPhone(toIndianMobileDigits(event.target.value)); setError(null); }}
                className="w-full rounded-r-xl bg-transparent px-3 text-sm text-primary outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-center text-[13px] font-semibold text-slate-600" id="pinLabel">PIN</p>
            <div role="group" aria-labelledby="pinLabel" aria-label={`PIN, ${pin.length} of 4 digits entered`} className="flex justify-center gap-3">
              {[0, 1, 2, 3].map((index) => (
                <span key={index} aria-hidden="true" className={`size-3.5 rounded-full border-2 border-primary/30 ${pin.length > index ? 'bg-primary' : 'bg-white'}`} />
              ))}
            </div>
            <PinPad pin={pin} onPinChange={handlePinChange} />
          </div>

          {error ? (
            <p role="alert" className="flex items-start gap-2 rounded-ff-sm border border-alert/20 bg-alert/5 px-3 py-2 text-sm leading-5 text-alert">
              <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mx-auto flex min-h-11 items-center rounded-xl px-3 font-body text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            Parent, teacher or admin? Sign in with a password
          </button>
        </motion.div>
      </main>
    </div>
  );
};

export default ChildLoginScreen;
