---
"@linked.cm/calendar": minor
---

Fix review findings: `instantFromZoned` no longer lands a late 31 December east of UTC up to six days late (it now delegates to `instantFromZonedWallTime`); `rangeForCalendarView(view, cursor, tz?)` bounds the window by the display zone's midnights when `tz` is given; a host can keep one event from being dragged, resized or edited with `meta.canMove: false` (new `canMoveEvent` helper).
