import React, { useState } from 'react';
import axios from 'axios';
import { CircleAlert, Eye, EyeOff, Home, KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import FFButton from '../../shared/components/FFButton';
import { AuthRepository } from '../../core/repositories/AuthRepository';
import type { ApiResponse } from '../../core/network/apiTypes';
import {
  INDIA_COUNTRY_CODE,
  INDIAN_MOBILE_ERROR,
  INDIAN_MOBILE_LENGTH,
  isValidIndianMobile,
  toIndianMobileDigits,
} from '../../core/utils/indianPhone';
import { useAuth } from '../../core/auth/AuthContext';

const PhoneLoginScreen: React.FC = () => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { handleAuthResponse } = useAuth();

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isValidIndianMobile(phoneNumber)) {
      setError(INDIAN_MOBILE_ERROR);
      return;
    }

    if (!password.trim()) {
      setError('Enter your password to continue.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const authResponse = await AuthRepository.loginWithPassword(phoneNumber, INDIA_COUNTRY_CODE, password);
      handleAuthResponse(authResponse);
      navigate('/', { replace: true });
    } catch (caughtError: unknown) {
      const apiError = axios.isAxiosError<ApiResponse<unknown>>(caughtError)
        ? caughtError.response?.data
        : undefined;
      const message = apiError?.errors?.[0]?.message
        || apiError?.message
        || 'Unable to sign in right now. Please try again.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  // UX-20 (MOBILE_ISSUE_CATALOG): one calm screen — logo, two fields and Sign in in the first viewport. The old page
  // listed every role in a large navy card and added two more cards below the form.
  return (
    <div className="flex min-h-dvh flex-col bg-bg-cream page-enter">
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="space-y-6"
        >
          <div className="flex flex-col items-center gap-3 text-center">
            <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-2xl bg-primary text-accent shadow-card">
              <Home size={28} fill="currentColor" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold text-primary">Welcome to FamilyFirst</h1>
              <p className="mt-1 font-body text-sm text-slate-600">Sign in with your mobile number</p>
            </div>
          </div>

          <form className="space-y-3" onSubmit={handleLogin} noValidate>
            <div className="space-y-1.5">
              <label htmlFor="phoneNumber" className="block text-[13px] font-semibold text-slate-600">
                Mobile number
              </label>
              <div className="ff-field-wrap flex w-full items-center rounded-xl border border-black/10 bg-white transition focus-within:border-accent">
                <span className="border-r border-black/10 px-3 text-sm font-semibold text-primary">{INDIA_COUNTRY_CODE}</span>
                <input
                  id="phoneNumber"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  autoFocus
                  maxLength={INDIAN_MOBILE_LENGTH}
                  placeholder="98765 43210"
                  value={phoneNumber}
                  onChange={(event) => {
                    setPhoneNumber(toIndianMobileDigits(event.target.value));
                    setError(null);
                  }}
                  className="w-full rounded-r-xl bg-transparent px-3 text-sm text-primary outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-[13px] font-semibold text-slate-600">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError(null);
                  }}
                  className="w-full rounded-xl border border-black/10 bg-white px-3 pr-12 text-sm text-primary outline-none transition focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="absolute right-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-xl text-slate-500 transition hover:text-primary"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <FFButton type="submit" className="w-full" isLoading={isLoading}>
              Sign in
            </FFButton>
            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-ff-sm border border-alert/20 bg-alert/5 px-3 py-2 text-sm leading-5 text-alert">
                <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </p>
            )}
          </form>

          <button
            type="button"
            onClick={() => navigate('/child-login')}
            className="mx-auto flex min-h-11 items-center gap-2 rounded-xl px-3 font-body text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
            Child or elder? Sign in with your PIN
          </button>
        </motion.div>
      </main>
    </div>
  );
};

export default PhoneLoginScreen;
