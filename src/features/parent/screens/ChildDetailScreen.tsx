import React, { useCallback, useEffect, useReducer, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFProgressList from '../../../shared/components/FFProgressList';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import {
  ChildDetail,
  ChildLookupOption,
  ChildRepository,
  TaskCompletion,
} from '../repositories/ChildRepository';
import type { Feedback } from '../../teacher/repositories/FeedbackRepository';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE, plural } from '../../../core/utils/format';

type TabKey = 'tasks' | 'feedback';

interface ChildDetailPayload {
  child: ChildDetail;
  tasks: TaskCompletion[];
  feedback: Feedback[];
  taskTypes: ChildLookupOption[];
  taskStatuses: ChildLookupOption[];
}

type ChildDetailState =
  | { status: 'loading'; data: ChildDetailPayload | null; error: string | null }
  | { status: 'ready'; data: ChildDetailPayload; error: string | null }
  | { status: 'error'; data: ChildDetailPayload | null; error: string };

type ChildDetailAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: ChildDetailPayload }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'TASK_UPDATED'; payload: TaskCompletion[] }
  | { type: 'FEEDBACK_UPDATED'; payload: Feedback[] };

const initialState: ChildDetailState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: ChildDetailState, action: ChildDetailAction): ChildDetailState {
  switch (action.type) {
    case 'LOAD_START':
      return { status: 'loading', data: state.data, error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', data: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', data: state.data, error: action.error };
    case 'TASK_UPDATED':
      return state.data
        ? { ...state, data: { ...state.data, tasks: action.payload } }
        : state;
    case 'FEEDBACK_UPDATED':
      return state.data
        ? { ...state, data: { ...state.data, feedback: action.payload } }
        : state;
    default:
      return state;
  }
}

const statusTone: Record<TaskCompletion['status'], string> = {
  done: 'bg-success/10 text-success-text',
  pending: 'bg-tint-text/15 text-label',
  missed: 'bg-alert/10 text-alert-text',
  flagged: 'bg-alert/10 text-alert-text',
};

const taskStatusLabel: Record<TaskCompletion['status'], string> = {
  done: 'Approved',
  pending: 'To review',
  missed: 'Missed',
  flagged: 'Flagged',
};

const ChildDetailScreen: React.FC = () => {
  const { childId } = useParams<{ childId: string }>();
  const { user } = useAuth();
  const canReviewTasks = user?.role === UserRole.PARENT || user?.role === UserRole.FAMILY_ADMIN;
  const [state, dispatch] = useReducer(reducer, initialState);
  const [activeTab, setActiveTab] = useState<TabKey>('tasks');
  const [selectedTaskType, setSelectedTaskType] = useState<string>('All');
  const [selectedTaskStatus, setSelectedTaskStatus] = useState<string>('All');

  const familyId = user?.familyId;
  const loadScreen = useCallback(async () => {
    if (!familyId || !childId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Child details are not available.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const [child, tasks, feedback, taskTypes, taskStatuses] = await Promise.all([
        ChildRepository.getChildDetail(familyId, childId),
        ChildRepository.getTaskCompletions(familyId, childId),
        ChildRepository.getFeedback(familyId, childId),
        ChildRepository.getTaskTypes(),
        ChildRepository.getTaskStatuses(),
      ]);

      dispatch({
        type: 'LOAD_SUCCESS',
        payload: { child, tasks, feedback, taskTypes, taskStatuses },
      });
    } catch (error) {
      logger.error('Failed to load child detail screen', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load this child profile right now.' });
    }
  }, [familyId, childId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadScreen);

  useEffect(() => {
    void loadScreen();
  }, [loadScreen]);

  const payload = state.data;

  const filteredTasks = (payload?.tasks ?? []).filter((task) => {
    const matchesType =
      selectedTaskType === 'All' ||
      task.category.toLowerCase() ===
        (payload?.taskTypes.find((item) => item.id === selectedTaskType)?.label ?? '').toLowerCase();

    // TaskStatus lookup codes (FF-165: PENDING, INPROGRESS, SUBMITTEDFORREVIEW, APPROVED, FLAGGED, MISSED) mapped onto
    // the task row's status words; the raw comparison only ever matched "pending".
    const statusCode = (payload?.taskStatuses.find((item) => item.id === selectedTaskStatus)?.code ?? '').toUpperCase();
    const codeToRowStatus: Record<string, string> = {
      PENDING: 'pending', INPROGRESS: 'pending', SUBMITTEDFORREVIEW: 'pending', APPROVED: 'done', FLAGGED: 'flagged', MISSED: 'missed',
    };
    const matchesStatus = selectedTaskStatus === 'All' || task.status === (codeToRowStatus[statusCode] ?? statusCode.toLowerCase());

    return matchesType && matchesStatus;
  });

  const handleTaskReview = async (task: TaskCompletion, status: 'done' | 'flagged') => {
    if (!user?.familyId || !canReviewTasks) {
      return;
    }

    try {
      await ChildRepository.reviewTask(user.familyId, task.id, status);
      const nextTasks = (payload?.tasks ?? []).map((item) =>
        item.id === task.id ? { ...item, status } : item,
      );
      dispatch({ type: 'TASK_UPDATED', payload: nextTasks });
    } catch (error) {
      logger.error('Failed to review child task', error);
    }
  };

  const handleAcknowledgeFeedback = async (feedbackItem: Feedback) => {
    try {
      await ChildRepository.acknowledgeFeedback(feedbackItem.id, 'Acknowledged by parent');
      const nextFeedback = (payload?.feedback ?? []).map((item) =>
        item.id === feedbackItem.id ? { ...item, isRead: true } : item,
      );
      dispatch({ type: 'FEEDBACK_UPDATED', payload: nextFeedback });
    } catch (error) {
      logger.error('Failed to acknowledge child feedback', error);
    }
  };

  return (
    <div>
      <FFPageHeader
        title={payload?.child.name ?? 'Child details'}
        subtitle="Parent progress view"
        showBack
      />

      <main className="flex w-full flex-col gap-3">
        {state.status === 'loading' && !payload ? (
          <div className="space-y-4">
            <FFCard className="shadow-card p-4">
              <div className="flex items-center gap-3">
                <FFShimmer width={72} height={72} borderRadius="9999px" />
                <div className="flex-1 space-y-3">
                  <FFShimmer width="40%" height={20} />
                  <FFShimmer width="65%" height={14} />
                </div>
              </div>
            </FFCard>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <FFCard key={index} className="shadow-card p-4">
                  <FFShimmer height={18} width="55%" />
                  <FFShimmer className="mt-4" height={34} width="35%" />
                </FFCard>
              ))}
            </div>
          </div>
        ) : null}

        {state.status === 'error' && !payload ? (
          <FFErrorState message={state.error} onRetry={() => void loadScreen()} />
        ) : null}

        {payload ? (
          <>
            {state.status === 'error' ? (
              <FFCard className="shadow-card border-alert/20 bg-alert/5 p-4">
                <p className="font-body text-sm text-alert-text">{state.error}</p>
              </FFCard>
            ) : null}

            {/* FF-176 F8/D1/D2/D10: one header, one pillar list, Tasks / Feedback as a switch, rows instead of cards. */}
            <FFCard className="flex items-center gap-3 p-3">
              <FFAvatar name={payload.child.name} size="md" />
              <div className="min-w-0">
                <h1 className="break-words font-display text-base font-bold text-label">{payload.child.name}</h1>
                <p className="font-body text-xs text-label-2">
                  Today's score {payload.child.todayScore} · {plural(payload.child.streak, 'day')} streak
                </p>
              </div>
            </FFCard>

            <FFProgressList items={payload.child.radarData.map((item) => ({ label: item.subject, value: item.score, max: item.fullMark }))} />

            <div role="group" aria-label="Show" className="grid grid-cols-2 gap-1 rounded-ff bg-surface p-1 shadow-card">
              {([['tasks', `Tasks (${payload.tasks.length})`], ['feedback', `Feedback (${payload.feedback.length})`]] as const).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={activeTab === tab}
                  onClick={() => setActiveTab(tab)}
                  className={`min-h-11 rounded-ff-sm font-body text-sm font-semibold transition-colors ${activeTab === tab ? 'bg-tint text-white' : 'text-label-2 hover:bg-tint-text/5'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'tasks' ? (
              <section className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Category"
                    value={selectedTaskType}
                    onChange={(event) => setSelectedTaskType(event.target.value)}
                    className="min-h-11 rounded-ff border border-separator bg-surface px-3 font-body text-sm text-label"
                  >
                    <option value="All">All categories</option>
                    {payload.taskTypes.map((item) => (
                      <option key={item.id} value={item.id}>{item.label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Status"
                    value={selectedTaskStatus}
                    onChange={(event) => setSelectedTaskStatus(event.target.value)}
                    className="min-h-11 rounded-ff border border-separator bg-surface px-3 font-body text-sm text-label"
                  >
                    <option value="All">All statuses</option>
                    {payload.taskStatuses.map((item) => (
                      <option key={item.id} value={item.id}>{item.label}</option>
                    ))}
                  </select>
                </div>

                {filteredTasks.length === 0 ? (
                  <FFEmptyState
                    title="No tasks match this filter"
                    message="Try another category or status to review your child's latest routine activity."
                  />
                ) : (
                  <FFListCard>
                    {filteredTasks.map((task) => (
                      <div key={task.id}>
                        <FFListRow
                          title={task.title}
                          subtitle={`${task.category} · ${task.time}`}
                          badge={<span className={`rounded-full px-3 py-1 font-body text-xs font-semibold ${statusTone[task.status]}`}>{taskStatusLabel[task.status]}</span>}
                        />
                        {task.photoUrl ? (
                          <a href={task.photoUrl} target="_blank" rel="noreferrer" className="block px-3 pb-2 text-sm text-label underline underline-offset-4">
                            View proof photo
                          </a>
                        ) : null}
                        {/* Only a task still waiting for review can be approved or flagged (FF-176 B7). */}
                        {canReviewTasks && task.status === 'pending' ? (
                          <div className="grid grid-cols-2 gap-2 px-3 pb-3">
                            <FFButton size="sm" variant="outline" onClick={() => void handleTaskReview(task, 'flagged')}>Flag</FFButton>
                            <FFButton size="sm" onClick={() => void handleTaskReview(task, 'done')}>Approve</FFButton>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </FFListCard>
                )}
              </section>
            ) : (
              <section className="space-y-2">
                {payload.feedback.length === 0 ? (
                  <FFEmptyState
                    title="No feedback yet"
                    message="Teacher messages and classroom observations will appear here."
                  />
                ) : (
                  <FFListCard>
                    {payload.feedback.map((item) => (
                      <div key={item.id}>
                        <FFListRow
                          title={item.teacherName}
                          subtitle={`${item.message} · ${new Date(item.date).toLocaleDateString(APP_LOCALE)}`}
                          badge={!item.isRead ? <span className="rounded-full bg-tint-text/15 px-3 py-1 font-body text-xs font-semibold text-label">New</span> : <CheckCircle2 size={16} className="text-success-text" aria-label="Acknowledged" />}
                        />
                        {!item.isRead ? (
                          <div className="px-3 pb-3">
                            <FFButton size="sm" className="w-full" onClick={() => void handleAcknowledgeFeedback(item)}>Acknowledge</FFButton>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </FFListCard>
                )}
              </section>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
};

export default ChildDetailScreen;
