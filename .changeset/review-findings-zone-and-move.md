---
"@linked.cm/calendar": minor
---

Fix review findings:

- `instantFromZoned` no longer lands a late 31 December east of UTC up to six days late (it delegates to `instantFromZonedWallTime`), and years below 100 stay themselves.
- `rangeForCalendarView(view, cursor, tz?)` bounds the window by the display zone's midnights when `tz` is given. A host that sets `Calendar`'s `timeZone` must pass the same zone here.
- A host can lock one event with `meta.canMove`: only an absent value or `true` allows moving. Every move path checks the event as the host passes it now (`movableNow`): drag after 8px, long press, resize, Confirm and the popover's Save.
- A span across a spring-forward gap keeps its wall-clock length when created or edited (`intervalFromZonedSpan`, `intervalFromInputs`). An end that is not after the start is reported in the popover (`calendar.endBeforeStart`).
- The day grid uses the real length of a day on a change of clocks.
