import { describe, expect, it } from 'vitest';
import { localInputToUtcIso, startOfWeekMonday } from './format';

describe('startOfWeekMonday (MOB-006: the reports API accepts only a Monday)', () => {
  it('returns the same day for a Monday', () => {
    expect(startOfWeekMonday(new Date(2026, 11, 21))).toBe('2026-12-21');
  });

  it('returns the previous Monday mid-week', () => {
    expect(startOfWeekMonday(new Date(2026, 11, 24))).toBe('2026-12-21');
  });

  it('treats Sunday as the end of the week, not the start', () => {
    expect(startOfWeekMonday(new Date(2026, 11, 27))).toBe('2026-12-21');
  });

  it('crosses a month boundary', () => {
    expect(startOfWeekMonday(new Date(2027, 0, 1))).toBe('2026-12-28');
  });

  it('always lands on a Monday', () => {
    for (let day = 1; day <= 14; day += 1) {
      const monday = startOfWeekMonday(new Date(2026, 11, day));
      expect(new Date(`${monday}T00:00:00`).getDay()).toBe(1);
    }
  });
});

describe('localInputToUtcIso (MOB-001: send timestamptz values with an offset)', () => {
  it('converts a local datetime-local value to the same instant in UTC', () => {
    const local = '2026-12-22T13:00';
    const iso = localInputToUtcIso(local);
    expect(iso.endsWith('Z')).toBe(true);
    expect(new Date(iso).getTime()).toBe(new Date(2026, 11, 22, 13, 0).getTime());
  });

  it('round-trips to the same local wall-clock time', () => {
    const back = new Date(localInputToUtcIso('2026-12-22T15:30'));
    expect([back.getHours(), back.getMinutes()]).toEqual([15, 30]);
  });

  it('returns an empty string for empty or invalid input', () => {
    expect(localInputToUtcIso('')).toBe('');
    expect(localInputToUtcIso(undefined)).toBe('');
    expect(localInputToUtcIso('not a date')).toBe('');
  });
});
