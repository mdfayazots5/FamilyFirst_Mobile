import React, { useEffect, useReducer, useState } from 'react';
import { CheckCircle2, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFieldGrid, FFFormCard, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import FFShimmer from '../../../shared/components/FFShimmer';
import {
  type FamilyInviteRoleOption,
  FamilyRepository,
} from '../repositories/FamilyRepository';
import { useAuth } from '../../../core/auth/AuthContext';
import { INDIA_COUNTRY_CODE, INDIAN_MOBILE_LENGTH, toIndianMobileDigits } from '../../../core/utils/indianPhone';
import { PIN_LENGTH, pinProblem, toPinDigits } from '../../../core/utils/pin';

type State = {
  name: string;
  phone: string;
  pin: string;
  roleId: string;
  linkType: string;
  roleOptions: FamilyInviteRoleOption[];
  isOptionsLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  isSuccess: boolean;
};

type Action =
  | { type: 'SET_FIELD'; field: 'name' | 'phone' | 'pin' | 'roleId' | 'linkType'; value: string }
  | { type: 'SET_ROLE_OPTIONS'; roleOptions: FamilyInviteRoleOption[] }
  | { type: 'SET_OPTIONS_LOADING'; isOptionsLoading: boolean }
  | { type: 'SET_SUBMITTING'; isSubmitting: boolean }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'SET_SUCCESS'; isSuccess: boolean };

const initialState: State = {
  name: '',
  phone: '',
  pin: '',
  roleId: '',
  linkType: 'Mother',
  roleOptions: [],
  isOptionsLoading: true,
  isSubmitting: false,
  error: null,
  isSuccess: false,
};

const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'SET_FIELD':
      return { ...state, [action.field]: action.value, error: null };
    case 'SET_ROLE_OPTIONS': {
      const roleId = action.roleOptions.find((option) => option.value === 3)?.id ?? action.roleOptions[0]?.id ?? '';
      return { ...state, roleId, roleOptions: action.roleOptions, error: null };
    }
    case 'SET_OPTIONS_LOADING':
      return { ...state, isOptionsLoading: action.isOptionsLoading };
    case 'SET_SUBMITTING':
      return { ...state, isSubmitting: action.isSubmitting };
    case 'SET_ERROR':
      return { ...state, error: action.error };
    case 'SET_SUCCESS':
      return { ...state, isSuccess: action.isSuccess };
    default:
      return state;
  }
};

const AddMemberScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);
  // Relationships come from the live FamilyLinkType lookup (FF-075), not a list in the app.
  const [linkTypes, setLinkTypes] = useState<Array<{ code: string; label: string }>>([]);

  const loadRoleOptions = async () => {
    dispatch({ type: 'SET_OPTIONS_LOADING', isOptionsLoading: true });
    dispatch({ type: 'SET_ERROR', error: null });

    try {
      const [roleOptions, relationshipOptions] = await Promise.all([FamilyRepository.getRoleOptions(), FamilyRepository.getLinkTypes()]);
      dispatch({ type: 'SET_ROLE_OPTIONS', roleOptions });
      setLinkTypes(relationshipOptions);
    } catch (caughtError: unknown) {
      const message =
        caughtError instanceof Error ? caughtError.message : 'We could not load the role list.';
      dispatch({ type: 'SET_ERROR', error: message });
    } finally {
      dispatch({ type: 'SET_OPTIONS_LOADING', isOptionsLoading: false });
    }
  };

  useEffect(() => {
    void loadRoleOptions();
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user?.familyId) {
      dispatch({ type: 'SET_ERROR', error: 'A family is required before adding members.' });
      return;
    }

    const role = state.roleOptions.find((option) => option.id === state.roleId);
    if (!role) {
      dispatch({ type: 'SET_ERROR', error: 'Select a family role.' });
      return;
    }

    const pinIssue = pinProblem(state.pin);
    if (pinIssue) {
      dispatch({ type: 'SET_ERROR', error: pinIssue });
      return;
    }

    dispatch({ type: 'SET_SUBMITTING', isSubmitting: true });
    dispatch({ type: 'SET_ERROR', error: null });

    try {
      await FamilyRepository.addMember(user.familyId, {
        name: state.name.trim(),
        phone: state.phone,
        role: role.value,
        linkType: state.linkType,
        pin: state.pin,
      });
      dispatch({ type: 'SET_SUCCESS', isSuccess: true });
    } catch (caughtError: unknown) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : 'We could not add this member. Check the phone number and try again.';
      dispatch({ type: 'SET_ERROR', error: message });
    } finally {
      dispatch({ type: 'SET_SUBMITTING', isSubmitting: false });
    }
  };

  if (state.isSuccess) {
    return (
      <div className="page-enter">
        <FFPageHeader title="Member added" subtitle="Share their PIN with them" />
        <main>
          <FFCard className="space-y-3 p-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-ff bg-success/10 text-success-text">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <p className="font-display text-lg font-bold text-label">{state.name} has been added</p>
              <p className="mt-2 text-sm text-label-2">
                Share the {PIN_LENGTH}-digit PIN you set with {state.name}. They sign in with their mobile number and that PIN, and can change it in Profile.
              </p>
            </div>
            <div className="flex gap-3">
              <FFButton variant="outline" className="flex-1" onClick={() => navigate('/parent/add-member')}>
                Add another
              </FFButton>
              <FFButton className="flex-1" onClick={() => navigate('/parent/members')}>
                View members
              </FFButton>
            </div>
          </FFCard>
        </main>
      </div>
    );
  }

  return (
    <div className="page-enter">
      <FFPageHeader title="Add member" subtitle="Bring someone new into your family space" showBack onBack={() => navigate(-1)} />

      <main>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="space-y-3"
        >

          <FFFormCard>

            {state.isOptionsLoading ? (
              <div className="space-y-3">
                <FFShimmer height="3rem" borderRadius="0.75rem" className="shimmer" />
                <FFShimmer height="3rem" borderRadius="0.75rem" className="shimmer" />
                <FFShimmer height="3rem" borderRadius="0.75rem" className="shimmer" />
              </div>
            ) : null}

            {!state.isOptionsLoading && state.error && state.roleOptions.length === 0 ? (
              <FFErrorState title="Roles could not load" message={state.error} onRetry={() => void loadRoleOptions()} />
            ) : null}

            {!state.isOptionsLoading && state.roleOptions.length > 0 ? (
              <form className="space-y-3" onSubmit={handleSubmit}>
                <div className="space-y-3">
                  <div>
                    <label htmlFor="memberName" className={labelClass}>
                      Full name
                    </label>
                    <input
                      id="memberName"
                      type="text"
                      value={state.name}
                      onChange={(event) => dispatch({ type: 'SET_FIELD', field: 'name', value: event.target.value })}
                      placeholder="Example: Priya Sharma"
                      className={stackedFieldClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="memberPhone" className={labelClass}>
                      Phone number
                    </label>
                    <div className="ff-field-wrap mt-1 flex w-full items-center rounded-xl border border-tint-text/20 bg-surface transition focus-within:border-accent">
                      <span className="border-r border-separator px-3 text-sm font-semibold text-label">{INDIA_COUNTRY_CODE}</span>
                      <input
                        id="memberPhone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        required
                        maxLength={INDIAN_MOBILE_LENGTH}
                        aria-describedby="memberPhoneHint"
                        value={state.phone}
                        onChange={(event) => dispatch({ type: 'SET_FIELD', field: 'phone', value: toIndianMobileDigits(event.target.value) })}
                        placeholder="98765 43210"
                        className="ff-field-free h-11 w-full rounded-r-xl bg-transparent px-3 text-sm text-label outline-none"
                      />
                    </div>
                    <p id="memberPhoneHint" className="mt-0.5 text-xs text-label-2">
                      10-digit Indian mobile number.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="memberPin" className={labelClass}>
                      First PIN ({PIN_LENGTH} digits)
                    </label>
                    <input
                      id="memberPin"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={PIN_LENGTH}
                      aria-describedby="memberPinHint"
                      value={state.pin}
                      onChange={(event) => dispatch({ type: 'SET_FIELD', field: 'pin', value: toPinDigits(event.target.value) })}
                      placeholder="e.g. 482913"
                      className={stackedFieldClass}
                    />
                    <p id="memberPinHint" className="mt-0.5 text-xs text-label-2">
                      Share this PIN with them. They can change it after they sign in.
                    </p>
                  </div>
                </div>

                <FFFieldGrid>
                  <div>
                    <label htmlFor="memberRole" className={labelClass}>
                      Role
                    </label>
                    <select
                      id="memberRole"
                      value={state.roleId}
                      onChange={(event) => dispatch({ type: 'SET_FIELD', field: 'roleId', value: event.target.value })}
                      className={stackedFieldClass}
                    >
                      {state.roleOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="linkType" className={labelClass}>
                      Relationship
                    </label>
                    <select
                      id="linkType"
                      value={state.linkType}
                      onChange={(event) => dispatch({ type: 'SET_FIELD', field: 'linkType', value: event.target.value })}
                      className={stackedFieldClass}
                    >
                      {linkTypes.map((linkType) => (
                        <option key={linkType.code} value={linkType.code}>
                          {linkType.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </FFFieldGrid>

                {state.error ? (
                  <FFErrorState title="Member could not be added" message={state.error} onRetry={() => dispatch({ type: 'SET_ERROR', error: null })} />
                ) : null}

                <FFButton type="submit" className="w-full" isLoading={state.isSubmitting} icon={<Users className="h-4 w-4" />}>
                  Add member
                </FFButton>
              </form>
            ) : null}
          </FFFormCard>
        </motion.div>
      </main>
    </div>
  );
};

export default AddMemberScreen;
