import React from 'react';
import { readFile } from 'node:fs/promises';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Calendar, movableNow, type CalLabels } from '../src/index.js';
import { EventPopover } from '../src/EventPopover.js';

const labels: CalLabels = {
  today: 'Today',
  previous: 'Previous',
  next: 'Next',
  viewName: (view) => view,
  viewSwitcher: 'Calendar view',
  loading: 'Loading calendar',
  allDay: 'All day',
  more: (count) => `${count} more`,
  empty: 'No events',
  resourceView: 'Schedule by resource',
  resourceEmpty: 'No resources',
  resourceColumnEmpty: 'No events assigned',
  unassigned: 'Unassigned',
  start: 'Start',
  end: 'End',
  save: 'Save',
  cancel: 'Cancel',
  edit: 'Edit',
  eventLocalTime: (time) => `Event local time ${time}`,
  directions: 'Directions',
  join: 'Join',
  share: 'Share',
  checkIn: 'Check in',
  expand: 'Open details',
  close: 'Close',
  continued: 'Continued',
  confirm: 'Confirm',
  interactionHint: 'Open or move event',
};

const event = {
  id: 'event:river',
  title: 'River restoration',
  start: new Date('2026-08-03T10:00:00.000Z'),
  end: new Date('2026-08-03T12:00:00.000Z'),
  location: 'Riverside park',
};

describe('@_linked/calendar accessibility contract', () => {
  it('renders one labelled region with roving tabs and a linked tabpanel', () => {
    const html = renderToStaticMarkup(
      <Calendar
        events={[event]}
        view="month"
        cursor={new Date('2026-08-03T00:00:00.000Z')}
        timeZone="UTC"
        locale="en-US"
        labels={labels}
        onView={() => undefined}
        onCursor={() => undefined}
      />,
    );

    expect(html).toMatch(/role="region" aria-labelledby="[^"]+-heading"/);
    expect(html).toContain('role="tablist" aria-label="Calendar view"');
    expect(html.match(/role="tab"/g)).toHaveLength(4);
    expect(html).toMatch(/role="tab" aria-selected="true" aria-controls="[^"]+-panel" tabindex="0"/);
    expect(html.match(/role="tab" aria-selected="false" aria-controls="[^"]+-panel" tabindex="-1"/g)).toHaveLength(3);
    expect(html).toMatch(/role="tabpanel" aria-labelledby="[^"]+-month-tab"/);
    // A day with events says how many; the dots that show them on narrow calendars are hidden from assistive tech.
    expect(html).toContain('aria-label="Monday, August 3, 2026, Events: 1"');
    expect(html).toContain('aria-label="Tuesday, August 4, 2026"');
    expect(html).toMatch(/class="[^"]*mDots[^"]*" aria-hidden="true"/);
  });

  it('marks the selected view as a solid tab and the others as ghost tabs', () => {
    const html = renderToStaticMarkup(
      <Calendar events={[]} view="week" cursor={new Date('2026-08-03T00:00:00.000Z')} labels={labels} onView={() => undefined} onCursor={() => undefined} />,
    );
    const tabs = [...html.matchAll(/<button class="([^"]+)"[^>]*role="tab" aria-selected="(true|false)"/g)];
    expect(tabs).toHaveLength(4);
    for (const [, cls, selected] of tabs) {
      expect(cls, `selected=${selected}`).toMatch(selected === 'true' ? /_solid_/ : /_ghost_/);
    }
  });

  it('caps a month day at three dots plus a count, and uses the host label for the day name', () => {
    const day = new Date('2026-08-03T10:00:00.000Z');
    const events = Array.from({ length: 5 }, (_, i) => ({
      id: `e${i}`,
      title: `Event ${i}`,
      start: new Date(day.getTime() + i * 3600000),
      end: new Date(day.getTime() + i * 3600000 + 1800000),
      tz: 'UTC',
    }));
    const html = renderToStaticMarkup(
      <Calendar events={events} view="month" cursor={day} timeZone="UTC" locale="en-US" labels={{ ...labels, dayEvents: (n) => `${n} items` }} onView={() => undefined} onCursor={() => undefined} />,
    );
    expect(html).toContain('aria-label="Monday, August 3, 2026, 5 items"');
    const dots = /<span class="[^"]*mDots[^"]*" aria-hidden="true">(.*?)<\/span><\/button>/.exec(html)?.[1] ?? '';
    expect(dots.match(/mDayDot/g)).toHaveLength(3);
    expect(dots).toContain('+2');
  });

  it('marks loading and empty views as polite status updates', () => {
    const loading = renderToStaticMarkup(
      <Calendar events={[]} view="week" cursor={new Date('2026-08-03T00:00:00.000Z')} labels={labels} loading onView={() => undefined} onCursor={() => undefined} />,
    );
    const empty = renderToStaticMarkup(
      <Calendar events={[]} view="agenda" cursor={new Date('2026-08-03T00:00:00.000Z')} labels={labels} onView={() => undefined} onCursor={() => undefined} />,
    );

    expect(loading).toContain('role="status" aria-live="polite"');
    expect(empty).toMatch(/role="status"[^>]*>No events/);
  });

  it('renders the quick card as a labelled modal with an explicit close control', () => {
    const html = renderToStaticMarkup(
      <EventPopover
        event={event}
        x={100}
        y={100}
        tz="UTC"
        labels={labels}
        onClose={() => undefined}
        onExpand={() => undefined}
        onReschedule={() => undefined}
      />,
    );

    expect(html).toMatch(/role="dialog" aria-modal="true" aria-labelledby="[^"]+" tabindex="-1"/);
    expect(html).toContain('aria-label="Close"');
    expect(html).toContain('tabindex="-1" aria-hidden="true"');
    expect(html).toContain('River restoration');
  });

  it('keeps keyboard activation, focus trapping, Escape close, and focus restoration wired', async () => {
    const [calendar, popover, timeGrid] = await Promise.all([
      readFile(new URL('../src/Calendar.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/EventPopover.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../src/TimeGrid.tsx', import.meta.url), 'utf8'),
    ]);

    expect(calendar).toContain("event.key === 'ArrowRight'");
    expect(calendar).toContain('requestAnimationFrame(() => trigger.focus())');
    expect(popover).toContain("event.key === 'Escape'");
    expect(popover).toContain("event.key !== 'Tab'");
    expect(popover).toContain('closeRef.current?.focus()');
    expect(timeGrid).toContain('if (ev.detail !== 0) return');
  });

  // Review P2-C3: in a mixed view, the host says per event whether the viewer may move it.
  it('offers Edit and resize only on events the host lets the viewer move', () => {
    const popover = (meta?: Record<string, unknown>) => renderToStaticMarkup(
      <EventPopover event={{ ...event, meta }} x={0} y={0} tz="UTC" labels={labels} onClose={() => undefined} onExpand={() => undefined} onReschedule={() => undefined} />,
    );
    expect(popover({ canMove: false })).not.toContain('>Edit<');
    expect(popover()).toContain('>Edit<');
    expect(popover({ canMove: true })).toContain('>Edit<');
    // The cursor is the local calendar date shown (noon, so every browser zone agrees it is 3 August).
    const grid = (meta?: Record<string, unknown>) => renderToStaticMarkup(
      <Calendar events={[{ ...event, tz: 'UTC', meta }]} view="day" cursor={new Date('2026-08-03T12:00:00.000Z')} timeZone="UTC" labels={labels} onView={() => undefined} onCursor={() => undefined} onMove={() => undefined} />,
    );
    expect(grid({ canMove: false })).not.toMatch(/tgResize/);
    expect(grid()).toMatch(/tgResize/);
    // Adversarial F4: only an absent value or the boolean true allows moving.
    for (const value of ['false', 0, null, 'true', 1]) {
      expect(grid({ canMove: value }), String(value)).not.toMatch(/tgResize/);
    }
    expect(grid({ canMove: true })).toMatch(/tgResize/);
  });

  // Adversarial F1/F3: every move path (drag after 8px, long press, resize, Confirm, popover Save) asks
  // movableNow, which reads the event as the host passes it NOW.
  it('refuses a move once the host has revoked canMove, even mid-gesture', () => {
    const before = { ...event, meta: {} };
    const revoked = [{ ...event, meta: { canMove: false } }];
    expect(movableNow(revoked, before, true)).toBe(false);
    expect(movableNow([{ ...event, meta: { canMove: 'false' } }], before, true)).toBe(false);
    expect(movableNow([], before, true)).toBe(false);
    // controls: an unlocked event moves; nothing moves without a move handler
    expect(movableNow([before], before, true)).toBe(true);
    expect(movableNow([before], before, false)).toBe(false);
  });
});

describe('month bars in the viewer’s time zone', () => {
  function bars(
    start: string,
    end: string,
    allDay = false,
    extra: { locale?: string; labels?: React.ComponentProps<typeof Calendar>['labels'] } = {},
  ) {
    const html = renderToStaticMarkup(
      <Calendar
        events={[{ ...event, start: new Date(start), end: new Date(end), allDay }]}
        view="month"
        cursor={new Date('2026-12-15T12:00:00Z')}
        timeZone="Asia/Makassar"
        labels={extra.labels ?? labels}
        locale={extra.locale}
        onView={() => undefined}
        onCursor={() => undefined}
      />,
    );
    return [...html.matchAll(/<span class="[^"]*mBarText[^"]*">([^<]+)<\/span>/g)].map((match) => match[1]);
  }

  it('shows the start time for a meeting crossing local midnight', () => {
    expect(bars('2026-12-16T15:30:00Z', '2026-12-16T16:30:00Z')).toEqual(['11:30 PM River restoration']);
  });

  it('uses the continuation label on a new week without repeating the start time', () => {
    expect(bars('2026-12-19T15:30:00Z', '2026-12-19T16:30:00Z')).toEqual([
      '11:30 PM River restoration', 'River restoration (continued)',
    ]);
  });

  it('does not add a continuation for an exclusive midnight end', () => {
    expect(bars('2026-12-19T15:30:00Z', '2026-12-19T16:00:00Z')).toEqual(['11:30 PM River restoration']);
  });

  it('keeps all-day events free of clock times', () => {
    expect(bars('2026-12-15T16:00:00Z', '2026-12-17T16:00:00Z', true)).toEqual(['River restoration']);
  });

  it('formats the start time in the calendar locale', () => {
    expect(bars('2026-12-19T15:30:00Z', '2026-12-19T16:30:00Z', false, { locale: 'de-DE' })).toEqual([
      '23:30 River restoration', 'River restoration (continued)',
    ]);
  });

  it('lets a translation word and order the continuation', () => {
    const custom = { ...labels, continuedEvent: (title: string) => `Fortsetzung: ${title}` };
    expect(bars('2026-12-19T15:30:00Z', '2026-12-19T16:30:00Z', false, { labels: custom })).toEqual([
      '11:30 PM River restoration', 'Fortsetzung: River restoration',
    ]);
  });

  it('falls back to the default continuation when the label is explicitly undefined', () => {
    const partial = { ...labels, continuedEvent: undefined };
    expect(bars('2026-12-19T15:30:00Z', '2026-12-19T16:30:00Z', false, { labels: partial })).toEqual([
      '11:30 PM River restoration', 'River restoration (continued)',
    ]);
  });
});
