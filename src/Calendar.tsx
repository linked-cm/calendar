import React from 'react';
import type { CalEventData, CalEventSelect, CalResource, CalView } from './types.js';
import { TimeGrid } from './TimeGrid.js';
import { ResourceGrid } from './ResourceGrid.js';
import { EventPopover } from './EventPopover.js';
import { addCalendarDays, dayKey, dayKeyTz, dayMidday, formatTime, formatTimeZone, isCrossTz, zonedCalendarDate } from './tz.js';
import { registerPackageExport } from './package.js';
import { defaultCalendarText } from './translations.js';
import { Button } from '@_linked/primitives/components/Button';
import { Heading } from '@_linked/primitives/components/Heading';
import { IconButton } from '@_linked/primitives/components/IconButton';
import style from './Calendar.module.css';

// Calendar — the headless, themeable engine (generic; → @_linked/calendar). Controlled: events in,
// interactions out. Month / Week / Day / Agenda / Resource. Displays in the VIEWER's `timeZone`; events carry their
// own location tz, so a cross-tz event shows both times. Token-themed; colours resolved by the host.

const DAY = 24 * 60 * 60 * 1000;
// Localized short weekday names (Sun-first) derived from a BCP-47 locale. Jan 1 2023 was a Sunday.
const weekdayShort = (locale: string): string[] =>
  Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }));

// i18n by INJECTION — the engine stays framework-agnostic (no Tolgee import). The host passes a `locale`
// (drives Intl date/weekday names) and `labels` (the static chrome). Defaults keep it English standalone.
export interface CalLabels {
  today: string;
  previous: string;
  next: string;
  viewName: (v: CalView) => string; // Month | Week | Day | Agenda | Resources
  viewSwitcher: string; // aria-label for the view tablist
  loading: string;
  allDay: string;
  more: (n: number) => string; // "+N more"
  empty: string;
  resourceView: string;
  resourceEmpty: string;
  resourceColumnEmpty: string;
  unassigned: string;
  start: string;
  end: string;
  save: string;
  cancel: string;
  edit: string;
  /** Shown in the popover when a time edit's end is not after its start. Optional for older hosts. */
  endBeforeStart?: string;
  eventLocalTime: (time: string) => string;
  /** Added to a month day's accessible name when it has events, e.g. "Events: 2". Optional, so a host's complete
   *  label set from an earlier version still type-checks; the English default applies when it is absent. */
  dayEvents?: (n: number) => string;
  directions: string;
  join: string;
  share: string;
  checkIn: string;
  expand: string;
  close: string;
  continued: string;
  /** A month bar continuing a timed event from the previous week, e.g. "Standup (continued)". Optional, so an
   *  earlier host's label set still type-checks; the English default applies when it is absent. */
  continuedEvent?: (title: string) => string;
  confirm: string;
  interactionHint: string;
}
const defaultDayEvents = (n: number) => defaultCalendarText.dayEvents.replace('{count}', String(n));
const defaultContinuedEvent = (title: string) => defaultCalendarText.continuedEvent.replace('{title}', title);
const DEFAULT_LABELS: CalLabels = {
  today: defaultCalendarText.today,
  previous: defaultCalendarText.previous,
  next: defaultCalendarText.next,
  viewName: (v) => defaultCalendarText[v],
  viewSwitcher: defaultCalendarText.viewSwitcher,
  loading: defaultCalendarText.loading,
  allDay: defaultCalendarText.allDay,
  more: (n) => defaultCalendarText.more.replace('{count}', String(n)),
  empty: defaultCalendarText.empty,
  resourceView: defaultCalendarText.resourceView,
  resourceEmpty: defaultCalendarText.resourceEmpty,
  resourceColumnEmpty: defaultCalendarText.resourceColumnEmpty,
  unassigned: defaultCalendarText.unassigned,
  start: defaultCalendarText.start,
  end: defaultCalendarText.end,
  save: defaultCalendarText.save,
  cancel: defaultCalendarText.cancel,
  edit: defaultCalendarText.edit,
  endBeforeStart: defaultCalendarText.endBeforeStart,
  eventLocalTime: (time) => defaultCalendarText.eventLocalTime.replace('{time}', time),
  dayEvents: (n) => defaultDayEvents(n),
  continuedEvent: (title) => defaultContinuedEvent(title),
  directions: defaultCalendarText.directions,
  join: defaultCalendarText.join,
  share: defaultCalendarText.share,
  checkIn: defaultCalendarText.checkIn,
  expand: defaultCalendarText.expand,
  close: defaultCalendarText.close,
  continued: defaultCalendarText.continued,
  confirm: defaultCalendarText.confirm,
  interactionHint: defaultCalendarText.interactionHint,
};
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const weekOf = (d: Date, tz?: string) => {
  const c = zonedCalendarDate(d, tz);
  const start = addCalendarDays(c, -c.weekday);
  return Array.from({ length: 7 }, (_, i) => {
    const p = addCalendarDays(start, i);
    return dayMidday(p.y, p.mo, p.d, tz);
  });
};
const monthMatrix = (cursor: Date, tz?: string) => {
  const c = zonedCalendarDate(cursor, tz);
  const first = addCalendarDays({ y: c.y, mo: c.mo, d: 1 }, 0);
  const gridStart = addCalendarDays(first, -first.weekday);
  return Array.from({ length: 42 }, (_, i) => {
    const p = addCalendarDays(gridStart, i);
    return dayMidday(p.y, p.mo, p.d, tz);
  });
};

export interface CalendarProps {
  events: CalEventData[];
  /** Optional host-projected resources. Supplying this contract enables the Resource view tab. */
  resources?: readonly CalResource[];
  view: CalView;
  cursor: Date;
  timeZone?: string;
  onView: (v: CalView) => void;
  onCursor: (d: Date) => void;
  /** Expand → full detail (called from the quick popover's Expand). */
  onOpen?: (e: CalEventData) => void;
  /** optional Check-in quick action in the popover. */
  onCheckIn?: (e: CalEventData) => void;
  onMove?: (e: CalEventData, start: Date, end: Date) => void;
  onCreate?: (start: Date, end: Date) => void;
  /** host-supplied extra content for the quick popover (Serve: a compact coverage peek). `close` lets the
   *  extra dismiss the popover (e.g. after firing an action). */
  renderPopoverExtra?: (e: CalEventData, close: () => void) => React.ReactNode;
  loading?: boolean;
  /** BCP-47 locale for date/weekday formatting (default 'en-US'). */
  locale?: string;
  /** localized chrome strings (default English). */
  labels?: Partial<CalLabels>;
}

export const Calendar: React.FC<CalendarProps> = ({ events, resources, view, cursor, timeZone, onView, onCursor, onOpen, onCheckIn, onMove, onCreate, renderPopoverExtra, loading, locale = 'en-US', labels }) => {
  const today = new Date();
  const lab: CalLabels = { ...DEFAULT_LABELS, ...labels };
  const weekdays = React.useMemo(() => weekdayShort(locale), [locale]);
  // single click on an event → a quick-action popover anchored at the click; Expand opens the full detail
  const [pop, setPop] = React.useState<{ e: CalEventData; x: number; y: number } | null>(null);
  const returnFocusRef = React.useRef<HTMLElement | null>(null);
  const instanceId = React.useId();
  const headingId = `${instanceId}-heading`;
  const panelId = `${instanceId}-panel`;
  const tabId = (candidate: CalView) => `${instanceId}-${candidate}-tab`;
  const onSelect: CalEventSelect = (e, x, y, trigger) => {
    returnFocusRef.current = trigger ?? null;
    setPop({ e, x, y });
  };
  const closePopover = React.useCallback(() => {
    setPop(null);
    const trigger = returnFocusRef.current;
    returnFocusRef.current = null;
    if (!trigger) return;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => trigger.focus());
    } else {
      trigger.focus();
    }
  }, []);
  const step = (dir: number) => {
    const c = zonedCalendarDate(cursor, timeZone);
    if (view === 'week') {
      const next = addCalendarDays(c, dir * 7);
      onCursor(dayMidday(next.y, next.mo, next.d, timeZone));
    } else if (view === 'day' || view === 'resource') {
      const next = addCalendarDays(c, dir);
      onCursor(dayMidday(next.y, next.mo, next.d, timeZone));
    } else {
      const nextMonth = new Date(Date.UTC(c.y, c.mo - 1 + dir, 1));
      onCursor(dayMidday(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 1, timeZone));
    }
  };
  const heading =
    view === 'day' || view === 'resource'
      ? cursor.toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone })
      : view === 'week'
        ? (() => {
            const w = weekOf(cursor, timeZone);
            return `${w[0].toLocaleDateString(locale, { month: 'short', day: 'numeric', timeZone })} – ${w[6].toLocaleDateString(locale, { month: 'short', day: 'numeric', timeZone })}`;
          })()
        : cursor.toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone });

  const availableViews: CalView[] = resources
    ? ['month', 'week', 'day', 'agenda', 'resource']
    : ['month', 'week', 'day', 'agenda'];
  const selectViewTab = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % availableViews.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + availableViews.length) % availableViews.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = availableViews.length - 1;
    else return;
    event.preventDefault();
    onView(availableViews[next]);
    const tablist = event.currentTarget.parentElement;
    (tablist?.querySelectorAll<HTMLElement>('[role="tab"]')[next])?.focus();
  };

  return (
    <div className={style.cal} role="region" aria-labelledby={headingId}>
      <header className={style.head}>
        <div className={style.nav}>
          <IconButton type="button" variant="outline" size="small" className={style.navBtn} aria-label={lab.previous} onClick={() => step(-1)}>‹</IconButton>
          <Button type="button" variant="outline" size="small" className={style.today} onClick={() => onCursor(new Date())}>{lab.today}</Button>
          <IconButton type="button" variant="outline" size="small" className={style.navBtn} aria-label={lab.next} onClick={() => step(1)}>›</IconButton>
          <Heading as="h2" className={style.title} id={headingId} aria-live="polite" aria-atomic="true">{heading}</Heading>
        </div>
        <div className={style.views} role="tablist" aria-label={lab.viewSwitcher}>
          {availableViews.map((v, index) => (
            <Button key={v} id={tabId(v)} type="button" variant={view === v ? 'solid' : 'ghost'} size="small" role="tab" aria-selected={view === v} aria-controls={panelId} tabIndex={view === v ? 0 : -1} className={style.viewBtn} data-active={view === v || undefined} onClick={() => onView(v)} onKeyDown={(event) => selectViewTab(event, index)}>
              {lab.viewName(v)}
            </Button>
          ))}
        </div>
      </header>

      <div id={panelId} role="tabpanel" aria-labelledby={tabId(view)} className={style.panel}>
        {loading ? (
          <div className={style.empty} role="status" aria-live="polite">{lab.loading}</div>
        ) : view === 'month' ? (
          <MonthGrid cursor={cursor} events={events} today={today} tz={timeZone} locale={locale} weekdays={weekdays} more={lab.more} continuedEvent={lab.continuedEvent ?? defaultContinuedEvent} eventLocalTime={lab.eventLocalTime} dayEvents={lab.dayEvents ?? defaultDayEvents} onSelect={onSelect} onDayOpen={(d) => { onCursor(timeZone ? d : startOfDay(d)); onView('day'); }} />
        ) : view === 'agenda' ? (
          <Agenda cursor={cursor} events={events} today={today} tz={timeZone} weekdays={weekdays} allDayLabel={lab.allDay} emptyLabel={lab.empty} eventLocalTime={lab.eventLocalTime} locale={locale} onSelect={onSelect} />
        ) : view === 'resource' ? (
          <ResourceGrid cursor={cursor} events={events} resources={resources ?? []} labels={lab} tz={timeZone} onSelect={onSelect} />
        ) : (
          <TimeGrid days={view === 'day' ? [cursor] : weekOf(cursor, timeZone)} events={events} tz={timeZone} weekdays={weekdays} locale={locale} labels={lab} onSelect={onSelect} onMove={onMove} onCreate={onCreate} />
        )}
      </div>
      {(() => {
        const popEvent = pop ? events.find((e) => e.id === pop.e.id) : undefined;
        return popEvent ? (
          <EventPopover
            event={popEvent}
            x={pop!.x}
            y={pop!.y}
            tz={timeZone}
            labels={lab}
            onClose={closePopover}
            onExpand={(e) => onOpen?.(e)}
            onCheckIn={onCheckIn}
            onReschedule={onMove}
            extra={renderPopoverExtra?.(popEvent, closePopover)}
          />
        ) : null;
      })()}
    </div>
  );
};

registerPackageExport(Calendar);

// Month view — week-row spanning bars. A multi-day event renders as ONE continuous bar across exactly
// the days it covers (clamped per week); a single-day event is a one-column bar — so every item stays
// constrained to its day(s) and never bleeds into neighbours. Bars are lane-stacked per week; overflow
// past the lane cap becomes a per-day "+N more". Day-keys (YYYY-MM-DD, tz-resolved) drive placement.
const MONTH_LANE_CAP = 4;
const MONTH_DOT_CAP = 3;
const MonthGrid: React.FC<{ cursor: Date; events: CalEventData[]; today: Date; tz?: string; locale: string; weekdays: string[]; more: (n: number) => string; continuedEvent: (title: string) => string; eventLocalTime: CalLabels['eventLocalTime']; dayEvents: (n: number) => string; onSelect?: CalEventSelect; onDayOpen?: (d: Date) => void }> = ({ cursor, events, today, tz, locale, weekdays, more, continuedEvent, eventLocalTime, dayEvents, onSelect, onDayOpen }) => {
  const days = monthMatrix(cursor, tz);
  const cursorCal = zonedCalendarDate(cursor, tz);
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7));
  const todayKey = dayKeyTz(today, tz);
  const startKeyOf = (e: CalEventData) => dayKeyTz(e.start, tz);
  const endKeyOf = (e: CalEventData) => dayKeyTz(new Date(e.end.getTime() - 1), tz); // inclusive last day

  return (
    <div className={style.month}>
      <div className={style.dowRow}>
        {weekdays.map((w) => (
          <div key={w} className={style.dow}>{w}</div>
        ))}
      </div>
      {weeks.map((week, wi) => {
        const keys = week.map((d) => dayKeyTz(d, tz));
        const wStart = keys[0];
        const wEnd = keys[6];
        // events intersecting this week → bar segments (clamped to the week), lane-stacked
        const segs = events
          .filter((e) => endKeyOf(e) >= wStart && startKeyOf(e) <= wEnd)
          .map((e) => {
            const sk = startKeyOf(e);
            const ek = endKeyOf(e);
            let s = sk < wStart ? 0 : keys.indexOf(sk);
            let en = ek > wEnd ? 6 : keys.indexOf(ek);
            if (s < 0) s = 0;
            if (en < 0) en = 6;
            if (en < s) en = s;
            return { e, s, en, span: en - s + 1, fromPreviousWeek: sk < wStart };
          })
          .sort((a, b) => a.s - b.s || b.span - a.span || a.e.start.getTime() - b.e.start.getTime());
        const laneEnds: number[] = [];
        const placed = segs.map((it) => {
          let lane = laneEnds.findIndex((end) => it.s > end);
          if (lane === -1) {
            lane = laneEnds.length;
            laneEnds.push(it.en);
          } else laneEnds[lane] = it.en;
          return { ...it, lane };
        });
        const visible = placed.filter((p) => p.lane < MONTH_LANE_CAP);
        const hiddenPerDay = week.map((_, di) => placed.filter((p) => p.lane >= MONTH_LANE_CAP && p.s <= di && p.en >= di).length);
        // Every event on each day, for the narrow layout (dots in place of bars) and the day's accessible name.
        const onDay = week.map((_, di) => placed.filter((p) => p.s <= di && p.en >= di).sort((a, b) => a.e.start.getTime() - b.e.start.getTime()));

        return (
          <div key={wi} className={style.mWeek}>
            {week.map((d, di) => {
              const cd = zonedCalendarDate(d, tz);
              const dKey = dayKey(cd.y, cd.mo, cd.d);
              return (
                <Button key={d.toISOString()} type="button" variant="solid" className={style.mCell} data-out={cd.mo !== cursorCal.mo || undefined} data-today={dKey === todayKey || undefined} aria-label={`${d.toLocaleDateString(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: tz })}${onDay[di].length ? `, ${dayEvents(onDay[di].length)}` : ''}`} onClick={() => onDayOpen?.(d)}>
                  <div className={style.mDate}>{cd.d}</div>
                  {hiddenPerDay[di] > 0 && <div className={style.mMore}>{more(hiddenPerDay[di])}</div>}
                  {/* narrow calendars: dots stand in for the bars; the day opens on tap */}
                  {onDay[di].length > 0 && (
                    <span className={style.mDots} aria-hidden="true">
                      {onDay[di].slice(0, MONTH_DOT_CAP).map((p) => (
                        <span key={p.e.id} className={style.mDayDot} style={{ ['--c' as string]: p.e.accent ?? p.e.color ?? 'var(--control-accent)' }} />
                      ))}
                      {onDay[di].length > MONTH_DOT_CAP && <span className={style.mDotsMore}>+{onDay[di].length - MONTH_DOT_CAP}</span>}
                    </span>
                  )}
                </Button>
              );
            })}
            {/* event bars overlay the cells; pointer-events fall through empty areas so the day still opens */}
            <div className={style.mBars}>
              {visible.map((p) => {
                const cross = isCrossTz(p.e.start, p.e.tz, tz);
                const multi = p.span > 1 || p.e.allDay;
                // Only the first week owns a timed event's start, regardless of the bar width.
                const label = p.e.allDay ? p.e.title
                  : p.fromPreviousWeek ? continuedEvent(p.e.title)
                  : `${formatTime(p.e.start, tz, locale)} ${p.e.title}`;
                return (
                  <Button
                    key={p.e.id}
                    type="button"
                    variant="solid"
                    size="small"
                    className={style.mBar}
                    data-multi={multi || undefined}
                    style={{ left: `calc(${(p.s / 7) * 100}% + 3px)`, width: `calc(${(p.span / 7) * 100}% - 6px)`, top: `calc(var(--m-date-h) + ${p.lane} * (var(--m-bar-h) + 2px))`, ['--c' as string]: p.e.color ?? 'var(--control-accent)', ['--a' as string]: p.e.accent ?? p.e.color ?? 'var(--control-accent)' }}
                    onClick={(ev) => { ev.stopPropagation(); onSelect?.(p.e, ev.clientX, ev.clientY, ev.currentTarget); }}
                    title={cross ? `${p.e.title} — ${eventLocalTime(formatTimeZone(p.e.start, p.e.tz))}` : p.e.title}
                  >
                    <span className={style.mDot} />
                    <span className={style.mBarText}>{label}</span>
                    {p.e.alert && <span className={style.alertDot} data-tone={p.e.alert.tone} title={p.e.alert.label} role="img" aria-label={p.e.alert.label} />}
                  </Button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Agenda: React.FC<{ cursor: Date; events: CalEventData[]; today: Date; tz?: string; weekdays: string[]; allDayLabel: string; emptyLabel: string; eventLocalTime: CalLabels['eventLocalTime']; locale: string; onSelect?: CalEventSelect }> = ({ cursor, events, today, tz, weekdays, allDayLabel, emptyLabel, eventLocalTime, locale, onSelect }) => {
  const cursorCal = zonedCalendarDate(cursor, tz);
  const inMonth = events.filter((e) => {
    const k = dayKeyTz(e.start, tz);
    return k >= dayKey(cursorCal.y, cursorCal.mo, 1) && k <= dayKey(cursorCal.y, cursorCal.mo, 31);
  }).sort((a, b) => a.start.getTime() - b.start.getTime());
  const groups: { key: string; weekday: number; day: number; items: CalEventData[] }[] = [];
  for (const e of inMonth) {
    const z = zonedCalendarDate(e.start, tz);
    const k = dayKey(z.y, z.mo, z.d);
    const last = groups[groups.length - 1];
    if (last && last.key === k) last.items.push(e);
    else groups.push({ key: k, weekday: z.weekday, day: z.d, items: [e] });
  }
  if (!groups.length) return <div className={style.empty} role="status">{emptyLabel}</div>;
  const todayKey = dayKeyTz(today, tz);
  // One time-column width for every row, wider when any row also shows the event's own time.
  const anyCross = inMonth.some((e) => !e.allDay && isCrossTz(e.start, e.tz, tz));
  return (
    <div className={style.agenda} data-cross={anyCross || undefined}>
      {groups.map((g) => (
        <div key={g.key} className={style.agDay}>
          <div className={style.agDate} data-today={g.key === todayKey || undefined}>
            <div className={style.agDow}>{weekdays[g.weekday]}</div>
            <div className={style.agNum}>{g.day}</div>
          </div>
          <div className={style.agItems}>
            {g.items.map((e) => {
              const cross = isCrossTz(e.start, e.tz, tz);
              return (
                <Button
                  key={e.id}
                  type="button"
                  variant="solid"
                  className={style.agItem}
                  style={{ ['--c' as string]: e.color ?? 'var(--control-accent)' }}
                  onClick={(ev) => onSelect?.(e, ev.clientX, ev.clientY, ev.currentTarget)}
                >
                  <span className={style.agBar} style={{ background: e.accent ?? e.color ?? 'var(--control-accent)' }} />
                  <span className={style.agTime}>
                    {e.allDay ? allDayLabel : formatTime(e.start, tz)}
                    {cross && <span className={style.agCross}>{eventLocalTime(formatTimeZone(e.start, e.tz))}</span>}
                  </span>
                  <span className={style.agTitle}>{e.title}</span>
                  {e.alert && <span className={style.alertDot} data-tone={e.alert.tone} title={e.alert.label} role="img" aria-label={e.alert.label} />}
                  {e.location && <span className={style.agLoc}>{e.location}</span>}
                </Button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
