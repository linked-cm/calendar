import type { CalRange, CalView } from './types.js';
import { instantFromZoned } from './tz.js';

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/**
 * The bounded recurrence/query window rendered by a calendar view.
 *
 * The cursor's local calendar date is the day shown (as the grids read it). With `tz`, the window's
 * edges are that zone's midnights, so a view displayed in another zone than the browser's asks for the
 * instants it actually shows; without it, the browser's midnights (unchanged).
 */
export function rangeForCalendarView(view: CalView, cursor: Date, tz?: string): CalRange {
  const local = localRangeForCalendarView(view, cursor);
  if (!tz) return local;
  const atMidnight = (date: Date) =>
    instantFromZoned(date.getFullYear(), date.getMonth() + 1, date.getDate(), 0, tz);
  return { start: atMidnight(local.start), end: atMidnight(local.end) };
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
