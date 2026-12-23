import { UserRole } from '../auth/UserRole';
import { APP_LOCALE } from '../utils/format';

/**
 * What the Android home screen widgets may show. Titles, times and counts only: no login tokens, no finance and no
 * medical records ever leave the app.
 */
export interface WidgetSnapshot {
  taskLine: string;
  events: string[];
  updated: string;
  /** The SOS button is for children only (the server accepts SOS from a child). */
  sosPath: '/safety/emergency' | '/safety';
}

export interface SnapshotInput {
  role: UserRole;
  events: ReadonlyArray<{ title: string; startDateTime: string; isAllDay: boolean }>;
  tasksLeft?: number;
  approvals?: number;
  now?: Date;
}

const MAX_EVENTS = 3;

const when = (iso: string, isAllDay: boolean) => {
  const date = new Date(iso);
  const day = date.toLocaleDateString(APP_LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
  return isAllDay ? day : `${day}, ${date.toLocaleTimeString(APP_LOCALE, { hour: 'numeric', minute: '2-digit' })}`;
};

export const buildSnapshot = ({ role, events, tasksLeft, approvals, now = new Date() }: SnapshotInput): WidgetSnapshot => {
  let taskLine = '';
  if (tasksLeft !== undefined) taskLine = tasksLeft === 0 ? 'All tasks done' : `${tasksLeft} task${tasksLeft === 1 ? '' : 's'} left today`;
  else if (approvals !== undefined) taskLine = approvals === 0 ? 'Nothing to approve' : `${approvals} approval${approvals === 1 ? '' : 's'} waiting`;

  return {
    taskLine,
    events: events
      .filter((event) => !Number.isNaN(new Date(event.startDateTime).getTime()))
      .slice(0, MAX_EVENTS)
      .map((event) => `${when(event.startDateTime, event.isAllDay)} · ${event.title}`),
    updated: `Updated ${when(now.toISOString(), false)}`,
    sosPath: role === UserRole.CHILD ? '/safety/emergency' : '/safety',
  };
};
