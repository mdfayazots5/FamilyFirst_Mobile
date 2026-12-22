import React, { useCallback, useEffect, useReducer, useState } from 'react';
import {
  CalendarDays,
  Heart,
  Phone,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFGreeting from '../../../shared/components/FFGreeting';
import { FFStatRow, FFStatTile } from '../../../shared/components/FFStatTile';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { CalendarEvent, CalendarRepository, EventType } from '../../calendar/repositories/CalendarRepository';
import { ElderEventTypeOption, ElderRepository, GrandchildStatus } from '../repositories/ElderRepository';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE, formatEventTypeLabel } from '../../../core/utils/format';

type ElderTimelineFilter = 'All' | EventType;

interface ElderHomeData {
  grandchildren: GrandchildStatus[];
  events: CalendarEvent[];
  eventTypes: ElderEventTypeOption[];
}

type ElderHomeState =
  | { status: 'loading'; data: ElderHomeData | null; error: string | null }
  | { status: 'ready'; data: ElderHomeData; error: string | null }
  | { status: 'error'; data: ElderHomeData | null; error: string };

type ElderHomeAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: ElderHomeData }
  | { type: 'LOAD_ERROR'; error: string };

const initialState: ElderHomeState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: ElderHomeState, action: ElderHomeAction): ElderHomeState {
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

const ElderHomeScreen: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [selectedEventType, setSelectedEventType] = useState<ElderTimelineFilter>('All');

  const familyId = user?.familyId;
  const loadScreen = useCallback(async () => {
    if (!familyId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Family details are not available right now.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      // Each section loads independently: one unavailable section must not blank the whole screen.
      const results = await Promise.allSettled([
        ElderRepository.getGrandchildren(familyId),
        CalendarRepository.getUpcomingEvents(familyId, 30),
        ElderRepository.getCalendarEventTypes(),
      ] as const);
      if (results.every((result) => result.status === 'rejected')) {
        throw new Error('All elder sections failed to load.');
      }
      results.forEach((result) => {
        if (result.status === 'rejected') logger.error('Elder home section failed to load', result.reason);
      });
      const [grandchildrenResult, eventsResult, eventTypesResult] = results;
      const grandchildren = grandchildrenResult.status === 'fulfilled' ? grandchildrenResult.value : [];
      const events = eventsResult.status === 'fulfilled' ? eventsResult.value : [];
      const eventTypes = eventTypesResult.status === 'fulfilled' ? eventTypesResult.value : [];

      dispatch({
        type: 'LOAD_SUCCESS',
        payload: {
          grandchildren,
          events: events.filter((item) => item.visibilityScope.includes('Elder') || item.type === 'Birthday'),
          eventTypes,
        },
      });
    } catch (error) {
      logger.error('Failed to load elder home screen', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load elder updates right now.' });
    }
  }, [familyId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadScreen);

  useEffect(() => {
    void loadScreen();
  }, [loadScreen]);

  const screenData = state.data;
  const filteredEvents = (screenData?.events ?? []).filter(
    (item) => selectedEventType === 'All' || item.type === selectedEventType,
  );

  return (
    <div>
      <FFPageHeader
        variant="home"
        roleLabel="Elder"
      />

      <main className="flex w-full flex-col gap-3">
        <FFGreeting name={user?.name} salutation="Namaste" />

        {state.status === 'loading' && !screenData ? (
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <FFShimmer key={index} height={72} borderRadius="1rem" />
            ))}
          </div>
        ) : null}

        {state.status === 'error' && !screenData ? (
          <FFErrorState message={state.error} onRetry={() => void loadScreen()} />
        ) : null}

        {screenData ? (
          <>
            {state.status === 'error' ? (
              <FFCard className="border-alert/20 bg-alert/5 p-4 shadow-card">
                <p className="font-body text-sm text-alert">{state.error}</p>
              </FFCard>
            ) : null}

            {/* FF-126: compact numbers; the emergency call stays one tap away. */}
            <FFStatRow>
              <FFStatTile icon={<Users />} value={screenData.grandchildren.length} label="Grandchildren" />
              <FFStatTile icon={<CalendarDays />} value={screenData.events.length} label="Upcoming events" onClick={() => navigate('/calendar')} />
            </FFStatRow>
            <FFButton
              variant="outline"
              className="w-full"
              icon={<Phone size={16} />}
              onClick={() => {
                window.location.href = 'tel:112';
              }}
            >
              Emergency call
            </FFButton>

            <section className="space-y-4">
              <FFSectionHeader icon={<Users />} title="Grandchildren" />
              {screenData.grandchildren.length === 0 ? (
                <FFEmptyState
                  title="No grandchildren found"
                  message="Grandchild updates will appear here when family profiles are available."
                />
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {screenData.grandchildren.map((child) => (
                    <FFCard
                      key={child.id}
                      hoverable
                      onClick={() => navigate(`/elder/appreciate/${child.id}`)}
                      className="p-4 shadow-card"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-lg font-semibold text-primary">{child.name}</p>
                          <p className="mt-2 font-body text-sm text-slate-500">
                            {child.tasksCompleted} of {child.totalTasks} tasks completed
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 font-body text-xs ${
                            child.status === 'Needs Help'
                              ? 'bg-alert/10 text-alert'
                              : child.status === 'Doing Great'
                                ? 'bg-success/10 text-success'
                                : 'bg-primary/5 text-primary'
                          }`}
                        >
                          {child.status}
                        </span>
                      </div>
                      <div className="mt-4 h-3 rounded-full bg-slate-100">
                        <div
                          className="h-3 rounded-full bg-accent"
                          style={{
                            width: `${child.totalTasks > 0 ? Math.round((child.tasksCompleted / child.totalTasks) * 100) : 0}%`,
                          }}
                        />
                      </div>
                      <FFButton className="mt-4 w-full" variant="outline" icon={<Heart size={16} />}>
                        Send appreciation
                      </FFButton>
                    </FFCard>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <FFSectionHeader icon={<CalendarDays />} title="Family timeline" />
              {screenData.eventTypes.length > 0 ? (
                <div className="flex flex-wrap gap-3">
                  <FFButton
                    variant={selectedEventType === 'All' ? 'primary' : 'outline'}
                    onClick={() => setSelectedEventType('All')}
                  >
                    All events
                  </FFButton>
                  {screenData.eventTypes.map((eventType) => (
                    <FFButton
                      key={eventType.id}
                      variant={selectedEventType === eventType.code ? 'accent' : 'outline'}
                      onClick={() => setSelectedEventType(eventType.code)}
                    >
                      {eventType.label}
                    </FFButton>
                  ))}
                </div>
              ) : null}

              {filteredEvents.length === 0 ? (
                <FFEmptyState
                  title="No events for this filter"
                  message="Try another filter or check back later for more family plans."
                />
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {filteredEvents.slice(0, 3).map((event) => (
                    <FFCard key={event.id} className="p-4 shadow-card">
                      <p className="font-display text-base font-semibold text-primary">{event.title}</p>
                      <p className="mt-2 font-body text-sm text-slate-500">{formatEventTypeLabel(event.type)}</p>
                      <p className="mt-2 font-body text-sm text-slate-500">
                        {new Date(event.startDateTime).toLocaleDateString(APP_LOCALE)}
                      </p>
                    </FFCard>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
};

export default ElderHomeScreen;
