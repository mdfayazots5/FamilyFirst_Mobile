import { describe, expect, it } from 'vitest';
import type { CalendarEvent } from './repositories/CalendarRepository';
import { eventDateKey, expandOccurrences } from './recurrence';

const base: CalendarEvent = {
  id: 'e1', title: 'Maths tuition', type: 'Tuition', startDateTime: new Date(2026, 11, 23, 18, 0).toISOString(),
  endDateTime: new Date(2026, 11, 23, 19, 0).toISOString(), isAllDay: false, visibilityScope: ['Family'], isRecurring: true,
  recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO,WE,FR', reminders: [],
} as CalendarEvent;

const keys = (events: CalendarEvent[]) => events.map(eventDateKey);

describe('recurring events (FF-176 B2)', () => {
  it('shows a Mon/Wed/Fri event on each of those days in the range', () => {
    const days = keys(expandOccurrences(base, new Date(2026, 11, 1), new Date(2026, 11, 31)));
    expect(days).toEqual(['2026-12-23', '2026-12-25', '2026-12-28', '2026-12-30']);
  });

  it('keeps the time of day and the length', () => {
    const [first, second] = expandOccurrences(base, new Date(2026, 11, 1), new Date(2026, 11, 31));
    expect(new Date(second.startDateTime).getHours()).toBe(18);
    expect(new Date(second.endDateTime).getTime() - new Date(second.startDateTime).getTime()).toBe(3_600_000);
    expect(first.id).toBe('e1');
  });

  it('supports daily with interval, count and until', () => {
    const daily = { ...base, recurrenceRule: 'FREQ=DAILY;INTERVAL=2;COUNT=3' };
    expect(keys(expandOccurrences(daily, new Date(2026, 11, 1), new Date(2027, 0, 31)))).toEqual(['2026-12-23', '2026-12-25', '2026-12-27']);
    const until = { ...base, recurrenceRule: 'FREQ=DAILY;UNTIL=20261225T000000Z' };
    expect(keys(expandOccurrences(until, new Date(2026, 11, 1), new Date(2026, 11, 31)))).toEqual(['2026-12-23', '2026-12-24', '2026-12-25']);
  });

  it('supports monthly and yearly', () => {
    expect(keys(expandOccurrences({ ...base, recurrenceRule: 'FREQ=MONTHLY' }, new Date(2026, 11, 1), new Date(2027, 2, 31)))).toEqual(['2026-12-23', '2027-01-23', '2027-02-23', '2027-03-23']);
    expect(keys(expandOccurrences({ ...base, recurrenceRule: 'FREQ=YEARLY' }, new Date(2026, 0, 1), new Date(2028, 11, 31)))).toEqual(['2026-12-23', '2027-12-23', '2028-12-23']);
  });

  it('shows an unknown rule or a non-recurring event once, as saved', () => {
    expect(expandOccurrences({ ...base, recurrenceRule: 'FREQ=SECONDLY' }, new Date(2026, 11, 1), new Date(2026, 11, 31))).toHaveLength(1);
    expect(expandOccurrences({ ...base, isRecurring: false }, new Date(2026, 11, 1), new Date(2026, 11, 31))).toHaveLength(1);
  });

  it('puts an all-day event saved at local midnight on its own day, not the day before (B1)', () => {
    const birthday = { ...base, isRecurring: false, isAllDay: true, startDateTime: new Date(2026, 11, 29, 0, 0).toISOString() };
    expect(eventDateKey(birthday)).toBe('2026-12-29');
    const tripNoZone = { ...birthday, startDateTime: '2027-01-02T00:00:00' };
    expect(eventDateKey(tripNoZone)).toBe('2027-01-02');
  });
});
