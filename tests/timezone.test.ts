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

  it('control: an ordinary June morning in Los Angeles, and agreement with instantFromZonedWallTime', () => {
    expect(instantFromZonedDay(2026, 6, 15, 9 * 60, 'America/Los_Angeles').toISOString()).toBe('2026-06-15T16:00:00.000Z');
    expect(instantFromZonedDay(2026, 3, 8, 3 * 60, 'America/New_York').toISOString())
      .toBe(instantFromZonedWallTime({ y: 2026, mo: 3, d: 8, hour: 3, minute: 0 }, 'America/New_York').toISOString());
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
