# 100 Strip overflow measures only when the tabs change

| | |
|---|---|
| Status | Superseded |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-09 (in chat, with the proposed answers to Q-1 to Q-3). Amended and approved by Tore, 2026-12-09 (in chat), after T1: FR-3, AC-2 |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

> **Superseded on 2026-12-09.** The A/B benchmark with vertical tabs (10 runs per side, 3 CPU
> profiles) measured no gain from the implementation in the closed pull request #503: the interaction
> script time was 419 ms before and 423 ms after, and the measure still took 154–170 ms per run. The
> self time of the measure is mostly style and layout work that the browser does anyway; reading
> `scrollHeight` only moves it earlier. The cost of VivArcDi in that benchmark is style recalculation
> (+347 ms, +48% against Vivaldi without VivArcDi), which needs its own investigation.

## Summary

The single scroll of [053](../053-single-scroll/spec.md) reserves under the tab strip the height of
the tabs that overflow it (053/AC-14, AC-15). To keep that height right, the module measures the strip
after any change of any element of the browser window: a hover, a focus ring, an animation. Each
measure reads the strip's scroll height and forces the browser to lay the page out at once. An A/B
benchmark on macOS (Vivaldi 8.3.4191.55, 30 cycles of opening a tab, hovering the tabs, resizing the
window and closing the tab) found this measure to be about 200 ms of the 290 ms that VivArcDi spends
on the main thread, and the main reason why the window's script time grows by 79% with VivArcDi.
This spec keeps the behavior of 053 and makes the module measure only when the tabs or the strip can
have changed size.

## User stories

- **US-1.** As a user, I want VivArcDi not to make Vivaldi busier while I move the mouse over the
  tabs or the window animates, so that the browser stays as light as without it.
- **US-2.** As a user, I want the single scroll to keep working exactly as today when tabs are added,
  closed, hidden or moved and when the window is resized.

## Expected behavior

Nothing changes for the user: the column scrolls as one list and the Today tabs show in full, as in
053. What changes is when the module looks at the strip. It measures when tabs are added, removed,
hidden, shown or reordered, when the strip changes size, and when Vivaldi replaces the strip with a
new one. It no longer measures for changes elsewhere in the window, for the hover or focus state of a
tab, or for the height that it writes itself.

## Requirements

### Functional

- **FR-1.** The module SHALL keep the reserved height of 053/AC-14 and AC-15 correct.
- **FR-2.** The module SHALL measure the strip only after a change that can alter the height of its
  tabs or the height of the strip: tabs added, removed, hidden, shown or reordered, a change of the
  strip's own size, a replaced strip.
- **FR-3.** Changes outside the tab strip, changes of a tab's hover or focus state, and the module's
  own write of the reserved height SHALL NOT cause a measure. Activating a tab may cause one measure,
  because Vivaldi writes the inline style of two tab slots when the active tab changes (T1).

### Non-functional

- **NFR-1.** In the A/B benchmark the self time of the strip measure SHALL be at most 20 ms per run
  of 30 cycles (184–208 ms before this spec).
- **NFR-2.** The change SHALL NOT add a cost elsewhere: the script time of the interaction with
  VivArcDi SHALL drop by at least 100 ms against the benchmark of 2026-12-09.
- **NFR-3.** If the strip does not match the selectors, the module SHALL behave as in 053/AC-11.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN an element outside the tab strip changes THE module SHALL NOT measure the strip | auto: `does not measure for changes outside the tab strip` |
| AC-2 | WHEN only the hover or focus state of a tab changes THE module SHALL NOT measure the strip | auto: `does not measure for a change of tab state` |
| AC-3 | WHEN the module writes the reserved height THE write SHALL NOT cause another measure | auto: `does not measure again after writing the reserved height` |
| AC-4 | WHEN Vivaldi replaces the tab strip THE reserved height SHALL follow the new strip | auto: `follows a replaced tab strip` |
| AC-5 | WHEN the window is resized THE reserved height SHALL follow the new size of the strip | live: `the reserved height follows a window resize` |
| AC-6 | WHEN tabs are added, removed, hidden or reordered THE reserved height SHALL follow, as 053/AC-15 | auto: `updates the strip height when the tabs change` |
| AC-7 | WHILE the A/B benchmark runs 30 interaction cycles THE strip measure SHALL take at most 20 ms of self time per run | manual |

## Out of scope

- A performance regression test in the repo. The benchmark stays a private tool; adding it is a
  separate spec.
- The other MutationObservers found by the benchmark (`PageScriptInjector`, `TabBarAnchor`,
  `HiddenTabMarker` and others): together they cost under 100 ms per run.
- Any change to the look or the behavior of the single scroll.

## Open questions

- [x] Q-1. Which changes inside the strip move or resize the tabs? Decided: a read-only probe on a
  lab Vivaldi records the mutations of the strip while tabs are hovered, activated, added, hidden and
  dragged, before the design picks what to observe.
- [x] Q-2. Are 20 ms (NFR-1) and 100 ms (NFR-2) the right thresholds? Decided: yes, from the
  profiles of 2026-12-09 (184–208 ms per run of the measure, +161 ms of script time against A).
- [x] Q-3. Should AC-7 become `live` with a scenario that counts measures? Decided: no, `manual` with
  the benchmark; a count in the lab would test the design rather than the cost.

## References

- [053 Single scroll](../053-single-scroll/spec.md), AC-11, AC-14, AC-15 and design, `StripOverflow`.
- A/B benchmark of 2026-12-09 with three CPU profiles of VivArcDi: a private tool, not in the repo.
