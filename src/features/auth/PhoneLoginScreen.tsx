import WelcomeSheet from './components/WelcomeSheet';
import React, { useRef, useState } from 'react';
import axios from 'axios';
import { CircleAlert, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { AuthRepository } from '../../core/repositories/AuthRepository';
import type { ApiResponse } from '../../core/network/apiTypes';
import {
  INDIA_COUNTRY_CODE,
  INDIAN_MOBILE_ERROR,
  INDIAN_MOBILE_LENGTH,
  isValidIndianMobile,
  toIndianMobileDigits,
} from '../../core/utils/indianPhone';
import { PIN_LENGTH } from '../../core/utils/pin';
import { useAuth } from '../../core/auth/AuthContext';
import PinPad from './components/PinPad';

/**
 * The one sign-in for every role (FF-174): mobile number + 6-digit PIN. There is no OTP and no password. The
 * FamilyAdmin (or, for a new family, the SuperAdmin) gives each person their first PIN; they change it in Profile.
 * The API gives one message for an unknown number, a wrong PIN or an inactive account, and locks the account for
 * 15 minutes after 5 wrong PINs.
 */
const PhoneLoginScreen: React.FC = () => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [pin, setPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { handleAuthResponse } = useAuth();

  const submit = async (finalPin: string) => {
    if (!isValidIndianMobile(phoneNumber)) {
      setPin('');
      setError(INDIAN_MOBILE_ERROR);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const authResponse = await AuthRepository.loginWithPin(phoneNumber, INDIA_COUNTRY_CODE, finalPin);
      handleAuthResponse(authResponse);
      navigate('/', { replace: true });
    } catch (caughtError: unknown) {
      // Show the API's own message (wrong PIN / locked out), never Axios' "Request failed with status code 401".
      const apiError = axios.isAxiosError<ApiResponse<unknown>>(caughtError)
        ? caughtError.response?.data
        : undefined;
      setError(apiError?.errors?.[0]?.message || apiError?.message || 'Unable to sign in right now. Please try again.');
      setPin('');
      setIsLoading(false);
    }
  };

  const handlePinChange = (next: string) => {
    if (isLoading) return;
    setPin(next);
    setError(null);
    if (next.length === PIN_LENGTH) void submit(next);
  };

  // UX-20: one calm screen — logo, mobile number, PIN dots and the number pad in the first viewport.
  return (
    <div className="flex min-h-dvh flex-col bg-canvas page-enter">
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="space-y-4"
        >
          <div className="flex flex-col items-center gap-2 text-center">
            <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-2xl bg-tint text-accent shadow-card">
              <Home size={24} fill="currentColor" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold text-label">Welcome to FamilyFirst</h1>
              <p className="mt-0.5 font-body text-sm text-label-2">Sign in with your mobile number and PIN</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="phoneNumber" className="block text-[13px] font-semibold text-label-2">
              Mobile number
            </label>
            <div className="ff-field-wrap flex w-full items-center rounded-xl border border-separator bg-surface transition focus-within:border-accent">
              <span className="border-r border-separator px-3 text-sm font-semibold text-label">{INDIA_COUNTRY_CODE}</span>
              <input
                ref={phoneInput}
                id="phoneNumber"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                autoFocus
                maxLength={INDIAN_MOBILE_LENGTH}
                placeholder="98765 43210"
                value={phoneNumber}
                disabled={isLoading}
                onChange={(event) => {
                  const digits = toIndianMobileDigits(event.target.value);
                  setPhoneNumber(digits);
                  setError(null);
                  // Hide the phone keyboard once the number is complete so the PIN pad is not covered.
                  if (digits.length === INDIAN_MOBILE_LENGTH) phoneInput.current?.blur();
                }}
                className="w-full rounded-r-xl bg-transparent px-3 text-sm text-label outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-center text-[13px] font-semibold text-label-2">Your {PIN_LENGTH}-digit PIN</p>
            <div role="group" aria-label={`PIN, ${pin.length} of ${PIN_LENGTH} digits entered`} className="flex justify-center gap-3">
              {Array.from({ length: PIN_LENGTH }, (_, index) => (
                <span key={index} aria-hidden="true" className={`size-3.5 rounded-full border-2 border-tint-text/30 ${pin.length > index ? 'bg-tint' : 'bg-surface'}`} />
              ))}
            </div>
            <PinPad pin={pin} onPinChange={handlePinChange} maxLength={PIN_LENGTH} compact />
          </div>

          {error ? (
            <p role="alert" className="flex items-start gap-2 rounded-ff-sm border border-alert/20 bg-alert/5 px-3 py-2 text-sm leading-5 text-alert-text">
              <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </p>
          ) : null}
          <p className="text-center font-body text-xs text-label-2">Forgot your PIN? Ask your family administrator to set a new one.</p>
        </motion.div>
      </main>
      <WelcomeSheet />
    </div>
  );
};

export default PhoneLoginScreen;
