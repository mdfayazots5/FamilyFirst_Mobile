import React, { useCallback, useEffect, useReducer } from 'react';
import {
  CalendarDays,
  Heart,
  Target,
  Users,
} from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import FFCard from '../../../shared/components/FFCard';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import CallFamilyCard from '../../calls/CallFamilyCard';
import { CalendarEvent, CalendarRepository } from '../../calendar/repositories/CalendarRepository';
import { FamilyGoal, FamilyGoalRepository } from '../../family/repositories/FamilyGoalRepository';
import { Appreciation, ElderRepository, GrandchildStatus } from '../../elder/repositories/ElderRepository';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE, formatEventTypeLabel, formatGoalAmount } from '../../../core/utils/format';

interface ChildFamilyData {
  goals: FamilyGoal[];
  /** The goals read failed: say so instead of "no goal yet" (MOB-004). */
  goalsFailed?: boolean;
  appreciations: Appreciation[];
  siblings: GrandchildStatus[];
  events: CalendarEvent[];
}

type ChildFamilyState =
  | { status: 'loading'; data: ChildFamilyData | null; error: string | null }
  | { status: 'ready'; data: ChildFamilyData; error: string | null }
  | { status: 'error'; data: ChildFamilyData | null; error: string };

type ChildFamilyAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: ChildFamilyData }
  | { type: 'LOAD_ERROR'; error: string };

const initialState: ChildFamilyState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: ChildFamilyState, action: ChildFamilyAction): ChildFamilyState {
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

const ChildFamilyScreen: React.FC = () => {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);

  const familyId = user?.familyId;
  const childProfileId = user?.childProfileId;
  const loadScreen = useCallback(async () => {
    if (!familyId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Family details are not available right now.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      // Each section loads independently: one unavailable section must not blank the whole screen.
      const results = await Promise.allSettled([
        FamilyGoalRepository.getGoals(familyId),
        ElderRepository.getAppreciations(familyId),
        ElderRepository.getGrandchildren(familyId),
        CalendarRepository.getUpcomingEvents(familyId, 7),
      ] as const);
      if (results.every((result) => result.status === 'rejected')) {
        throw new Error('All family sections failed to load.');
      }
      results.forEach((result) => {
        if (result.status === 'rejected') logger.error('Child family section failed to load', result.reason);
      });
      const [goalsResult, appreciationsResult, siblingsResult, eventsResult] = results;
      const goals = goalsResult.status === 'fulfilled' ? goalsResult.value : [];
      const appreciations = appreciationsResult.status === 'fulfilled' ? appreciationsResult.value : [];
      const siblings = siblingsResult.status === 'fulfilled' ? siblingsResult.value : [];
      const events = eventsResult.status === 'fulfilled' ? eventsResult.value : [];

      dispatch({
        type: 'LOAD_SUCCESS',
        payload: {
          goals: goals.filter((goal) => goal.status !== 'Failed'),
          goalsFailed: goalsResult.status === 'rejected',
          appreciations,
          siblings: siblings.filter((item) => item.id !== childProfileId),
          events,
        },
      });
    } catch (error) {
      logger.error('Failed to load child family screen', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load your family space right now.' });
    }
  }, [familyId, childProfileId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadScreen);

  useEffect(() => {
    void loadScreen();
  }, [loadScreen, user?.id]);

  const screenData = state.data;

  return (
    <div>
      <FFPageHeader
        title="Family space"
        subtitle="Goals, love, and plans together"
        showBack
      />

      <main className="flex w-full flex-col gap-3">

        {state.status === 'loading' && !screenData ? (
          <div className="space-y-4">
            <FFCard className="shadow-card p-4">
              <FFShimmer width="40%" height={18} />
              <FFShimmer className="mt-4" width="100%" height={14} />
              <FFShimmer className="mt-2" width="70%" height={14} />
            </FFCard>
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

            <CallFamilyCard />

            <section className="space-y-4">
              <FFSectionHeader icon={<Target />} title="Family goals" />
              {screenData.goalsFailed ? (
                <FFCard className="shadow-card p-4">
                  <p className="font-body text-sm text-slate-600">Family goals could not load right now. Please check again in a moment.</p>
                </FFCard>
              ) : screenData.goals.length === 0 ? (
                <FFEmptyState
                  title="No family goal yet"
                  message="A shared goal will show up here when your family sets one."
                />
              ) : (
                <FFCard className="divide-y divide-black/5">
                  {screenData.goals.map((goal) => {
                    const progress = goal.targetValue > 0
                      ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100))
                      : 0;

                    return (
                      <div key={goal.id} className="px-3 py-2.5">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="break-words font-display text-sm font-semibold text-primary">{goal.title}</p>
                          <span className="shrink-0 font-numbers text-sm font-bold text-primary">{progress}%</span>
                        </div>
                        <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                          <div className="h-2 rounded-full bg-accent" style={{ width: `${progress}%` }} />
                        </div>
                        <p className="mt-1 break-words font-body text-xs text-slate-600">
                          {formatGoalAmount(goal.currentValue, goal.unit)} of {formatGoalAmount(goal.targetValue, goal.unit)}
                          {goal.reward ? ` · Reward: ${goal.reward}` : ''}
                        </p>
                      </div>
                    );
                  })}
                </FFCard>
              )}
            </section>

            <section className="grid gap-3 lg:grid-cols-2">
              <div className="space-y-4">
                <FFSectionHeader icon={<Heart />} title="Appreciation" />
                {screenData.appreciations.length === 0 ? (
                  <FFEmptyState
                    title="No appreciation yet"
                    message="Encouraging messages from elders and family will appear here."
                  />
                ) : (
                  <FFListCard>
                    {screenData.appreciations.slice(0, 3).map((item) => (
                      <FFListRow
                        key={item.id}
                        title={item.authorName}
                        subtitle={`${item.message} · ${new Date(item.createdAt).toLocaleDateString(APP_LOCALE)}`}
                      />
                    ))}
                  </FFListCard>
                )}
              </div>

              <div className="space-y-4">
                <FFSectionHeader icon={<Users />} title="My family" />
                {screenData.siblings.length === 0 ? null : (
                  <FFListCard>
                    {screenData.siblings.map((item) => (
                      <FFListRow
                        key={item.id}
                        title={item.name}
                        subtitle={`${item.tasksCompleted} of ${item.totalTasks} tasks done`}
                        badge={<span className="rounded-full bg-primary/5 px-3 py-1 font-body text-xs text-primary">{item.status}</span>}
                      />
                    ))}
                  </FFListCard>
                )}
              </div>
            </section>

            <section className="space-y-4">
              <FFSectionHeader icon={<CalendarDays />} title="Coming up" />
              {screenData.events.length === 0 ? (
                <FFEmptyState
                  title="No family events this week"
                  message="Upcoming plans and celebrations will show here."
                />
              ) : (
                <FFListCard>
                  {screenData.events.slice(0, 3).map((event) => (
                    <FFListRow
                      key={event.id}
                      title={event.title}
                      subtitle={`${formatEventTypeLabel(event.type)} · ${new Date(event.startDateTime).toLocaleDateString(APP_LOCALE)}`}
                    />
                  ))}
                </FFListCard>
              )}
            </section>

          </>
        ) : null}
      </main>
    </div>
  );
};

export default ChildFamilyScreen;
