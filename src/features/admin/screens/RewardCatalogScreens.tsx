import { useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { Pencil } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApiResource } from '../../../core/hooks/useApiResource';
import type { ApiResponse } from '../../../core/network/apiTypes';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFieldGrid, FFFormCard, FFSwitchField, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { AdminRepository, type RewardCatalogItem } from '../repositories/AdminRepository';
import { useRewardCategories } from '../../parent/hooks/useRewardCategories';
import { rewardCategoryLabel } from '../../parent/repositories/RewardRepository';

/** SuperAdmin reward template Details, Add and Edit pages (FF-171). */

function useCatalogReward() {
  const { rewardId } = useParams();
  const catalog = useApiResource(AdminRepository.getRewardCatalog, [], 'Could not load the reward catalog. Please try again.');
  const reward = (catalog.data ?? []).find((item) => item.id === rewardId);
  return { catalog, reward };
}

const Loaded: React.FC<{ state: ReturnType<typeof useCatalogReward>; children: (reward: RewardCatalogItem) => React.ReactNode }> = ({ state, children }) => {
  const navigate = useNavigate();
  const { catalog, reward } = state;
  return (
    <>
      {catalog.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
      {!catalog.isLoading && catalog.error ? <FFErrorState message={catalog.error} type={catalog.errorKind} onRetry={catalog.reload} /> : null}
      {!catalog.isLoading && !catalog.error && !reward ? (
        <FFEmptyState title="Reward not found" message="This reward template is no longer available."
          actionLabel="Back to catalog" onAction={() => navigate('/admin/reward-catalog')} />
      ) : null}
      {reward ? children(reward) : null}
    </>
  );
};

export function RewardCatalogDetailScreen() {
  const navigate = useNavigate();
  const categories = useRewardCategories();
  const state = useCatalogReward();
  return (
    <div className="page-enter">
      <FFPageHeader title="Reward details" />
      <main className="space-y-3">
        <Loaded state={state}>
          {(reward) => (
            <>
              <FFDetailRows rows={[
                { label: 'Title', value: reward.title },
                { label: 'Category', value: rewardCategoryLabel(reward.category, categories) },
                { label: 'Coin cost', value: `${reward.cost.toLocaleString('en-IN')} coins` },
                { label: 'Description', value: reward.description },
                { label: 'Status', value: <FFBadge variant={reward.isEnabled ? 'success' : 'gray'} size="sm">{reward.isEnabled ? 'Available' : 'Disabled'}</FFBadge> },
              ]} />
              <FFButton className="w-full" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`/admin/reward-catalog/${reward.id}/edit`)}>Edit reward</FFButton>
            </>
          )}
        </Loaded>
      </main>
    </div>
  );
}

function RewardForm({ reward }: { reward?: RewardCatalogItem }) {
  const navigate = useNavigate();
  const categories = useRewardCategories();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [enabled, setEnabled] = useState(reward?.isEnabled ?? true);
  const pending = useRef(false);
  const back = reward ? `/admin/reward-catalog/${reward.id}` : '/admin/reward-catalog';

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    const fields = new FormData(event.currentTarget);
    const rewardName = String(fields.get('name') ?? '').trim();
    if (rewardName.length < 2) { setError('Enter a name of at least two characters.'); return; }
    const coinCost = Number(fields.get('cost'));
    pending.current = true;
    setIsSaving(true);
    setError('');
    try {
      if (reward) {
        await AdminRepository.updateCatalogReward(reward.id, { rewardName, coinCost, isEnabled: enabled });
      } else {
        await AdminRepository.createCatalogReward({
          rewardName,
          coinCost,
          category: String(fields.get('category') ?? ''),
          description: String(fields.get('description') ?? '').trim() || undefined,
        });
      }
      navigate(back, { replace: true });
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map(item => item.message).join(' ') || response?.message || 'Could not save the reward. Please try again.');
      pending.current = false;
      setIsSaving(false);
    }
  };

  const title = reward ? 'Edit reward' : 'Add reward';
  return (
    <form aria-label={title} onSubmit={save} className="space-y-3">
      <fieldset disabled={isSaving}>
        <FFFormCard>
          <label className={labelClass}>Reward name
            <input name="name" className={stackedFieldClass} defaultValue={reward?.title} required minLength={2} maxLength={200} autoFocus />
          </label>
          <FFFieldGrid>
            <label className={labelClass}>Coin cost
              <input name="cost" type="number" inputMode="numeric" className={stackedFieldClass} defaultValue={reward?.cost} required min={10} max={9999} />
            </label>
            {reward ? null : (
              <label className={labelClass}>Category
                <select name="category" defaultValue="" required className={stackedFieldClass}>
                  <option value="" disabled>Select a category</option>
                  {categories.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
                </select>
              </label>
            )}
          </FFFieldGrid>
          {reward ? (
            <FFSwitchField label="Available for new family use" hint="(families that already added it keep their copy)" checked={enabled} onChange={setEnabled} ariaLabel="Available for new family use" />
          ) : (
            <label className={labelClass}>Description
              <textarea name="description" rows={2} maxLength={500} className={stackedFieldClass} placeholder="Optional" />
            </label>
          )}
        </FFFormCard>
      </fieldset>
      {error && <p role="alert" className="text-sm text-alert-text">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <FFButton type="button" variant="outline" disabled={isSaving} onClick={() => navigate(back, { replace: true })}>Cancel</FFButton>
        <FFButton type="submit" isLoading={isSaving} aria-label="Save reward">Save reward</FFButton>
      </div>
    </form>
  );
}

export function RewardCatalogAddScreen() {
  return (
    <div className="page-enter">
      <FFPageHeader title="Add reward" />
      <main><RewardForm /></main>
    </div>
  );
}

export function RewardCatalogEditScreen() {
  const state = useCatalogReward();
  return (
    <div className="page-enter">
      <FFPageHeader title="Edit reward" />
      <main><Loaded state={state}>{(reward) => <RewardForm reward={reward} />}</Loaded></main>
    </div>
  );
}
