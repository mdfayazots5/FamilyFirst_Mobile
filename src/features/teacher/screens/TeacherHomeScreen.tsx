import React, { useCallback, useEffect, useMemo, useReducer } from 'react';
import { BookOpen, Calendar, CheckCircle2, Clock, Home, List, Settings, Star, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { AttendanceRepository, AttendanceSession } from '../repositories/AttendanceRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFFab from '../../../shared/components/FFFab';
import FFLinkList from '../../../shared/components/FFLinkList';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFGreeting from '../../../shared/components/FFGreeting';
import { FFStatRow, FFStatTile } from '../../../shared/components/FFStatTile';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import { FFCardSkeleton } from '../../../shared/components/FFShimmer';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { APP_LOCALE } from '../../../core/utils/format';

type SessionState =
  | { status: 'loading'; data: AttendanceSession[]; error: null }
  | { status: 'ready'; data: AttendanceSession[]; error: null }
  | { status: 'error'; data: AttendanceSession[]; error: string };

type SessionAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: AttendanceSession[] }
  | { type: 'LOAD_ERROR'; error: string };

const sessionReducer = (state: SessionState, action: SessionAction): SessionState => {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, status: 'loading', error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', data: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', data: state.data, error: action.error };
    default:
      return state;
  }
};


const formatSessionDate = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString(APP_LOCALE, {
    month: 'short',
    day: 'numeric',
  });
};

const TeacherHomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [sessionState, dispatch] = useReducer(sessionReducer, {
    status: 'loading',
    data: [],
    error: null,
  });

  const loadSessions = useCallback(async () => {
    if (!user?.familyId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Teacher sessions are unavailable until a family is selected.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const sessions = await AttendanceRepository.getTodaySessions(user.familyId);
      dispatch({ type: 'LOAD_SUCCESS', payload: sessions });
    } catch {
      dispatch({ type: 'LOAD_ERROR', error: 'Today’s sessions could not be loaded. Try again.' });
    }
  }, [user?.familyId]);

  useRefreshOnResume(loadSessions);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const pendingSessions = useMemo(
    () => sessionState.data.filter((session) => !session.isSubmitted),
    [sessionState.data],
  );
  const completedSessions = useMemo(
    () => sessionState.data.filter((session) => session.isSubmitted),
    [sessionState.data],
  );
  const activeSession = pendingSessions[0] ?? null;
  const studentCount = sessionState.data.reduce((total, session) => total + session.studentCount, 0);

  return (
    <div className="pb-20">
      <FFPageHeader
        variant="home"
        roleLabel="Teacher"
        rightAction={
          <button
            type="button"
            onClick={() => navigate('/teacher/settings')}
            className="touch-target rounded-xl text-white/80 transition-colors hover:text-white"
            aria-label="Open settings"
          >
            <Settings className="h-5 w-5" />
          </button>
        }
      />

      <main className="page-enter flex w-full flex-col gap-3">
        <FFGreeting
          name={user?.name}
          hint={pendingSessions.length > 0 ? `${pendingSessions.length} session${pendingSessions.length === 1 ? '' : 's'} to submit` : 'All sessions submitted'}
        />
        {activeSession ? (
          <FFButton
            className="w-full"
            icon={<CheckCircle2 className="h-4 w-4" />}
            onClick={() => navigate(`/teacher/attendance/${activeSession.id}`)}
          >
            Mark attendance
          </FFButton>
        ) : null}

        {/* FF-126: compact numbers instead of a large hero card. */}
        <FFStatRow>
          <FFStatTile icon={<Clock />} value={pendingSessions.length} label="To submit" tone={pendingSessions.length > 0 ? 'accent' : 'default'} />
          <FFStatTile icon={<Users />} value={studentCount} label="Students today" />
        </FFStatRow>


        <section className="space-y-3">
          {/* No manual Refresh (FF-149 / UX-08): sessions reload when the app returns to the foreground. */}
          <FFSectionHeader icon={<Calendar />} title="Today" />

          {sessionState.status === 'loading' && sessionState.data.length === 0 ? (
            <div className="space-y-3">
              <FFCardSkeleton />
              <FFCardSkeleton />
              <FFCardSkeleton />
            </div>
          ) : null}

          {sessionState.status === 'error' && sessionState.data.length === 0 ? (
            <FFErrorState message={sessionState.error} onRetry={() => void loadSessions()} />
          ) : null}

          {sessionState.status === 'ready' && sessionState.data.length === 0 ? (
            <FFEmptyState
              title="No sessions for today"
              message="Create a class session to start attendance for this family."
              actionLabel="Create session"
              onAction={() => navigate('/teacher/create-session')}
              icon={<Calendar className="h-8 w-8" />}
            />
          ) : null}

          {sessionState.data.length > 0 ? (
            <FFListCard>
              {sessionState.data.map((session) => (
                <FFListRow
                  key={session.id}
                  title={session.subject}
                  subtitle={`${session.sessionName} · ${session.startTime} · ${session.studentCount} students · ${formatSessionDate(session.scheduledDate)}`}
                  badge={<FFBadge variant={session.isSubmitted ? 'success' : 'primary'}>{session.isSubmitted ? 'Submitted' : 'Ready'}</FFBadge>}
                  onClick={() =>
                    session.isSubmitted
                      ? navigate('/teacher/feedback/history')
                      : navigate(`/teacher/attendance/${session.id}`)
                  }
                />
              ))}
            </FFListCard>
          ) : null}
        </section>

        <section className="space-y-1">
          <FFSectionHeader icon={<Star />} title="Feedback" />
          <FFLinkList items={[
            { label: 'Share a note', description: 'Appreciation, homework, or a weekly summary', icon: <Star />, onClick: () => navigate('/teacher/feedback/new') },
            { label: 'Review history', description: 'What families have received and acknowledged', icon: <List />, onClick: () => navigate('/teacher/feedback/history') },
          ]} />
        </section>

        <section className="space-y-3">
          <FFSectionHeader icon={<BookOpen />} title="History" />
          {completedSessions.length > 0 ? (
            <FFListCard>
              {completedSessions.slice(0, 3).map((session) => (
                <FFListRow
                  key={session.id}
                  title={session.subject}
                  subtitle={`Submitted ${session.submittedAt ? new Date(session.submittedAt).toLocaleTimeString(APP_LOCALE, { hour: '2-digit', minute: '2-digit' }) : 'today'}`}
                  badge={<FFBadge variant="success">Complete</FFBadge>}
                  onClick={() => navigate(`/teacher/attendance/${session.id}`)}
                />
              ))}
            </FFListCard>
          ) : (
            <FFEmptyState
              title="No completed sessions yet"
              message="Submitted attendance will appear here after a class is marked."
              icon={<Home className="h-8 w-8" />}
            />
          )}
        </section>
      </main>

      <FFFab label="Create session" onClick={() => navigate('/teacher/create-session')} />
    </div>
  );
};

export default TeacherHomeScreen;
