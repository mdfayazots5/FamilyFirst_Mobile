import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { classifyApiError } from '../../../core/network/apiError';
import { APP_LOCALE } from '../../../core/utils/format';
import { FeedbackRepository, type Feedback } from '../repositories/FeedbackRepository';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { isFeedbackEditable, typeLabel } from './feedbackLabels';

/** Teacher feedback Details and Edit pages (FF-171): /teacher/feedback/:feedbackId and …/edit (24-hour window). */

function useFeedbackItem() {
  const { feedbackId } = useParams();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const teacherId = user?.id;
  const resource = useApiResource(
    familyId && teacherId ? () => FeedbackRepository.getFeedbackHistory(familyId, teacherId) : null,
    [familyId, teacherId],
    'We could not load this feedback.',
  );
  const item = (resource.data ?? []).find((entry) => entry.id === feedbackId);
  return { familyId, feedbackId: feedbackId ?? '', item, resource };
}

const Loaded: React.FC<{ state: ReturnType<typeof useFeedbackItem>; children: (item: Feedback) => React.ReactNode }> = ({ state, children }) => {
  const navigate = useNavigate();
  const { resource, item } = state;
  return (
    <>
      {resource.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
      {!resource.isLoading && resource.error ? <FFErrorState message={resource.error} type={resource.errorKind} onRetry={resource.reload} /> : null}
      {!resource.isLoading && !resource.error && !item ? (
        <FFEmptyState title="Feedback not found" message="This note is no longer available."
          actionLabel="Back to history" onAction={() => navigate('/teacher/feedback/history')} />
      ) : null}
      {item ? children(item) : null}
    </>
  );
};

export const FeedbackDetailScreen: React.FC = () => {
  const navigate = useNavigate();
  const state = useFeedbackItem();
  const { familyId, feedbackId } = state;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    if (!familyId) return;
    setDeleting(true);
    setError('');
    try {
      await FeedbackRepository.deleteFeedback(familyId, feedbackId);
      navigate('/teacher/feedback/history', { replace: true });
    } catch {
      setError('The feedback item could not be removed. Try again.');
      setDeleting(false);
    }
  };

  return (
    <div className="page-enter">
      <FFPageHeader title="Feedback details" />
      <main className="space-y-3">
        <Loaded state={state}>
          {(item) => {
            const editable = isFeedbackEditable(item.date);
            return (
              <>
                <FFDetailRows rows={[
                  { label: 'Child', value: item.childName },
                  { label: 'Type', value: typeLabel(item.type) },
                  { label: 'Sent', value: new Date(item.date).toLocaleString(APP_LOCALE) },
                  { label: 'Status', value: item.acknowledgedAt ? `Acknowledged ${new Date(item.acknowledgedAt).toLocaleDateString(APP_LOCALE)}` : 'Awaiting response' },
                  { label: 'Message', value: item.message },
                  { label: 'Parent reply', value: item.parentResponse },
                ]} />
                {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
                {!editable ? (
                  <p className="font-body text-xs text-slate-600">The 24-hour edit window for this note has ended.</p>
                ) : confirmDelete ? (
                  <FFCard className="space-y-2 border border-alert/20 bg-alert/5 p-3">
                    <p className="font-body text-sm text-primary">Delete this note for the family?</p>
                    <div className="grid grid-cols-2 gap-2">
                      <FFButton variant="outline" disabled={deleting} onClick={() => setConfirmDelete(false)}>Keep</FFButton>
                      <FFButton variant="alert" isLoading={deleting} onClick={() => void remove()}>Delete</FFButton>
                    </div>
                  </FFCard>
                ) : (
                  <div className="space-y-2">
                    <FFButton className="w-full" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`/teacher/feedback/${item.id}/edit`)}>Edit note</FFButton>
                    <FFButton className="w-full text-alert" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => { setError(''); setConfirmDelete(true); }}>Delete note</FFButton>
                  </div>
                )}
              </>
            );
          }}
        </Loaded>
      </main>
    </div>
  );
};

const EditForm: React.FC<{ familyId: string; item: Feedback }> = ({ familyId, item }) => {
  const navigate = useNavigate();
  const [message, setMessage] = useState(item.message);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (message.trim().length < 3) { setError('Write a short message.'); return; }
    setSaving(true);
    setError('');
    try {
      await FeedbackRepository.updateFeedback(familyId, item.id, { message: message.trim() });
      navigate(`/teacher/feedback/${item.id}`, { replace: true });
    } catch (caught) {
      setError(classifyApiError(caught, 'The note could not be saved. Try again.').message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="space-y-3">
      <fieldset disabled={saving}>
        <FFFormCard>
          <p className="font-body text-xs text-slate-600">{item.childName} · {typeLabel(item.type)}</p>
          <label className={labelClass}>Message
            <textarea rows={5} maxLength={2000} value={message} onChange={(event) => { setMessage(event.target.value); setError(''); }} className={stackedFieldClass} />
          </label>
        </FFFormCard>
      </fieldset>
      {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
      <div className="grid grid-cols-2 gap-2">
        <FFButton type="button" variant="outline" disabled={saving} onClick={() => navigate(`/teacher/feedback/${item.id}`, { replace: true })}>Cancel</FFButton>
        <FFButton type="submit" isLoading={saving}>Save note</FFButton>
      </div>
    </form>
  );
};

export const FeedbackEditScreen: React.FC = () => {
  const navigate = useNavigate();
  const state = useFeedbackItem();
  return (
    <div className="page-enter">
      <FFPageHeader title="Edit note" />
      <main>
        <Loaded state={state}>
          {(item) => isFeedbackEditable(item.date) && state.familyId ? (
            <EditForm familyId={state.familyId} item={item} />
          ) : (
            <FFEmptyState title="Edit window ended" message="Notes can be edited for 24 hours after sending."
              actionLabel="Back" onAction={() => navigate(`/teacher/feedback/${item.id}`)} />
          )}
        </Loaded>
      </main>
    </div>
  );
};
