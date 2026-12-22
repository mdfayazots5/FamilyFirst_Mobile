import React, { useCallback, useEffect, useReducer, useState } from 'react';
import { Calendar, Gift, Plus, Target, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '../../../core/auth/AuthContext';
import { classifyApiError, type ApiErrorKind } from '../../../core/network/apiError';
import { FamilyGoal, FamilyGoalRepository } from '../repositories/FamilyGoalRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { APP_LOCALE, toLocalIsoDate } from '../../../core/utils/format';

type NewGoal = {
  title: string;
  description: string;
  targetValue: string;
  unit: string;
  deadline: string;
  reward: string;
};

type State = {
  goals: FamilyGoal[];
  isLoading: boolean;
  isSaving: boolean;
  /** Load failure: replaces the list. */
  loadError: string | null;
  loadErrorKind: ApiErrorKind | null;
  /** Save failure: shown next to the form's submit button, the list stays visible. */
  saveError: string | null;
  showComposer: boolean;
  newGoal: NewGoal;
};

type Action =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; goals: FamilyGoal[] }
  | { type: 'LOAD_ERROR'; error: string; kind: ApiErrorKind }
  | { type: 'UPSERT_GOAL'; goal: FamilyGoal }
  | { type: 'REMOVE_GOAL'; goalId: string }
  | { type: 'SET_SAVING'; isSaving: boolean }
  | { type: 'SET_SAVE_ERROR'; error: string | null }
  | { type: 'SET_SHOW_COMPOSER'; showComposer: boolean }
  | { type: 'SET_NEW_GOAL_FIELD'; field: keyof NewGoal; value: string }
  | { type: 'RESET_NEW_GOAL' };

const initialNewGoal = (): NewGoal => ({
  title: '',
  description: '',
  targetValue: '100',
  unit: 'Points',
  deadline: toLocalIsoDate(new Date(Date.now() + 7 * 86400000)),
  reward: '',
});

const initialState: State = {
  goals: [],
  isLoading: true,
  isSaving: false,
  loadError: null,
  loadErrorKind: null,
  saveError: null,
  showComposer: false,
  newGoal: initialNewGoal(),
};

const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, isLoading: true, loadError: null, loadErrorKind: null };
    case 'LOAD_SUCCESS':
      return { ...state, isLoading: false, goals: action.goals, loadError: null, loadErrorKind: null };
    case 'LOAD_ERROR':
      return { ...state, isLoading: false, goals: [], loadError: action.error, loadErrorKind: action.kind };
    case 'UPSERT_GOAL': {
      const exists = state.goals.some((goal) => goal.id === action.goal.id);
      return {
        ...state,
        goals: exists
          ? state.goals.map((goal) => (goal.id === action.goal.id ? action.goal : goal))
          : [...state.goals, action.goal],
      };
    }
    case 'REMOVE_GOAL':
      return { ...state, goals: state.goals.filter((goal) => goal.id !== action.goalId) };
    case 'SET_SAVING':
      return { ...state, isSaving: action.isSaving };
    case 'SET_SAVE_ERROR':
      return { ...state, saveError: action.error };
    case 'SET_SHOW_COMPOSER':
      return { ...state, showComposer: action.showComposer, saveError: null };
    case 'SET_NEW_GOAL_FIELD':
      return { ...state, newGoal: { ...state.newGoal, [action.field]: action.value }, saveError: null };
    case 'RESET_NEW_GOAL':
      return { ...state, newGoal: initialNewGoal() };
    default:
      return state;
  }
};

const progressOf = (goal: FamilyGoal) =>
  goal.targetValue > 0 ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)) : 0;

/** Deadline is a date (YYYY-MM-DD): format it as a local date, never through UTC parsing. */
const formatDeadline = (value: string) => {
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
};

const statusBadge: Record<FamilyGoal['status'], { label: string; variant: 'primary' | 'success' | 'gray' }> = {
  Active: { label: 'In progress', variant: 'primary' },
  Completed: { label: 'Completed', variant: 'success' },
  Failed: { label: 'Missed', variant: 'gray' },
};

const inputClass =
  'min-h-12 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-base text-primary outline-none transition focus:border-accent';

const FamilyGoalsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);
  // Form input state for the per-goal progress editors (not API data).
  const [progressDrafts, setProgressDrafts] = useState<Record<string, string>>({});
  const [updatingGoalId, setUpdatingGoalId] = useState<string | null>(null);
  const [progressError, setProgressError] = useState<{ goalId: string; message: string } | null>(null);
  // Two-step remove: the first tap asks, the second removes (the retest found no way to remove a goal).
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingGoalId, setRemovingGoalId] = useState<string | null>(null);

  const familyId = user?.familyId;
  const loadGoals = useCallback(async () => {
    if (!familyId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Family membership is required to view goals.', kind: 'forbidden' });
      return;
    }
    dispatch({ type: 'LOAD_START' });
    try {
      dispatch({ type: 'LOAD_SUCCESS', goals: await FamilyGoalRepository.getGoals(familyId) });
    } catch (caughtError: unknown) {
      const classified = classifyApiError(caughtError, 'We could not load family goals. Please try again.');
      dispatch({ type: 'LOAD_ERROR', error: classified.message, kind: classified.kind });
    }
  }, [familyId]);

  useEffect(() => {
    void loadGoals();
  }, [loadGoals]);

  const handleCreateGoal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!familyId) return;

    const title = state.newGoal.title.trim();
    const targetValue = Number(state.newGoal.targetValue);
    if (!title) {
      dispatch({ type: 'SET_SAVE_ERROR', error: 'Give the goal a short title.' });
      return;
    }
    if (!Number.isFinite(targetValue) || targetValue <= 0) {
      dispatch({ type: 'SET_SAVE_ERROR', error: 'Set a target greater than zero.' });
      return;
    }
    if (!state.newGoal.unit.trim()) {
      dispatch({ type: 'SET_SAVE_ERROR', error: 'Say what the target counts, for example Points or Books.' });
      return;
    }

    dispatch({ type: 'SET_SAVING', isSaving: true });
    dispatch({ type: 'SET_SAVE_ERROR', error: null });
    try {
      const createdGoal = await FamilyGoalRepository.createGoal(familyId, {
        title,
        description: state.newGoal.description.trim(),
        targetValue,
        currentValue: 0,
        unit: state.newGoal.unit.trim(),
        deadline: state.newGoal.deadline,
        reward: state.newGoal.reward.trim(),
      });
      dispatch({ type: 'UPSERT_GOAL', goal: createdGoal });
      dispatch({ type: 'SET_SHOW_COMPOSER', showComposer: false });
      dispatch({ type: 'RESET_NEW_GOAL' });
    } catch (caughtError: unknown) {
      dispatch({
        type: 'SET_SAVE_ERROR',
        error: classifyApiError(caughtError, 'The goal could not be saved. Please try again.').message,
      });
    } finally {
      dispatch({ type: 'SET_SAVING', isSaving: false });
    }
  };

  const handleUpdateProgress = async (goal: FamilyGoal) => {
    if (!familyId) return;
    const draft = progressDrafts[goal.id] ?? String(goal.currentValue);
    const currentValue = Number(draft);
    if (!Number.isFinite(currentValue) || currentValue < 0) {
      setProgressError({ goalId: goal.id, message: 'Enter a number of zero or more.' });
      return;
    }
    setUpdatingGoalId(goal.id);
    setProgressError(null);
    try {
      const updated = await FamilyGoalRepository.updateGoal(familyId, goal.id, { currentValue });
      dispatch({ type: 'UPSERT_GOAL', goal: updated });
      setProgressDrafts((drafts) => {
        const next = { ...drafts };
        delete next[goal.id];
        return next;
      });
    } catch (caughtError: unknown) {
      setProgressError({
        goalId: goal.id,
        message: classifyApiError(caughtError, 'Progress could not be saved. Please try again.').message,
      });
    } finally {
      setUpdatingGoalId(null);
    }
  };

  const handleRemoveGoal = async (goal: FamilyGoal) => {
    if (!familyId) return;
    if (confirmRemoveId !== goal.id) {
      setConfirmRemoveId(goal.id);
      return;
    }
    setRemovingGoalId(goal.id);
    setProgressError(null);
    try {
      await FamilyGoalRepository.deleteGoal(familyId, goal.id);
      dispatch({ type: 'REMOVE_GOAL', goalId: goal.id });
      setConfirmRemoveId(null);
    } catch (caughtError: unknown) {
      setProgressError({
        goalId: goal.id,
        message: classifyApiError(caughtError, 'The goal could not be removed. Please try again.').message,
      });
    } finally {
      setRemovingGoalId(null);
    }
  };

  const loaded = !state.isLoading && !state.loadError;
  const activeGoals = state.goals.filter((goal) => goal.status === 'Active').length;
  const completedGoals = state.goals.filter((goal) => goal.status === 'Completed').length;
  const averageProgress =
    state.goals.length === 0 ? 0 : Math.round(state.goals.reduce((sum, goal) => sum + progressOf(goal), 0) / state.goals.length);

  return (
    <div className="min-h-screen bg-bg-cream page-enter">
      <FFPageHeader
        title="Family goals"
        subtitle="Shared progress for the whole home"
        showBack
        onBack={() => navigate(-1)}
        rightAction={
          loaded ? (
            <FFButton
              size="sm"
              onClick={() => dispatch({ type: 'SET_SHOW_COMPOSER', showComposer: !state.showComposer })}
              icon={<Plus className="h-4 w-4" />}
            >
              Add goal
            </FFButton>
          ) : undefined
        }
      />

      <main className="mx-auto max-w-4xl px-4 py-6 pb-24 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="space-y-4"
        >
          {/* Totals only from a successful load: zeros after a failure looked like real data (MOB-004). */}
          {loaded && state.goals.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              <FFCard className="p-4">
                <p className="text-xs font-semibold text-slate-600">Active</p>
                <p className="mt-1 font-numbers text-2xl text-primary">{activeGoals}</p>
              </FFCard>
              <FFCard className="p-4">
                <p className="text-xs font-semibold text-slate-600">Completed</p>
                <p className="mt-1 font-numbers text-2xl text-primary">{completedGoals}</p>
              </FFCard>
              <FFCard className="p-4">
                <p className="text-xs font-semibold text-slate-600">Average</p>
                <p className="mt-1 font-numbers text-2xl text-primary">{averageProgress}%</p>
              </FFCard>
            </div>
          )}

          {state.showComposer && loaded ? (
            <FFCard className="space-y-5 p-4 sm:p-5 lg:p-6">
              <FFSectionHeader icon={<Target />} title="New goal" />
              <form className="space-y-4" onSubmit={handleCreateGoal} noValidate>
                <div className="space-y-2">
                  <label htmlFor="goal-title" className="block text-sm font-semibold text-slate-600">Title</label>
                  <input
                    id="goal-title"
                    type="text"
                    maxLength={100}
                    value={state.newGoal.title}
                    onChange={(event) => dispatch({ type: 'SET_NEW_GOAL_FIELD', field: 'title', value: event.target.value })}
                    className={inputClass}
                    placeholder="Example: Sunday picnic fund"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="goal-description" className="block text-sm font-semibold text-slate-600">Description</label>
                  <textarea
                    id="goal-description"
                    rows={3}
                    maxLength={500}
                    value={state.newGoal.description}
                    onChange={(event) => dispatch({ type: 'SET_NEW_GOAL_FIELD', field: 'description', value: event.target.value })}
                    className={inputClass}
                    placeholder="What is the family working toward?"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <label htmlFor="goal-target" className="block text-sm font-semibold text-slate-600">Target</label>
                    <input
                      id="goal-target"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      value={state.newGoal.targetValue}
                      onChange={(event) => dispatch({ type: 'SET_NEW_GOAL_FIELD', field: 'targetValue', value: event.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="goal-unit" className="block text-sm font-semibold text-slate-600">Counted in</label>
                    <input
                      id="goal-unit"
                      type="text"
                      maxLength={30}
                      value={state.newGoal.unit}
                      onChange={(event) => dispatch({ type: 'SET_NEW_GOAL_FIELD', field: 'unit', value: event.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="goal-deadline" className="block text-sm font-semibold text-slate-600">Deadline</label>
                    <input
                      id="goal-deadline"
                      type="date"
                      min={toLocalIsoDate()}
                      value={state.newGoal.deadline}
                      onChange={(event) => dispatch({ type: 'SET_NEW_GOAL_FIELD', field: 'deadline', value: event.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label htmlFor="goal-reward" className="block text-sm font-semibold text-slate-600">Reward</label>
                  <input
                    id="goal-reward"
                    type="text"
                    maxLength={100}
                    value={state.newGoal.reward}
                    onChange={(event) => dispatch({ type: 'SET_NEW_GOAL_FIELD', field: 'reward', value: event.target.value })}
                    className={inputClass}
                    placeholder="Example: Family movie night"
                  />
                </div>

                {state.saveError ? (
                  <p role="alert" className="text-sm font-semibold text-alert">{state.saveError}</p>
                ) : null}

                <div className="flex gap-3">
                  <FFButton variant="outline" className="flex-1" onClick={() => dispatch({ type: 'SET_SHOW_COMPOSER', showComposer: false })}>
                    Cancel
                  </FFButton>
                  <FFButton type="submit" className="flex-1" isLoading={state.isSaving}>
                    Save goal
                  </FFButton>
                </div>
              </form>
            </FFCard>
          ) : null}

          <FFCard className="space-y-5 p-4 sm:p-5 lg:p-6">
            <FFSectionHeader icon={<Trophy />} title="Goals" />

            {state.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <FFShimmer key={index} height="7rem" borderRadius="1rem" className="shimmer" />
                ))}
              </div>
            ) : null}

            {!state.isLoading && state.loadError ? (
              <FFErrorState
                title="Goals could not load"
                message={state.loadError}
                type={state.loadErrorKind}
                onRetry={() => void loadGoals()}
              />
            ) : null}

            {loaded && state.goals.length === 0 ? (
              <FFEmptyState
                title="No goals yet"
                message="Create a shared goal to give the whole family something to work toward together."
                actionLabel="Create goal"
                onAction={() => dispatch({ type: 'SET_SHOW_COMPOSER', showComposer: true })}
              />
            ) : null}

            {loaded && state.goals.length > 0 ? (
              <div className="space-y-3">
                {state.goals.map((goal) => {
                  const progress = progressOf(goal);
                  const badge = statusBadge[goal.status] ?? statusBadge.Active;
                  const draft = progressDrafts[goal.id] ?? String(goal.currentValue);
                  return (
                    <FFCard key={goal.id} variant="warm" className="space-y-4 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="font-display text-base font-semibold text-primary">{goal.title}</p>
                          {goal.description ? <p className="text-sm text-slate-600">{goal.description}</p> : null}
                        </div>
                        <FFBadge variant={badge.variant}>{badge.label}</FFBadge>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-baseline justify-between text-sm text-slate-600">
                          <span>
                            <span className="font-numbers font-semibold text-primary">{goal.currentValue}</span> of {goal.targetValue} {goal.unit}
                          </span>
                          <span className="font-numbers font-semibold text-primary">{progress}%</span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                          <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${progress}%` }} />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                        <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />{formatDeadline(goal.deadline)}</span>
                        {goal.reward ? <span className="flex items-center gap-1.5"><Gift className="h-4 w-4" />{goal.reward}</span> : null}
                      </div>

                      {goal.status === 'Active' ? (
                        <form
                          className="flex items-end gap-2"
                          noValidate
                          onSubmit={(event) => {
                            event.preventDefault();
                            void handleUpdateProgress(goal);
                          }}
                        >
                          <div className="flex-1 space-y-1">
                            <label htmlFor={`progress-${goal.id}`} className="block text-xs font-semibold text-slate-600">
                              Progress so far ({goal.unit})
                            </label>
                            <input
                              id={`progress-${goal.id}`}
                              type="number"
                              inputMode="numeric"
                              min="0"
                              value={draft}
                              onChange={(event) => setProgressDrafts((drafts) => ({ ...drafts, [goal.id]: event.target.value }))}
                              className={inputClass}
                            />
                          </div>
                          <FFButton
                            type="submit"
                            variant="outline"
                            isLoading={updatingGoalId === goal.id}
                            disabled={draft === String(goal.currentValue)}
                          >
                            Update
                          </FFButton>
                        </form>
                      ) : null}
                      <div className="flex items-center justify-end gap-2 border-t border-black/5 pt-3">
                        {confirmRemoveId === goal.id ? (
                          <>
                            <span className="mr-auto text-sm text-slate-600">Remove this goal for everyone?</span>
                            <FFButton size="sm" variant="outline" onClick={() => setConfirmRemoveId(null)}>
                              Keep
                            </FFButton>
                          </>
                        ) : null}
                        <FFButton
                          size="sm"
                          variant={confirmRemoveId === goal.id ? 'alert' : 'ghost'}
                          isLoading={removingGoalId === goal.id}
                          onClick={() => void handleRemoveGoal(goal)}
                        >
                          {confirmRemoveId === goal.id ? 'Remove' : 'Remove goal'}
                        </FFButton>
                      </div>
                      {progressError?.goalId === goal.id ? (
                        <p role="alert" className="text-sm font-semibold text-alert">{progressError.message}</p>
                      ) : null}
                    </FFCard>
                  );
                })}
              </div>
            ) : null}
          </FFCard>
        </motion.div>
      </main>
    </div>
  );
};

export default FamilyGoalsScreen;
