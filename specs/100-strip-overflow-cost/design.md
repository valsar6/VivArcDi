# 100 Strip overflow measures only when the tabs change: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-09 (in chat), with tests of the current behavior written before the change |

Written only after the spec is `Approved`. It says **how**; the spec says **what**.

## Approach

Today `StripOverflow` watches the whole document with `childList`, `subtree` and the attributes
`style`, `class` and the hidden mark, and measures the strip on the next frame after any of them. The
measure reads `scrollHeight` and `clientHeight` of the strip, which forces a layout. The new
`StripOverflow` keeps the measure and the write of 053 unchanged and replaces what wakes it with three
narrow watchers:

1. **Strip content.** A `MutationObserver` on the strip, not on the document, with `childList`,
   `subtree` and the attributes `style` and the hidden mark. Vivaldi places every tab slot absolutely
   with an inline style ([053 design](../053-single-scroll/design.md)), so tabs added, removed, hidden
   or reordered show up as nodes or inline styles inside the strip (FR-2). `class` is left out: hover,
   focus and the active tab change classes, and a class change alone does not move a slot (FR-3,
   AC-2). Task T1 checks both claims before any code.
2. **Strip size.** A `ResizeObserver` on the strip. Its height changes when the window is resized and
   when Vivaldi rewrites the frame's `max-height`; `clientHeight` follows it (AC-5).
3. **Strip replacement.** A `MutationObserver` on the column with `childList` and `subtree` and no
   attributes. On each batch it compares the strip found by the selector with the one being watched,
   which is a lookup and no layout; when they differ it moves watchers 1 and 2 to the new strip and
   asks for a measure (AC-4). If the column itself is replaced, `ColumnMark` already watches the
   document for it; `StripOverflow` follows the same way, with a `childList`-only watcher on the
   document that only compares the column found by the selector with the current one.

The reserved height is written on the column, outside the strip, and the column watcher has no
attributes, so the module's own write wakes none of the watchers (AC-3). Every watcher still goes
through the `FrameTask`, so a burst of changes gives one measure.

Rejected alternatives:

- **Keep the document observer and drop `class`.** Hover and animations elsewhere in the window
  still write inline styles, so the measures would drop much less, and changes outside the strip
  would still wake it (AC-1).
- **A `ResizeObserver` alone.** The strip's box is capped by Vivaldi's `max-height`, so its size does
  not change when tabs are added beyond the room left; only its `scrollHeight` does, and no observer
  reports a change of `scrollHeight`.
- **Measure on a timer.** It would keep a cost when nothing changes and lag behind a change.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/modules/columnscroll/StripOverflow.ts` | Same measure and write as 053; follows the strip and the column through the three watchers above | Injected watchers, `FrameTask` |
| `src/modules/columnscroll/StripWatchers.ts` | The default watchers: strip content, strip size, replaced strip or column. Each returns a function that disconnects it | Small functions, replaceable in tests |
| `tests/modules/columnscroll/StripOverflow.test.ts` | Keeps the two tests of 053 and adds the `auto:` checks AC-1 to AC-4 | Fakes, as today |
| `tests/modules/columnscroll/StripWatchers.test.ts` | Checks the target and the options of each observer with fake `MutationObserver` and `ResizeObserver` globals: the strip and not the document, no `class`, no attributes on the column | Fakes |
| `tests/live/scenarios/the-reserved-height-follows-a-window-resize.live.ts` | AC-5: with enough tabs to overflow, resizes the window and reads the strip and the reserved height through `stripReading` | Live scenario |

`ColumnScroll.ts` does not change: it still builds `StripOverflow` with the column and strip selectors.

## Vivaldi interface

No new selectors: `tabsContainer` and `tabStrip` as in 053. No new `data-vivarcdi-*` mark. The design
relies on two facts about Vivaldi 8.3, which T1 checks on a lab Vivaldi with a read-only probe:

- moving, adding, removing or hiding a tab changes nodes or inline styles inside the strip;
- hover, focus and activation of a tab change only classes, or styles that do not change the
  strip's `scrollHeight`.

If the probe finds a move or a resize that shows only as a class change, that class is added to the
attribute filter of watcher 1, and the design is amended before T3.

T1 findings, Vivaldi 8.3.4191.55 on macOS, vertical tab bar on the left, 40 tabs (strip
`scrollHeight` 1353, `clientHeight` 658):

| Action | Mutations inside the strip | Strip resized | Strip replaced |
|---|---|---|---|
| Hover, focus (synthetic events) | none | no | no |
| Activate a tab | `class` on `.tab` and `.tab-wrapper`, `style` on 2 `.tab-position`, 1 `childList` | no | no |
| Add a tab | `childList` on the strip, `style` on 35 `.tab-position` | no | no |
| Move a tab | `childList` on the strip, `style` on `.tab-position` | no | no |
| Close a tab | `childList` on the strip, `style` on 40 `.tab-position` | no | no |
| Resize the window | `style` on the strip | once, on the old strip | yes, inside the column |
| Write the reserved height | none, only `style` on the column | no | no |

- Adding, moving and closing tabs always show as nodes or `.tab-position` styles: leaving `class`
  out loses no change of the overflow.
- Vivaldi replaces the strip when the window is resized, so watcher 3 is required, not only a
  safeguard; the new strip must get watchers 1 and 2 at once.
- Activation writes `style` on two slots, so it still causes one measure; it is one per click, not
  one per frame as before.
- Writing the reserved height does not resize the strip: no loop through watcher 2.
- Limits: hover was simulated with mouse events, which do not set `:hover`; the real hover cost is
  checked by the benchmark of T6.

## Configuration

None.

## Risks

| Risk | Mitigation |
|---|---|
| A change of tab height shows only as a class change, so the reserved height lags | T1 probe before the code; the class is added to the filter if found. AC-6 and the live scenarios of 053 still run |
| Vivaldi replaces the strip or the column in a way the replacement watchers miss | AC-4 test; the live scenarios of 053 (`a long folder does not squeeze Today's tabs`, `no scroll when the list fits`) run on the new code |
| Hover writes inline styles inside the strip, so measures stay frequent | Seen by T1; if so, the filter is narrowed to the slots' style, and the cost is checked by AC-7 |
| `ResizeObserver` reports the size after the frame's own margin changes, looping with the write | The reserved height is a margin outside the strip's box, which `ResizeObserver` does not report; covered by AC-3 |
