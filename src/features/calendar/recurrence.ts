import type { CalendarEvent } from './repositories/CalendarRepository';
import { toLocalIsoDate } from '../../core/utils/format';

/**
 * Shows a repeating event on every day it happens (FF-176 B2). The API stores one row plus an iCalendar-style rule
 * ("FREQ=WEEKLY;BYDAY=MO,WE,FR"); the calendar used to show only the first day. Supports DAILY, WEEKLY (BYDAY),
 * MONTHLY and YEARLY with INTERVAL, COUNT and UNTIL. Unknown rules show the event once.
 */

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const MAX_DAYS = 800;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const dayDiff = (from: Date, to: Date) => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);

const parseUntil = (value: string | undefined): Date | null => {
  const match = /^(\d{4})(\d{2})(\d{2})/.exec(value ?? '');
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59) : null;
};

/** The local calendar day (YYYY-MM-DD) an event belongs to. An all-day event saved at local midnight must stay on its own day. */
export const eventDateKey = (event: Pick<CalendarEvent, 'startDateTime'>): string => {
  const parsed = new Date(event.startDateTime);
  return Number.isNaN(parsed.getTime()) ? event.startDateTime.split('T')[0] ?? '' : toLocalIsoDate(parsed);
};

export function expandOccurrences(event: CalendarEvent, rangeStart: Date, rangeEnd: Date): CalendarEvent[] {
  const start = new Date(event.startDateTime);
  if (Number.isNaN(start.getTime()) || !event.isRecurring || !event.recurrenceRule) return [event];

  const rule = Object.fromEntries(event.recurrenceRule.split(';').map((piece) => piece.split('=') as [string, string]));
  const freq = rule.FREQ;
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return [event];

  const interval = Math.max(1, Number(rule.INTERVAL ?? 1) || 1);
  const byDay = (rule.BYDAY ?? '').split(',').map((day) => WEEKDAYS.indexOf(day.replace(/^[-+\d]+/, ''))).filter((index) => index >= 0);
  const count = rule.COUNT ? Number(rule.COUNT) : Infinity;
  const until = parseUntil(rule.UNTIL);
  const end = new Date(event.endDateTime);
  const duration = Number.isNaN(end.getTime()) ? 0 : end.getTime() - start.getTime();

  const matches = (day: Date): boolean => {
    const days = dayDiff(start, day);
    if (days < 0) return false;
    switch (freq) {
      case 'DAILY': return days % interval === 0;
      case 'WEEKLY': {
        const weeks = Math.floor((days + ((start.getDay() + 6) % 7)) / 7);
        const weekdays = byDay.length ? byDay : [start.getDay()];
        return weeks % interval === 0 && weekdays.includes(day.getDay());
      }
      case 'MONTHLY': {
        const months = (day.getFullYear() - start.getFullYear()) * 12 + day.getMonth() - start.getMonth();
        return day.getDate() === start.getDate() && months % interval === 0;
      }
      default: {
        const years = day.getFullYear() - start.getFullYear();
        return day.getMonth() === start.getMonth() && day.getDate() === start.getDate() && years % interval === 0;
      }
    }
  };

  const occurrences: CalendarEvent[] = [];
  let produced = 0;
  const first = startOfDay(start);
  for (let offset = 0; offset < MAX_DAYS; offset += 1) {
    const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + offset);
    if (day > rangeEnd || (until && day > until)) break;
    if (!matches(day)) continue;
    produced += 1;
    if (produced > count) break;
    if (day < startOfDay(rangeStart)) continue;
    const occurrenceStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), start.getHours(), start.getMinutes(), start.getSeconds());
    occurrences.push({
      ...event,
      startDateTime: occurrenceStart.toISOString(),
      endDateTime: new Date(occurrenceStart.getTime() + duration).toISOString(),
    });
  }
  return occurrences;
}
