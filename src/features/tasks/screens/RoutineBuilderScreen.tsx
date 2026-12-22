import React, { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { Calendar, Clock, Plus, Sparkles, Trash2, Users } from 'lucide-react';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { getMasters } from '../../../core/repositories/MasterDataRepository';
import { TaskItem, TaskRepository, TimeBlock, isTaskOnWeekday } from '../repositories/TaskRepository';
import { APP_LOCALE, toLocalIsoDate } from '../../../core/utils/format';
import FFButton from '../../../shared/components/FFButton';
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
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'DELETE_TASK'; payload: string };

const routineReducer = (state: RoutineState, action: RoutineAction): RoutineState => {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, status: 'loading', error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', ...action.payload, error: null };
    case 'LOAD_ERROR':
      return { ...state, status: 'error', error: action.error };
    case 'DELETE_TASK':
      return { ...state, tasks: state.tasks.filter((task) => task.id !== action.payload) };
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
  const [taskPendingDelete, setTaskPendingDelete] = useState<TaskItem | null>(null);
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

  const handleDeleteTask = async () => {
    if (!user?.familyId || !taskPendingDelete) {
      return;
    }

    setActionError(null);

    try {
      await TaskRepository.deleteTask(user.familyId, taskPendingDelete.id);
      dispatch({ type: 'DELETE_TASK', payload: taskPendingDelete.id });
      setTaskPendingDelete(null);
    } catch {
      setActionError('The task could not be removed. Try again.');
    }
  };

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
    <div>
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

      <main className="page-enter flex w-full flex-col gap-4">

        {actionError ? (
          <FFCard variant="warm" className="p-4">
            <p className="text-sm text-alert">{actionError}</p>
          </FFCard>
        ) : null}

        <section className="space-y-3">
          {/* DSN-009: no manual refresh; the routine reloads when the app returns to the foreground. */}
          <FFSectionHeader icon={<Users />} title="Overview" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <FFCard className="p-4">
              <p className="text-xs font-body font-semibold uppercase tracking-wider text-gray-400">Child</p>
              <p className="mt-2 font-display text-sm font-semibold text-primary">
                {routineState.childName || 'Waiting'}
              </p>
            </FFCard>
            <FFCard className="p-4">
              <p className="text-xs font-body font-semibold uppercase tracking-wider text-gray-400">Tasks</p>
              <p className="mt-2 font-numbers text-xl text-primary">{totals.total}</p>
            </FFCard>
            <FFCard className="p-4">
              <p className="text-xs font-body font-semibold uppercase tracking-wider text-gray-400">Recurring</p>
              <p className="mt-2 font-numbers text-xl text-primary">{totals.recurring}</p>
            </FFCard>
            <FFCard className="p-4">
              <p className="text-xs font-body font-semibold uppercase tracking-wider text-gray-400">Photo proof</p>
              <p className="mt-2 font-numbers text-xl text-primary">{totals.photoProof}</p>
            </FFCard>
          </div>
        </section>

        <section className="space-y-3">
          <FFSectionHeader icon={<Calendar />} title="This week" />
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
        </section>

        {routineState.status === 'loading' && routineState.tasks.length === 0 ? (
          <div className="space-y-3">
            <FFCardSkeleton />
            <FFCardSkeleton />
            <FFCardSkeleton />
          </div>
        ) : null}

        {routineState.status === 'error' && routineState.tasks.length === 0 ? (
          <FFErrorState message={routineState.error} onRetry={() => void loadRoutine()} />
        ) : null}

        {routineState.status !== 'loading' && routineState.tasks.length === 0 ? (
          <FFEmptyState
            title="No tasks yet"
            message="Create the first task to start building this child’s weekly routine."
            actionLabel="Add first task"
            onAction={() => navigate(`/parent/routine/${childId}/add?day=${selectedDay}`)}
            icon={<Plus className="h-8 w-8" />}
          />
        ) : null}

        {routineState.tasks.length > 0 ? (
          <section className="space-y-4">
            <FFSectionHeader icon={<Clock />} title={selectedDay === todayIndex ? `Today · ${selectedDateLabel}` : selectedDateLabel} />
            <div className="grid gap-4 lg:grid-cols-3">
              {visibleBlocks.map((block) => {
                const blockTasks = getTasksForBlock(routineState.tasks, block.id, selectedDay);

                return (
                  <FFCard key={block.id} className="space-y-4 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-semibold text-primary">{block.label}</p>
                        <p className="mt-1 text-sm text-gray-500">{block.detail}</p>
                      </div>
                      <FFButton
                        variant="outline"
                        size="sm"
                        icon={<Plus className="h-4 w-4" />}
                        onClick={() => navigate(`/parent/routine/${childId}/add?block=${block.id}&day=${selectedDay}`)}
                      >
                        Add
                      </FFButton>
                    </div>

                    {blockTasks.length === 0 ? (
                      <FFEmptyState
                        title={`No ${block.label.toLowerCase()} tasks`}
                        message="Add a routine step for this part of the day."
                        onAction={() => navigate(`/parent/routine/${childId}/add?block=${block.id}&day=${selectedDay}`)}
                        actionLabel="Add task"
                        icon={<Calendar className="h-8 w-8" />}
                      />
                    ) : (
                      <div className="space-y-3">
                        {blockTasks.map((task) => (
                          <FFCard key={task.id} variant="warm" className="space-y-3 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-display text-sm font-semibold text-primary">{task.name}</p>
                                <p className="mt-1 text-sm text-gray-500">
                                  {task.duration} min · {task.coinValue} coins
                                </p>
                              </div>
                              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-body font-bold uppercase tracking-wider text-primary">
                                {task.pillarTag}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {task.isPhotoRequired ? (
                                <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-body font-bold uppercase tracking-wider text-accent">
                                  Photo proof
                                </span>
                              ) : null}
                              {task.isRecurring ? (
                                <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-body font-bold text-success">
                                  {/* A task that starts later (new, or edited: edits start tomorrow) says when. FLOW-002. */}
                                  {task.activeFromDate && task.activeFromDate.slice(0, 10) > toLocalIsoDate()
                                    ? `Repeats · starts ${new Date(`${task.activeFromDate.slice(0, 10)}T00:00:00`).toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'short' })}`
                                    : 'Repeats'}
                                </span>
                              ) : (
                                <span className="rounded-full bg-primary/5 px-3 py-1 text-xs font-body font-bold text-primary">
                                  {task.activeFromDate
                                    ? `One-off · ${new Date(`${task.activeFromDate.slice(0, 10)}T00:00:00`).toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'short' })}`
                                    : 'One-off'}
                                </span>
                              )}
                            </div>

                            <div className="flex gap-3">
                              <FFButton
                                variant="outline"
                                size="sm"
                                className="flex-1"
                                onClick={() => navigate(`/parent/routine/${childId}/edit/${task.id}`)}
                              >
                                Edit
                              </FFButton>
                              <FFButton
                                variant="alert"
                                size="sm"
                                className="flex-1"
                                icon={<Trash2 className="h-4 w-4" />}
                                onClick={() => setTaskPendingDelete(task)}
                              >
                                Delete
                              </FFButton>
                            </div>
                          </FFCard>
                        ))}
                      </div>
                    )}
                  </FFCard>
                );
              })}
            </div>
          </section>
        ) : null}

        <FFButton
          className="w-full"
          icon={<Plus className="h-4 w-4" />}
          onClick={() => navigate(`/parent/routine/${childId}/add?day=${selectedDay}`)}
        >
          Add task for {weekdayTitles[selectedDay]}
        </FFButton>
      </main>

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

      {taskPendingDelete ? (
        <>
          <button
            type="button"
            className="fixed inset-0 ff-overlay bg-primary/40"
            onClick={() => setTaskPendingDelete(null)}
            aria-label="Close delete confirmation"
          />
          <div className="ff-sheet fixed inset-x-0 bottom-0 rounded-t-3xl bg-white px-4 pt-4 shadow-elevated sm:px-6 sm:pt-6">
            <div className="mx-auto max-w-3xl space-y-4">
              <FFSectionHeader icon={<Trash2 />} title="Delete task" />
              <FFCard variant="warm" className="space-y-3 p-4">
                <p className="font-display text-sm font-semibold text-primary">{taskPendingDelete.name}</p>
                <p className="text-sm text-gray-600">
                  Remove this task from the routine. Existing history stays intact, but the task will no longer appear in the plan.
                </p>
              </FFCard>
              <div className="flex gap-3">
                <FFButton variant="outline" className="flex-1" onClick={() => setTaskPendingDelete(null)}>
                  Keep task
                </FFButton>
                <FFButton
                  variant="alert"
                  className="flex-1"
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={() => void handleDeleteTask()}
                >
                  Delete task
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
