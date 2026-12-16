# @linked.cm/calendar

## 0.5.0

### Minor Changes

- [#37](https://github.com/linked-cm/calendar/pull/37) [`922ffbe`](https://github.com/linked-cm/calendar/commit/922ffbe5509f7ec684b40416ee552ed2339adc6c) Thanks [@carlenmy](https://github.com/carlenmy)! - Show the local start time on the first month-view bar of a timed event that crosses midnight, formatted in the calendar's `locale`. Later weeks show the new translatable `labels.continuedEvent` (default "{title} (continued)", key `calendar.continuedEvent`) instead of repeating the start time. All-day events stay free of clock times.

## 0.4.1

### Patch Changes

- [#34](https://github.com/linked-cm/calendar/pull/34) [`1a4a690`](https://github.com/linked-cm/calendar/commit/1a4a6909f517be159fa62afb586e0470f1ee0085) Thanks [@carlenmy](https://github.com/carlenmy)! - Fix display timezone leakage, fall-back DST overlap edits, and stale event fallback:
  
  - **Display timezone cursor handling:** Read `cursor` calendar dates in the configured display `tz` across `rangeForCalendarView`, `ResourceGrid`, `Calendar`, and `TimeGrid` instead of leaking the browser's local timezone (fixing far-UTC zones such as `Pacific/Kiritimati`).
  - **Fall-back DST overlap & popover state:** Resolve valid fall-back overlap spans (e.g. `01:45 EDT -> 01:15 EST`) to the later ambiguous instant in `intervalFromInputs`, preserve unchanged endpoints on popover save, sync draft inputs when props change, and clear validation errors on edit/cancel.
  - **Removed events:** Return `false` from `movableNow` when an event is no longer in `events`, close `EventPopover` if its event is removed, and pass the live event to `renderPopoverExtra`.

## 0.4.0

### Minor Changes

- [#32](https://github.com/linked-cm/calendar/pull/32) [`0a458cf`](https://github.com/linked-cm/calendar/commit/0a458cfa7bb5cb22855f9d18d096618ab365c896) Thanks [@carlenmy](https://github.com/carlenmy)! - Fix review findings:
  
  - `instantFromZoned` no longer lands a late 31 December east of UTC up to six days late (it delegates to `instantFromZonedWallTime`), and years below 100 stay themselves.
  - `rangeForCalendarView(view, cursor, tz?)` bounds the window by the display zone's midnights when `tz` is given. A host that sets `Calendar`'s `timeZone` must pass the same zone here.
  - A host can lock one event with `meta.canMove`: only an absent value or `true` allows moving. Every move path checks the event as the host passes it now (`movableNow`): drag after 8px, long press, resize, Confirm and the popover's Save.
  - Each end of a span created or edited is resolved from its own wall time, so a span across a change of clocks ends where it says; only a span starting in a spring-forward gap keeps its wall-clock length instead (`intervalFromZonedSpan`, `intervalFromInputs`). An end that is not after the start is reported in the popover (`calendar.endBeforeStart`).
  - The day grid uses the real length of a day on a change of clocks.

## 0.3.0

### Minor Changes

- [#30](https://github.com/linked-cm/calendar/pull/30) [`dadd71c`](https://github.com/linked-cm/calendar/commit/dadd71c7229539a451ae4f5039ba731e9bc5c0ad) Thanks [@carlenmy](https://github.com/carlenmy)! - Responsive layouts, and fixes for the calendar's surfaces under `@_linked/primitives` 2.
  
  - Fixed: with `@_linked/primitives` 2, the `Button` compound selectors overrode the calendar's own
    rules, so month day cells were 40px tall inside their rows, event bars were 32–40px and covered
    the date, event titles were centred and clipped, the selected view button looked like the others,
    the popover backdrop was 40px tall, and the `Heading` overrode the title size. The calendar now
    sets `Button`'s own variables, and the selected view uses the solid variant.
  - New: below 640px of the calendar's own width (container queries), the header wraps with the title
    on its own line, the month shows up to three event dots per day with "+n", the time grids narrow
    their gutter and stack date over weekday, and agenda rows stack time over title. Below 480px a
    seven-day grid hides event titles visually; each stays the event's accessible name.
  - New: optional `labels.dayEvents(count)`, added to a month cell's accessible name when the day has
    events (default "Events: {count}", translation key `calendar.dayEvents`).
  - Agenda: one time-column width for every row, so titles line up; wider when an item shows its
    own time zone.
  - The popover scrolls within the viewport; hour labels do not wrap.

## 0.2.0

### Minor Changes

- [#26](https://github.com/linked-cm/calendar/pull/26) [`93bde92`](https://github.com/linked-cm/calendar/commit/93bde9248981488d1f62db5ef8388dc5adb914b2) Thanks [@carlenmy](https://github.com/carlenmy)! - Support Linked Core 3 and Primitives 2. The calendar keeps its existing Linked
  package identity, event types, and recurrence behavior. Calendar 0.1.x remains
  available for applications on Linked Core 2.

## 0.1.2

### Patch Changes

- [#20](https://github.com/linked-cm/calendar/pull/20) [`e0b7d8c`](https://github.com/linked-cm/calendar/commit/e0b7d8c3c2ee7a77e6b69d793c75bfa4c241bd32) Thanks [@carlenmy](https://github.com/carlenmy)! - Recurring events repeat in their own time zone.

  - **Behaviour change:** `expandRule`/`expandEvents` now expand a series in `CalEventData.tz` when it is set to a known IANA zone and the rule has no DTSTART of its own. A weekly 9:00 America/Los_Angeles series stays at 9:00 across daylight-saving changes (it was 8:00 after November), and `BYDAY` uses the local weekday (a Friday-evening series no longer lands on Thursdays). `UNTIL`, `EXDATE` and `RDATE` values ending in `Z` are honoured as instants. Items without `tz`, with `'UTC'`, with an unknown zone, or whose rule carries DTSTART expand exactly as before.
  - **New export:** `instantFromZonedWallTime(parts, tz)` converts a wall time in a zone to its instant:

    ```ts
    import { instantFromZonedWallTime } from '@linked.cm/calendar';
    instantFromZonedWallTime({ y: 2026, mo: 11, d: 14, hour: 9, minute: 0 }, 'America/Los_Angeles');
    // → 2026-11-14T17:00:00.000Z
    ```

    A nonexistent spring-forward time uses the pre-transition offset (RFC 5545); an ambiguous fall-back time resolves to the earlier instant.
  - `zonedParts` now also returns `second`.

## 0.1.1

### Patch Changes

- [`9d97001`](https://github.com/linked-cm/calendar/commit/9d97001462a4a40fe1545fdf23ff7a6f7405c95d) Thanks [@carlenmy](https://github.com/carlenmy)! - Relicensed from ISC (Linked Community) to MIT, copyright Semantu, matching the LINKED framework packages.
