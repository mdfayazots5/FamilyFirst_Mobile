import React, { useEffect, useMemo, useReducer, useState } from 'react';
import { Calendar, CheckCircle2, Coins, Library, Users } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import { FamilyRepository } from '../../family/repositories/FamilyRepository';
import {
  PillarTag,
  TaskItem,
  TaskLookupOption,
  TaskRepository,
  TaskTemplate,
  apiWeekdayOf,
  TimeBlock,
} from '../repositories/TaskRepository';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFieldGrid, FFFormCard, FFFormSection, FFInlineField, inlineFieldClass, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import { FFCardSkeleton } from '../../../shared/components/FFShimmer';
import { toLocalIsoDate } from '../../../core/utils/format';
import { classifyApiError } from '../../../core/network/apiError';

const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const timeBlocks: Array<{ value: TimeBlock; label: string; detail: string }> = [
  { value: 'Morning', label: 'Morning', detail: 'Start the day well' },
  // FF-166: School was missing, so a School task opened as Morning and could not be created for School.
  { value: 'School', label: 'School', detail: 'During or straight after school' },
  { value: 'Evening', label: 'Evening', detail: 'After-school routines' },
  { value: 'Night', label: 'Night', detail: 'Wrap up before bed' },
];

type BootstrapState =
  | {
      status: 'loading';
      childAge: number;
      existingTask: TaskItem | null;
      templates: TaskTemplate[];
      error: null;
    }
  | {
      status: 'ready';
      childAge: number;
      existingTask: TaskItem | null;
      templates: TaskTemplate[];
      error: null;
    }
  | {
      status: 'error';
      childAge: number;
      existingTask: TaskItem | null;
      templates: TaskTemplate[];
      error: string;
    };

type BootstrapAction =
  | { type: 'LOAD_START' }
  | {
      type: 'LOAD_SUCCESS';
      payload: {
        childAge: number;
        existingTask: TaskItem | null;
        templates: TaskTemplate[];
      };
    }
  | { type: 'LOAD_ERROR'; error: string };

const bootstrapReducer = (state: BootstrapState, action: BootstrapAction): BootstrapState => {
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

const AddTaskScreen: React.FC = () => {
  const { childId, taskId } = useParams<{ childId: string; taskId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [bootstrapState, dispatch] = useReducer(bootstrapReducer, {
    status: 'loading',
    childAge: 10,
    existingTask: null,
    templates: [],
    error: null,
  });

  const [name, setName] = useState('');
  const [timeBlock, setTimeBlock] = useState<TimeBlock>(
    (searchParams.get('block') as TimeBlock) || 'Morning',
  );
  const [duration, setDuration] = useState(15);
  const [coinValue, setCoinValue] = useState(10);
  const [isPhotoRequired, setIsPhotoRequired] = useState(false);
  const [pillarTag, setPillarTag] = useState<PillarTag>('Discipline');
  const [isRecurring, setIsRecurring] = useState(true);
  const [recurringDays, setRecurringDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [activeFromDate, setActiveFromDate] = useState(toLocalIsoDate());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showTemplateSheet, setShowTemplateSheet] = useState(false);
  const [taskTypes, setTaskTypes] = useState<TaskLookupOption[]>([]);
  const [taskStatuses, setTaskStatuses] = useState<TaskLookupOption[]>([]);
  const [pillarOptions, setPillarOptions] = useState<Array<{ code: PillarTag; label: string }>>([]);
  const [selectedTaskTypeCode, setSelectedTaskTypeCode] = useState('');
  const [selectedTaskStatusCode, setSelectedTaskStatusCode] = useState('');

  useEffect(() => {
    void Promise.all([
      TaskRepository.getTaskTypes(),
      TaskRepository.getTaskStatuses(),
      TaskRepository.getPillarTags(),
    ]).then(([types, statuses, pillars]) => {
      setTaskTypes(types);
      setPillarOptions(pillars);
      setTaskStatuses(statuses);
      setSelectedTaskTypeCode(types[0]?.code ?? '');
      setSelectedTaskStatusCode(statuses[0]?.code ?? '');
    });
  }, []);

  useEffect(() => {
    const loadBootstrap = async () => {
      if (!user?.familyId || !childId) {
        dispatch({ type: 'LOAD_ERROR', error: 'Child details are required before a task can be created.' });
        return;
      }

      dispatch({ type: 'LOAD_START' });

      try {
        const [members, tasks] = await Promise.all([
          FamilyRepository.getMembers(user.familyId),
          // The full routine list: the task being edited may start later or repeat on other days (FLOW-002).
          TaskRepository.getRoutineTasks(user.familyId, childId),
        ]);

        const child = members.find((member) => member.id === childId);
        const childAge = child?.age || 10;
        const existingTask = taskId ? tasks.find((task) => task.id === taskId) ?? null : null;

        // GET /admin/task-templates is SuperAdmin-only (TaskService.EnsureSuperAdminAsync). For a Parent it
        // returned 403 and, inside Promise.all, blocked the whole form (MOB-003). Templates are optional:
        // read them only where the API allows, and never let them block task creation.
        let templates: TaskTemplate[] = [];
        if (user.role === UserRole.SUPER_ADMIN) {
          const [ageTemplates, defaultTemplates] = await Promise.allSettled([
            TaskRepository.getTemplates(childAge),
            TaskRepository.getTemplates(10),
          ]);
          const byAge = ageTemplates.status === 'fulfilled' ? ageTemplates.value : [];
          templates = byAge.length > 0 ? byAge : defaultTemplates.status === 'fulfilled' ? defaultTemplates.value : [];
        }

        dispatch({
          type: 'LOAD_SUCCESS',
          payload: {
            childAge,
            existingTask,
            templates,
          },
        });
      } catch {
        dispatch({ type: 'LOAD_ERROR', error: 'Task setup could not be loaded. Try again.' });
      }
    };

    void loadBootstrap();
  }, [childId, taskId, user?.familyId, user?.role]);

  useEffect(() => {
    if (bootstrapState.status !== 'ready' || !bootstrapState.existingTask) {
      return;
    }

    const task = bootstrapState.existingTask;
    setName(task.name);
    setTimeBlock(task.timeBlock);
    setDuration(task.duration);
    setCoinValue(task.coinValue);
    setIsPhotoRequired(task.isPhotoRequired);
    setPillarTag(task.pillarTag);
    setIsRecurring(task.isRecurring);
    setRecurringDays(task.recurringDays);
    setActiveFromDate(task.activeFromDate ?? toLocalIsoDate());
  }, [bootstrapState]);

  const toggleDay = (dayValue: number) => {
    setRecurringDays((current) =>
      current.includes(dayValue) ? current.filter((day) => day !== dayValue) : [...current, dayValue].sort(),
    );
  };

  const handleTemplateSelect = (template: TaskTemplate) => {
    setName(template.name);
    setDuration(template.defaultDuration);
    setCoinValue(template.defaultCoinValue);
    setPillarTag(template.pillarTag);
    setShowTemplateSheet(false);
  };

  const filteredTemplates = useMemo(() => bootstrapState.templates.slice(0, 8), [bootstrapState.templates]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!user?.familyId || !childId) {
      setSubmitError('Task setup is missing the required family or child context.');
      return;
    }

    if (isRecurring && recurringDays.length === 0) {
      setSubmitError('Choose at least one day for a repeating task.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const taskData: Partial<TaskItem> = {
      childProfileId: childId,
      name,
      timeBlock,
      duration,
      coinValue,
      isPhotoRequired,
      pillarTag,
      isRecurring,
      recurringDays,
      activeFromDate,
    };

    try {
      if (taskId) {
        await TaskRepository.updateTask(user.familyId, taskId, taskData);
      } else {
        await TaskRepository.createTask(user.familyId, taskData);
      }

      navigate(-1);
    } catch (error: unknown) {
      setSubmitError(classifyApiError(error, 'Task could not be saved. Review the form and try again.').message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <FFPageHeader
        title={taskId ? 'Edit task' : 'Add task'}
        subtitle="Build a clear routine for one child"
        showBack
        rightAction={
          !taskId && filteredTemplates.length > 0 ? (
            <FFButton
              variant="ghost"
              size="sm"
              icon={<Library className="h-4 w-4" />}
              onClick={() => setShowTemplateSheet(true)}
            >
              Templates
            </FFButton>
          ) : undefined
        }
      />

      <main className="page-enter flex w-full flex-col gap-3">

        {submitError ? (
          <FFCard variant="warm" className="p-4">
            <p className="text-sm text-alert-text">{submitError}</p>
          </FFCard>
        ) : null}

        {bootstrapState.status === 'loading' ? (
          <div className="space-y-3">
            <FFCardSkeleton />
            <FFCardSkeleton />
            <FFCardSkeleton />
          </div>
        ) : null}

        {bootstrapState.status === 'error' ? (
          <FFErrorState message={bootstrapState.error} onRetry={() => window.location.reload()} />
        ) : null}

        {bootstrapState.status === 'ready' ? (
          <form onSubmit={handleSave} className="space-y-3">
            <FFFormCard>
              <label className={labelClass}>
                Task name
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={stackedFieldClass}
                  placeholder="Brush teeth"
                />
              </label>

              <FFFieldGrid>
                <label className={labelClass}>
                  Time block
                  <select
                    value={timeBlock}
                    onChange={(event) => setTimeBlock(event.target.value as TimeBlock)}
                    className={stackedFieldClass}
                  >
                    {timeBlocks.map((block) => (
                      <option key={block.value} value={block.value}>
                        {block.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Start date
                  <input
                    type="date"
                    value={activeFromDate}
                    onChange={(event) => setActiveFromDate(event.target.value)}
                    className={stackedFieldClass}
                  />
                </label>
                <p className="col-span-2 font-body text-xs text-label-2">
                  {timeBlocks.find((block) => block.value === timeBlock)?.detail}
                </p>
                <label className={labelClass}>
                  Task type
                  <select
                    value={selectedTaskTypeCode}
                    onChange={(event) => setSelectedTaskTypeCode(event.target.value)}
                    className={stackedFieldClass}
                  >
                    {taskTypes.map((option) => (
                      <option key={option.id} value={option.code}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Initial status
                  <select
                    value={selectedTaskStatusCode}
                    onChange={(event) => setSelectedTaskStatusCode(event.target.value)}
                    className={stackedFieldClass}
                  >
                    {taskStatuses.map((option) => (
                      <option key={option.id} value={option.code}>{option.label}</option>
                    ))}
                  </select>
                </label>
              </FFFieldGrid>

              <FFInlineField label="Duration" hint="(minutes)">
                <input
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={120}
                  value={duration}
                  onChange={(event) => setDuration(parseInt(event.target.value || '0', 10))}
                  className={`${inlineFieldClass} w-20`}
                />
              </FFInlineField>

              <label className={labelClass}>
                <span className="flex items-center justify-between">
                  <span>Coin value</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-tint-text/10 px-2.5 py-0.5 text-xs font-bold text-tint-text">
                    <Coins className="h-3 w-3" />
                    {coinValue} coins
                  </span>
                </span>
                <input
                  type="range"
                  min="5"
                  max="200"
                  step="5"
                  value={coinValue}
                  onChange={(event) => setCoinValue(parseInt(event.target.value, 10))}
                  className="ff-field-free mt-1 h-8 w-full accent-primary"
                />
              </label>

              <FFInlineField label="Photo proof" hint="(ask for a photo as confirmation)">
                <input
                  type="checkbox"
                  role="switch"
                  checked={isPhotoRequired}
                  onChange={() => setIsPhotoRequired((current) => !current)}
                  className="size-5 shrink-0 accent-primary"
                  aria-label="Toggle photo proof"
                />
              </FFInlineField>

              <FFFormSection title="Focus area">
                <div className="grid grid-cols-3 gap-1.5">
                  {pillarOptions.map(({ code, label }) => {
                    const selected = pillarTag === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setPillarTag(code)}
                        className={`min-h-11 rounded-xl border px-1 font-body text-[13px] font-semibold leading-tight transition-colors ${
                          selected ? 'border-tint-text bg-tint text-white' : 'border-separator bg-surface text-label'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </FFFormSection>

              <FFInlineField label="Repeat each week" hint="(keeps it on the calendar)">
                <input
                  type="checkbox"
                  role="switch"
                  checked={isRecurring}
                  onChange={() => {
                    // Turning a one-off task into a routine needs at least one day; the API refuses an empty
                    // day list with 400 (FF-125 retest). Start from the task's own weekday.
                    if (!isRecurring && recurringDays.length === 0) {
                      setRecurringDays([apiWeekdayOf(activeFromDate) ?? 1]);
                    }
                    setIsRecurring((current) => !current);
                  }}
                  className="size-5 shrink-0 accent-primary"
                  aria-label="Toggle recurring task"
                />
              </FFInlineField>

              {isRecurring ? (
                <div className="grid grid-cols-7 gap-1">
                  {weekdayLabels.map((label, index) => {
                    const dayValue = index + 1;
                    const selected = recurringDays.includes(dayValue);
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDay(dayValue)}
                        className={`min-h-11 rounded-xl border font-body text-xs font-semibold transition-colors ${
                          selected ? 'border-accent bg-accent text-on-gold' : 'border-separator bg-surface text-label'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </FFFormCard>

            {/* Templates are optional (SuperAdmin catalogue): no empty card when there are none (MOB-003). */}
            {filteredTemplates.length > 0 ? (
            <FFCard variant="warm" className="space-y-3 p-4">
              <FFSectionHeader icon={<Users />} title="Template notes" />
                <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                  {filteredTemplates.map((template) => (
                    <FFCard
                      key={template.id}
                      hoverable
                      onClick={() => handleTemplateSelect(template)}
                      className="p-4"
                    >
                      <p className="font-display text-sm font-semibold text-label">{template.name}</p>
                      <p className="mt-1 text-sm text-label-2">
                        {template.defaultDuration} min · {template.defaultCoinValue} coins
                      </p>
                    </FFCard>
                  ))}
                </div>
            </FFCard>
            ) : null}

            <div className="space-y-2">
              {taskId ? (
                // TaskService applies an edit from tomorrow so today's routine and submissions stay as they were.
                <p className="text-sm text-label-2">Changes start from tomorrow. Today's routine stays as it is.</p>
              ) : null}
              <FFButton
                type="submit"
                className="w-full"
                icon={<CheckCircle2 className="h-4 w-4" />}
                isLoading={isSubmitting}
              >
                {taskId ? 'Save task' : 'Create task'}
              </FFButton>

              <FFButton
                type="button"
                variant="outline"
                className="w-full"
                icon={<Calendar className="h-4 w-4" />}
                onClick={() => navigate(-1)}
              >
                Back to routine
              </FFButton>
            </div>
          </form>
        ) : null}
      </main>

      {showTemplateSheet ? (
        <>
          <button
            type="button"
            className="fixed inset-0 ff-overlay bg-black/40"
            onClick={() => setShowTemplateSheet(false)}
            aria-label="Close template list"
          />
          <div className="ff-sheet fixed inset-x-0 bottom-0 rounded-t-3xl bg-surface px-4 pt-4 shadow-elevated sm:px-6 sm:pt-6">
            <div className="mx-auto max-w-4xl space-y-4">
              <FFSectionHeader icon={<Library />} title={`Task templates · Age ${bootstrapState.childAge}`} />
              {filteredTemplates.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                  {filteredTemplates.map((template) => (
                    <FFCard
                      key={template.id}
                      hoverable
                      onClick={() => handleTemplateSelect(template)}
                      className="p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold text-label">{template.name}</p>
                          <p className="mt-1 text-sm text-label-2">
                            {template.category} · {template.defaultDuration} min
                          </p>
                        </div>
                        <span className="text-xl">{template.icon}</span>
                      </div>
                    </FFCard>
                  ))}
                </div>
              ) : (
                <FFEmptyState
                  title="No templates available"
                  message="Try creating the task manually for this child."
                  icon={<Library className="h-8 w-8" />}
                />
              )}
              <FFButton variant="outline" className="w-full" onClick={() => setShowTemplateSheet(false)}>
                Close
              </FFButton>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

export default AddTaskScreen;
