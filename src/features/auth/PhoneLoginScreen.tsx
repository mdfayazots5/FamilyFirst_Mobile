import React, { useState } from 'react';
import axios from 'axios';
import { CircleAlert, Eye, EyeOff, KeyRound, Phone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import FFButton from '../../shared/components/FFButton';
import FFCard from '../../shared/components/FFCard';
import FFPageHeader from '../../shared/components/FFPageHeader';
import FFSectionHeader from '../../shared/components/FFSectionHeader';
import FFShimmer from '../../shared/components/FFShimmer';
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

  return (
    <div className="min-h-screen bg-bg-cream page-enter">
      <FFPageHeader title="Welcome back" subtitle="Sign in with your phone and password" />

      <main className="mx-auto max-w-lg px-4 py-6 pb-24 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="space-y-4"
        >
          <FFCard variant="primary" className="space-y-3 p-4 text-white">
            <p className="font-display text-xl font-bold text-white">Family sign in</p>
            <p className="text-sm text-white/75">
              Secure access for parents, teachers, family admins, and platform admins.
            </p>
          </FFCard>

          <FFCard className="space-y-4 p-4 sm:p-5 lg:p-6">
            <FFSectionHeader icon={<Phone />} title="Phone sign in" />

            <form className="space-y-4" onSubmit={handleLogin}>
              <div className="space-y-2">
                <label htmlFor="phoneNumber" className="block text-xs font-semibold text-gray-500">
                  Mobile number
                </label>
                <div className="flex min-h-12 w-full items-center rounded-xl border border-black/10 bg-white transition focus-within:border-accent">
                  <span className="border-r border-black/10 px-4 py-3 text-sm font-semibold text-primary">{INDIA_COUNTRY_CODE}</span>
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
                    className="min-h-12 w-full rounded-r-xl bg-transparent px-4 py-3 text-sm text-primary outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="password" className="block text-xs font-semibold text-gray-500">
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
                    className="min-h-12 w-full rounded-xl border border-black/10 bg-white px-4 py-3 pr-14 text-sm text-primary outline-none transition focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    className="touch-target absolute right-1 top-1/2 -translate-y-1/2 rounded-xl text-gray-500 transition hover:bg-primary/5 hover:text-primary"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <FFButton type="submit" className="w-full" isLoading={isLoading}>
                  Sign in
                </FFButton>
                {error && (
                  <p role="alert" className="flex items-start gap-2 rounded-ff-sm border border-alert/20 bg-alert/5 px-3 py-2 text-sm leading-5 text-alert">
                    <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}
              </div>
            </form>

            {isLoading ? (
              <div className="space-y-3">
                <FFShimmer height="3rem" borderRadius="0.75rem" className="shimmer" />
                <FFShimmer height="5rem" borderRadius="1rem" className="shimmer" />
              </div>
            ) : null}
          </FFCard>

          <FFCard variant="warm" className="space-y-4 p-4 sm:p-5 lg:p-6">
            <FFSectionHeader icon={<KeyRound />} title="Other sign-in options" />
            <p className="text-sm text-gray-500">
              Children and elders sign in with their PIN on a parent&apos;s device after the parent signs in.
            </p>
            <FFButton variant="outline" className="w-full" onClick={() => navigate('/child-login')}>
              How children and elders sign in
            </FFButton>
          </FFCard>

          <div className="px-1 text-center text-xs text-gray-500">
            Use the phone number linked to your FamilyFirst account.
          </div>
        </motion.div>
      </main>
    </div>
  );
};

export default PhoneLoginScreen;
