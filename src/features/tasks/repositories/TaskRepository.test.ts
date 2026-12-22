import { describe, expect, it } from 'vitest';
import { apiWeekdayOf, isTaskOnWeekday } from './TaskRepository';

describe('isTaskOnWeekday (FF-125: one-off tasks were counted but shown on no day)', () => {
  it('maps dates to API weekdays, Monday = 1 and Sunday = 7', () => {
    expect(apiWeekdayOf('2026-12-21')).toBe(1);
    expect(apiWeekdayOf('2026-12-27')).toBe(7);
    expect(apiWeekdayOf(undefined)).toBeNull();
    expect(apiWeekdayOf('nope')).toBeNull();
  });

  it('shows a recurring task on its recurring days only', () => {
    const task = { isRecurring: true, recurringDays: [1, 3], activeFromDate: '2026-12-24' };
    expect(isTaskOnWeekday(task, 1)).toBe(true);
    expect(isTaskOnWeekday(task, 4)).toBe(false);
  });

  it('shows a one-off task on the weekday of its date', () => {
    const task = { isRecurring: false, recurringDays: [], activeFromDate: '2026-12-24' };
    expect(isTaskOnWeekday(task, 4)).toBe(true);
    expect(isTaskOnWeekday(task, 1)).toBe(false);
  });
});
