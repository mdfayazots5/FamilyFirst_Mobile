import React, { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { AlertCircle, BookOpen, CheckCircle2, MessageSquare, Send, Users, WifiOff } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { useAuth } from '../../../core/auth/AuthContext';
import type { ApiResponse } from '../../../core/network/apiTypes';
import {
  AttendanceRecord,
  AttendanceRepository,
  AttendanceStatus,
  AttendanceStatusOption,
  CommentTemplate,
} from '../repositories/AttendanceRepository';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import { FFCardSkeleton } from '../../../shared/components/FFShimmer';

type AttendanceLoadState =
  | {
      status: 'loading';
      records: AttendanceRecord[];
      templates: CommentTemplate[];
      statusOptions: AttendanceStatus[];
      customStatuses: AttendanceStatusOption[];
      error: null;
    }
  | {
      status: 'ready';
      records: AttendanceRecord[];
      templates: CommentTemplate[];
      statusOptions: AttendanceStatus[];
      customStatuses: AttendanceStatusOption[];
      error: null;
    }
  | {
      status: 'error';
      records: AttendanceRecord[];
      templates: CommentTemplate[];
      statusOptions: AttendanceStatus[];
      customStatuses: AttendanceStatusOption[];
      error: string;
    };

type AttendanceAction =
  | { type: 'LOAD_START' }
  | {
      type: 'LOAD_SUCCESS';
      payload: {
        records: AttendanceRecord[];
        templates: CommentTemplate[];
        statusOptions: AttendanceStatus[];
        customStatuses: AttendanceStatusOption[];
      };
    }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'SET_RECORDS'; payload: AttendanceRecord[] };

const attendanceReducer = (
  state: AttendanceLoadState,
  action: AttendanceAction,
): AttendanceLoadState => {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, status: 'loading', error: null };
    case 'LOAD_SUCCESS':
      return {
        status: 'ready',
        records: action.payload.records,
        templates: action.payload.templates,
        statusOptions: action.payload.statusOptions,
        customStatuses: action.payload.customStatuses,
        error: null,
      };
    case 'LOAD_ERROR':
      return { ...state, status: 'error', error: action.error };
    case 'SET_RECORDS':
      return { ...state, records: action.payload };
    default:
      return state;
  }
};

const FALLBACK_STATUSES: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'LeftEarly'];

const statusTone: Record<AttendanceStatus, string> = {
  Present: 'bg-success/10 text-success-text',
  Absent: 'bg-alert/10 text-alert-text',
  Late: 'bg-tint-text/10 text-tint-text',
  LeftEarly: 'bg-tint-text/10 text-label',
};

/** Short labels for the status buttons. */
const STATUS_LABEL: Record<AttendanceStatus, string> = { Present: 'Present', Absent: 'Absent', Late: 'Late', LeftEarly: 'Left early' };

/**
 * Master codes come back upper-case (PRESENT, LATE …). Matching them exactly against 'Present' etc. dropped every
 * option, so "Cycle status" had nothing to cycle through and the row stayed Present (FF-146). Codes are matched
 * without case or separators; codes the API's AttendanceStatus enum does not have (HALFDAY) are left out.
 */
const toAttendanceStatus = (code: string): AttendanceStatus | null =>
  FALLBACK_STATUSES.find((status) => status.toLowerCase() === code.replace(/[\s_-]/g, '').toLowerCase()) ?? null;

const AttendanceMarkingScreen: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loadState, dispatch] = useReducer(attendanceReducer, {
    status: 'loading',
    records: [],
    templates: [],
    statusOptions: [],
    customStatuses: [],
    error: null,
  });
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** True when the session was already submitted: saving then edits records instead of submitting again. */
  const [isSaved, setIsSaved] = useState(false);
  const [commentRecordId, setCommentRecordId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showConfirmSheet, setShowConfirmSheet] = useState(false);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const loadAttendance = useCallback(async () => {
    if (!user?.familyId || !sessionId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Session details are missing for attendance.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const [roster, templates, masterStatuses, customStatuses] = await Promise.all([
        AttendanceRepository.getSessionRoster(user.familyId, sessionId),
        AttendanceRepository.getCommentTemplates(user.familyId),
        AttendanceRepository.getAttendanceStatuses(),
        AttendanceRepository.getCustomAttendanceStatuses(),
      ]);

      const statusOptions = masterStatuses
        .map((item) => toAttendanceStatus(item.code))
        .filter((status): status is AttendanceStatus => status !== null);

      setIsSaved(roster.isSaved);
      dispatch({
        type: 'LOAD_SUCCESS',
        payload: {
          records: roster.records,
          templates,
          statusOptions,
          customStatuses,
        },
      });
    } catch {
      dispatch({ type: 'LOAD_ERROR', error: 'Attendance records could not be loaded. Try again.' });
    }
  }, [sessionId, user?.familyId]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  const stats = useMemo(
    () => ({
      present: loadState.records.filter((record) => record.status === 'Present').length,
      absent: loadState.records.filter((record) => record.status === 'Absent').length,
      late: loadState.records.filter((record) => record.status === 'Late').length,
      leftEarly: loadState.records.filter((record) => record.status === 'LeftEarly').length,
    }),
    [loadState.records],
  );

  const selectedRecord = loadState.records.find((record) => record.id === commentRecordId) ?? null;

  const updateRecord = (recordId: string, updater: (record: AttendanceRecord) => AttendanceRecord) => {
    dispatch({
      type: 'SET_RECORDS',
      payload: loadState.records.map((record) => (record.id === recordId ? updater(record) : record)),
    });
  };

  const openCommentEditor = (record: AttendanceRecord) => {
    setCommentRecordId(record.id);
    setCommentDraft(record.comment ?? '');
  };

  const saveComment = () => {
    if (!commentRecordId) {
      return;
    }

    updateRecord(commentRecordId, (record) => ({
      ...record,
      comment: commentDraft.trim() || undefined,
    }));
    setCommentRecordId(null);
    setCommentDraft('');
  };

  const handleSubmit = async () => {
    if (!sessionId || !user?.familyId) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitMessage(null);

    try {
      if (isOffline) {
        localStorage.setItem(`offline_attendance_${sessionId}`, JSON.stringify(loadState.records));
        setSubmitMessage('Attendance was saved on this device and will need to be submitted when you are online.');
      } else {
        if (isSaved) {
          // Already submitted: a second submit is refused (409), so save each record as an edit (1-hour window).
          for (const record of loadState.records) {
            await AttendanceRepository.editRecord(user.familyId, sessionId, record);
          }
        } else {
          await AttendanceRepository.submitAttendance(user.familyId, sessionId, loadState.records);
        }
        navigate('/teacher');
        return;
      }
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      const reason = response?.errors?.map((item) => item.message).filter(Boolean).join(' ') || response?.message;
      setSubmitError(reason
        ? `Attendance could not be saved: ${reason}`
        : 'Attendance could not be submitted. Please review the records and try again.');
    } finally {
      setIsSubmitting(false);
      setShowConfirmSheet(false);
    }
  };

  return (
    <div className="pb-44">
      <FFPageHeader
        title="Mark attendance"
        subtitle="Update each assigned child before submitting"
        showBack
      />

      <main className="page-enter flex w-full flex-col gap-3">

        {isOffline ? (
          <FFCard variant="warm" className="p-3">
            <div className="flex items-start gap-3">
              <WifiOff className="mt-0.5 h-5 w-5 flex-shrink-0 text-alert-text" />
              <div>
                <p className="font-display text-sm font-semibold text-label">Offline mode</p>
                <p className="mt-1 text-sm text-label-2">
                  You can keep editing the list, but online submission is required to sync with the family.
                </p>
              </div>
            </div>
          </FFCard>
        ) : null}

        {submitMessage ? (
          <FFCard variant="warm" className="p-3">
            <p className="text-sm text-success-text">{submitMessage}</p>
          </FFCard>
        ) : null}

        {submitError ? (
          <FFCard variant="warm" className="p-3">
            <p className="text-sm text-alert-text">{submitError}</p>
          </FFCard>
        ) : null}

        <section className="space-y-3">
          <FFSectionHeader icon={<Users />} title="Summary" />
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: 'Present', value: stats.present, tone: 'bg-success/10 text-success-text' },
              { label: 'Absent', value: stats.absent, tone: 'bg-alert/10 text-alert-text' },
              { label: 'Late', value: stats.late, tone: 'bg-tint-text/10 text-tint-text' },
              { label: 'Left early', value: stats.leftEarly, tone: 'bg-tint-text/10 text-label' },
            ].map((item) => (
              <FFCard key={item.label} className="p-2 text-center">
                <span className={`inline-flex rounded-full px-1.5 py-0.5 text-[11px] font-body font-bold ${item.tone}`}>
                  {item.label}
                </span>
                <p className="mt-1 font-numbers text-xl text-label">{item.value}</p>
              </FFCard>
            ))}
          </div>
        </section>

        {loadState.customStatuses.length > 0 ? (
          <FFCard variant="warm" className="space-y-3 p-4">
            <FFSectionHeader icon={<BookOpen />} title="Custom labels" />
            <div className="flex flex-wrap gap-2">
              {loadState.customStatuses.map((status) => (
                <span
                  key={status.id}
                  className="rounded-full border border-separator bg-surface px-3 py-1 text-xs font-body font-bold uppercase tracking-wider text-label"
                >
                  {status.name}
                </span>
              ))}
            </div>
          </FFCard>
        ) : null}

        <section className="space-y-3">
          <FFSectionHeader icon={<CheckCircle2 />} title="Student list" />

          {loadState.status === 'loading' && loadState.records.length === 0 ? (
            <div className="space-y-3">
              <FFCardSkeleton />
              <FFCardSkeleton />
              <FFCardSkeleton />
            </div>
          ) : null}

          {loadState.status === 'error' && loadState.records.length === 0 ? (
            <FFErrorState message={loadState.error} onRetry={() => void loadAttendance()} />
          ) : null}

          {loadState.status === 'ready' && loadState.records.length === 0 ? (
            <FFEmptyState
              title="No attendance records"
              message="Assigned children will appear here once the session is ready for marking."
              onAction={() => navigate('/teacher')}
              actionLabel="Back to sessions"
              icon={<Users className="h-8 w-8" />}
            />
          ) : null}

          {loadState.records.length > 0 ? (
            <div className="space-y-3">
              {loadState.records.map((record) => (
                <FFCard key={record.id} className="p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold text-label">
                        {record.childName}
                      </p>
                      <p className="mt-1 text-sm text-label-2">
                        {record.comment ? record.comment : 'No note added yet'}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-body font-bold uppercase tracking-wider ${statusTone[record.status]}`}>
                      {STATUS_LABEL[record.status]}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-col gap-1.5">
                    {/* One tap per status instead of cycling (FF-146 / UX-17). */}
                    <div role="radiogroup" aria-label={`Attendance for ${record.childName}`} className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${(loadState.statusOptions.length > 0 ? loadState.statusOptions : FALLBACK_STATUSES).length}, minmax(0, 1fr))` }}>
                      {(loadState.statusOptions.length > 0 ? loadState.statusOptions : FALLBACK_STATUSES).map((option) => (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={record.status === option}
                          onClick={() => updateRecord(record.id, (item) => ({ ...item, status: option }))}
                          className={`min-h-11 rounded-xl border px-1 font-body text-xs font-semibold transition-colors ${
                            record.status === option ? 'border-tint-text bg-tint text-white' : 'border-separator bg-surface text-label'
                          }`}
                        >
                          {STATUS_LABEL[option]}
                        </button>
                      ))}
                    </div>
                    <FFButton
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      icon={<MessageSquare className="h-4 w-4" />}
                      onClick={() => openCommentEditor(record)}
                    >
                      Add note
                    </FFButton>
                  </div>
                </FFCard>
              ))}
            </div>
          ) : null}
        </section>
      </main>

      {loadState.records.length > 0 ? (
        <div className="ff-action-bar border-t border-separator bg-surface px-4 py-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-label">
                {loadState.records.length} students ready
              </p>
              <p className="mt-1 text-sm text-label-2">
                Review the list before sending attendance for this session.
              </p>
            </div>
            <FFButton
              className="w-full sm:w-auto"
              icon={<Send className="h-4 w-4" />}
              onClick={() => setShowConfirmSheet(true)}
              disabled={loadState.statusOptions.length === 0 && loadState.status === 'ready' && loadState.records.length > 0 ? false : false}
            >
              Submit attendance
            </FFButton>
          </div>
        </div>
      ) : null}

      {commentRecordId && selectedRecord ? (
        <>
          <button
            type="button"
            className="fixed inset-0 ff-overlay bg-black/40"
            onClick={() => setCommentRecordId(null)}
            aria-label="Close note editor"
          />
          <div className="ff-sheet fixed inset-x-0 bottom-0 rounded-t-3xl bg-surface px-4 pt-4 shadow-elevated sm:px-6 sm:pt-6">
            <div className="mx-auto max-w-3xl space-y-4">
              <FFSectionHeader icon={<MessageSquare />} title={`Note for ${selectedRecord.childName}`} />
              <div className="space-y-2">
                {loadState.templates.slice(0, 4).map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => setCommentDraft(template.text)}
                    className="min-h-11 w-full rounded-xl border border-separator bg-fill px-3 text-left text-[13px] text-label transition-colors hover:border-tint-text/10"
                  >
                    {template.text}
                  </button>
                ))}
              </div>
              <textarea
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value)}
                placeholder="Add a short note for the family."
                className="min-h-[88px] w-full rounded-xl border border-tint-text/20 bg-surface px-3 font-body text-sm text-label outline-none transition-colors focus:border-tint-text"
              />
              <div className="flex gap-3">
                <FFButton variant="outline" className="flex-1" onClick={() => setCommentRecordId(null)}>
                  Cancel
                </FFButton>
                <FFButton className="flex-1" onClick={saveComment}>
                  Save note
                </FFButton>
              </div>
            </div>
          </div>
        </>
      ) : null}

      {showConfirmSheet ? (
        <>
          <button
            type="button"
            className="fixed inset-0 ff-overlay bg-black/40"
            onClick={() => setShowConfirmSheet(false)}
            aria-label="Close attendance confirmation"
          />
          <div className="ff-sheet fixed inset-x-0 bottom-0 rounded-t-3xl bg-surface px-4 pt-4 shadow-elevated sm:px-6 sm:pt-6">
            <div className="mx-auto max-w-3xl space-y-4">
              <FFSectionHeader icon={<AlertCircle />} title="Ready to submit" />
              <FFCard variant="warm" className="space-y-3 p-4">
                <p className="text-sm text-label-2">
                  Present: {stats.present} · Absent: {stats.absent} · Late: {stats.late} · Left early: {stats.leftEarly}
                </p>
                {isOffline ? (
                  <p className="text-sm text-alert-text">
                    You are offline. Saving here will store the attendance locally only.
                  </p>
                ) : null}
              </FFCard>
              <div className="flex gap-3">
                <FFButton variant="outline" className="flex-1" onClick={() => setShowConfirmSheet(false)}>
                  Review again
                </FFButton>
                <FFButton
                  className="flex-1"
                  isLoading={isSubmitting}
                  onClick={() => void handleSubmit()}
                >
                  Confirm submit
                </FFButton>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

export default AttendanceMarkingScreen;
