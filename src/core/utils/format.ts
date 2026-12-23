import { AppConfig } from '../config/appConfig';

/**
 * App-wide display locale — India / English only (founder decision 2026-11-22).
 * 'en-IN' renders dates as DD/MM/YYYY. Never call toLocaleDateString() without it:
 * a bare call follows the browser's locale (often en-US → MM/DD/YYYY).
 */
export const APP_LOCALE = AppConfig.defaultLocale;

/**
 * Calendar date in the device's local time as YYYY-MM-DD (what DateOnly API params expect).
 * Never use `toISOString().split('T')[0]` for "today": that is the UTC date, which in India is
 * still yesterday between 00:00 and 05:30 IST.
 */
export const toLocalIsoDate = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Monday of the week that contains `date`, as YYYY-MM-DD in local time. The reports API accepts only a Monday
 * as weekStartDate (ReportService.ResolveWeekStartDateAsync → 400 Invalid_Week_Start otherwise; MOB-006).
 */
export const startOfWeekMonday = (date: Date = new Date()): string => {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - daysSinceMonday);
  return toLocalIsoDate(monday);
};

/**
 * A `<input type="datetime-local">` value ("YYYY-MM-DDTHH:mm", device local time) as a UTC ISO string with Z.
 * The API stores timestamptz: a value sent without an offset was saved as UTC and came back 5:30 later in IST
 * (MOB-001). Returns '' for an empty or invalid value.
 */
export const localInputToUtcIso = (value: string | null | undefined): string => {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
};

/** "DoctorAppointment" → "Doctor visit", "SchoolEvent" → "School Event" (same rule as the calendar screens). */
export const formatEventTypeLabel = (value: string | null | undefined): string =>
  (value ?? '')
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .replace('Doctor Appointment', 'Doctor visit')
    .replace('Family Travel', 'Family plan');

const RUPEE_UNITS = new Set(['₹', 'rs', 'rs.', 'inr', 'rupee', 'rupees']);

/**
 * A goal amount in its unit, Indian digit grouping: ₹2,000 for rupees, "20 books" for anything else.
 * FF-131: progress read "450 / 2000 ₹" with the currency after the number.
 */
export const formatGoalAmount = (value: number, unit: string | null | undefined): string => {
  const amount = Number.isFinite(value) ? value.toLocaleString('en-IN') : String(value);
  const trimmed = (unit ?? '').trim();
  if (RUPEE_UNITS.has(trimmed.toLowerCase())) return `₹${amount}`;
  return trimmed ? `${amount} ${trimmed}` : amount;
};

/** "1 student", "2 students" (FF-176 UX-32). */
export const plural = (count: number, singular: string, pluralForm = `${singular}s`): string =>
  `${count} ${count === 1 ? singular : pluralForm}`;

/** "00:16:00" or "18:05" -> "12:16 am" / "6:05 pm". Anything else is returned unchanged. */
export const formatClock = (value: string | null | undefined): string => {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value ?? '');
  if (!match) return value ?? '';
  const hours = Number(match[1]);
  if (hours > 23) return value ?? '';
  const suffix = hours >= 12 ? 'pm' : 'am';
  return `${hours % 12 === 0 ? 12 : hours % 12}:${match[2]} ${suffix}`;
};

const DAY_NAMES: Record<string, string> = { MO: 'Mon', TU: 'Tue', WE: 'Wed', TH: 'Thu', FR: 'Fri', SA: 'Sat', SU: 'Sun' };

/** "FREQ=WEEKLY;BYDAY=MO,WE,FR" -> "Weekly on Mon, Wed, Fri" (FF-176 UX-26). Unknown rules are shown as "Repeats". */
export const describeRecurrence = (rule: string | null | undefined): string => {
  if (!rule) return '';
  const parts = Object.fromEntries(rule.split(';').map((piece) => piece.split('=') as [string, string]));
  const interval = Number(parts.INTERVAL ?? 1);
  const every = interval > 1;
  const days = (parts.BYDAY ?? '').split(',').map((day) => DAY_NAMES[day.replace(/^[-+\d]+/, '')]).filter(Boolean);
  switch (parts.FREQ) {
    case 'DAILY': return every ? `Every ${interval} days` : 'Daily';
    case 'WEEKLY': return `${every ? `Every ${interval} weeks` : 'Weekly'}${days.length ? ` on ${days.join(', ')}` : ''}`;
    case 'MONTHLY': return every ? `Every ${interval} months` : 'Monthly';
    case 'YEARLY': return 'Yearly';
    default: return 'Repeats';
  }
};

/** +5 / -40 / 0 (never "-0"). */
export const formatSignedCoins = (amount: number): string => (amount > 0 ? `+${amount}` : amount < 0 ? `-${Math.abs(amount)}` : '0');
