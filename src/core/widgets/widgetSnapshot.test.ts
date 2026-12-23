import { describe, expect, it } from 'vitest';
import { UserRole } from '../auth/UserRole';
import { buildSnapshot } from './widgetSnapshot';

const event = (title: string) => ({ title, startDateTime: '2026-12-24T10:00:00Z', isAllDay: false });

describe('buildSnapshot', () => {
  it('counts a child’s tasks, keeps three events and points SOS at the button', () => {
    const snapshot = buildSnapshot({ role: UserRole.CHILD, tasksLeft: 1, events: ['a', 'b', 'c', 'd'].map(event) });
    expect(snapshot.taskLine).toBe('1 task left today');
    expect(snapshot.events).toHaveLength(3);
    expect(snapshot.sosPath).toBe('/safety/emergency');
  });

  it('shows approvals to a parent and sends SOS to Safety', () => {
    const snapshot = buildSnapshot({ role: UserRole.PARENT, approvals: 2, events: [] });
    expect(snapshot.taskLine).toBe('2 approvals waiting');
    expect(snapshot.sosPath).toBe('/safety');
  });
});
