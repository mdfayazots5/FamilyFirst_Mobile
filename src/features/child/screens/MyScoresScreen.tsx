import React, { useCallback, useEffect, useReducer } from 'react';
import {
  Award,
  BarChart3,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import FFCard from '../../../shared/components/FFCard';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFStatRow, FFStatTile } from '../../../shared/components/FFStatTile';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { ChildDetail, ChildRepository } from '../../parent/repositories/ChildRepository';
import { TaskCompletion, TaskCompletionRepository } from '../repositories/TaskCompletionRepository';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { toLocalIsoDate } from '../../../core/utils/format';

interface ScoresData {
  child: ChildDetail;
  completions: TaskCompletion[];
}

type ScoresState =
  | { status: 'loading'; data: ScoresData | null; error: string | null }
  | { status: 'ready'; data: ScoresData; error: string | null }
  | { status: 'error'; data: ScoresData | null; error: string };

type ScoresAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: ScoresData }
  | { type: 'LOAD_ERROR'; error: string };

const initialState: ScoresState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: ScoresState, action: ScoresAction): ScoresState {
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

const MyScoresScreen: React.FC = () => {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);

  const familyId = user?.familyId;
  const childProfileId = user?.childProfileId;
  const loadScreen = useCallback(async () => {
    if (!familyId || !childProfileId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Your score details are not available right now.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const today = toLocalIsoDate();
      const [child, completions] = await Promise.all([
        ChildRepository.getChildDetail(familyId, childProfileId),
        TaskCompletionRepository.getCompletions(familyId, childProfileId, today),
      ]);

      dispatch({ type: 'LOAD_SUCCESS', payload: { child, completions } });
    } catch (error) {
      logger.error('Failed to load child scores', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load your scores right now.' });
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
  const pending = completions.filter((item) => item.status === 'pending' || item.status === 'submitted').length;
  const totalScore = screenData?.child.todayScore ?? 0;

  return (
    <div>
      <FFPageHeader
        title="My scores"
        subtitle="Progress, habits, and streaks"
        showBack
      />

      <main className="flex w-full flex-col gap-3">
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

            {/* FF-126: today's score and the day's numbers in one compact row. */}
            <FFStatRow>
              <FFStatTile icon={<Sparkles />} value={totalScore} label="Today's score" tone="accent" />
              <FFStatTile icon={<BarChart3 />} value={approved} label="Completed" />
              <FFStatTile icon={<Trophy />} value={screenData.child.streak} label={screenData.child.streak === 1 ? 'Day streak' : 'Days streak'} />
            </FFStatRow>
            {pending > 0 ? <p className="font-body text-sm text-slate-600">{pending} more task{pending === 1 ? '' : 's'} can still raise your score today.</p> : null}

            <section className="space-y-4">
              <FFSectionHeader icon={<Award />} title="Focus areas" />
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {screenData.child.radarData.map((item) => {
                  const percent = Math.round((item.score / item.fullMark) * 100);

                  return (
                    <FFCard key={item.subject} className="shadow-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-base font-semibold text-primary">{item.subject}</p>
                          <p className="mt-2 font-body text-sm text-slate-500">
                            {item.score} out of {item.fullMark}
                          </p>
                        </div>
                        <span className="rounded-full bg-accent/15 px-3 py-1 font-body text-xs text-primary">
                          {percent}%
                        </span>
                      </div>
                      <div className="mt-4 h-3 rounded-full bg-slate-100">
                        <div className="h-3 rounded-full bg-accent" style={{ width: `${percent}%` }} />
                      </div>
                    </FFCard>
                  );
                })}
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
};

export default MyScoresScreen;
