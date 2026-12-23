import { describe, expect, it } from 'vitest';
import { describeRecurrence, formatClock, formatSignedCoins, plural } from './format';

describe('format helpers (FF-176)', () => {
  it('plural', () => {
    expect(plural(1, 'student')).toBe('1 student');
    expect(plural(2, 'student')).toBe('2 students');
    expect(plural(0, 'family', 'families')).toBe('0 families');
  });
  it('formatClock', () => {
    expect(formatClock('00:16:00')).toBe('12:16 am');
    expect(formatClock('18:05')).toBe('6:05 pm');
    expect(formatClock('12:00:00')).toBe('12:00 pm');
    expect(formatClock('soon')).toBe('soon');
    expect(formatClock(undefined)).toBe('');
  });
  it('describeRecurrence', () => {
    expect(describeRecurrence('FREQ=WEEKLY;BYDAY=MO,WE,FR')).toBe('Weekly on Mon, Wed, Fri');
    expect(describeRecurrence('FREQ=DAILY')).toBe('Daily');
    expect(describeRecurrence('FREQ=WEEKLY;INTERVAL=2;BYDAY=SA')).toBe('Every 2 weeks on Sat');
    expect(describeRecurrence('FREQ=NOPE')).toBe('Repeats');
    expect(describeRecurrence(null)).toBe('');
  });
  it('formatSignedCoins never shows -0', () => {
    expect(formatSignedCoins(0)).toBe('0');
    expect(formatSignedCoins(-0)).toBe('0');
    expect(formatSignedCoins(5)).toBe('+5');
    expect(formatSignedCoins(-40)).toBe('-40');
  });
});
