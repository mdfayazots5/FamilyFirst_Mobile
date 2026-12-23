import React, { useCallback, useEffect, useReducer, useState } from 'react';
import { Camera, CheckCircle2, Eye, ShieldCheck, X } from 'lucide-react';
import { isAxiosError } from 'axios';
import { useAuth } from '../../../core/auth/AuthContext';
import type { ApiResponse } from '../../../core/network/apiTypes';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { TaskCompletion, TaskCompletionRepository } from '../../child/repositories/TaskCompletionRepository';
import { logger } from '../../../core/services/logger';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE } from '../../../core/utils/format';

type QueueState =
  | { status: 'loading'; data: TaskCompletion[] | null; error: string | null }
  | { status: 'ready'; data: TaskCompletion[]; error: string | null }
  | { status: 'error'; data: TaskCompletion[] | null; error: string };

type QueueAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: TaskCompletion[] }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'QUEUE_UPDATED'; payload: TaskCompletion[] };

const initialState: QueueState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case 'LOAD_START':
      return { status: 'loading', data: state.data, error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', data: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', data: state.data, error: action.error };
    case 'QUEUE_UPDATED':
      return { status: 'ready', data: action.payload, error: null };
    default:
      return state;
  }
}

const VerificationQueueScreen: React.FC = () => {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [isApprovingAll, setIsApprovingAll] = useState(false);

  const familyId = user?.familyId;
  const loadQueue = useCallback(async () => {
    if (!familyId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Family details are not available for verification.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const data = await TaskCompletionRepository.getVerificationQueue(familyId);
      dispatch({ type: 'LOAD_SUCCESS', payload: data });
    } catch (error) {
      logger.error('Failed to load verification queue', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load verification requests right now.' });
    }
  }, [familyId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadQueue);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const queue = state.data ?? [];

  // FF-143: the API requires a 5–500 character note to flag a submission; without it the review returned 400 and
  // the screen said nothing. Flag now asks for the note first, and any API reason is shown on the card.
  const [flagging, setFlagging] = useState<{ id: string; note: string } | null>(null);
  const [reviewError, setReviewError] = useState<{ id: string; message: string } | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const handleReview = async (item: TaskCompletion, status: 'approved' | 'flagged', reviewNote?: string) => {
    if (!user?.familyId || reviewingId) {
      return;
    }

    setReviewingId(item.id);
    setReviewError(null);
    // The card leaves at once and comes back, with the reason, if the server refuses.
    const before = queue;
    dispatch({ type: 'QUEUE_UPDATED', payload: before.filter((entry) => entry.id !== item.id) });
    try {
      await TaskCompletionRepository.reviewCompletion(user.familyId, item.id, status, reviewNote?.trim() || undefined);
      setFlagging(null);
    } catch (error) {
      dispatch({ type: 'QUEUE_UPDATED', payload: before });
      logger.error('Failed to review verification item', error);
      const response = isAxiosError<ApiResponse<unknown>>(error) ? error.response?.data : undefined;
      const reason = response?.errors?.map((entry) => entry.message).filter(Boolean).join(' ') || response?.message;
      setReviewError({ id: item.id, message: reason ? `Could not save the review: ${reason}` : 'Could not save the review. Please try again.' });
    } finally {
      setReviewingId(null);
    }
  };

  const handleApproveAll = async () => {
    if (!user?.familyId || queue.length === 0) {
      return;
    }

    setIsApprovingAll(true);
    const before = queue;
    dispatch({ type: 'QUEUE_UPDATED', payload: [] });

    try {
      await TaskCompletionRepository.approveAll(user.familyId);
    } catch (error) {
      dispatch({ type: 'QUEUE_UPDATED', payload: before });
      logger.error('Failed to approve all verification items', error);
    } finally {
      setIsApprovingAll(false);
    }
  };

  return (
    <div>
      <FFPageHeader
        title="Verification queue"
        subtitle="Parent review for proof-based tasks"
        showBack
      />

      <main className="flex w-full flex-col gap-3">
        <FFCard className="shadow-card p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="font-display text-lg font-bold text-label">Review proof with care and speed</h1>
              <p className="mt-2 font-body text-sm text-label-2">
                Check task photos, confirm effort, and clear the queue while the routine is still fresh.
              </p>
            </div>
            <FFButton onClick={() => void handleApproveAll()} isLoading={isApprovingAll} disabled={queue.length === 0}>
              Approve all
            </FFButton>
          </div>
        </FFCard>

        {state.status === 'loading' && queue.length === 0 ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <FFCard key={index} className="shadow-card p-4">
                <FFShimmer width="35%" height={18} />
                <FFShimmer className="mt-4" width="100%" height={14} />
                <FFShimmer className="mt-2" width="70%" height={14} />
              </FFCard>
            ))}
          </div>
        ) : null}

        {state.status === 'error' && queue.length === 0 ? (
          <FFErrorState message={state.error} onRetry={() => void loadQueue()} />
        ) : null}

        {queue.length > 0 ? (
          <section className="space-y-4">
            <FFSectionHeader icon={<ShieldCheck />} title={`Pending reviews (${queue.length})`} />
            {state.status === 'error' ? (
              <FFCard className="shadow-card border-alert/20 bg-alert/5 p-4">
                <p className="font-body text-sm text-alert-text">{state.error}</p>
              </FFCard>
            ) : null}
            <div className="space-y-4">
              {queue.map((item) => (
                <FFCard key={item.id} className="shadow-card p-4">
                  <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-lg font-semibold text-label">{item.taskName}</p>
                        <span className="rounded-full bg-tint-text/15 px-3 py-1 font-body text-xs text-label">
                          {item.coinValue} coins
                        </span>
                        <span className="rounded-full bg-tint-text/5 px-3 py-1 font-body text-xs text-label">
                          {item.timeBlock}
                        </span>
                      </div>
                      <p className="mt-2 font-body text-sm text-label-2">
                        {item.childName ?? 'Your child'} • submitted{' '}
                        {item.submittedAt ? new Date(item.submittedAt).toLocaleString(APP_LOCALE) : 'recently'}
                      </p>

                      <div className="mt-4 overflow-hidden rounded-ff border border-separator bg-fill">
                        {item.photoUrl ? (
                          <img
                            src={item.photoUrl}
                            alt={item.taskName}
                            className="h-64 w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="flex h-64 flex-col items-center justify-center gap-3 text-label-3">
                            <Camera size={36} />
                            <p className="font-body text-sm">No proof photo attached</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col justify-between gap-3">
                      <div className="space-y-4">
                        <FFSectionHeader icon={<Eye />} title="Review guidance" />
                        <p className="font-body text-sm leading-6 text-label-2">
                          Confirm the photo matches the submitted task, then approve to release coins or flag it for a follow-up.
                        </p>
                        {item.photoUrl ? (
                          <FFButton variant="outline" onClick={() => setSelectedPhoto(item.photoUrl ?? null)}>
                            Open photo
                          </FFButton>
                        ) : null}
                      </div>

                      {flagging?.id === item.id ? (
                        <div className="space-y-2">
                          <label className="block font-body text-[13px] font-semibold text-label" htmlFor={`flag-note-${item.id}`}>
                            What should {item.childName ?? 'your child'} do again?
                          </label>
                          <textarea
                            id={`flag-note-${item.id}`}
                            value={flagging.note}
                            maxLength={500}
                            onChange={(event) => setFlagging({ id: item.id, note: event.target.value })}
                            placeholder="For example: the photo is blurry, please take it again."
                            className="w-full rounded-xl border border-separator bg-surface px-3 text-sm text-label outline-none focus:border-accent"
                          />
                          {flagging.note.trim().length > 0 && flagging.note.trim().length < 5 ? (
                            <p className="font-body text-xs text-label-2">Write at least 5 characters.</p>
                          ) : null}
                          <div className="grid grid-cols-2 gap-2">
                            <FFButton variant="outline" disabled={reviewingId === item.id} onClick={() => setFlagging(null)}>
                              Cancel
                            </FFButton>
                            <FFButton
                              variant="alert"
                              disabled={flagging.note.trim().length < 5}
                              isLoading={reviewingId === item.id}
                              onClick={() => void handleReview(item, 'flagged', flagging.note)}
                            >
                              Send back
                            </FFButton>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <FFButton variant="outline" disabled={reviewingId === item.id} onClick={() => { setReviewError(null); setFlagging({ id: item.id, note: '' }); }}>
                            Flag
                          </FFButton>
                          <FFButton isLoading={reviewingId === item.id} onClick={() => void handleReview(item, 'approved')} icon={<CheckCircle2 size={16} />}>
                            Approve
                          </FFButton>
                        </div>
                      )}
                      {reviewError?.id === item.id ? (
                        <p role="alert" className="font-body text-sm text-alert-text">{reviewError.message}</p>
                      ) : null}
                    </div>
                  </div>
                </FFCard>
              ))}
            </div>
          </section>
        ) : null}

        {state.status === 'ready' && queue.length === 0 ? (
          <FFEmptyState
            title="Queue cleared"
            message="There are no proof-based task submissions waiting for review right now."
          />
        ) : null}
      </main>

      {selectedPhoto ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="relative w-full max-w-3xl rounded-ff bg-surface p-4 shadow-card">
            <button
              type="button"
              onClick={() => setSelectedPhoto(null)}
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-tint text-white"
              aria-label="Close image preview"
            >
              <X size={20} />
            </button>
            <img src={selectedPhoto} alt="Task proof" className="max-h-[80vh] w-full rounded-ff object-contain" />
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default VerificationQueueScreen;
