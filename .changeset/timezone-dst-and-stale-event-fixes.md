---
"@linked.cm/calendar": patch
---

Fix display timezone leakage, fall-back DST overlap edits, and stale event fallback:

- **Display timezone cursor handling:** Read `cursor` calendar dates in the configured display `tz` across `rangeForCalendarView`, `ResourceGrid`, `Calendar`, and `TimeGrid` instead of leaking the browser's local timezone (fixing far-UTC zones such as `Pacific/Kiritimati`).
- **Fall-back DST overlap & popover state:** Resolve valid fall-back overlap spans (e.g. `01:45 EDT -> 01:15 EST`) to the later ambiguous instant in `intervalFromInputs`, preserve unchanged endpoints on popover save, sync draft inputs when props change, and clear validation errors on edit/cancel.
- **Removed events:** Return `false` from `movableNow` when an event is no longer in `events`, close `EventPopover` if its event is removed, and pass the live event to `renderPopoverExtra`.
