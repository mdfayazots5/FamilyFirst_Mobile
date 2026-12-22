import React, { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { classifyApiError } from '../../../core/network/apiError';
import { formatGoalAmount, toLocalIsoDate } from '../../../core/utils/format';
import { FamilyGoal, FamilyGoalRepository } from '../repositories/FamilyGoalRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFieldGrid, FFFormCard, FFFormMessage, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { formatDeadline, progressOf, statusBadge } from './goalHelpers';

/** Goal Details and Add / Edit pages (FF-171). Routes: /parent/goals/:goalId, /parent/goals/new, /parent/goals/:goalId/edit. */

function useGoal() {
  const { goalId } = useParams();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource(
    familyId ? () => FamilyGoalRepository.getGoals(familyId) : null,
    [familyId],
    'We could not load this goal.',
  );
  const goal = (resource.data ?? []).find((item) => item.id === goalId);
  return { familyId, goalId, goal, resource };
}

const Loading: React.FC<{ state: ReturnType<typeof useGoal>; children: (goal: FamilyGoal) => React.ReactNode }> = ({ state, children }) => {
  const navigate = useNavigate();
  const { resource, goal, familyId } = state;
  return (
    <>
      {resource.isLoading ? <FFShimmer className="h-48 rounded-ff" /> : null}
      {!resource.isLoading && resource.error ? (
        <FFErrorState message={resource.error} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
      ) : null}
      {!resource.isLoading && !resource.error && !goal ? (
        <FFEmptyState title="Goal not found" message="This goal is no longer available."
          actionLabel="Back to goals" onAction={() => navigate('/parent/goals')} />
      ) : null}
      {goal ? children(goal) : null}
    </>
  );
};

export const GoalDetailScreen: React.FC = () => {
  const navigate = useNavigate();
  const state = useGoal();
  const { familyId, goalId } = state;
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    if (!familyId || !goalId) return;
    setRemoving(true);
    setError('');
    try {
      await FamilyGoalRepository.deleteGoal(familyId, goalId);
      navigate('/parent/goals', { replace: true });
    } catch (caught) {
      setError(classifyApiError(caught, 'The goal could not be removed. Please try again.').message);
      setRemoving(false);
    }
  };

  return (
    <div className="page-enter">
      <FFPageHeader title="Goal details" />
      <main className="space-y-3">
        <Loading state={state}>
          {(goal) => {
            const badge = statusBadge[goal.status] ?? statusBadge.Active;
            return (
              <>
                <FFCard className="space-y-2 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 break-words font-display text-base font-semibold leading-tight text-primary">{goal.title}</p>
                    <FFBadge variant={badge.variant}>{badge.label}</FFBadge>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-black/5" role="progressbar" aria-valuenow={progressOf(goal)} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progressOf(goal)}%` }} />
                  </div>
                </FFCard>
                <FFDetailRows rows={[
                  { label: 'Description', value: goal.description },
                  { label: 'Progress', value: `${formatGoalAmount(goal.currentValue, goal.unit)} of ${formatGoalAmount(goal.targetValue, goal.unit)} (${progressOf(goal)}%)` },
                  { label: 'Deadline', value: formatDeadline(goal.deadline) },
                  { label: 'Reward', value: goal.reward },
                ]} />
                {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
                {confirmRemove ? (
                  <FFCard className="space-y-2 border border-alert/20 bg-alert/5 p-3">
                    <p className="font-body text-sm text-primary">Remove this goal for everyone?</p>
                    <div className="grid grid-cols-2 gap-2">
                      <FFButton variant="outline" disabled={removing} onClick={() => setConfirmRemove(false)}>Keep</FFButton>
                      <FFButton variant="alert" isLoading={removing} onClick={() => void remove()}>Remove</FFButton>
                    </div>
                  </FFCard>
                ) : (
                  <div className="space-y-2">
                    <FFButton className="w-full" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`/parent/goals/${goal.id}/edit`)}>Edit goal</FFButton>
                    <FFButton className="w-full text-alert" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => { setError(''); setConfirmRemove(true); }}>Remove goal</FFButton>
                  </div>
                )}
              </>
            );
          }}
        </Loading>
      </main>
    </div>
  );
};

type Draft = { title: string; description: string; targetValue: string; unit: string; deadline: string; reward: string; currentValue: string };
const newDraft = (): Draft => ({
  title: '', description: '', targetValue: '100', unit: 'Points', reward: '', currentValue: '0',
  deadline: toLocalIsoDate(new Date(Date.now() + 7 * 86400000)),
});

const GoalForm: React.FC<{ familyId: string; goal?: FamilyGoal }> = ({ familyId, goal }) => {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(() => goal ? {
    title: goal.title, description: goal.description, targetValue: String(goal.targetValue), unit: goal.unit,
    deadline: goal.deadline.slice(0, 10), reward: goal.reward, currentValue: String(goal.currentValue),
  } : newDraft());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (field: keyof Draft) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setDraft((current) => ({ ...current, [field]: event.target.value }));
    setError('');
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = draft.title.trim();
    const targetValue = Number(draft.targetValue);
    const currentValue = Number(draft.currentValue);
    if (!title) { setError('Give the goal a short title.'); return; }
    if (!Number.isFinite(targetValue) || targetValue <= 0) { setError('Set a target greater than zero.'); return; }
    if (!draft.unit.trim()) { setError('Say what the target counts, for example Points or Books.'); return; }
    if (!Number.isFinite(currentValue) || currentValue < 0) { setError('Progress must be zero or more.'); return; }
    setSaving(true);
    setError('');
    const payload = {
      title, description: draft.description.trim(), targetValue, unit: draft.unit.trim(),
      deadline: draft.deadline, reward: draft.reward.trim(), currentValue,
    };
    try {
      if (goal) {
        await FamilyGoalRepository.updateGoal(familyId, goal.id, payload);
        navigate(`/parent/goals/${goal.id}`, { replace: true });
      } else {
        const created = await FamilyGoalRepository.createGoal(familyId, { ...payload, currentValue: 0 });
        navigate(`/parent/goals/${created.id}`, { replace: true });
      }
    } catch (caught) {
      setError(classifyApiError(caught, 'The goal could not be saved. Please try again.').message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="space-y-3">
      <fieldset disabled={saving}>
        <FFFormCard>
          <label htmlFor="goal-title" className={labelClass}>Title
            <input id="goal-title" type="text" maxLength={100} value={draft.title} onChange={set('title')} className={stackedFieldClass} placeholder="Sunday picnic fund" />
          </label>
          <label htmlFor="goal-description" className={labelClass}>Description
            <textarea id="goal-description" rows={2} maxLength={500} value={draft.description} onChange={set('description')} className={stackedFieldClass} placeholder="What is the family working toward?" />
          </label>
          <FFFieldGrid>
            <label htmlFor="goal-target" className={labelClass}>Target
              <input id="goal-target" type="number" inputMode="numeric" min="1" value={draft.targetValue} onChange={set('targetValue')} className={stackedFieldClass} />
            </label>
            <label htmlFor="goal-unit" className={labelClass}>Counted in
              <input id="goal-unit" type="text" maxLength={30} value={draft.unit} onChange={set('unit')} className={stackedFieldClass} />
            </label>
            <label htmlFor="goal-deadline" className={`${labelClass} ${goal ? '' : 'col-span-2'}`}>Deadline
              <input id="goal-deadline" type="date" min={toLocalIsoDate()} value={draft.deadline} onChange={set('deadline')} className={stackedFieldClass} />
            </label>
            {goal ? (
              <label htmlFor="goal-progress" className={labelClass}>Progress so far
                <input id="goal-progress" type="number" inputMode="numeric" min="0" value={draft.currentValue} onChange={set('currentValue')} className={stackedFieldClass} />
              </label>
            ) : null}
          </FFFieldGrid>
          <label htmlFor="goal-reward" className={labelClass}>Reward
            <input id="goal-reward" type="text" maxLength={100} value={draft.reward} onChange={set('reward')} className={stackedFieldClass} placeholder="Family movie night" />
          </label>
        </FFFormCard>
      </fieldset>
      {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
      <div className="grid grid-cols-2 gap-2">
        <FFButton type="button" variant="outline" disabled={saving} onClick={() => navigate(goal ? `/parent/goals/${goal.id}` : '/parent/goals', { replace: true })}>Cancel</FFButton>
        <FFButton type="submit" isLoading={saving}>{goal ? 'Save goal' : 'Create goal'}</FFButton>
      </div>
    </form>
  );
};

export const GoalAddScreen: React.FC = () => {
  const { user } = useAuth();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <div className="page-enter">
      <FFPageHeader title="New goal" />
      <main>
        {user?.familyId ? <GoalForm familyId={user.familyId} /> : <FFErrorState message="Family membership is required to add goals." />}
      </main>
    </div>
  );
};

export const GoalEditScreen: React.FC = () => {
  const state = useGoal();
  return (
    <div className="page-enter">
      <FFPageHeader title="Edit goal" />
      <main>
        <Loading state={state}>{(goal) => <GoalForm familyId={state.familyId ?? ''} goal={goal} />}</Loading>
      </main>
    </div>
  );
};
