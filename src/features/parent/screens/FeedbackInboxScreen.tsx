import React, { useCallback, useEffect, useReducer, useState } from 'react';
import { Bell, BookOpen, MessageSquare, Star, TriangleAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import { typeLabel } from '../../teacher/screens/feedbackLabels';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { Feedback, FeedbackRepository, FeedbackType } from '../../teacher/repositories/FeedbackRepository';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE } from '../../../core/utils/format';

type InboxFilter = 'All' | 'Unread' | FeedbackType;

type InboxState =
  | { status: 'loading'; data: Feedback[] | null; error: string | null }
  | { status: 'ready'; data: Feedback[]; error: string | null }
  | { status: 'error'; data: Feedback[] | null; error: string };

type InboxAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: Feedback[] }
  | { type: 'LOAD_ERROR'; error: string };

const initialState: InboxState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: InboxState, action: InboxAction): InboxState {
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

const iconByType: Record<FeedbackType, React.ReactNode> = {
  Appreciation: <Star size={18} />,
  Complaint: <TriangleAlert size={18} />,
  Observation: <MessageSquare size={18} />,
  Homework: <BookOpen size={18} />,
  Urgent: <Bell size={18} />,
  WeeklySummary: <BookOpen size={18} />,
};

const filters: InboxFilter[] = [
  'All',
  'Unread',
  'Appreciation',
  'Observation',
  'Homework',
  'Complaint',
  'Urgent',
  'WeeklySummary',
];

const FeedbackInboxScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [filter, setFilter] = useState<InboxFilter>('All');

  const familyId = user?.familyId;
  const loadInbox = useCallback(async () => {
    if (!familyId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Family details are not available for the feedback inbox.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const data = await FeedbackRepository.getFeedbackInbox(familyId);
      dispatch({ type: 'LOAD_SUCCESS', payload: data });
    } catch (error) {
      logger.error('Failed to load feedback inbox', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load feedback right now.' });
    }
  }, [familyId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadInbox);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const inbox = state.data ?? [];
  const unreadCount = inbox.filter((item) => !item.isRead).length;
  const filteredInbox = inbox.filter((item) => {
    if (filter === 'All') return true;
    if (filter === 'Unread') return !item.isRead;
    return item.type === filter;
  });

  return (
    <div>
      <FFPageHeader
        title="Feedback inbox"
        subtitle="Teacher messages, alerts, and summaries"
        showBack
      />

      <main className="flex w-full flex-col gap-3">
        {/* FF-176: no hero card or filter header; one scrollable chip row (the raw "WeeklySummary" code is now "Weekly summary"). */}
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter messages">
          {filters.map((item) => (
            <FFButton
              key={item}
              size="sm"
              className="shrink-0 whitespace-nowrap"
              variant={filter === item ? 'primary' : 'outline'}
              onClick={() => setFilter(item)}
            >
              {item === 'Unread' ? `Unread (${unreadCount})` : item === 'All' ? 'All' : typeLabel(item)}
            </FFButton>
          ))}
        </div>

        {state.status === 'loading' && inbox.length === 0 ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <FFCard key={index} className="shadow-card p-4">
                <FFShimmer width="35%" height={18} />
                <FFShimmer className="mt-4" width="100%" height={14} />
                <FFShimmer className="mt-2" width="75%" height={14} />
              </FFCard>
            ))}
          </div>
        ) : null}

        {state.status === 'error' && inbox.length === 0 ? (
          <FFErrorState message={state.error} onRetry={() => void loadInbox()} />
        ) : null}

        {state.status === 'ready' && inbox.length === 0 ? (
          <FFEmptyState title="No feedback yet" message="Teacher feedback will appear here when it is submitted." />
        ) : null}

        {inbox.length > 0 ? (
          <section className="space-y-2">
            {state.status === 'error' ? (
              <FFCard className="shadow-card border-alert/20 bg-alert/5 p-4">
                <p className="font-body text-sm text-alert-text">{state.error}</p>
              </FFCard>
            ) : null}
            {filteredInbox.length === 0 ? (
              <FFEmptyState
                title="Nothing in this filter"
                message="Try another filter to view the feedback items that matter right now."
              />
            ) : (
              <FFListCard>
                {filteredInbox.map((item) => (
                  <FFListRow
                    key={item.id}
                    leading={<span className="rounded-ff-sm bg-tint-text/5 p-2 text-label">{iconByType[item.type]}</span>}
                    title={`${item.teacherName} → ${item.childName}`}
                    subtitle={
                      <>
                        <span className="block">{item.message}</span>
                        <span className="block text-label-2">{typeLabel(item.type)} · {new Date(item.date).toLocaleDateString(APP_LOCALE)}</span>
                      </>
                    }
                    badge={!item.isRead ? <span className="rounded-full bg-tint-text/15 px-2.5 py-0.5 font-body text-xs font-semibold text-label">New</span> : undefined}
                    onClick={() => navigate(`/parent/feedback/${item.id}`)}
                  />
                ))}
              </FFListCard>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
};

export default FeedbackInboxScreen;
