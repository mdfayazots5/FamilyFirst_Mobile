import React, { useCallback, useEffect, useReducer } from 'react';
import {
  CalendarDays,
  Phone,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFBadge from '../../../shared/components/FFBadge';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFGreeting from '../../../shared/components/FFGreeting';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import CallFamilyCard from '../../calls/CallFamilyCard';
import FFShimmer from '../../../shared/components/FFShimmer';
import { CalendarEvent, CalendarRepository } from '../../calendar/repositories/CalendarRepository';
import { ElderEventTypeOption, ElderRepository, GrandchildStatus } from '../repositories/ElderRepository';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE, formatEventTypeLabel } from '../../../core/utils/format';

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
  // The next three events (FF-176): the old filter chips were seven big buttons for a three-row list. The Calendar tab has the rest.
  const upcomingEvents = (screenData?.events ?? [])
    .filter((item) => new Date(item.startDateTime).getTime() >= Date.now() - 86_400_000)
    .sort((left, right) => left.startDateTime.localeCompare(right.startDateTime))
    .slice(0, 3);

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
                <p className="font-body text-sm text-alert-text">{state.error}</p>
              </FFCard>
            ) : null}

            {/* FF-176 F1: the emergency call is the most important button for an elder: first, large, red. */}
            <FFButton
              variant="alert"
              size="lg"
              className="w-full"
              icon={<Phone size={20} />}
              onClick={() => {
                window.location.href = 'tel:112';
              }}
            >
              Emergency call
            </FFButton>

            <CallFamilyCard />

            <section className="space-y-2">
              <FFSectionHeader icon={<Users />} title="Grandchildren" />
              {screenData.grandchildren.length === 0 ? (
                <FFEmptyState
                  title="No grandchildren found"
                  message="Grandchild updates will appear here when family profiles are available."
                />
              ) : (
                <FFListCard>
                  {screenData.grandchildren.map((child) => (
                    <FFListRow
                      key={child.id}
                      title={child.name}
                      subtitle={`${child.tasksCompleted} of ${child.totalTasks} tasks done · tap to say well done`}
                      badge={<FFBadge variant={child.status === 'Needs Help' ? 'accent' : child.status === 'Doing Great' ? 'success' : 'gray'}>{child.status === 'Needs Help' ? 'Could use a cheer' : child.status}</FFBadge>}
                      onClick={() => navigate(`/elder/appreciate/${child.id}`)}
                    />
                  ))}
                </FFListCard>
              )}
            </section>

            <section className="space-y-2">
              <FFSectionHeader icon={<CalendarDays />} title="Coming up" />
              {upcomingEvents.length === 0 ? (
                <FFEmptyState
                  title="Nothing planned"
                  message="Check back later for family plans."
                />
              ) : (
                <FFListCard>
                  {upcomingEvents.map((event) => (
                    <FFListRow
                      key={event.id}
                      title={event.title}
                      subtitle={`${formatEventTypeLabel(event.type)} · ${new Date(event.startDateTime).toLocaleDateString(APP_LOCALE)}`}
                      onClick={() => navigate(`/calendar/event/${event.id}`)}
                    />
                  ))}
                </FFListCard>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
};

export default ElderHomeScreen;
