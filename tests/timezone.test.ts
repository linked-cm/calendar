import { describe, expect, it } from 'vitest';

import { dayKeyTz, inputValue, instantFromInput, instantFromZonedWallTime, isCrossTz } from '../src/index.js';

describe('calendar timezone boundary', () => {
  it('buckets one instant into the correct viewer-local day', () => {
    const instant = new Date('2026-08-01T00:30:00.000Z');
    expect(dayKeyTz(instant, 'Europe/Lisbon')).toBe('2026-08-01');
    expect(dayKeyTz(instant, 'America/Los_Angeles')).toBe('2026-07-31');
  });

  it('round-trips an ordinary local datetime through a named timezone', () => {
    const original = new Date('2026-08-03T08:30:00.000Z');
    const value = inputValue(original, 'Europe/Lisbon');
    expect(instantFromInput(value, 'Europe/Lisbon')?.toISOString()).toBe(original.toISOString());
  });

  it('identifies a cross-timezone presentation', () => {
    expect(isCrossTz(new Date('2026-08-03T09:00:00.000Z'), 'Europe/Lisbon', 'America/Los_Angeles')).toBe(true);
  });

  it('resolves ordinary, gap, and ambiguous wall times with seconds', () => {
    expect(
      instantFromZonedWallTime({ y: 2026, mo: 8, d: 3, hour: 9, minute: 30, second: 15 }, 'Europe/Lisbon').toISOString(),
    ).toBe('2026-08-03T08:30:15.000Z');
    expect(
      instantFromZonedWallTime({ y: 2026, mo: 3, d: 29, hour: 1, minute: 30, second: 0 }, 'Europe/London').toISOString(),
    ).toBe('2026-03-29T01:30:00.000Z');
    expect(
      instantFromZonedWallTime({ y: 2026, mo: 10, d: 25, hour: 1, minute: 30, second: 0 }, 'Europe/London').toISOString(),
    ).toBe('2026-10-25T00:30:00.000Z');
  });
});

// Review P2-C1 (2026-12-12): the "rough day drift" put a late 31 December east of UTC up to six days late.
import { instantFromZoned as instantFromZonedDay } from '../src/tz.js';
import { rangeForCalendarView as rangeInZone } from '../src/index.js';

describe('instantFromZoned across a year end', () => {
  it('places a late 31 December in Auckland on 31 December', () => {
    expect(instantFromZonedDay(2026, 12, 31, 23 * 60 + 30, 'Pacific/Auckland').toISOString()).toBe('2026-12-31T10:30:00.000Z');
    expect(instantFromZonedDay(2026, 12, 31, 14 * 60 + 10, 'Pacific/Auckland').toISOString()).toBe('2026-12-31T01:10:00.000Z');
    expect(instantFromZonedDay(2026, 12, 31, 1440, 'Asia/Tokyo').toISOString()).toBe('2026-12-31T15:00:00.000Z');
  });

  it('control: an ordinary June morning in Los Angeles, and fixed instants across a DST start', () => {
    expect(instantFromZonedDay(2026, 6, 15, 9 * 60, 'America/Los_Angeles').toISOString()).toBe('2026-06-15T16:00:00.000Z');
    expect(instantFromZonedDay(2026, 3, 8, 3 * 60, 'America/New_York').toISOString()).toBe('2026-03-08T07:00:00.000Z');
    expect(instantFromZonedDay(2026, 3, 8, 60, 'America/New_York').toISOString()).toBe('2026-03-08T06:00:00.000Z');
  });

  // Adversarial F6: Date.UTC reads a year below 100 as 19xx.
  it('keeps a year below 100', () => {
    expect(instantFromZonedDay(50, 6, 1, 600, 'UTC').toISOString()).toBe('0050-06-01T10:00:00.000Z');
    expect(instantFromInput('0050-06-01T10:00', 'UTC')?.toISOString()).toBe('0050-06-01T10:00:00.000Z');
    // control: an ordinary year
    expect(instantFromInput('2050-06-01T10:00', 'UTC')?.toISOString()).toBe('2050-06-01T10:00:00.000Z');
  });
});

// Review P2-C2: the query window was the browser's day, not the displayed zone's.
describe('a view range in the display zone', () => {
  it('bounds the Auckland day shown, whatever the browser zone', () => {
    const range = rangeInZone('day', new Date(2026, 5, 16, 12), 'Pacific/Auckland');
    expect(range.start.toISOString()).toBe('2026-06-15T12:00:00.000Z');
    expect(range.end.toISOString()).toBe('2026-06-16T12:00:00.000Z');
    // an Auckland event at 09:00 on the 16th is inside it
    const event = Date.parse('2026-06-15T21:00:00.000Z');
    expect(event >= range.start.getTime() && event < range.end.getTime()).toBe(true);
  });

  it('control: without a zone the browser day stands', () => {
    expect(rangeInZone('day', new Date(2026, 5, 16, 12))).toEqual({ start: new Date(2026, 5, 16), end: new Date(2026, 5, 17) });
  });
});

// Adversarial F2: a span across a spring-forward gap kept its ends separately and came out at zero or
// negative length (02:00-03:00 New York, 00:00-01:00 Havana on the day clocks go forward).
import { intervalFromInputs, intervalFromZonedSpan, Calendar } from '../src/index.js';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

describe('a span across a change of clocks keeps its wall-clock length', () => {
  const minutes = (span: { start: Date; end: Date } | null) => span && (span.end.getTime() - span.start.getTime()) / 60_000;
  it('creates 60 and 45 minutes across the New York gap, and 60 across Havana\'s midnight gap', () => {
    expect(minutes(intervalFromZonedSpan(2026, 3, 8, 120, 180, 'America/New_York'))).toBe(60);
    expect(minutes(intervalFromZonedSpan(2026, 3, 8, 135, 180, 'America/New_York'))).toBe(45);
    expect(minutes(intervalFromZonedSpan(2026, 3, 8, 0, 60, 'America/Havana'))).toBe(60);
    expect(minutes(intervalFromInputs('2026-03-08T02:15', '2026-03-08T03:00', 'America/New_York'))).toBe(45);
    // controls: an ordinary hour, and an end not after the start is no interval at all
    expect(intervalFromZonedSpan(2026, 3, 8, 600, 660, 'America/New_York')?.start.toISOString()).toBe('2026-03-08T14:00:00.000Z');
    expect(minutes(intervalFromZonedSpan(2026, 3, 8, 600, 660, 'America/New_York'))).toBe(60);
    expect(intervalFromInputs('2026-03-08T03:00', '2026-03-08T03:00', 'America/New_York')).toBeNull();
  });
});

// Adversarial F5: the day grid assumed 24 hours on a change of clocks.
describe('the day grid uses the real length of the day', () => {
  const labels = { allDay: 'All day', more: (n: number) => `${n} more`, empty: 'No events' } as never;
  const shows = (start: string, end: string, title: string) => renderToStaticMarkup(
    React.createElement(Calendar, {
      events: [{ id: title, title, start: new Date(start), end: new Date(end) }], view: 'day',
      cursor: new Date(2026, 10, 1, 12), timeZone: 'America/Havana', labels, onView: () => undefined, onCursor: () => undefined,
    }),
  ).includes(title);
  it('shows 23:30 on Havana\'s fall-back day (a 25-hour day)', () => {
    expect(shows('2026-11-02T04:30:00.000Z', '2026-11-02T04:59:00.000Z', 'LateNight')).toBe(true);
    // control: the next day's 00:30 is not on this day
    expect(shows('2026-11-02T05:30:00.000Z', '2026-11-02T06:00:00.000Z', 'NextDay')).toBe(false);
  });
});
