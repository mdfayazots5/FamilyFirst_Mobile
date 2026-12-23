import React, { useCallback, useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import RewardsSectionTabs from '../../../shared/components/RewardsSectionTabs';
import FFShimmer from '../../../shared/components/FFShimmer';
import RewardIcon from '../../../shared/components/RewardIcon';
import { Redemption, Reward, RewardRepository, rewardCategoryLabel } from '../repositories/RewardRepository';
import { useRewardCategories } from '../hooks/useRewardCategories';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE } from '../../../core/utils/format';

type RewardTab = 'active' | 'pending';

/**
 * Reward shop (FF-171): the catalogue is one card of rows (icon, name, "category · coins", Enabled / Paused). A row
 * opens the reward's Details page (/parent/rewards/:rewardId); Add is the floating + (/parent/rewards/new).
 * Pending approvals stay on this page: approving or rejecting is a decision, not an edit.
 */
const RewardShopScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const rewardCategories = useRewardCategories();
  const [tab, setTab] = useState<RewardTab>('active');
  const [rewards, setRewards] = useState<Reward[] | null>(null);
  const [pending, setPending] = useState<Redemption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!familyId) {
      setIsLoading(false);
      setError('Family details are not available for rewards.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const [loadedRewards, loadedPending] = await Promise.all([
        RewardRepository.getRewards(familyId, false),
        RewardRepository.getPendingRedemptions(familyId),
      ]);
      setRewards(loadedRewards);
      setPending(loadedPending);
    } catch (caught) {
      logger.error('Failed to load reward shop', caught);
      setError('Unable to load rewards right now.');
    } finally {
      setIsLoading(false);
    }
  }, [familyId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(load);
  useEffect(() => { void load(); }, [load]);

  const handleReview = async (item: Redemption, status: 'Approved' | 'Rejected') => {
    if (!familyId) return;
    try {
      await RewardRepository.reviewRedemption(familyId, item.id, status);
      setPending((current) => current.filter((entry) => entry.id !== item.id));
    } catch (caught) {
      logger.error('Failed to review redemption', caught);
    }
  };

  const ready = !isLoading && !error && rewards !== null;

  return (
    <div className="page-enter pb-20">
      <FFPageHeader title="Reward shop" />

      <main className="space-y-3">
        <RewardsSectionTabs />
        {/* A small second level (chips), not a second full-width tab bar under the Rewards sections (FF-176 D4). */}
        <div role="group" aria-label="Reward shop views" className="flex gap-2">
          <FFButton size="sm" variant={tab === 'active' ? 'primary' : 'outline'} className="shrink-0" aria-pressed={tab === 'active'} onClick={() => setTab('active')}>
            Catalogue
          </FFButton>
          <FFButton size="sm" variant={tab === 'pending' ? 'primary' : 'outline'} className="shrink-0" aria-pressed={tab === 'pending'} onClick={() => setTab('pending')}>
            Approvals{pending.length > 0 ? ` (${pending.length})` : ''}
          </FFButton>
        </div>

        {isLoading && !rewards ? <FFShimmer className="h-40 rounded-ff" /> : null}
        {!isLoading && error ? <FFErrorState message={error} onRetry={() => void load()} /> : null}

        {ready && tab === 'active' ? (
          rewards.length === 0 ? (
            <FFEmptyState title="No rewards yet" message="Add a reward your children can save their coins for."
              icon={<ShoppingBag size={32} />} actionLabel="Add reward" onAction={() => navigate('/parent/rewards/new')} />
          ) : (
            <FFListCard>
              {rewards.map((reward) => {
                const category = rewardCategoryLabel(reward.category, rewardCategories);
                return (
                  <FFListRow
                    key={reward.id}
                    leading={<span aria-hidden="true" className="flex size-9 items-center justify-center rounded-xl bg-accent/15 text-primary"><RewardIcon code={reward.icon} /></span>}
                    title={reward.name}
                    subtitle={[category, `${reward.coinCost} coins`].filter(Boolean).join(' · ')}
                    badge={<FFBadge variant={reward.isEnabled ? 'success' : 'gray'}>{reward.isEnabled ? 'Enabled' : 'Paused'}</FFBadge>}
                    onClick={() => navigate(`/parent/rewards/${reward.id}`)}
                  />
                );
              })}
            </FFListCard>
          )
        ) : null}

        {ready && tab === 'pending' ? (
          pending.length === 0 ? (
            <FFEmptyState title="No pending approvals" message="Children do not have any reward redemptions waiting for your review right now." />
          ) : (
            <FFCard className="divide-y divide-black/5">
              {pending.map((item) => (
                <div key={item.id} className="space-y-2 p-3">
                  <div>
                    <p className="break-words font-display text-sm font-semibold leading-tight text-primary">{item.rewardName} · {item.coinCost} coins</p>
                    <p className="font-body text-xs text-slate-600">
                      {item.childName} · {new Date(item.requestedAt).toLocaleDateString(APP_LOCALE)}{item.parentNote ? ` · ${item.parentNote}` : ''}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <FFButton variant="outline" onClick={() => void handleReview(item, 'Rejected')}>Reject</FFButton>
                    <FFButton onClick={() => void handleReview(item, 'Approved')}>Approve</FFButton>
                  </div>
                </div>
              ))}
            </FFCard>
          )
        ) : null}
      </main>

      {ready && tab === 'active' ? <FFFab label="Add reward" onClick={() => navigate('/parent/rewards/new')} /> : null}
    </div>
  );
};

export default RewardShopScreen;
