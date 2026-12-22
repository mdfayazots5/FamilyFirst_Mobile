import React, { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { getMasters } from '../../../core/repositories/MasterDataRepository';
import { TaskItem, TaskRepository, TimeBlock, isTaskOnWeekday } from '../repositories/TaskRepository';
import { APP_LOCALE } from '../../../core/utils/format';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import { FFCardSkeleton } from '../../../shared/components/FFShimmer';

const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekdayTitles = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// School is a valid task time block (TaskRepository.TimeBlock); it was missing here, so School tasks never showed.
const visibleBlocks: Array<{ id: TimeBlock; label: string; detail: string }> = [
  { id: 'Morning', label: 'Morning', detail: 'Start the day with simple wins' },
  { id: 'School', label: 'School', detail: 'During or straight after school' },
  { id: 'Evening', label: 'Evening', detail: 'Homework, chores, and family routines' },
  { id: 'Night', label: 'Night', detail: 'Calm wrap-up before bed' },
];

type RoutineState =
  | { status: 'loading'; tasks: TaskItem[]; childName: string; error: null }
  | { status: 'ready'; tasks: TaskItem[]; childName: string; error: null }
  | { status: 'error'; tasks: TaskItem[]; childName: string; error: string };

type RoutineAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: { tasks: TaskItem[]; childName: string } }
  | { type: 'LOAD_ERROR'; error: string };

const routineReducer = (state: RoutineState, action: RoutineAction): RoutineState => {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, status: 'loading', error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', ...action.payload, error: null };
    case 'LOAD_ERROR':
      return { ...state, status: 'error', error: action.error };
    default:
      return state;
  }
};

const getTasksForBlock = (tasks: TaskItem[], blockId: TimeBlock, dayIndex: number) => {
  const apiDay = dayIndex + 1;
  return tasks.filter((task) => task.timeBlock === blockId && isTaskOnWeekday(task, apiDay));
};

/** The dates of the current week, Monday first, so the day picker shows real dates (FF-131 improvement 1). */
const currentWeekDates = (): Date[] => {
  const today = new Date();
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index));
};

const RoutineBuilderScreen: React.FC = () => {
  const { childId } = useParams<{ childId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [routineState, dispatch] = useReducer(routineReducer, {
    status: 'loading',
    tasks: [],
    childName: '',
    error: null,
  });
  const [selectedDay, setSelectedDay] = useState(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1);
  const [showExamModeConfirm, setShowExamModeConfirm] = useState(false);
  const weekDates = useMemo(currentWeekDates, []);
  const todayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
  const selectedDateLabel = weekDates[selectedDay].toLocaleDateString(APP_LOCALE, { weekday: 'long', day: 'numeric', month: 'short' });
  const [actionError, setActionError] = useState<string | null>(null);

  const loadRoutine = useCallback(async () => {
    if (!user?.familyId || !childId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Child details are required before a routine can be shown.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      // The route id is the ChildProfile id; the family member list has member/user ids, so the name never matched
      // and the overview always said "Child". The ChildProfile lookup has the same id as the route.
      const [tasks, childProfiles] = await Promise.all([
        TaskRepository.getRoutineTasks(user.familyId, childId),
        getMasters('ChildProfile'),
      ]);
      const child = childProfiles.find((item) => item.id === childId);

      dispatch({
        type: 'LOAD_SUCCESS',
        payload: {
          tasks,
          childName: child?.name.replace(/\s*\(Child\)$/, '') || 'Child',
        },
      });
    } catch {
      dispatch({ type: 'LOAD_ERROR', error: 'Routine details could not be loaded. Try again.' });
    }
  }, [childId, user?.familyId]);

  useEffect(() => {
    void loadRoutine();
  }, [loadRoutine]);
  useRefreshOnResume(loadRoutine);

  const totals = useMemo(
    () => ({
      total: routineState.tasks.length,
      photoProof: routineState.tasks.filter((task) => task.isPhotoRequired).length,
      recurring: routineState.tasks.filter((task) => task.isRecurring).length,
    }),
    [routineState.tasks],
  );

  const handleExamMode = async () => {
    if (!user?.familyId || !childId) {
      return;
    }

    setActionError(null);

    try {
      await TaskRepository.applyExamSeasonMode(user.familyId, childId);
      await loadRoutine();
      setShowExamModeConfirm(false);
    } catch {
      setActionError('Exam mode could not be applied. Try again.');
    }
  };

  return (
    <div className="pb-20">
      <FFPageHeader
        title="Routine builder"
        subtitle={routineState.childName ? `${routineState.childName}'s weekly routine` : 'Weekly task planning'}
        showBack
        rightAction={
          <FFButton
            variant="ghost"
            size="sm"
            icon={<Sparkles className="h-4 w-4" />}
            onClick={() => setShowExamModeConfirm(true)}
          >
            Exam mode
          </FFButton>
        }
      />

      <main className="page-enter flex w-full flex-col gap-3">

        {actionError ? (
          <FFCard variant="warm" className="p-3">
            <p className="text-sm text-alert">{actionError}</p>
          </FFCard>
        ) : null}

        {/* DSN-009: no manual refresh; the routine reloads when the app returns to the foreground. */}
        <FFCard className="grid grid-cols-3 divide-x divide-black/5 py-2 text-center">
          <div><p className="font-numbers text-lg text-primary">{totals.total}</p><p className="text-xs text-slate-600">Tasks</p></div>
          <div><p className="font-numbers text-lg text-primary">{totals.recurring}</p><p className="text-xs text-slate-600">Repeating</p></div>
          <div><p className="font-numbers text-lg text-primary">{totals.photoProof}</p><p className="text-xs text-slate-600">Photo proof</p></div>
        </FFCard>

        <div role="group" aria-label="Choose a day" className="grid grid-cols-7 gap-1.5">
          {weekdayLabels.map((label, index) => {
            const selected = selectedDay === index;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={selected}
                aria-label={weekDates[index].toLocaleDateString(APP_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}
                onClick={() => setSelectedDay(index)}
                className={`flex min-h-14 flex-col items-center justify-center rounded-xl border font-body transition-colors ${
                  selected ? 'border-primary bg-primary text-white' : 'border-primary/10 bg-white text-primary'
                }`}
              >
                <span className="text-xs font-semibold">{label}</span>
                <span className="font-numbers text-base font-bold leading-tight">{weekDates[index].getDate()}</span>
                {index === todayIndex ? (
                  <span aria-hidden="true" className={`mt-0.5 size-1.5 rounded-full ${selected ? 'bg-white' : 'bg-accent'}`} />
                ) : null}
              </button>
            );
          })}
        </div>

        {routineState.status === 'loading' && routineState.tasks.length === 0 ? (
          <div className="space-y-3">
            <FFCardSkeleton />
            <FFCardSkeleton />
          </div>
        ) : null}

        {routineState.status === 'error' && routineState.tasks.length === 0 ? (
          <FFErrorState message={routineState.error} onRetry={() => void loadRoutine()} />
        ) : null}

        {routineState.status === 'ready' && routineState.tasks.length === 0 ? (
          <FFEmptyState
            title="No tasks yet"
            message="Create the first task to start building this child’s weekly routine."
            actionLabel="Add first task"
            onAction={() => navigate(`/parent/routine/${childId}/add?day=${selectedDay}`)}
            icon={<Plus className="h-8 w-8" />}
          />
        ) : null}

        {routineState.tasks.length > 0 ? (
          <section className="space-y-3">
            <p className="font-body text-[13px] font-semibold text-primary">
              {selectedDay === todayIndex ? `Today · ${selectedDateLabel}` : selectedDateLabel}
            </p>
            {visibleBlocks.map((block) => {
              const blockTasks = getTasksForBlock(routineState.tasks, block.id, selectedDay);
              return (
                <div key={block.id} className="space-y-1">
                  <p className="font-body text-xs font-semibold uppercase tracking-wide text-slate-600">{block.label}</p>
                  {blockTasks.length === 0 ? (
                    <p className="rounded-ff border border-dashed border-black/10 px-3 py-2.5 font-body text-xs text-slate-600">
                      No {block.label.toLowerCase()} tasks
                    </p>
                  ) : (
                    <FFListCard>
                      {blockTasks.map((task) => (
                        <FFListRow
                          key={task.id}
                          title={task.name}
                          subtitle={[
                            `${task.duration} min`,
                            `${task.coinValue} coins`,
                            task.isRecurring ? 'Repeats' : 'One-off',
                            task.isPhotoRequired ? 'Photo proof' : '',
                          ].filter(Boolean).join(' · ')}
                          badge={<FFBadge variant="gray">{task.pillarTag}</FFBadge>}
                          onClick={() => navigate(`/parent/routine/${childId}/task/${task.id}`)}
                        />
                      ))}
                    </FFListCard>
                  )}
                </div>
              );
            })}
          </section>
        ) : null}
      </main>

      <FFFab label={`Add task for ${weekdayTitles[selectedDay]}`} onClick={() => navigate(`/parent/routine/${childId}/add?day=${selectedDay}`)} />

      {showExamModeConfirm ? (
        <>
          <button
            type="button"
            className="fixed inset-0 ff-overlay bg-primary/40"
            onClick={() => setShowExamModeConfirm(false)}
            aria-label="Close exam mode confirmation"
          />
          <div className="ff-sheet fixed inset-x-0 bottom-0 rounded-t-3xl bg-white px-4 pt-4 shadow-elevated sm:px-6 sm:pt-6">
            <div className="mx-auto max-w-3xl space-y-4">
              <FFSectionHeader icon={<Sparkles />} title="Exam mode" />
              <FFCard variant="warm" className="space-y-3 p-4">
                <p className="text-sm text-gray-600">
                  Apply the saved exam routine for this child and refresh the current task list.
                </p>
              </FFCard>
              <div className="flex gap-3">
                <FFButton variant="outline" className="flex-1" onClick={() => setShowExamModeConfirm(false)}>
                  Cancel
                </FFButton>
                <FFButton className="flex-1" onClick={() => void handleExamMode()}>
                  Apply exam mode
                </FFButton>
              </div>
            </div>
          </div>
        </>
      ) : null}

    </div>
  );
};

export default RoutineBuilderScreen;
