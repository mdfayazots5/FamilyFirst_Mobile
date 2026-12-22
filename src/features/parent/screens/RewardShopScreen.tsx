import React, { useCallback, useEffect, useReducer, useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import {
  Coins,
  Plus,
  ShoppingBag,
  WalletCards,
} from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import RewardIcon from '../../../shared/components/RewardIcon';
import { Redemption, Reward, RewardRepository, rewardCategoryLabel } from '../repositories/RewardRepository';
import { useRewardCategories } from '../hooks/useRewardCategories';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE } from '../../../core/utils/format';

type RewardTab = 'active' | 'pending';

const rewardGrid = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-3';

interface RewardShopData {
  rewards: Reward[];
  pending: Redemption[];
}

type RewardShopState =
  | { status: 'loading'; data: RewardShopData | null; error: string | null }
  | { status: 'ready'; data: RewardShopData; error: string | null }
  | { status: 'error'; data: RewardShopData | null; error: string };

type RewardShopAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: RewardShopData }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'REWARDS_UPDATED'; payload: Reward[] }
  | { type: 'PENDING_UPDATED'; payload: Redemption[] };

const initialState: RewardShopState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: RewardShopState, action: RewardShopAction): RewardShopState {
  switch (action.type) {
    case 'LOAD_START':
      return { status: 'loading', data: state.data, error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', data: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', data: state.data, error: action.error };
    case 'REWARDS_UPDATED':
      return state.data
        ? { ...state, data: { ...state.data, rewards: action.payload } }
        : state;
    case 'PENDING_UPDATED':
      return state.data
        ? { ...state, data: { ...state.data, pending: action.payload } }
        : state;
    default:
      return state;
  }
}

const RewardShopScreen: React.FC = () => {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [tab, setTab] = useState<RewardTab>('active');
  const rewardCategories = useRewardCategories();
  const [isAdding, setIsAdding] = useState(false);
  const [notice, setNotice] = useState('');

  const familyId = user?.familyId;
  const loadRewards = useCallback(async () => {
    if (!familyId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Family details are not available for rewards.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const [rewards, pending] = await Promise.all([
        RewardRepository.getRewards(familyId, false),
        RewardRepository.getPendingRedemptions(familyId),
      ]);

      dispatch({ type: 'LOAD_SUCCESS', payload: { rewards, pending } });
    } catch (error) {
      logger.error('Failed to load reward shop', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load rewards right now.' });
    }
  }, [familyId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadRewards);

  useEffect(() => {
    void loadRewards();
  }, [loadRewards]);

  const rewardData = state.data;

  const handleToggleReward = async (reward: Reward) => {
    if (!user?.familyId) {
      return;
    }

    try {
      await RewardRepository.updateReward(user.familyId, reward.id, {
        ...reward,
        isEnabled: !reward.isEnabled,
      });

      const nextRewards = (rewardData?.rewards ?? []).map((item) =>
        item.id === reward.id ? { ...item, isEnabled: !item.isEnabled } : item,
      );
      dispatch({ type: 'REWARDS_UPDATED', payload: nextRewards });
    } catch (error) {
      logger.error('Failed to toggle reward', error);
    }
  };

  const handleReview = async (item: Redemption, status: 'Approved' | 'Rejected') => {
    if (!user?.familyId) {
      return;
    }

    try {
      await RewardRepository.reviewRedemption(user.familyId, item.id, status);
      const nextPending = (rewardData?.pending ?? []).filter((entry) => entry.id !== item.id);
      dispatch({ type: 'PENDING_UPDATED', payload: nextPending });
    } catch (error) {
      logger.error('Failed to review redemption', error);
    }
  };

  return (
    <div>
      <FFPageHeader
        title="Reward shop"
        showBack
        rightAction={tab === 'active' ? (
          <FFButton size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} disabled={isAdding}
            onClick={() => { setNotice(''); setIsAdding(true); }}>
            Add reward
          </FFButton>
        ) : undefined}
      />

      <div className="flex flex-col gap-3 py-4">
        <div role="group" aria-label="Reward shop views" className="grid grid-cols-2 gap-1 rounded-ff border border-primary/10 bg-white p-1.5 sm:w-fit">
          <FFButton size="sm" variant={tab === 'active' ? 'primary' : 'ghost'} className="min-w-0! whitespace-normal! px-2! sm:px-4!" aria-pressed={tab === 'active'} onClick={() => setTab('active')}>
            Reward catalogue
          </FFButton>
          <FFButton size="sm" variant={tab === 'pending' ? 'primary' : 'ghost'} className="min-w-0! whitespace-normal! px-2! sm:px-4!" aria-pressed={tab === 'pending'} onClick={() => setTab('pending')}>
            Pending approvals
          </FFButton>
        </div>

        {state.status === 'loading' && !rewardData ? (
          <div className={rewardGrid}>
            {Array.from({ length: 3 }).map((_, index) => (
              <FFCard key={index} className="shadow-card p-4">
                <FFShimmer width={52} height={52} borderRadius="1rem" />
                <FFShimmer className="mt-4" width="60%" height={18} />
                <FFShimmer className="mt-3" width="80%" height={14} />
              </FFCard>
            ))}
          </div>
        ) : null}

        {state.status === 'error' && !rewardData ? (
          <FFErrorState message={state.error} onRetry={() => void loadRewards()} />
        ) : null}

        {rewardData ? (
          <>
            {state.status === 'error' ? (
              <FFCard className="shadow-card border-alert/20 bg-alert/5 p-4">
                <p className="font-body text-sm text-alert">{state.error}</p>
              </FFCard>
            ) : null}

            {tab === 'active' && isAdding && familyId ? (
              <CustomRewardForm
                familyId={familyId}
                onCancel={() => setIsAdding(false)}
                onSaved={(reward) => {
                  setIsAdding(false);
                  setNotice(`${reward.name} added to your family rewards.`);
                  dispatch({ type: 'REWARDS_UPDATED', payload: [reward, ...rewardData.rewards] });
                }}
              />
            ) : null}
            {tab === 'active' && notice ? (
              <p role="status" className="rounded-xl bg-success/10 p-3 font-body text-sm text-success">{notice}</p>
            ) : null}

            {tab === 'active' ? (
              <section aria-label="Reward catalogue">
                {rewardData.rewards.length === 0 ? (
                  <FFEmptyState title="No rewards yet" message="Add a reward your children can save their coins for." icon={<ShoppingBag size={32} />} actionLabel={isAdding ? undefined : 'Add reward'} onAction={isAdding ? undefined : () => setIsAdding(true)} />
                ) : (
                  <div className={rewardGrid}>
                    {rewardData.rewards.map((reward) => {
                      const category = rewardCategoryLabel(reward.category, rewardCategories);
                      return (
                        <FFCard key={reward.id} className="shadow-card flex min-w-0 flex-col p-4">
                          <div className="flex items-start justify-between gap-3">
                            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-primary">
                              <RewardIcon code={reward.icon} />
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-accent/10 px-2.5 py-1.5 text-xs font-bold tabular-nums text-primary">
                              <Coins size={14} aria-hidden="true" />
                              {reward.coinCost} coins
                            </span>
                          </div>
                          <div className="mt-3">
                            {category ? <p className="mb-1 text-xs font-semibold text-slate-600">{category}</p> : null}
                            <h2 className="wrap-anywhere text-base font-semibold leading-snug sm:text-lg">{reward.name}</h2>
                            {reward.description ? <p className="mt-1.5 wrap-anywhere text-sm leading-relaxed text-slate-600">{reward.description}</p> : null}
                          </div>
                          <div className="mt-auto pt-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary/10 pt-3">
                              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${reward.isEnabled ? 'bg-success/10 text-success' : 'bg-slate-100 text-slate-600'}`}>
                                {reward.isEnabled ? 'Enabled' : 'Paused'}
                              </span>
                              <FFButton size="sm" variant="outline" onClick={() => void handleToggleReward(reward)}>
                                {reward.isEnabled ? 'Pause reward' : 'Enable reward'}
                              </FFButton>
                            </div>
                          </div>
                        </FFCard>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              <section className="space-y-4">
                <FFSectionHeader icon={<WalletCards />} title="Pending redemptions" />
                {rewardData.pending.length === 0 ? (
                  <FFEmptyState
                    title="No pending approvals"
                    message="Children do not have any reward redemptions waiting for your review right now."
                  />
                ) : (
                  <div className="space-y-3">
                    {rewardData.pending.map((item) => (
                      <FFCard key={item.id} className="shadow-card p-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display text-base font-semibold text-primary">{item.rewardName}</p>
                              <span className="rounded-full bg-accent/15 px-3 py-1 font-body text-xs text-primary">
                                {item.coinCost} coins
                              </span>
                            </div>
                            <p className="mt-2 font-body text-sm text-slate-500">
                              Requested by {item.childName} on {new Date(item.requestedAt).toLocaleDateString(APP_LOCALE)}
                            </p>
                            {item.parentNote ? (
                              <p className="mt-2 font-body text-sm text-slate-500">{item.parentNote}</p>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <FFButton variant="outline" onClick={() => void handleReview(item, 'Rejected')}>
                              Reject
                            </FFButton>
                            <FFButton onClick={() => void handleReview(item, 'Approved')}>
                              Approve
                            </FFButton>
                          </div>
                        </div>
                      </FFCard>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
};

const fieldClass = 'mt-1 w-full rounded-xl border border-primary/20 bg-white px-3 font-body text-sm text-primary';

/** FF-131: Parent and FamilyAdmin add a family-only reward (POST /families/{familyId}/rewards, 201). */
function CustomRewardForm({ familyId, onSaved, onCancel }: {
  familyId: string;
  onSaved: (reward: Reward) => void;
  onCancel: () => void;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const categories = useRewardCategories();

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get('name') ?? '').trim();
    const coinCost = Number(fields.get('cost'));
    const category = String(fields.get('category') ?? '');
    if (name.length < 2) {
      setError('Enter a reward name of at least two characters.');
      return;
    }
    if (!Number.isInteger(coinCost) || coinCost < 10 || coinCost > 9999) {
      setError('Coin cost must be a whole number from 10 to 9999.');
      return;
    }
    if (!category) {
      setError('Choose a category.');
      return;
    }
    pending.current = true;
    setIsSaving(true);
    setError('');
    try {
      const saved = await RewardRepository.createReward(familyId, {
        name,
        coinCost,
        category,
        description: String(fields.get('description') ?? '').trim() || undefined,
      });
      onSaved(saved);
    } catch (caught) {
      logger.error('Failed to create reward', caught);
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map(item => item.message).join(' ') || response?.message || 'Could not add the reward. Please try again.');
    } finally {
      pending.current = false;
      setIsSaving(false);
    }
  };

  return (
    <FFCard className="p-3">
      <form aria-label="Add reward" onSubmit={save} className="space-y-3" noValidate>
        <h2 className="font-display text-base font-semibold text-primary">Add reward</h2>
        <fieldset disabled={isSaving} className="grid grid-cols-2 gap-x-3 gap-y-2">
          <label className="col-span-2 font-body text-[13px] font-semibold text-primary">
            Reward name
            <input name="name" className={fieldClass} required minLength={2} maxLength={200} autoFocus placeholder="e.g. Extra 30 min cycling" />
          </label>
          <label className="font-body text-[13px] font-semibold text-primary">
            Coin cost
            <input name="cost" type="number" inputMode="numeric" className={fieldClass} required min={10} max={9999} step={1} placeholder="10 to 9999" />
          </label>
          <label className="font-body text-[13px] font-semibold text-primary">
            Category
            <select name="category" defaultValue="" required className={fieldClass}>
              <option value="" disabled>Select a category</option>
              {categories.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
            </select>
          </label>
          <label className="col-span-2 font-body text-[13px] font-semibold text-primary">
            Description
            <textarea name="description" rows={2} maxLength={500} className={`${fieldClass} py-2`} placeholder="Optional" />
          </label>
        </fieldset>
        {error ? <p role="alert" className="font-body text-sm text-alert">{error}</p> : null}
        <div className="grid grid-cols-2 gap-2">
          <FFButton type="submit" isLoading={isSaving}>Save reward</FFButton>
          <FFButton type="button" variant="outline" disabled={isSaving} onClick={onCancel}>Cancel</FFButton>
        </div>
      </form>
    </FFCard>
  );
}

export default RewardShopScreen;
