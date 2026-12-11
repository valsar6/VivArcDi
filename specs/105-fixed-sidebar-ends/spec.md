# 105 Fixed top and bottom of the sidebar

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-11 (in chat: "approvo tutto"); design in [design.md](design.md), tasks in [tasks.md](tasks.md) |
| Amends | [053](../053-single-scroll/spec.md): the single scroller covers only the list between the two fixed ends of the sidebar (FR-1 to FR-5); the scenario of 053/AC-5 measures the VivArcDi Favorites tiles (FR-9) |
| Related | [032](../032-compact-tab-bar/spec.md), [074](../074-toolbar-waves/spec.md), [097](../097-single-column-sidebar/spec.md), [101](../101-fewer-style-recalcs/spec.md), [102](../102-whole-window-invalidations/spec.md), [103](../103-horizontal-tab-bars/spec.md); issue [#530](https://github.com/valsar6/VivArcDi/issues/530) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

In Arc the top of the sidebar (navigation buttons, address field, Favorites) and its bottom (Library,
space switcher, new tab) never move: only the list between them scrolls. In VivArcDi the whole tab
column scrolls, so with many tabs the address field, the navigation buttons and the Favorites scroll
out of view. [053](../053-single-scroll/spec.md) FR-4 already asks the Favorites to stay outside the
scrolling area, but they do not, and its live check does not notice. Tore decided on 2026-12-10 that
both ends of the sidebar stay fixed and only the middle scrolls. This spec states that behavior and
amends 053, which owns the scroll of the column.

## User stories

- **US-1.** As a user with many tabs, I want the navigation buttons, the address field and the
  Favorites to stay at the top while I scroll the list, so that I can use them at any time.
- **US-2.** As a user, I want Library, the space switcher and the new tab button to stay at the
  bottom edge of the sidebar, whether the list is short or long.
- **US-3.** As a user, I want the list to scroll only between those two ends, with its scroll bar
  beside the list alone, so that nothing slides under or over the fixed parts.

## Expected behavior

The sidebar has three zones:

- **Top (A):** Vivaldi's toolbar before the tab list (`.toolbar-tabbar-before`: back, forward, reload
  and the address field, as the wave of [074](../074-toolbar-waves/spec.md) arranges them) and the
  Favorites tiles under it.
- **Middle:** the folders, the space header, Today and its tabs: one list, as 053 describes.
- **Bottom (B):** Vivaldi's toolbar after the tab list (`.toolbar-tabbar-after`) and the Library
  footer of [097](../097-single-column-sidebar/spec.md): Library, the space switcher and the new tab
  button, as the wave arranges them.

A and B always stay in view at the two ends of the sidebar. When the list is taller than the room
between them, only the middle scrolls, with the thin scroll bar of 028 FR-7 beside it; A and B never
scroll, never leave the view and are never covered by a row. When the list is short, nothing scrolls
and B stays at the bottom edge with no gap below it. This holds in every wave, in the expanded and in
the compact bar, in every theme, and after the window is resized.

### Measured on the lab

Vivaldi 8.3.4191.57, macOS, 2026-12-10 (the caller's probe for issue #530, not repeated here):

- `#tabs-container` is the only element that scrolls in the sidebar.
- `.toolbar-tabbar-before` and the VivArcDi anchor that holds the Favorites tiles
  (`[data-vivarcdi-anchor]`, with `[data-vivarcdi-tiles]` inside) are children of
  `#tabs-container`, so they scroll with the list: the top of the address field goes from 49 px to
  -121 px after 170 px of scroll. The same happens with the auto-hide of
  [021](../021-auto-hide-tab-bar/spec.md) off.
- `position: sticky; top: 0` on `.toolbar-tabbar-before` keeps it in place. The same on the tiles
  does not, because their anchor bounds them.
- A sticky `.toolbar-tabbar-after` competes with the Library footer, which is already sticky.
- The scenario of 053/AC-5 measures Vivaldi's pinned group (`pinnedTab`), which VivArcDi hides
  (0 x 0 px), so it passes while the tiles scroll away.

### Today and after

Code read on `origin/main` (e94e4864):

| | Today | After |
|---|---|---|
| Top toolbar | Scrolls with the list | Fixed at the top |
| Favorites tiles | Scroll with the list | Fixed under the top toolbar |
| Bottom toolbar | Scrolls with a long list | Fixed at the bottom |
| Library footer | Sticky at the bottom | Fixed with the bottom toolbar |
| Scroll bar | Whole height of the column | Only beside the list |
| Short list | Nothing scrolls | Nothing scrolls; B at the edge |
| 053/AC-5 check | Reads the hidden pinned group | Reads the tiles |

Where today's behavior comes from:

- `src/styles/column-scroll.scss` lines 3-4 make the marked `#tabs-container` the scroller, and
  lines 20-24 make the Archive or Library footer (`$bottom-start`) sticky at `bottom: 0`.
- `src/styles/compact-breaking-wave.scss` lines 15-25 push `.toolbar-tabbar-after` to the bottom
  with `margin-block-start: auto`.
- `src/styles/base.scss` lines 9-16 lay the anchor out as a block of the column (`flex: none`).
- `tests/live/scenarios/favorites-and-footer-stay-fixed-while-the-column-scrolls.live.ts` line 16
  reads the top of `driver.selector('pinnedTab')`.

## Requirements

### Functional

- **FR-1.** WHILE the tab bar is on the left or the right, the top toolbar and the Favorites tiles
  SHALL stay at the top of the sidebar and SHALL NOT move when the list scrolls.
- **FR-2.** WHILE the tab bar is on the left or the right, the bottom toolbar and the Library footer
  SHALL stay at the bottom edge of the sidebar and SHALL NOT move when the list scrolls.
- **FR-3.** Only the part between A and B SHALL scroll, as one list (053 FR-1), and its scroll bar
  SHALL run only beside that part, never beside A or B.
- **FR-4.** No row of the list SHALL paint over A or B, at any scroll position.
- **FR-5.** WHEN the list is shorter than the room between A and B, nothing SHALL scroll and B SHALL
  stay at the bottom edge, with no gap between B and the edge.
- **FR-6.** FR-1 to FR-5 SHALL hold in every wave of 074, in the expanded and in the compact bar of
  [032](../032-compact-tab-bar/spec.md) (also while hover expands the compact bar), with the
  auto-hide of 021 on or off, in every theme of [029](../029-arc-light-theme/spec.md) and
  [051](../051-more-themes/spec.md), and after a resize of the window.
- **FR-7.** WHEN Vivaldi recreates the tab container after a layout change, FR-1 to FR-5 SHALL hold
  again on the new container, with no restart.
- **FR-8.** IF a Vivaldi version's toolbars do not match the selectors, THEN A and B SHALL stay as
  Vivaldi draws them, with a warning in the log, as 053 NFR-2 says for the column.
- **FR-9.** The scenario of 053/AC-5 SHALL measure the VivArcDi Favorites tiles
  (`[data-vivarcdi-tiles]`) instead of Vivaldi's pinned group, and SHALL fail when the tiles are
  missing or 0 px high. Its id, text and scenario name do not change.

### Non-functional

- **NFR-1.** Dragging tabs (053 FR-6), reordering the Favorites tiles by drag
  ([020](../020-drag-tab-to-favorites/spec.md)) and the hover expansion of the compact bar SHALL keep
  working as before.
- **NFR-2.** The tab bar is a drag region of the window: every control in A and B and every tile SHALL
  keep taking the press (`-webkit-app-region: no-drag`), and the empty parts of A and B SHALL stay a
  drag region as today.
- **NFR-3.** The change SHALL follow 101 FR-1 and FR-2 and 102 FR-1, and the invalidation benchmark of
  101 (vertical tab bar, 30 cycles) SHALL NOT rise by more than the noise of one run (1.4%, 101 Q-4)
  against the last run before the change.
- **NFR-4.** No Vivaldi element is moved, wrapped or removed (053 NFR-1); selectors go in
  `src/selectors/<version>.json` (053 NFR-4).
- **NFR-5.** Same behavior on macOS and Debian, with the tab bar on the left or on the right.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE the column scrolls to its end, THE top toolbar and the address field SHALL keep their top within 1 px | live: `the top toolbar stays fixed while the column scrolls` |
| AC-2 | WHILE the column scrolls to its end, THE bottom toolbar and the Library button SHALL keep their bottom within 1 px of the bottom of the sidebar | live: `the bottom toolbar stays fixed while the column scrolls` |
| AC-3 | WHEN the whole list fits, THE column SHALL NOT scroll and THE bottom of B SHALL be within 1 px of the bottom of the sidebar | live: `the bottom toolbar stays at the edge when the list fits` |
| AC-4 | WHILE the column can scroll, THE scroll bar track SHALL start at or below the bottom of A and end at or above the top of B | live: `the scroll bar stays between the top and bottom of the sidebar` |
| AC-5 | WHEN the column is scrolled to the middle and to its end, THE element at the centre of the address field, of a tile and of the Library button SHALL be that control or inside it | live: `the list never covers the top and bottom of the sidebar` |
| AC-6 | WHEN the window is made shorter than the list and taller again, THE sidebar SHALL keep A and B inside it and AC-1 and AC-2 SHALL hold | live: `the top and bottom of the sidebar stay fixed after a window resize` |
| AC-7 | WHILE the compact bar is shown, and while hover expands it, AC-1 and AC-2 SHALL hold | live: `the top and bottom of the sidebar stay fixed in the compact bar` |
| AC-8 | WHEN the tab bar moves from the left to the right and back, AC-1 and AC-2 SHALL hold on the new tab container | live: `the top and bottom of the sidebar stay fixed after the tab bar changes side` |
| AC-9 | WHILE the column scrolls, THE Favorites tiles SHALL keep their top within 1 px, and the check SHALL fail when the tiles are missing or 0 px high | live: `favorites and footer stay fixed while the column scrolls` |
| AC-10 | IF the toolbars do not match the selectors, THEN THE module SHALL leave A and B as Vivaldi draws them and log a warning | auto: `leaves the top and bottom of the sidebar untouched when the selectors do not match` |
| AC-11 | THE compiled styles SHALL give `-webkit-app-region: no-drag` to the controls of A and B, to the tiles and to the Library footer | auto: `the fixed top and bottom of the sidebar take the press` |
| AC-12 | WHILE the invalidation benchmark of 101 runs 30 cycles, THE restyled elements and the style recalculations SHALL NOT rise by more than 1.4% against the last run before the change | manual |
| AC-13 | WHEN Tore scrolls a long list in Arc Light and in a dark theme, left and right, expanded and compact, and drags a tab and a tile, THE sidebar SHALL keep A and B fixed with no gap and no row showing through, and the drags SHALL work as before | manual |

AC-9 is 053/AC-5 with its scenario corrected by FR-9; it keeps 053's scenario name.

## Out of scope

- Horizontal tab bars ([103](../103-horizontal-tab-bars/spec.md)): there is no sidebar.
- What A and B contain and their order: the waves of 074,
  [076](../076-compact-breaking-wave/spec.md) and 097 decide it.
- The look of A, B and the rows ([028](../028-arc-sidebar-look/spec.md)), apart from staying fixed.

## Open questions

- [x] **Q-1.** The tiles sit in VivArcDi's anchor inside `#tabs-container`, and sticky on the tiles
  fails because the anchor bounds them. May the tiles be placed outside the scrolling part? 053 NFR-1
  forbids moving or wrapping Vivaldi elements, not VivArcDi's own. Recommendation: yes; NFR-4 still
  holds for Vivaldi's elements, and the design picks how the anchor or the tiles stay fixed.
  Answered (Tore, 2026-12-10): Yes: the tiles may leave the scrolling part.
- [x] **Q-2.** How do the bottom toolbar and the Library footer coexist, given that two sticky
  elements at the bottom compete? Recommendation: B is one block for FR-2; the design keeps the
  footer and the toolbar together, in every wave.
  Answered (Tore, 2026-12-10): Yes: the bottom toolbar and the Library footer are one block B, in every wave.
- [x] **Q-3.** AC-4 asks the scroll bar to run only beside the list, while 053 Q-4 made
  `#tabs-container`, which also holds A and B, the scroller. Recommendation: keep AC-4 and let the
  design choose between a track limited to the list on `#tabs-container` and another scroller that
  is not a VivArcDi wrapper around Vivaldi's list (053 Q-4 still holds).
  Answered (Tore, 2026-12-10): Yes: the scroll bar runs beside the list only; 053 Q-4 still holds.
- [x] **Q-4.** Does "bar at the top or the bottom" in the decision mean Vivaldi's address bar
  position or a horizontal tab bar? Recommendation: the address bar position, with every wave; the
  horizontal tab bar stays out of scope (103).
  Answered (Tore, 2026-12-10): Yes: the position of Vivaldi's address bar, in every wave; the horizontal tab bar stays in 103.
- [x] **Q-5.** 053 NFR-1 allows at most one small observer. If A and B need measuring (for example
  their heights as CSS variables), may the design add one more? Recommendation: yes, through
  `FrameTask` and within NFR-3.
  Answered (Tore, 2026-12-10): Yes, through `FrameTask`, within the limits of NFR-3.
- [x] **Q-6.** Should this spec stay separate, or be folded into 053 as an amendment once approved?
  Recommendation: separate. A Draft amendment inside the Implemented 053 would make
  `every live check has a scenario` fail before the scenarios exist.
  Answered (Tore, 2026-12-10): Yes: 105 stays separate from 053.

## Constraints for the design

- Vivaldi recreates `#tabs-container` after layout changes (FR-7); marks and kept elements follow it
  through `TabBarAnchor` and `KeptElement`, as today.
- The tab bar is a drag region of the window; an element made fixed keeps
  `-webkit-app-region: no-drag` on what takes a press (NFR-2).

## References

- [053 Single scroll](../053-single-scroll/spec.md) FR-1, FR-4, FR-6, NFR-1, AC-5 and Q-4.
- [028 Arc sidebar look](../028-arc-sidebar-look/spec.md) FR-7, the scroll bar.
- [032 Compact tab bar](../032-compact-tab-bar/spec.md), [074 Toolbar waves](../074-toolbar-waves/spec.md),
  [097 Single-column sidebar](../097-single-column-sidebar/spec.md).
- [101](../101-fewer-style-recalcs/spec.md) and [102](../102-whole-window-invalidations/spec.md), the
  style rules and the benchmark.
- `src/styles/column-scroll.scss`, `src/styles/compact-breaking-wave.scss`, `src/styles/base.scss`,
  `src/core/dom/TabBarAnchor.ts`, `src/core/dom/KeptElement.ts`.
