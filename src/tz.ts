// Timezone helpers (Intl-based, no deps) — render the calendar in a CHOSEN tz regardless of the
// browser's, so an LA event shows at 9am for everyone. Generic; → @_linked/calendar.

export interface ZonedParts {
  y: number;
  mo: number; // 1-12
  d: number;
  hour: number; // 0-23
  minute: number;
  second: number;
  weekday: number; // 0=Sun
}

export interface ZonedWallTime {
  y: number;
  mo: number; // 1-12
  d: number;
  hour: number; // 0-23
  minute: number;
  second?: number;
}

const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Wall-clock parts of an instant in the given tz (or the browser's if omitted). */
export function zonedParts(date: Date, tz?: string): ZonedParts {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, weekday: 'short' });
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) p[part.type] = part.value;
  return { y: +p.year, mo: +p.month, d: +p.day, hour: p.hour === '24' ? 0 : +p.hour, minute: +p.minute, second: +p.second, weekday: WD[p.weekday] ?? 0 };
}

/** `Date.UTC`, except that a year below 100 stays that year (Date.UTC reads 50 as 1950). */
function utcMs(y: number, mo: number, d = 1, h = 0, mi = 0, sec = 0): number {
  const date = new Date(0);
  date.setUTCFullYear(y, mo, d);
  return date.getTime() + ((h * 60 + mi) * 60 + sec) * 1000;
}

export const dayKey = (y: number, mo: number, d: number) => `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Calendar date + weekday of `date` in `tz`, or in the browser's local zone when `tz` is omitted. */
export function zonedCalendarDate(date: Date, tz?: string): { y: number; mo: number; d: number; weekday: number } {
  if (tz) {
    const z = zonedParts(date, tz);
    return { y: z.y, mo: z.mo, d: z.d, weekday: z.weekday };
  }
  return { y: date.getFullYear(), mo: date.getMonth() + 1, d: date.getDate(), weekday: date.getDay() };
}

/** Step a civil calendar date `(y, mo, d)` by `deltaDays` using pure UTC calendar math. */
export function addCalendarDays(parts: { y: number; mo: number; d: number }, deltaDays: number): { y: number; mo: number; d: number; weekday: number } {
  const dt = new Date(utcMs(parts.y, parts.mo - 1, parts.d + deltaDays));
  return { y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate(), weekday: dt.getUTCDay() };
}

/** Noon on `(y, mo, d)` in `tz` (or browser local when omitted), so formatting/bucketing stays on that civil day. */
export function dayMidday(y: number, mo: number, d: number, tz?: string): Date {
  return tz ? instantFromZoned(y, mo, d, 12 * 60, tz) : new Date(y, mo - 1, d, 12);
}

/** Calendar day (Y-M-D) of an instant, in the given tz. Use to bucket events into day cells. */
export function dayKeyTz(date: Date, tz?: string): string {
  const z = zonedCalendarDate(date, tz);
  return dayKey(z.y, z.mo, z.d);
}

/** Minutes since local midnight (in tz) — for vertical positioning in a time grid. */
export function minutesIntoDay(date: Date, tz?: string): number {
  const z = zonedParts(date, tz);
  return z.hour * 60 + z.minute;
}

/** "9:00 AM" in the given tz, formatted for the given BCP-47 locale (default 'en-US'). */
export function formatTime(date: Date, tz?: string, locale = 'en-US'): string {
  return date.toLocaleTimeString(locale, { timeZone: tz, hour: 'numeric', minute: '2-digit' });
}

/** "9:00 AM PDT" — time + short zone name, for the cross-timezone heads-up. */
export function formatTimeZone(date: Date, tz?: string): string {
  return date.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
}

/** The viewer's current IANA tz (browser default). */
export function viewerTz(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

/** True when the event's location tz resolves to a different wall-clock than the viewer's tz for `date`. */
export function isCrossTz(date: Date, eventTz: string | undefined, viewer: string | undefined): boolean {
  if (!eventTz || !viewer || eventTz === viewer) return false;
  return formatTime(date, eventTz) !== formatTime(date, viewer) || dayKeyTz(date, eventTz) !== dayKeyTz(date, viewer);
}

/** "YYYY-MM-DDTHH:MM" wall-clock in tz — value for an <input type="datetime-local">. */
export function inputValue(date: Date, tz?: string): string {
  const z = zonedParts(date, tz);
  return `${dayKey(z.y, z.mo, z.d)}T${String(z.hour).padStart(2, '0')}:${String(z.minute).padStart(2, '0')}`;
}

/** Parse an <input type="datetime-local"> value ("YYYY-MM-DDTHH:MM") as wall-clock in tz → instant. */
export function instantFromInput(value: string, tz?: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  return instantFromZoned(+m[1], +m[2], +m[3], +m[4] * 60 + +m[5], tz);
}

/** Build an absolute instant from a tz day + minutes-into-day. Used when a drag/select produces a new
 *  wall-clock time in the display tz and we need the UTC instant to persist. `minutes` may run past the
 *  day (1440 is the next midnight). Delegates to `instantFromZonedWallTime`: an earlier "rough day drift"
 *  shortcut put a late 31 December east of UTC up to six days late. */
export function instantFromZoned(y: number, mo: number, d: number, minutes: number, tz?: string): Date {
  const day = new Date(utcMs(y, mo - 1, d, 0, minutes));
  return instantFromZonedWallTime({
    y: day.getUTCFullYear(),
    mo: day.getUTCMonth() + 1,
    d: day.getUTCDate(),
    hour: day.getUTCHours(),
    minute: day.getUTCMinutes(),
  }, tz);
}

/**
 * Each end of a span resolved from its OWN wall time, so a span across a change of clocks ends at the
 * wall time it says (22:00 to 10:00 overnight stays 10:00). Only when that leaves the end not after the
 * start, which a span starting inside a spring-forward gap does (02:00-03:00 New York), does the end
 * keep the span's wall-clock length from the start instead (60 minutes).
 */
function resolveSpan(start: Date, end: Date, wallLengthMinutes: number): { start: Date; end: Date } {
  return end.getTime() > start.getTime()
    ? { start, end }
    : { start, end: new Date(start.getTime() + wallLengthMinutes * 60_000) };
}

/** A wall-clock span on one tz day as a real interval (`resolveSpan`). `null` when it is not positive. */
export function intervalFromZonedSpan(
  y: number, mo: number, d: number, fromMinutes: number, toMinutes: number, tz?: string,
): { start: Date; end: Date } | null {
  if (!(toMinutes > fromMinutes)) return null;
  return resolveSpan(
    instantFromZoned(y, mo, d, fromMinutes, tz),
    instantFromZoned(y, mo, d, toMinutes, tz),
    toMinutes - fromMinutes,
  );
}

/** When `value` falls inside a fall-back DST overlap, return its second (later-offset) instant. */
export function laterAmbiguousInstant(value: string, tz?: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const target = utcMs(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const first = instantFromZonedWallTime({ y: +m[1], mo: +m[2], d: +m[3], hour: +m[4], minute: +m[5] }, tz);
  for (const probeHours of [2, 3]) {
    const probe = first.getTime() + probeHours * 3600_000;
    const laterOffset = wallMs(probe, tz) - probe;
    const candidate = target - laterOffset;
    if (candidate > first.getTime() && wallMs(candidate, tz) === target) {
      return new Date(candidate);
    }
  }
  return null;
}

/** Two `datetime-local` values as a real interval (`resolveSpan`). Handles events crossing a fall-back
 *  overlap where the end wall time is not numerically greater than the start wall time (e.g. 01:45 EDT
 *  to 01:15 EST). `null` when either is unreadable or no valid positive interval exists. */
export function intervalFromInputs(startValue: string, endValue: string, tz?: string): { start: Date; end: Date } | null {
  const wall = (value: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
    return m ? utcMs(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60_000 : NaN;
  };
  const length = wall(endValue) - wall(startValue);
  const start = instantFromInput(startValue, tz);
  const end = instantFromInput(endValue, tz);
  if (!start || !end || !Number.isFinite(length)) return null;
  if (length <= 0) {
    const laterEnd = laterAmbiguousInstant(endValue, tz);
    if (laterEnd && laterEnd.getTime() > start.getTime()) {
      return { start, end: laterEnd };
    }
    return null;
  }
  return resolveSpan(start, end, length);
}

function wallMs(ms: number, tz?: string): number {
  const z = zonedParts(new Date(ms), tz);
  return utcMs(z.y, z.mo - 1, z.d, z.hour, z.minute, z.second);
}

/** Convert wall-clock parts (including seconds) in `tz` to a real UTC instant via Intl offset probing.
 *  Spring-forward DST gaps resolve using the pre-gap offset (matching RFC 5545 §3.3.5 / schedule kernel);
 *  ambiguous fall-back times resolve to the earlier instant. */
export function instantFromZonedWallTime(parts: ZonedWallTime, tz?: string): Date {
  const target = utcMs(parts.y, parts.mo - 1, parts.d, parts.hour, parts.minute, parts.second ?? 0);
  if (tz === 'UTC') return new Date(target);

  let guess = target;
  let firstNotBefore = Infinity;

  for (let i = 0; i < 8; i++) {
    const wall = wallMs(guess, tz);
    const delta = wall - target;
    if (delta === 0) {
      // Check two hours back to detect whether a fall-back transition produced an earlier matching instant.
      const prev = guess - 2 * 3600_000;
      const earlier = target - (wallMs(prev, tz) - prev);
      if (earlier < guess && wallMs(earlier, tz) === target) {
        return new Date(earlier);
      }
      return new Date(guess);
    }
    if (wall >= target && guess < firstNotBefore) {
      firstNotBefore = guess;
    }
    guess -= delta;
  }

  if (wallMs(guess, tz) >= target && guess < firstNotBefore) {
    firstNotBefore = guess;
  }
  return new Date(Number.isFinite(firstNotBefore) ? firstNotBefore : guess);
}
