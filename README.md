# `@linked.cm/calendar`

`@linked.cm/calendar` is the first-party, shape-agnostic calendar engine shared by LINKED applications.
It is a controlled projection: hosts provide render-ready calendar items and handle change callbacks through
their own canonical Shape verbs. The package never becomes an authoritative event store.

## Architecture

- The generic engine, recurrence windowing, timezone helpers, lanes, invitations, and refresh contract live
  here.
- Serve's Event/Mission/RSVP/Resource mappings remain in `serve-community/src/services/calendar`.
- The Schedule organizer add-on supplies a separate adapter over its authorized Event and occurrence queries.
- Interactive and heading elements compose `@_linked/primitives`; the package does not create competing
  atoms.
- Calendar-specific CSS seams fall back to the component/type tokens shipped by `@_linked/css`. Host themes
  may override those seams, but the package does not own a Serve or Create Now palette.
- English source copy and stable translation keys live in `src/translations/en.json`. Consumers may pass a
  translated `labels` contract without forking the component or its markup.
- RFC 5545 recurrence strings are parsed by the BSD-3-Clause `rrule` package behind the bounded
  `expandRule`/`expandEvents` adapter. RRULE, DTSTART, RDATE, and EXDATE remain graph-authored inputs; the
  returned occurrences are view projections only.
- A recurring item repeats in its own time zone. When `CalEventData.tz` is an IANA zone and the rule has no
  DTSTART of its own, `expandRule` expands the series in that zone's wall time, so a weekly 9:00 stays 9:00
  across daylight-saving changes and `BYDAY` means the local weekday. `UNTIL`/`EXDATE`/`RDATE` values in `Z`
  are read as instants. Without `tz` (or with `'UTC'`, an unknown zone, or an explicit DTSTART) the series
  repeats in UTC as before. `instantFromZonedWallTime({ y, mo, d, hour, minute, second? }, tz)` converts a
  wall time in a zone to its instant (a nonexistent spring-forward time uses the pre-transition offset, as
  RFC 5545 reads it; an ambiguous fall-back time resolves to the earlier instant).
- The calendar adapts to its own width, not the viewport (container queries on the header and the view
  panel), so it fits in a sidebar layout as well as full-width. Below 640px the header wraps with the title
  on its own line; the month shows up to three coloured dots per day (with "+n") instead of bars, and the
  day's event count joins the cell's accessible name through the optional `dayEvents` label; the week and
  day grids narrow their gutter and stack date over weekday; agenda rows stack time over title. Below 480px
  a seven-day grid hides event titles visually; each stays the event's accessible name. Hosts choose the
  starting `view`; a host wanting a narrow-screen default can pick `agenda` below 640px.
- Interactive surfaces (day cells, event bars, agenda rows, view buttons) are `@_linked/primitives`
  `Button`s styled through its own variables (`--button-height-*`, `--button-padding-*`,
  `--button-primary-*`), so the primitive's compound selectors cannot override the calendar's layout.
- The optional resource view accepts host-projected `CalResource` records and `CalEventData.resourceIds`.
  Resource IDs stay opaque: people, rooms, equipment, and roles remain canonical in their owning graph
  Shapes, while one event may be displayed in several columns without being copied.

```tsx
import { Calendar, type CalEventData } from '@_linked/calendar';

const items: CalEventData[] = graphProjection.map(toCalendarItem);

<Calendar
  events={items}
  view="week"
  cursor={cursor}
  onView={setView}
  onCursor={setCursor}
  onMove={(item, start, end) => hostCommands.reschedule(item.id, start, end)}
/>;
```

## Package identity

- npm: `@_linked/calendar`
- package IRI: `https://linked.cm/pkg/calendar`
- repository target: `linked-cm/calendar`

The current Serve workspace is the extraction staging location. The package is structured so moving it into
its own public repository does not change imports, package identity, or graph identifiers.
