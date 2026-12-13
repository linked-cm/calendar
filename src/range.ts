import type { CalRange, CalView } from './types.js';
import { addCalendarDays, instantFromZoned, zonedCalendarDate } from './tz.js';

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/**
 * The bounded recurrence/query window rendered by a calendar view.
 *
 * With `tz`, the cursor is read in `tz` and the window's edges are that zone's midnights, so a view
 * displayed in another zone than the browser's asks for the instants it actually shows regardless of
 * the browser's local timezone; without `tz`, the browser's local calendar date and midnights apply.
 */
export function rangeForCalendarView(view: CalView, cursor: Date, tz?: string): CalRange {
  if (!tz) return localRangeForCalendarView(view, cursor);
  const c = zonedCalendarDate(cursor, tz);
  const atMidnight = (p: { y: number; mo: number; d: number }) =>
    instantFromZoned(p.y, p.mo, p.d, 0, tz);
  if (view === 'day' || view === 'resource') {
    return { start: atMidnight(c), end: atMidnight(addCalendarDays(c, 1)) };
  }
  if (view === 'week') {
    const start = addCalendarDays(c, -c.weekday);
    return { start: atMidnight(start), end: atMidnight(addCalendarDays(start, 7)) };
  }
  if (view === 'agenda') {
    const start = { y: c.y, mo: c.mo, d: 1 };
    const end = c.mo === 12 ? { y: c.y + 1, mo: 1, d: 1 } : { y: c.y, mo: c.mo + 1, d: 1 };
    return { start: atMidnight(start), end: atMidnight(end) };
  }
  const first = addCalendarDays({ y: c.y, mo: c.mo, d: 1 }, 0);
  const start = addCalendarDays(first, -first.weekday);
  return { start: atMidnight(start), end: atMidnight(addCalendarDays(start, 42)) };
}

function localRangeForCalendarView(view: CalView, cursor: Date): CalRange {
  if (view === 'day' || view === 'resource') {
    const start = startOfDay(cursor);
    return { start, end: addDays(start, 1) };
  }
  if (view === 'week') {
    const day = startOfDay(cursor);
    const start = addDays(day, -day.getDay());
    return { start, end: addDays(start, 7) };
  }
  if (view === 'agenda') {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    return { start, end: new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1) };
  }

  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = addDays(first, -first.getDay());
  return { start, end: addDays(start, 42) };
}
