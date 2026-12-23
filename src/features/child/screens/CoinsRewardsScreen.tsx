import React, { useCallback, useEffect, useReducer, useState } from 'react';
import { History, ShoppingBag, Coins } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import FFButton from '../../../shared/components/FFButton';
import RewardIcon from '../../../shared/components/RewardIcon';
import FFCard from '../../../shared/components/FFCard';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import { FFStatRow, FFStatTile } from '../../../shared/components/FFStatTile';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { CoinTransaction, Redemption, Reward, RewardRepository, rewardCategoryLabel } from '../../parent/repositories/RewardRepository';
import { useRewardCategories } from '../../parent/hooks/useRewardCategories';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE, formatSignedCoins, toLocalIsoDate } from '../../../core/utils/format';

interface CoinsRewardsData {
  rewards: Reward[];
  history: CoinTransaction[];
  redemptions: Redemption[];
}

type CoinsRewardsState =
  | { status: 'loading'; data: CoinsRewardsData | null; error: string | null }
  | { status: 'ready'; data: CoinsRewardsData; error: string | null }
  | { status: 'error'; data: CoinsRewardsData | null; error: string };

type CoinsRewardsAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: CoinsRewardsData }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'REDEMPTIONS_UPDATED'; payload: Redemption[] };

const initialState: CoinsRewardsState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: CoinsRewardsState, action: CoinsRewardsAction): CoinsRewardsState {
  switch (action.type) {
    case 'LOAD_START':
      return { status: 'loading', data: state.data, error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', data: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', data: state.data, error: action.error };
    case 'REDEMPTIONS_UPDATED':
      return state.data
        ? { ...state, data: { ...state.data, redemptions: action.payload } }
        : state;
    default:
      return state;
  }
}

const CoinsRewardsScreen: React.FC = () => {
  const { user } = useAuth();
  const rewardCategories = useRewardCategories();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [tab, setTab] = useState<'shop' | 'history'>('shop');
  const [selectedRewardId, setSelectedRewardId] = useState<string | null>(null);

  const familyId = user?.familyId;
  const childProfileId = user?.childProfileId;
  const loadScreen = useCallback(async () => {
    if (!familyId || !childProfileId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Coins and rewards are not available right now.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const [rewards, history, redemptions] = await Promise.all([
        RewardRepository.getRewards(familyId),
        RewardRepository.getCoinHistory(childProfileId),
        RewardRepository.getPendingRedemptions(familyId),
      ]);

      dispatch({ type: 'LOAD_SUCCESS', payload: { rewards, history, redemptions } });
    } catch (error) {
      logger.error('Failed to load child coins and rewards', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load coins and rewards right now.' });
    }
  }, [familyId, childProfileId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadScreen);

  useEffect(() => {
    void loadScreen();
  }, [loadScreen]);

  const screenData = state.data;
  const history = screenData?.history ?? [];
  const currentCoins = history.reduce(
    (balance, item) => balance + (item.type === 'Earned' ? item.amount : -item.amount),
    0,
  );

  const today = toLocalIsoDate();
  const earnedToday = history
    .filter((item) => item.type === 'Earned' && item.date.startsWith(today))
    .reduce((sum, item) => sum + item.amount, 0);

  const spendToday = history
    .filter((item) => item.type === 'Spent' && item.date.startsWith(today))
    .reduce((sum, item) => sum + item.amount, 0);

  const handleRedeem = async (reward: Reward) => {
    if (!user?.familyId || !user?.childProfileId) {
      return;
    }

    setSelectedRewardId(reward.id);

    try {
      const redemption = await RewardRepository.redeemReward(user.familyId, reward.id, user.childProfileId);
      dispatch({
        type: 'REDEMPTIONS_UPDATED',
        payload: [redemption, ...(screenData?.redemptions ?? [])],
      });
    } catch (error) {
      logger.error('Failed to redeem reward for child', error);
    } finally {
      setSelectedRewardId(null);
    }
  };

  return (
    <div>
      <FFPageHeader
        title="Coins and rewards"
        subtitle="Spend wisely and save for big treats"
        showBack
      />

      <main className="flex w-full flex-col gap-3">
        {/* FF-126: wallet numbers in one compact row; shop/history as a segmented switch. */}
        <FFStatRow>
          <FFStatTile icon={<Coins />} value={currentCoins} label="My coins" tone="accent" />
          <FFStatTile value={formatSignedCoins(earnedToday)} label="Earned today" />
          <FFStatTile value={formatSignedCoins(-spendToday)} label="Spent today" />
        </FFStatRow>

        <div className="grid grid-cols-2 gap-1 rounded-ff bg-surface p-1 shadow-card" role="group" aria-label="Show">
          {([['shop', 'Reward shop'], ['history', 'History']] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
              className={`min-h-11 rounded-ff-sm font-body text-sm font-semibold transition-colors ${tab === value ? 'bg-tint text-white' : 'text-label-2 hover:bg-tint-text/5'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {state.status === 'loading' && !screenData ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <FFCard key={index} className="shadow-card p-4">
                <FFShimmer width={42} height={42} borderRadius="1rem" />
                <FFShimmer className="mt-4" width="60%" height={18} />
                <FFShimmer className="mt-3" width="75%" height={14} />
              </FFCard>
            ))}
          </div>
        ) : null}

        {state.status === 'error' && !screenData ? (
          <FFErrorState message={state.error} onRetry={() => void loadScreen()} />
        ) : null}

        {screenData ? (
          <>
            {state.status === 'error' ? (
              <FFCard className="shadow-card border-alert/20 bg-alert/5 p-4">
                <p className="font-body text-sm text-alert-text">{state.error}</p>
              </FFCard>
            ) : null}

            {tab === 'shop' ? (
              <section className="space-y-4">
                <FFSectionHeader icon={<ShoppingBag />} title="Reward shop" />
                {screenData.rewards.length === 0 ? (
                  <FFEmptyState
                    title="No rewards ready yet"
                    message="Family-approved reward ideas will show here when they are available."
                  />
                ) : (
                  <FFListCard>
                    {screenData.rewards.map((reward) => {
                      const isPending = screenData.redemptions.some(
                        (item) => item.rewardId === reward.id && item.status === 'Pending',
                      );
                      const coinsNeeded = Math.max(0, reward.coinCost - currentCoins);

                      return (
                        <FFListRow
                          key={reward.id}
                          leading={
                            /* icon is a code (e.g. "movie_night") — render the mapped icon, never the raw text. */
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ff-sm bg-accent/15 text-gold-text">
                              <RewardIcon code={reward.icon} />
                            </span>
                          }
                          title={reward.name}
                          subtitle={`${rewardCategoryLabel(reward.category, rewardCategories)} · ${reward.coinCost} coins`}
                          badge={
                            isPending ? (
                              <span className="rounded-full bg-accent/15 px-3 py-1 font-body text-xs font-semibold text-label">Pending</span>
                            ) : coinsNeeded > 0 ? (
                              <span className="font-body text-xs font-semibold text-label-2">{coinsNeeded} more</span>
                            ) : (
                              <FFButton size="sm" onClick={() => void handleRedeem(reward)} isLoading={selectedRewardId === reward.id}>
                                Redeem
                              </FFButton>
                            )
                          }
                        />
                      );
                    })}
                  </FFListCard>
                )}
              </section>
            ) : (
              <section className="space-y-4">
                <FFSectionHeader icon={<History />} title="Coin history" />
                {history.length === 0 ? (
                  <FFEmptyState
                    title="No history yet"
                    message="Your coin activity will appear here after tasks are approved or rewards are redeemed."
                  />
                ) : (
                  <FFListCard>
                    {history.map((item) => (
                      <FFListRow
                        key={item.id}
                        title={item.description}
                        subtitle={new Date(item.date).toLocaleDateString(APP_LOCALE)}
                        badge={
                          <span className={`font-numbers text-base font-bold ${item.type === 'Earned' ? 'text-success-text' : 'text-alert-text'}`}>
                            {formatSignedCoins(item.type === 'Earned' ? item.amount : -item.amount)}
                          </span>
                        }
                      />
                    ))}
                  </FFListCard>
                )}
              </section>
            )}

          </>
        ) : null}
      </main>
    </div>
  );
};

export default CoinsRewardsScreen;
