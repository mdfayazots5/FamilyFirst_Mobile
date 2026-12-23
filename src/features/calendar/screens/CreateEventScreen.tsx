import React, { useEffect, useReducer, useState } from 'react';
import { isAxiosError } from 'axios';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { Calendar as CalendarIcon } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import {
  CalendarEvent,
  CalendarRepository,
  EventTypeOption,
} from '../repositories/CalendarRepository';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFormSection, FFPill, FFPillGrid, FFSwitchField, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import FFStepForm from '../../../shared/components/FFStepForm';
import { FFCardSkeleton } from '../../../shared/components/FFShimmer';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { describeRecurrence, localInputToUtcIso } from '../../../core/utils/format';

const RECURRENCE_CHOICES = [
  { value: 'FREQ=DAILY', label: 'Every day' },
  { value: 'FREQ=WEEKLY', label: 'Every week' },
  { value: 'FREQ=MONTHLY', label: 'Every month' },
  { value: 'FREQ=YEARLY', label: 'Every year' },
];

/** The four simple choices, plus the saved rule when it is something else (so editing never loses it). */
const recurrenceOptions = (current: string | undefined) =>
  !current || RECURRENCE_CHOICES.some((choice) => choice.value === current)
    ? RECURRENCE_CHOICES
    : [...RECURRENCE_CHOICES, { value: current, label: describeRecurrence(current) || 'Saved pattern' }];

type BootstrapState =
  | { status: 'loading'; eventTypes: EventTypeOption[]; existingEvent: CalendarEvent | null; error: null }
  | { status: 'ready'; eventTypes: EventTypeOption[]; existingEvent: CalendarEvent | null; error: null }
  | { status: 'error'; eventTypes: EventTypeOption[]; existingEvent: CalendarEvent | null; error: string };

type BootstrapAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: { eventTypes: EventTypeOption[]; existingEvent: CalendarEvent | null } }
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

const formatInputDateTime = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  const timezoneOffset = parsed.getTimezoneOffset() * 60000;
  return new Date(parsed.getTime() - timezoneOffset).toISOString().slice(0, 16);
};

const buildDefaultFormState = (): Partial<CalendarEvent> => {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  return {
    title: '',
    type: 'FamilyTravel',
    startDateTime: formatInputDateTime(start.toISOString()),
    endDateTime: formatInputDateTime(end.toISOString()),
    isAllDay: false,
    visibilityScope: ['Family'],
    isRecurring: false,
    reminders: ['1hr'],
    description: '',
    location: '',
  };
};

const CreateEventScreen: React.FC = () => {
  const { eventId } = useParams<{ eventId?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [bootstrapState, dispatch] = useReducer(bootstrapReducer, {
    status: 'loading',
    eventTypes: [],
    existingEvent: null,
    error: null,
  });
  const [reloadToken, reloadBootstrap] = useReducer((value: number) => value + 1, 0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Audiences and reminder times come from the live CalendarVisibility / CalendarReminder lookups (FF-081).
  const visibilityOptions = useApiResource(CalendarRepository.getVisibilityOptions, [], 'Could not load audiences.').data ?? [];
  const reminderOptions = useApiResource(CalendarRepository.getReminderOptions, [], 'Could not load reminder times.').data ?? [];
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<CalendarEvent>>(buildDefaultFormState);

  const isEditing = Boolean(eventId && eventId !== 'create');

  useEffect(() => {
    const loadBootstrap = async () => {
      if (!user?.familyId) {
        dispatch({
          type: 'LOAD_ERROR',
          error: 'A family account is required before you can create or edit calendar plans.',
        });
        return;
      }

      dispatch({ type: 'LOAD_START' });

      try {
        const eventTypes = await CalendarRepository.getEventTypes();
        let existingEvent: CalendarEvent | null = null;

        if (isEditing && eventId) {
          const events = await CalendarRepository.getEvents(user.familyId, '', '');
          existingEvent = events.find((event) => event.id === eventId) ?? null;
        }

        dispatch({ type: 'LOAD_SUCCESS', payload: { eventTypes, existingEvent } });
      } catch {
        dispatch({
          type: 'LOAD_ERROR',
          error: 'The event form could not be prepared right now. Please try again.',
        });
      }
    };

    void loadBootstrap();
  }, [eventId, isEditing, reloadToken, user?.familyId]);

  useEffect(() => {
    if (bootstrapState.status !== 'ready' || !bootstrapState.existingEvent) {
      return;
    }

    const event = bootstrapState.existingEvent;
    setFormData({
      ...event,
      startDateTime: formatInputDateTime(event.startDateTime),
      endDateTime: formatInputDateTime(event.endDateTime),
      visibilityScope:
        event.visibilityScope.length > 0 ? [event.visibilityScope[0] ?? 'Family'] : ['Family'],
      // Keep the saved reminders, including none: the 1 hr default is for new events only (MOB-002).
      reminders: [...event.reminders],
    });
  }, [bootstrapState]);

  const selectedVisibility = formData.visibilityScope?.[0] ?? 'Family';
  const eventTypes = bootstrapState.eventTypes;
  const readyToEdit = !isEditing || bootstrapState.existingEvent;


  const updateFormField = <K extends keyof CalendarEvent>(field: K, value: CalendarEvent[K]) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const handleReminderToggle = (option: string) => {
    const currentReminders = formData.reminders ?? [];
    const nextReminders = currentReminders.includes(option)
      ? currentReminders.filter((reminder) => reminder !== option)
      : [...currentReminders, option].slice(0, 5);

    updateFormField('reminders', nextReminders);
  };

  const handleSubmit = async () => {
    if (!user?.familyId) {
      setSubmitError('A family account is required before this plan can be saved.');
      return;
    }

    if (!formData.title?.trim()) {
      setSubmitError('Add a short title so everyone can recognize this plan quickly.');
      return;
    }

    if (!formData.startDateTime) {
      setSubmitError('Choose a start time for this event.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    // The form holds device-local times; the API stores timestamptz, so send UTC with Z (MOB-001).
    const startUtc = localInputToUtcIso(formData.startDateTime);
    const normalizedPayload: Partial<CalendarEvent> = {
      ...formData,
      title: formData.title.trim(),
      startDateTime: startUtc,
      endDateTime: formData.isAllDay
        ? startUtc
        : localInputToUtcIso(formData.endDateTime) || startUtc,
      visibilityScope: [selectedVisibility],
      reminders: formData.reminders ?? [],
      recurrenceRule: formData.isRecurring ? formData.recurrenceRule || 'FREQ=WEEKLY' : undefined,
    };

    try {
      const saved = isEditing && eventId
        ? await CalendarRepository.updateEvent(user.familyId, eventId, normalizedPayload)
        : await CalendarRepository.createEvent(user.familyId, normalizedPayload);

      // Land on the saved event so its date, time and reminders can be checked at once, even when it falls in a
      // later month than the calendar shows (FF-131 improvement 6). Replace keeps Back from reopening the form.
      if (isEditing) {
        navigate(-1); // back to the event detail, which reloads with the change
      } else {
        navigate(saved?.id ? `/calendar/event/${saved.id}` : '/calendar', { replace: true });
      }
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      const reason = response?.errors?.map((item) => item.message).filter(Boolean).join(' ') || response?.message;
      setSubmitError(reason
        ? `The event could not be saved: ${reason}`
        : 'The event could not be saved. Please review the schedule and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <FFPageHeader
        title={isEditing ? 'Edit Event' : 'Create Event'}
        subtitle="Plan the details clearly"
        showBack
      />

      <main className="page-enter flex w-full flex-col gap-3">

        {submitError ? (
          <FFCard variant="warm" className="p-4 shadow-card">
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
          <FFErrorState message={bootstrapState.error} onRetry={() => reloadBootstrap()} />
        ) : null}

        {bootstrapState.status === 'ready' && eventTypes.length === 0 ? (
          <FFEmptyState
            title="Event types are unavailable"
            message="The calendar setup needs event types before a new plan can be saved."
            actionLabel="Try again"
            onAction={() => reloadBootstrap()}
            icon={<CalendarIcon className="h-8 w-8" />}
          />
        ) : null}

        {bootstrapState.status === 'ready' && eventTypes.length > 0 && !readyToEdit ? (
          <FFEmptyState
            title="Event not found"
            message="This calendar item is no longer available to edit."
            actionLabel="Back to calendar"
            onAction={() => navigate('/calendar')}
            icon={<CalendarIcon className="h-8 w-8" />}
          />
        ) : null}

        {bootstrapState.status === 'ready' && eventTypes.length > 0 && readyToEdit ? (
          <FFStepForm
            ariaLabel={isEditing ? 'Edit event' : 'Create event'}
            submitLabel={isEditing ? 'Save event' : 'Create event'}
            isSubmitting={isSubmitting}
            error={submitError}
            onCancel={() => { if (isEditing) navigate(-1); else navigate('/calendar'); }}
            onSubmit={() => void handleSubmit()}
            steps={[
              {
                title: 'What and when',
                validate: () => {
                  if (!formData.title?.trim()) return 'Add a short title so everyone can recognize this plan quickly.';
                  if (!formData.startDateTime) return 'Choose a start time for this event.';
                  if (!formData.isAllDay && formData.endDateTime && formData.endDateTime < formData.startDateTime) return 'The end must be after the start.';
                  return null;
                },
                content: (
                  <>
                    <label className={labelClass}>
                      Title
                      <input
                        type="text"
                        required
                        value={formData.title ?? ''}
                        onChange={(event) => updateFormField('title', event.target.value)}
                        className={stackedFieldClass}
                        placeholder="School annual day"
                      />
                    </label>

                    <FFFormSection title="Type">
                      <FFPillGrid>
                        {eventTypes.map((type) => (
                          <FFPill key={type.id} selected={formData.type === type.value} onClick={() => updateFormField('type', type.value)}>
                            {type.label}
                          </FFPill>
                        ))}
                      </FFPillGrid>
                    </FFFormSection>

                    <FFSwitchField label="All-day event" hint="(date only, no end time)" checked={!!formData.isAllDay}
                      onChange={(checked) => updateFormField('isAllDay', checked)} ariaLabel="All-day event" />

                    <label className={labelClass}>
                      Start
                      <input
                        type="datetime-local"
                        required
                        value={formData.startDateTime ?? ''}
                        onChange={(event) => updateFormField('startDateTime', event.target.value)}
                        className={stackedFieldClass}
                      />
                    </label>

                    {!formData.isAllDay ? (
                      <label className={labelClass}>
                        End
                        <input
                          type="datetime-local"
                          required
                          value={formData.endDateTime ?? ''}
                          onChange={(event) => updateFormField('endDateTime', event.target.value)}
                          className={stackedFieldClass}
                        />
                      </label>
                    ) : null}
                  </>
                ),
              },
              {
                title: 'Who and reminders',
                content: (
                  <>
                    <FFSwitchField label="Repeats" hint="(on a pattern)" checked={!!formData.isRecurring}
                      onChange={(checked) => updateFormField('isRecurring', checked)} ariaLabel="Recurring plan" />

                    {formData.isRecurring ? (
                      <label className={labelClass}>
                        How often
                        <select
                          value={formData.recurrenceRule || 'FREQ=WEEKLY'}
                          onChange={(event) => updateFormField('recurrenceRule', event.target.value)}
                          className={stackedFieldClass}
                        >
                          {recurrenceOptions(formData.recurrenceRule).map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      </label>
                    ) : null}

                    <FFFormSection title="Visible to" hint="(one audience per event)">
                      <FFPillGrid columns={2}>
                        {visibilityOptions.map(({ code, label }) => (
                          <FFPill key={code} tone="accent" selected={selectedVisibility === code} onClick={() => updateFormField('visibilityScope', [code])}>
                            {label}
                          </FFPill>
                        ))}
                      </FFPillGrid>
                    </FFFormSection>

                    <FFFormSection title="Reminders" hint={`(${formData.reminders?.length ?? 0} of 5)`}>
                      <FFPillGrid>
                        {reminderOptions.map(({ value, label }) => (
                          <FFPill key={value} selected={formData.reminders?.includes(value) ?? false} onClick={() => handleReminderToggle(value)}>
                            {label}
                          </FFPill>
                        ))}
                      </FFPillGrid>
                    </FFFormSection>

                    <label className={labelClass}>
                      Location
                      <input
                        type="text"
                        value={formData.location ?? ''}
                        onChange={(event) => updateFormField('location', event.target.value)}
                        className={stackedFieldClass}
                        placeholder="School auditorium"
                      />
                    </label>

                    <label className={labelClass}>
                      Notes
                      <textarea
                        rows={2}
                        value={formData.description ?? ''}
                        onChange={(event) => updateFormField('description', event.target.value)}
                        className={stackedFieldClass}
                        placeholder="Details everyone should know"
                      />
                    </label>
                  </>
                ),
              },
            ]}
          />
        ) : null}
      </main>
    </div>
  );
};

export default CreateEventScreen;
