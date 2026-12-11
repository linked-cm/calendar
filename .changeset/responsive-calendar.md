---
'@linked.cm/calendar': minor
---

Responsive layouts, and fixes for the calendar's surfaces under `@_linked/primitives` 2.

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
