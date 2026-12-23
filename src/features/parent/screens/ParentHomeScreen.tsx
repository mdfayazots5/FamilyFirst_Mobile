import React, { useCallback, useEffect, useReducer } from 'react';
import { CalendarDays, ChevronRight, ClipboardCheck, Flame, ShieldAlert, Star, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import FFCard from '../../../shared/components/FFCard';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFLinkList from '../../../shared/components/FFLinkList';
import FFGreeting from '../../../shared/components/FFGreeting';
import { FFStatRow, FFStatTile } from '../../../shared/components/FFStatTile';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { DashboardData, DashboardRepository } from '../repositories/DashboardRepository';
import { FeedbackRepository } from '../../teacher/repositories/FeedbackRepository';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { formatEventTypeLabel } from '../../../core/utils/format';

type ParentHomeState =
  | { status: 'loading'; data: DashboardData | null; error: string | null }
  | { status: 'ready'; data: DashboardData; error: string | null }
  | { status: 'error'; data: DashboardData | null; error: string };

type ParentHomeAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: DashboardData }
  | { type: 'LOAD_ERROR'; error: string };

const initialState: ParentHomeState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: ParentHomeState, action: ParentHomeAction): ParentHomeState {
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

const ParentHomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);
  const canReviewTasks = user?.role === UserRole.PARENT || user?.role === UserRole.FAMILY_ADMIN;

  const familyId = user?.familyId;
  const role = user?.role;
  const loadDashboard = useCallback(async () => {
    if (!familyId || !role) {
      dispatch({ type: 'LOAD_ERROR', error: 'Family details are not available for this account.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const data = await DashboardRepository.getDashboard(familyId, role);
      dispatch({ type: 'LOAD_SUCCESS', payload: data });
    } catch (error) {
      logger.error('Failed to load parent dashboard', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load the parent dashboard right now.' });
    }
  }, [familyId, role]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadDashboard);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const dashboard = state.data;
  const feedbackInbox = useApiResource(
    user?.familyId ? () => FeedbackRepository.getFeedbackInbox(user.familyId as string) : null,
    [user?.familyId],
    'Teacher feedback could not be loaded.',
  );
  const waitingFeedback = (feedbackInbox.data ?? []).filter((item) => !item.acknowledgedAt).length;
  const feedbackHint = feedbackInbox.data
    ? (waitingFeedback > 0 ? `${waitingFeedback} waiting for your reply` : 'Nothing waiting for your reply')
    : 'Messages and summaries from teachers';

  return (
    <div>
      <FFPageHeader
        variant="home"
        roleLabel={canReviewTasks ? 'Parent' : 'Family Admin'}
      />

      <main className="flex w-full flex-col gap-3">
        {/* FF-173: Feedback is no longer a tab; this card replaces it (with the unread count). */}
        <FFLinkList
          items={[{
            label: 'Teacher feedback',
            description: feedbackHint,
            icon: <Star />,
            onClick: () => navigate('/parent/feedback'),
          }]}
        />

        <FFGreeting
          name={user?.name}
          hint={dashboard && canReviewTasks && dashboard.pendingCount > 0
            ? `${dashboard.pendingCount} approval${dashboard.pendingCount === 1 ? '' : 's'} waiting for you`
            : undefined}
        />

        {state.status === 'loading' && !dashboard ? (
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <FFShimmer key={index} height={68} borderRadius="1rem" />
            ))}
          </div>
        ) : null}

        {state.status === 'error' && !dashboard ? (
          <FFErrorState message={state.error} onRetry={() => void loadDashboard()} />
        ) : null}

        {dashboard ? (
          <>
            {state.status === 'error' ? (
              <FFCard className="shadow-card border-alert/20 bg-alert/5 p-4">
                <p className="font-body text-sm text-alert-text">{state.error}</p>
              </FFCard>
            ) : null}

            {/* FF-126: one compact row of numbers instead of one ~430 px card per number. */}
            <FFStatRow>
              <FFStatTile icon={<Star />} value={dashboard.familyScore} label="Family score" />
              {canReviewTasks ? (
                <FFStatTile
                  icon={<ClipboardCheck />}
                  value={dashboard.pendingCount}
                  label="To approve"
                  tone={dashboard.pendingCount > 0 ? 'accent' : 'default'}
                  onClick={() => navigate('/parent/verification')}
                />
              ) : null}
              <FFStatTile icon={<Flame />} value={dashboard.streak} label={dashboard.streak === 1 ? 'Day streak' : 'Days streak'} />
            </FFStatRow>

            <section className="space-y-4">
              <FFSectionHeader icon={<Users />} title="Children" />
              <div className="grid gap-3 md:grid-cols-2">
                {dashboard.children.length === 0 ? (
                  <FFCard className="shadow-card p-4">
                    <p className="font-body text-sm text-label-2">No children added to this family yet.</p>
                  </FFCard>
                ) : null}
                {dashboard.children.map((child) => {
                  const progress = child.totalTasks > 0
                    ? Math.round((child.tasksCompleted / child.totalTasks) * 100)
                    : 0;

                  return (
                    <FFCard
                      key={child.id}
                      hoverable
                      onClick={() => navigate(`/parent/children/${child.id}`)}
                      className="shadow-card p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words font-display text-base font-semibold text-label">{child.name}</p>
                          <p className="mt-1 font-body text-sm text-label-2">
                            {child.tasksCompleted} of {child.totalTasks} tasks completed
                          </p>
                        </div>
                        <span className="font-body text-xs text-label-2">{child.lastActive}</span>
                      </div>
                      <div className="mt-3 h-2 rounded-full bg-fill">
                        <div
                          className="h-2 rounded-full bg-accent"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="mt-3 flex items-center justify-between font-body text-sm text-label-2">
                        <span>{progress}% complete</span>
                        <span className="inline-flex items-center gap-1 text-label">
                          Open details
                          <ChevronRight size={16} />
                        </span>
                      </div>
                    </FFCard>
                  );
                })}
              </div>
            </section>

            <section className="grid gap-3 lg:grid-cols-2">
              <div className="space-y-4">
                <FFSectionHeader icon={<ShieldAlert />} title="Important alerts" />
                <div className="space-y-3">
                  {dashboard.alerts.length === 0 ? (
                    <FFCard className="shadow-card p-4">
                      <p className="font-body text-sm text-label-2">All caught up — no alerts right now.</p>
                    </FFCard>
                  ) : null}
                  {dashboard.alerts.map((alert) => (
                    <FFCard key={alert.id} className="shadow-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-base font-semibold text-label">
                            {alert.type === 'FEEDBACK' ? 'Teacher feedback' : alert.type.charAt(0) + alert.type.slice(1).toLowerCase().replace('_', ' ')}
                          </p>
                          <p className="mt-1 font-body text-sm text-label-2">{alert.message}</p>
                        </div>
                        <span className="rounded-full bg-tint-text/5 px-3 py-1 font-body text-xs text-label">
                          Priority {alert.priority}
                        </span>
                      </div>
                    </FFCard>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <FFSectionHeader icon={<CalendarDays />} title="Upcoming events" />
                <div className="space-y-3">
                  {dashboard.upcomingEvents.length === 0 ? (
                    <FFCard className="shadow-card p-4">
                      <p className="font-body text-sm text-label-2">No events in the next 7 days.</p>
                    </FFCard>
                  ) : null}
                  {dashboard.upcomingEvents.map((event) => (
                    <FFCard key={event.id} className="shadow-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-base font-semibold text-label">{event.title}</p>
                          <p className="mt-1 font-body text-sm text-label-2">{formatEventTypeLabel(event.type)}</p>
                        </div>
                        <span className="rounded-full bg-tint-text/15 px-3 py-1 font-body text-xs text-label">
                          {event.time}
                        </span>
                      </div>
                    </FFCard>
                  ))}
                </div>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
};

export default ParentHomeScreen;
