import type { FamilyGoal } from '../repositories/FamilyGoalRepository';
import { APP_LOCALE } from '../../../core/utils/format';

export const progressOf = (goal: FamilyGoal) =>
  goal.targetValue > 0 ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)) : 0;

/** Deadline is a date (YYYY-MM-DD): format it as a local date, never through UTC parsing. */
export const formatDeadline = (value: string) => {
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
};

export const statusBadge: Record<FamilyGoal['status'], { label: string; variant: 'primary' | 'success' | 'gray' }> = {
  Active: { label: 'In progress', variant: 'primary' },
  Completed: { label: 'Completed', variant: 'success' },
  Failed: { label: 'Missed', variant: 'gray' },
};
