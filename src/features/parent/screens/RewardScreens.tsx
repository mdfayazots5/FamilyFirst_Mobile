import React, { useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { Pencil } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { logger } from '../../../core/services/logger';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFieldGrid, FFFormCard, FFFormMessage, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { Reward, RewardRepository, rewardCategoryLabel } from '../repositories/RewardRepository';
import { useRewardCategories } from '../hooks/useRewardCategories';

/** Reward Details, Add and Edit pages (FF-171). Routes: /parent/rewards/:rewardId, /parent/rewards/new, …/edit. */

function useReward() {
  const { rewardId } = useParams();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource(
    familyId ? () => RewardRepository.getRewards(familyId, false) : null,
    [familyId],
    'We could not load this reward.',
  );
  const reward = (resource.data ?? []).find((item) => item.id === rewardId);
  return { familyId, rewardId, reward, resource, setRewards: resource.setData };
}

const Loaded: React.FC<{ state: ReturnType<typeof useReward>; children: (reward: Reward) => React.ReactNode }> = ({ state, children }) => {
  const navigate = useNavigate();
  const { resource, reward, familyId } = state;
  return (
    <>
      {resource.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
      {!resource.isLoading && resource.error ? (
        <FFErrorState message={resource.error} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
      ) : null}
      {!resource.isLoading && !resource.error && !reward ? (
        <FFEmptyState title="Reward not found" message="This reward is no longer available."
          actionLabel="Back to rewards" onAction={() => navigate('/parent/rewards')} />
      ) : null}
      {reward ? children(reward) : null}
    </>
  );
};

const reason = (caught: unknown, fallback: string) => {
  const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
  return response?.errors?.map((item) => item.message).join(' ') || response?.message || fallback;
};

export const RewardDetailScreen: React.FC = () => {
  const navigate = useNavigate();
  const categories = useRewardCategories();
  const state = useReward();
  const { familyId } = state;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggle = async (reward: Reward) => {
    if (!familyId) return;
    setBusy(true);
    setError('');
    try {
      const updated = await RewardRepository.updateReward(familyId, reward.id, { ...reward, isEnabled: !reward.isEnabled });
      state.setRewards((state.resource.data ?? []).map((item) => (item.id === reward.id ? { ...item, ...updated, isEnabled: !reward.isEnabled } : item)));
    } catch (caught) {
      logger.error('Failed to toggle reward', caught);
      setError(reason(caught, 'Could not update the reward. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-enter">
      <FFPageHeader title="Reward details" />
      <main className="space-y-3">
        <Loaded state={state}>
          {(reward) => (
            <>
              <FFDetailRows rows={[
                { label: 'Name', value: reward.name },
                { label: 'Category', value: rewardCategoryLabel(reward.category, categories) },
                { label: 'Coin cost', value: `${reward.coinCost} coins` },
                { label: 'Description', value: reward.description },
                { label: 'Status', value: <FFBadge variant={reward.isEnabled ? 'success' : 'gray'}>{reward.isEnabled ? 'Enabled' : 'Paused'}</FFBadge> },
              ]} />
              {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
              <div className="space-y-2">
                <FFButton className="w-full" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`/parent/rewards/${reward.id}/edit`)}>Edit reward</FFButton>
                <FFButton className="w-full" variant="outline" isLoading={busy} onClick={() => void toggle(reward)}>
                  {reward.isEnabled ? 'Pause reward' : 'Enable reward'}
                </FFButton>
              </div>
            </>
          )}
        </Loaded>
      </main>
    </div>
  );
};

/** FF-131: Parent and FamilyAdmin add a family-only reward (POST /families/{familyId}/rewards, 201); edit uses PUT. */
const RewardForm: React.FC<{ familyId: string; reward?: Reward }> = ({ familyId, reward }) => {
  const navigate = useNavigate();
  const categories = useRewardCategories();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const back = reward ? `/parent/rewards/${reward.id}` : '/parent/rewards';

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get('name') ?? '').trim();
    const coinCost = Number(fields.get('cost'));
    const category = String(fields.get('category') ?? '');
    const description = String(fields.get('description') ?? '').trim();
    if (name.length < 2) { setError('Enter a reward name of at least two characters.'); return; }
    if (!Number.isInteger(coinCost) || coinCost < 10 || coinCost > 9999) { setError('Coin cost must be a whole number from 10 to 9999.'); return; }
    if (!category) { setError('Choose a category.'); return; }
    pending.current = true;
    setIsSaving(true);
    setError('');
    try {
      if (reward) {
        await RewardRepository.updateReward(familyId, reward.id, { ...reward, name, coinCost, category, description: description || undefined });
      } else {
        await RewardRepository.createReward(familyId, { name, coinCost, category, description: description || undefined });
      }
      navigate(back, { replace: true });
    } catch (caught) {
      logger.error('Failed to save reward', caught);
      setError(reason(caught, 'Could not save the reward. Please try again.'));
      pending.current = false;
      setIsSaving(false);
    }
  };

  return (
    <form aria-label={reward ? 'Edit reward' : 'Add reward'} onSubmit={save} className="space-y-3" noValidate>
      <fieldset disabled={isSaving}>
        <FFFormCard>
          <label className={labelClass}>
            Reward name
            <input name="name" className={stackedFieldClass} defaultValue={reward?.name} required minLength={2} maxLength={200} autoFocus placeholder="e.g. Extra 30 min cycling" />
          </label>
          <FFFieldGrid>
            <label className={labelClass}>
              Coin cost
              <input name="cost" type="number" inputMode="numeric" className={stackedFieldClass} defaultValue={reward?.coinCost} required min={10} max={9999} step={1} placeholder="10 to 9999" />
            </label>
            <label className={labelClass}>
              Category
              <select name="category" defaultValue={reward?.category ?? ''} required className={stackedFieldClass}>
                <option value="" disabled>Select a category</option>
                {categories.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
              </select>
            </label>
          </FFFieldGrid>
          <label className={labelClass}>
            Description
            <textarea name="description" rows={2} maxLength={500} className={stackedFieldClass} defaultValue={reward?.description} placeholder="Optional" />
          </label>
        </FFFormCard>
      </fieldset>
      {error ? <p role="alert" className="font-body text-sm text-alert-text">{error}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        <FFButton type="button" variant="outline" disabled={isSaving} onClick={() => navigate(back, { replace: true })}>Cancel</FFButton>
        <FFButton type="submit" isLoading={isSaving}>{reward ? 'Save reward' : 'Add reward'}</FFButton>
      </div>
    </form>
  );
};

export const RewardAddScreen: React.FC = () => {
  const { user } = useAuth();
  return (
    <div className="page-enter">
      <FFPageHeader title="Add reward" />
      <main>
        {user?.familyId ? <RewardForm familyId={user.familyId} /> : <FFErrorState message="Family details are not available for rewards." />}
      </main>
    </div>
  );
};

export const RewardEditScreen: React.FC = () => {
  const state = useReward();
  return (
    <div className="page-enter">
      <FFPageHeader title="Edit reward" />
      <main>
        <Loaded state={state}>{(reward) => <RewardForm familyId={state.familyId ?? ''} reward={reward} />}</Loaded>
      </main>
    </div>
  );
};
