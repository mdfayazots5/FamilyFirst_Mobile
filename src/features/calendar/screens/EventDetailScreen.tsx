import React, { useEffect, useReducer, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Edit2,
  Trash2,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import { CalendarEvent, CalendarRepository } from '../repositories/CalendarRepository';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFCardSkeleton } from '../../../shared/components/FFShimmer';
import { APP_LOCALE, describeRecurrence } from '../../../core/utils/format';
import FFDetailRows from '../../../shared/components/FFDetailRows';

type DetailState =
  | { status: 'loading'; event: CalendarEvent | null; error: null }
  | { status: 'ready'; event: CalendarEvent; error: null }
  | { status: 'error'; event: CalendarEvent | null; error: string };

type DetailAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: CalendarEvent }
  | { type: 'LOAD_ERROR'; error: string };

const detailReducer = (state: DetailState, action: DetailAction): DetailState => {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, status: 'loading', error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', event: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', event: state.event, error: action.error };
    default:
      return state;
  }
};

const formatEventTypeLabel = (value: CalendarEvent['type']) =>
  value
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .replace('Doctor Appointment', 'Doctor visit')
    .replace('Family Travel', 'Family plan');

const formatReminderLabel = (value: string) =>
  value
    .replace('min', ' min')
    .replace('hr', ' hr')
    .replace('day', ' day')
    .replace('days', ' days');

const formatDateTime = (value: string, isAllDay: boolean) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  if (isAllDay) {
    return parsed.toLocaleDateString(APP_LOCALE, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  return parsed.toLocaleString(APP_LOCALE, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const EventDetailScreen: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(detailReducer, {
    status: 'loading',
    event: null,
    error: null,
  });
  const [reloadToken, reloadDetail] = useReducer((value: number) => value + 1, 0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const loadEvent = async () => {
      if (!user?.familyId || !eventId) {
        dispatch({
          type: 'LOAD_ERROR',
          error: 'Calendar details are not available until a family account is selected.',
        });
        return;
      }

      dispatch({ type: 'LOAD_START' });

      try {
        const events = await CalendarRepository.getEvents(user.familyId, '', '');
        const event = events.find((item) => item.id === eventId);

        if (!event) {
          dispatch({ type: 'LOAD_ERROR', error: 'This event could not be found.' });
          return;
        }

        dispatch({ type: 'LOAD_SUCCESS', payload: event });
      } catch {
        dispatch({
          type: 'LOAD_ERROR',
          error: 'The event details could not be loaded right now. Please try again.',
        });
      }
    };

    void loadEvent();
  }, [eventId, reloadToken, user?.familyId]);

  const handleDelete = async () => {
    if (!user?.familyId || !eventId) {
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await CalendarRepository.deleteEvent(user.familyId, eventId);
      navigate('/calendar');
    } catch {
      setDeleteError('This event could not be removed right now. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const canManage =
    user?.role === UserRole.FAMILY_ADMIN ||
    user?.role === UserRole.PARENT ||
    user?.role === UserRole.TEACHER;

  if (state.status === 'loading' && !state.event) {
    return (
      <div>
        <FFPageHeader title="Event Details" subtitle="Loading plan" showBack />
        <main className="page-enter flex w-full flex-col gap-3">
          <FFCardSkeleton />
          <FFCardSkeleton />
          <FFCardSkeleton />
        </main>
      </div>
    );
  }

  if (state.status === 'error' && !state.event) {
    return (
      <div>
        <FFPageHeader title="Event Details" subtitle="Shared family plan" showBack />
        <main className="page-enter flex w-full flex-col gap-3">
          <FFErrorState message={state.error} onRetry={() => reloadDetail()} />
        </main>
      </div>
    );
  }

  const event = state.event;

  if (!event) {
    return (
      <div>
        <FFPageHeader title="Event Details" subtitle="Shared family plan" showBack />
        <main className="page-enter flex w-full flex-col gap-3">
          <FFEmptyState
            title="Event not found"
            message="This calendar item is no longer available."
            actionLabel="Back to calendar"
            onAction={() => navigate('/calendar')}
            icon={<CalendarIcon className="h-8 w-8" />}
          />
        </main>
      </div>
    );
  }

  return (
    <div>
      <FFPageHeader
        title="Event Details"
        subtitle="Shared family plan"
        showBack
        rightAction={
          canManage ? (
            <FFButton
              variant="ghost"
              size="sm"
              icon={<Edit2 className="h-4 w-4" />}
              onClick={() => navigate(`/calendar/edit/${event.id}`)}
            >
              Edit
            </FFButton>
          ) : undefined
        }
      />

      <main className="page-enter flex w-full flex-col gap-3">
        <FFCard variant="primary" className="space-y-3 p-4">
          <div className="space-y-3">
            <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-body font-bold tracking-wider text-white">
              {formatEventTypeLabel(event.type)}
            </span>
            <h1 className="text-lg font-display font-bold text-white">{event.title}</h1>
            <p className="text-sm text-white/80">{formatDateTime(event.startDateTime, event.isAllDay)}</p>
          </div>
        </FFCard>

        {deleteError ? (
          <FFCard variant="warm" className="p-4 shadow-card">
            <p className="text-sm text-alert-text">{deleteError}</p>
          </FFCard>
        ) : null}

        {/* One flat list of details instead of boxes inside cards inside sections (FF-176 D2). */}
        <FFDetailRows rows={[
          { label: 'Starts', value: formatDateTime(event.startDateTime, event.isAllDay) },
          { label: 'Ends', value: event.isAllDay ? 'All day' : formatDateTime(event.endDateTime, false) },
          { label: 'Repeats', value: event.isRecurring ? describeRecurrence(event.recurrenceRule) || 'Repeats on a saved pattern' : '' },
          { label: 'Visible to', value: event.visibilityScope.join(', ') },
          { label: 'Reminders', value: event.reminders.length > 0 ? event.reminders.map(formatReminderLabel).join(', ') : 'None' },
          { label: 'Location', value: event.location ?? '' },
          { label: 'Notes', value: event.description ?? '' },
        ]} />

        <div className="space-y-3">
          <FFButton
            variant="outline"
            className="w-full"
            icon={<CalendarIcon className="h-4 w-4" />}
            onClick={() => navigate('/calendar')}
          >
            Back to calendar
          </FFButton>

          {canManage ? (
            <FFButton
              variant="alert"
              className="w-full"
              icon={<Trash2 className="h-4 w-4" />}
              isLoading={isDeleting}
              onClick={() => void handleDelete()}
            >
              Delete event
            </FFButton>
          ) : null}
        </div>
      </main>
    </div>
  );
};

export default EventDetailScreen;
