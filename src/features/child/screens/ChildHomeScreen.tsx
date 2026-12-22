import React, { useCallback, useEffect, useReducer } from 'react';
import {
  Coins,
  Heart,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFGreeting from '../../../shared/components/FFGreeting';
import { FFStatRow, FFStatTile } from '../../../shared/components/FFStatTile';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { RewardRepository } from '../../parent/repositories/RewardRepository';
import { TaskCompletion, TaskCompletionRepository } from '../repositories/TaskCompletionRepository';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { toLocalIsoDate } from '../../../core/utils/format';

interface ChildHomeData {
  completions: TaskCompletion[];
  coins: number;
}

type ChildHomeState =
  | { status: 'loading'; data: ChildHomeData | null; error: string | null }
  | { status: 'ready'; data: ChildHomeData; error: string | null }
  | { status: 'error'; data: ChildHomeData | null; error: string };

type ChildHomeAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: ChildHomeData }
  | { type: 'LOAD_ERROR'; error: string };

const initialState: ChildHomeState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: ChildHomeState, action: ChildHomeAction): ChildHomeState {
  switch (action.type) {
    case 'LOAD_START':
      return { status: 'loading', data: state.data, error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', data: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', data: state.data, error: action.error };
    default:
      return state;
  }
}

/** Child-friendly status words instead of the raw status codes. */
const STATUS_LABEL: Record<TaskCompletion['status'], string> = {
  pending: 'To do',
  submitted: 'Waiting review',
  approved: 'Done',
  flagged: 'Try again',
  missed: 'Missed',
};

const ChildHomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);

  const familyId = user?.familyId;
  const childProfileId = user?.childProfileId;
  const loadScreen = useCallback(async () => {
    if (!familyId || !childProfileId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Child details are not available right now.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const today = toLocalIsoDate();
      const [completions, history] = await Promise.all([
        TaskCompletionRepository.getCompletions(familyId, childProfileId, today),
        RewardRepository.getCoinHistory(childProfileId),
      ]);

      const coins = history.reduce(
        (balance, item) => balance + (item.type === 'Earned' ? item.amount : -item.amount),
        0,
      );

      dispatch({ type: 'LOAD_SUCCESS', payload: { completions, coins } });
    } catch (error) {
      logger.error('Failed to load child home', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load your day right now.' });
    }
  }, [familyId, childProfileId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadScreen);

  useEffect(() => {
    void loadScreen();
  }, [loadScreen]);

  const screenData = state.data;
  const completions = screenData?.completions ?? [];
  const approved = completions.filter((item) => item.status === 'approved').length;
  const submitted = completions.filter((item) => item.status === 'submitted').length;
  const progress = completions.length > 0 ? Math.round((approved / completions.length) * 100) : 0;

  const grouped = ['Morning', 'School', 'Evening', 'Night'].map((block) => ({
    block,
    items: completions.filter((item) => item.timeBlock === block),
  }));

  return (
    <div>
      <FFPageHeader
        variant="home"
        roleLabel="Child"
      />

      <main className="flex w-full flex-col gap-4">
        <FFGreeting
          name={user?.name}
          hint={screenData && completions.length > 0
            ? `${Math.max(0, completions.length - approved)} of ${completions.length} tasks left today`
            : undefined}
        />

        {state.status === 'loading' && !screenData ? (
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <FFShimmer key={index} height={68} borderRadius="1rem" />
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
                <p className="font-body text-sm text-alert">{state.error}</p>
              </FFCard>
            ) : null}

            {/* FF-126: one compact row of numbers instead of one big card per number. */}
            <FFStatRow>
              <FFStatTile icon={<Sparkles />} value={`${progress}%`} label="Done today" tone="accent" />
              <FFStatTile icon={<Coins />} value={screenData.coins} label="Coins" onClick={() => navigate('/child/coins')} />
              <FFStatTile icon={<Trophy />} value={submitted} label="Waiting review" />
            </FFStatRow>

            <section className="space-y-4">
              <FFSectionHeader icon={<Star />} title="My tasks today" />
              {completions.length === 0 ? (
                <FFEmptyState
                  title="No tasks planned yet"
                  message="Your routine tasks will show up here as soon as they are ready."
                />
              ) : (
                <div className="space-y-4">
                  {grouped.map(({ block, items }) =>
                    items.length > 0 ? (
                      <div key={block} className="space-y-3">
                        <p className="font-body text-xs font-semibold uppercase tracking-wider text-slate-500">{block}</p>
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                          {items.map((item) => (
                            <FFCard
                              key={item.id}
                              hoverable
                              onClick={() => navigate(`/child/tasks/${item.id}`)}
                              className="shadow-card p-4"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="font-display text-base font-semibold text-primary">{item.taskName}</p>
                                  <p className="mt-1 font-body text-sm text-slate-500">
                                    {item.timeBlock} • {item.coinValue} coins
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-3 py-1 font-body text-xs font-semibold ${
                                    item.status === 'approved'
                                      ? 'bg-success/10 text-success'
                                      : item.status === 'submitted'
                                        ? 'bg-accent/15 text-primary'
                                        : item.status === 'flagged'
                                          ? 'bg-alert/10 text-alert'
                                          : 'bg-primary/5 text-primary'
                                  }`}
                                >
                                  {STATUS_LABEL[item.status]}
                                </span>
                              </div>
                            </FFCard>
                          ))}
                        </div>
                      </div>
                    ) : null,
                  )}
                </div>
              )}
            </section>


            <FFCard className="shadow-card bg-[#FDF9F4] p-4">
              <FFSectionHeader icon={<Heart />} title="A kind reminder" />
              <p className="mt-4 font-body text-sm leading-6 text-slate-600">
                Every finished task counts. Small wins still matter, especially when you keep showing up.
              </p>
            </FFCard>
          </>
        ) : null}
      </main>
    </div>
  );
};

export default ChildHomeScreen;
