import React, { useEffect, useMemo, useReducer, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import { CalendarEvent, CalendarRepository } from '../repositories/CalendarRepository';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFCardSkeleton } from '../../../shared/components/FFShimmer';
import { APP_LOCALE, toLocalIsoDate } from '../../../core/utils/format';
import { eventDateKey, expandOccurrences } from '../recurrence';

type CalendarState =
  | { status: 'loading'; events: CalendarEvent[]; error: null }
  | { status: 'ready'; events: CalendarEvent[]; error: null }
  | { status: 'error'; events: CalendarEvent[]; error: string };

type CalendarAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: CalendarEvent[] }
  | { type: 'LOAD_ERROR'; error: string };

const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const calendarReducer = (state: CalendarState, action: CalendarAction): CalendarState => {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, status: 'loading', error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', events: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', events: state.events, error: action.error };
    default:
      return state;
  }
};

const formatMonthLabel = (date: Date) =>
  date.toLocaleDateString(APP_LOCALE, { month: 'long', year: 'numeric' });

const formatEventTypeLabel = (value: CalendarEvent['type']) =>
  value
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .replace('Doctor Appointment', 'Doctor visit')
    .replace('Family Travel', 'Family plan');

const formatEventDate = (value: string, isAllDay: boolean) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  if (isAllDay) {
    return parsed.toLocaleDateString(APP_LOCALE, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  return parsed.toLocaleString(APP_LOCALE, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const eventBadgeClasses = (type: CalendarEvent['type']) => {
  switch (type) {
    case 'DoctorAppointment':
      return 'bg-alert/10 text-alert-text border border-alert/20';
    case 'Birthday':
      return 'bg-tint-text/10 text-tint-text border border-accent/20';
    case 'Medicine':
      return 'bg-success/10 text-success-text border border-success/20';
    default:
      return 'bg-tint-text/10 text-label border border-tint-text/20';
  }
};

const FamilyCalendarScreen: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(calendarReducer, {
    status: 'loading',
    events: [],
    error: null,
  });
  const [reloadToken, refreshEvents] = useReducer((value: number) => value + 1, 0);
  // FF-126: events reload when the user returns to the app; no Refresh button.
  useRefreshOnResume(refreshEvents);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<string>(toLocalIsoDate());
  const [viewMode, setViewMode] = useState<'month' | 'list'>(
    user?.role === UserRole.ELDER ? 'list' : 'month',
  );

  useEffect(() => {
    const loadEvents = async () => {
      if (!user?.familyId) {
        dispatch({
          type: 'LOAD_ERROR',
          error: 'Calendar details will appear after a family account is selected.',
        });
        return;
      }

      dispatch({ type: 'LOAD_START' });

      try {
        const events = await CalendarRepository.getEvents(user.familyId, '', '');
        let visibleEvents = events;

        if (user.role === UserRole.CHILD) {
          visibleEvents = events.filter(
            (event) =>
              event.visibilityScope.includes('Child') || event.visibilityScope.includes('Family'),
          );
        } else if (user.role === UserRole.ELDER) {
          visibleEvents = events.filter(
            (event) =>
              event.visibilityScope.includes('Elder') ||
              event.visibilityScope.includes('Family') ||
              event.type === 'Birthday',
          );
        }

        dispatch({ type: 'LOAD_SUCCESS', payload: visibleEvents });
      } catch {
        dispatch({
          type: 'LOAD_ERROR',
          error: 'The family calendar could not be refreshed right now. Please try again.',
        });
      }
    };

    void loadEvents();
  }, [reloadToken, user?.familyId, user?.role]);

  const canCreateEvent =
    user?.role === UserRole.PARENT ||
    user?.role === UserRole.TEACHER ||
    user?.role === UserRole.FAMILY_ADMIN;

  // FF-176 B1/B2: a repeating event appears on every day it happens, and every event sits on its own local day
  // (an all-day event saved at local midnight used to land on the day before, and its dot was missing).
  const occurrences = useMemo(() => {
    const rangeStart = new Date(Math.min(
      new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getTime(),
      Date.now() - 31 * 86_400_000,
    ));
    const rangeEnd = new Date(Math.max(
      new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59).getTime(),
      Date.now() + 120 * 86_400_000,
    ));
    return state.events.flatMap((event) => expandOccurrences(event, rangeStart, rangeEnd));
  }, [currentDate, state.events]);

  const monthEvents = useMemo(() => {
    const monthKey = toLocalIsoDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)).slice(0, 7);
    return occurrences
      .filter((event) => eventDateKey(event).startsWith(monthKey))
      .sort((left, right) => left.startDateTime.localeCompare(right.startDateTime));
  }, [currentDate, occurrences]);

  const groupedEvents = useMemo(() => {
    const groups = new Map<string, CalendarEvent[]>();

    monthEvents.forEach((event) => {
      const dateKey = eventDateKey(event);
      const existing = groups.get(dateKey) ?? [];
      existing.push(event);
      groups.set(dateKey, existing);
    });

    return Array.from(groups.entries()).sort(([left], [right]) => left.localeCompare(right));
  }, [monthEvents]);

  const upcomingEvents = useMemo(() => {
    const today = toLocalIsoDate();
    // One row per event (its next date): a weekly event used to fill the whole list with itself.
    const seen = new Set<string>();
    return occurrences
      .filter((event) => eventDateKey(event) >= today)
      .sort((left, right) => left.startDateTime.localeCompare(right.startDateTime))
      .filter((event) => (seen.has(event.id) ? false : (seen.add(event.id), true)))
      .slice(0, 3);
  }, [occurrences]);

  // UX-21 (MOBILE_ISSUE_CATALOG): a compact month — 40 px day buttons with event dots — and the chosen day's plans
  // listed below it. Each day used to be a 112 px card holding event buttons, so one month filled several screens.
  const monthGrid = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = toLocalIsoDate();
    const cells: React.ReactNode[] = [];

    for (let index = 0; index < firstDay; index += 1) {
      cells.push(<div key={`empty-${index}`} aria-hidden="true" />);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = toLocalIsoDate(new Date(year, month, day));
      const count = monthEvents.filter((event) => eventDateKey(event) === dateKey).length;
      const isToday = dateKey === todayKey;
      const isSelected = dateKey === selectedDay;

      cells.push(
        <button
          key={dateKey}
          type="button"
          aria-pressed={isSelected}
          aria-label={`${new Date(year, month, day).toLocaleDateString(APP_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}${count ? `, ${count} plan${count > 1 ? 's' : ''}` : ''}`}
          onClick={() => setSelectedDay(dateKey)}
          className={`flex h-11 flex-col items-center justify-center rounded-xl font-numbers text-sm font-semibold transition-colors ${
            isSelected ? 'bg-tint text-white' : isToday ? 'bg-tint-text/15 text-label' : 'text-label hover:bg-tint-text/5'
          }`}
        >
          {day}
          <span aria-hidden="true" className={`mt-0.5 size-1.5 rounded-full ${count ? (isSelected ? 'bg-surface' : 'bg-accent') : 'bg-transparent'}`} />
        </button>,
      );
    }

    return cells;
  }, [currentDate, monthEvents, selectedDay]);

  // Keep the chosen day inside the month on show: today in the current month, otherwise the 1st.
  useEffect(() => {
    const monthKey = toLocalIsoDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)).slice(0, 7);
    setSelectedDay((previous) => {
      if (previous.startsWith(monthKey)) return previous;
      const today = toLocalIsoDate();
      return today.startsWith(monthKey) ? today : `${monthKey}-01`;
    });
  }, [currentDate]);

  const selectedDayEvents = useMemo(
    () => monthEvents.filter((event) => eventDateKey(event) === selectedDay),
    [monthEvents, selectedDay],
  );

  return (
    <div className="pb-20">
      <FFPageHeader
        title="Family Calendar"
        subtitle="Shared plans and reminders"
        showBack={false}
      />

      <main className="page-enter flex w-full flex-col gap-3">
        {/* FF-126: a compact view switch instead of a navy intro card. */}
        <div className="grid grid-cols-2 gap-1 rounded-ff bg-surface p-1 shadow-card" role="group" aria-label="Calendar view">
          {(['month', 'list'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className={`min-h-11 rounded-ff-sm font-body text-sm font-semibold transition-colors ${viewMode === mode ? 'bg-tint text-white' : 'text-label-2 hover:bg-tint-text/5'}`}
            >
              {mode === 'month' ? 'Month' : 'List'}
            </button>
          ))}
        </div>

        {state.status === 'loading' && state.events.length === 0 ? (
          <div className="space-y-3">
            <FFCardSkeleton />
            <FFCardSkeleton />
            <FFCardSkeleton />
          </div>
        ) : null}

        {state.status === 'error' && state.events.length === 0 ? (
          <FFErrorState message={state.error} onRetry={() => refreshEvents()} />
        ) : null}

        {state.status === 'ready' && state.events.length === 0 ? (
          <FFEmptyState
            title="No events yet"
            message="Family plans, reminders, and celebrations will appear here once the first event is added."
            actionLabel={canCreateEvent ? 'Create event' : undefined}
            onAction={canCreateEvent ? () => navigate('/calendar/create') : undefined}
            icon={<CalendarIcon className="h-8 w-8" />}
          />
        ) : null}

        {state.events.length > 0 ? (
          <>
            <section className="space-y-3">
              <FFCard className="space-y-3 p-3 shadow-card">
                {/* Month name with chevrons beside it (FF-176 D8), instead of a label plus two big buttons. */}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}
                    className="flex size-11 items-center justify-center rounded-xl text-label hover:bg-tint-text/5"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <p className="text-base font-display font-semibold text-label">{formatMonthLabel(currentDate)}</p>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}
                    className="flex size-11 items-center justify-center rounded-xl text-label hover:bg-tint-text/5"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>

                {viewMode === 'month' ? (
                  <>
                    <div className="grid grid-cols-7 gap-1">
                      {weekdayLabels.map((day) => (
                        <p
                          key={day}
                          className="text-center text-xs font-body font-semibold tracking-wider text-label-2"
                        >
                          {day}
                        </p>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1">{monthGrid}</div>
                    <div className="space-y-2 border-t border-separator pt-3">
                      <p className="px-1 font-body text-[13px] font-semibold uppercase tracking-wide text-label-2">
                        {new Date(`${selectedDay}T00:00:00`).toLocaleDateString(APP_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}
                      </p>
                      {selectedDayEvents.length === 0 ? (
                        <p className="px-1 font-body text-sm text-label-2">No plans for this day.</p>
                      ) : (
                        selectedDayEvents.map((event) => (
                          <button
                            key={event.id}
                            type="button"
                            onClick={() => navigate(`/calendar/event/${event.id}`)}
                            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-tint-text/10 bg-tint-text/5 px-3 py-2 text-left"
                          >
                            <span className="min-w-0">
                              <span className="block break-words font-body text-sm font-semibold text-label">{event.title}</span>
                              <span className="block font-body text-xs text-label-2">{formatEventDate(event.startDateTime, event.isAllDay)}</span>
                            </span>
                            <ChevronRight className="h-4 w-4 flex-shrink-0 text-label-2" />
                          </button>
                        ))
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    {groupedEvents.map(([date, events]) => (
                      <div key={date} className="space-y-1">
                        <p className="px-1 font-body text-xs font-semibold uppercase tracking-wide text-label-2">
                          {new Date(`${date}T00:00:00`).toLocaleDateString(APP_LOCALE, { weekday: 'long', month: 'long', day: 'numeric' })}
                        </p>
                        <FFListCard>
                          {events.map((event) => (
                            <FFListRow
                              key={event.id}
                              title={event.title}
                              subtitle={formatEventDate(event.startDateTime, event.isAllDay)}
                              badge={<span className={`rounded-full px-2 py-0.5 text-xs font-body font-bold ${eventBadgeClasses(event.type)}`}>{formatEventTypeLabel(event.type)}</span>}
                              onClick={() => navigate(`/calendar/event/${event.id}`)}
                            />
                          ))}
                        </FFListCard>
                      </div>
                    ))}
                  </div>
                )}
              </FFCard>
            </section>

            {viewMode === 'month' ? (
            <section className="space-y-1">
              <p className="px-1 font-body text-xs font-semibold uppercase tracking-wide text-label-2">Coming up</p>
              <FFListCard>
                {upcomingEvents.map((event) => (
                  <FFListRow
                    key={event.id}
                    title={event.title}
                    subtitle={formatEventDate(event.startDateTime, event.isAllDay)}
                    badge={<span className={`rounded-full px-2 py-0.5 text-xs font-body font-bold ${eventBadgeClasses(event.type)}`}>{formatEventTypeLabel(event.type)}</span>}
                    onClick={() => navigate(`/calendar/event/${event.id}`)}
                  />
                ))}
              </FFListCard>
              <p className="px-1 pt-1 font-body text-xs text-label-2">
                Children and elders only see events shared with them; parents and family admins see the full calendar.
              </p>
            </section>
            ) : null}
          </>
        ) : null}
      </main>

      {canCreateEvent ? <FFFab label="Create event" onClick={() => navigate('/calendar/create')} /> : null}
    </div>
  );
};

export default FamilyCalendarScreen;
