# 101 Fewer style recalculations in the sidebar: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-10 (in chat), with rows fading in on hover only and color, filter, box-shadow and transform transitions kept. Amended before T3: single column by Vivaldi's `tabs-left` and `tabs-right` classes, compact wave mark by a new `CompactWaveMark`, approved by Tore, 2026-12-10 (in chat). Amended in T3: `CompactWaveMark` watches `#browser` and leaves the wave to the rule, approved by Tore, 2026-12-10 (in chat) |

Written only after the spec is `Approved`. It says **how**; the spec says **what**.

## Approach

Two independent changes, each measured on its own with the invalidation benchmark.

**1. `:has()` on a large container becomes a mark (FR-1).** A `:has()` is checked again whenever
anything inside its subject changes, and when it flips, the subject and everything its rule
reaches is restyled. A `data-vivarcdi-*` mark changes only when the state changes. Five rules have
a large subject:

| Rule today | Subject | Replacement | Set by |
|---|---|---|---|
| `compact-tab-bar.scss:3` `#browser[…active]:has(#tabs-tabbar-container.narrow)` | window | `#browser[…active] #tabs-tabbar-container.narrow` with the same nested rules, because the space header and the New Tab row live inside the tab bar | none, styles only |
| `single-column.scss:4` `#browser[…single-column]:has(tab bar [data-vivarcdi-library])` | window | `#browser[data-vivarcdi-single-column]:is(.tabs-left, .tabs-right)`: the Library footer is always in the tab list while the module runs, so the `:has()` only tells that the tab bar is vertical, which Vivaldi's class on `#browser` already says | none, styles only |
| `compact-breaking-wave.scss:3` `body[…wave="breaking-wave"]:has(footer):has(workspace button):has(New Tab button)` | body | `body[data-vivarcdi-wave="breaking-wave"][data-vivarcdi-wave-compact]` | `CompactWaveMark`, a new class of the toolbar waves module that watches the nodes under `#browser`, so that a replaced tab bar is still seen, and marks `body` while the footer, the workspace button and the New Tab button are all there; the wave itself stays in the rule, so the class does not follow the wave choice |
| `today.scss:168` `tab bar:has(pinned group pinned tab):not(:has(tiles)) clear row` | tab bar | `[data-vivarcdi-clear-row][data-vivarcdi-after-pinned]` | `ClearSeparator`, which already watches the strip and the pinned marks |
| `column-scroll.scss:11` `.resize:has(> .tab-strip)` | tab strip frame | `.resize[data-vivarcdi-strip-frame]` | `StripOverflow`, on the parent of the strip it follows; it already follows a replaced strip |

A mark on `#browser` or `body` still restyles the window when it changes, but it changes once per
state change, not on every mutation inside the window.

Kept, because their subject is one small element (a row, a tile, a grid slot, a button group, a
heading or a panel item): `sidebar-look.scss:41`, `:74`, `:183`; `favorites.scss:21`, `:25`, `:69`,
`:181`; `single-column.scss:7`; `site-controls.scss:91`, `:92`, `:98`, `:99`, `:267`, `:274`.

**2. Transitions animate paint, never layout (FR-2).** A transition of `width`, `margin`,
`padding` or `max-width` restyles and lays out the element on every frame. These become instant;
the paint part of the same feedback (opacity, color) keeps fading:

| Rule | Today | After |
|---|---|---|
| `sidebar-look.scss:106` title of a hovered pinned tab | `padding-inline-end` | none |
| `sidebar-look.scss:134` close button of a hovered row | `width`, `margin-inline-end`, `opacity` | `opacity` |
| `today.scss:193` Clear button on hover of the tab bar | `max-width`, `margin-inline-start`, `opacity`, `color` | `opacity`, `color` |
| `folders.scss:195` folder title on hover | `padding-inline-end` | none |

The background of rows (`sidebar-look.scss:68`) also fades when the active tab changes, which AC-3
forbids. Its transition moves from the row to the row's `:hover` state: entering hover fades,
leaving hover and activation apply at once.

Kept, as hover and focus paint feedback or as events outside the benchmark: `sidebar-look.scss:232`,
`favorites.scss:63`, `:88`, `:156`, `:166`, `space-header.scss:19`, `:38`, `:86`,
`compact-tab-bar.scss:24` (chevron turn on a click), `_bottom-button.scss:25`, `_minus.scss:17`,
`incognito.scss`, popups, Peek, toasts, folder and Live folder animations.

Rejected alternatives:

- **Remove all transitions.** Hover would stop fading, which AC-6 keeps.
- **`content-visibility` or `contain: style` on the column.** It does not stop a `:has()` on
  `#browser` from restyling the window, and containment changes how Vivaldi's absolutely placed
  slots size the strip.
- **Turn off the CSS of closed panels.** Out of scope; the trace shows them cheap.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/styles/compact-tab-bar.scss`, `single-column.scss`, `compact-breaking-wave.scss`, `today.scss`, `column-scroll.scss` | The five rules of the first table | SCSS |
| `src/styles/sidebar-look.scss`, `today.scss`, `folders.scss` | The transitions of the second table | SCSS |
| `src/modules/toolbarwaves/CompactWaveMark.ts` | Sets and removes `data-vivarcdi-wave-compact` on `body` while the three parts are in the window | New class, `childList` watcher on `#browser`, `FrameTask` |
| `src/modules/today/ClearSeparator.ts`, `AfterPinned.ts` | Sets and removes `data-vivarcdi-after-pinned` on the clear row; `AfterPinned` tells whether the mark applies | Existing class, its watcher; static helper |
| `src/shared/tabs/TabBarMarks.ts` | Holds `TILES_ATTRIBUTE`, moved from `FavoritesView` so that Today can read it | Shared constant |
| `src/modules/columnscroll/StripOverflow.ts` | Sets `data-vivarcdi-strip-frame` on the parent of the followed strip and removes it on stop | Existing class |
| `tests/styles/StyleRecalcs.test.ts` | AC-1 on every compiled stylesheet | Compiled CSS, as the other style tests |
| `tests/styles/*.test.ts` | The tests that pin the old selectors, for example `compact rules apply only to the narrow tab bar`, follow the new selectors | Existing tests |
| `tests/modules/…` | One test per new mark: set when the state holds, removed when it ends and on stop | Fakes |
| `tests/live/scenarios/no-sidebar-transition-runs-during-a-window-resize.live.ts`, `…-when-tabs-change.live.ts` | AC-2 and AC-3: sample `document.getAnimations()` while the window is resized and tabs are opened, closed and activated, and fail on any `CSSTransition` inside the tab bar | Live scenarios |

## Vivaldi interface

No new selectors. New marks:
`data-vivarcdi-wave-compact` on `body`, `data-vivarcdi-after-pinned` on the clear row,
`data-vivarcdi-strip-frame` on the frame of the tab strip.

T1 checks on a lab Vivaldi, with a read-only probe, the two facts this design relies on:

- the space header and the New Tab row are inside `#tabs-tabbar-container`, so the narrow rule can
  descend from it;
- which transitions run while the window is resized and tabs change, so that the second table is
  complete.

T1 findings, Vivaldi 8.3.4191.55 on macOS, vertical tab bar, 12 tabs, transitions sampled every
16 ms during each action:

- The space header, the New Tab row, the clear row and the Library button are inside
  `#tabs-tabbar-container`; the tab strip's parent is `.resize`. The narrow rule can descend from
  the tab bar.
- Resize: no transition inside the tab bar. The only one is Vivaldi's own `width` of
  `.Dashboard-Widgets` on the start page, outside the sidebar. AC-2 already holds on the current
  code; its scenario guards it.
- Open, activate: `background-color` of the two `.tab-wrapper` rows whose active state changes
  (`sidebar-look.scss:68`), as the design expected.
- Hover with CDP input over the sidebar: `background-color` of rows, of the space header, `opacity`
  of the space header's arrow and +, and `max-width`, `margin-left` and `opacity` of the Clear
  button (`today.scss:193`). The close button and the pinned and folder titles did not run in
  this probe (no pinned tab, no folder); they stay in the table from the reading of the styles.
- No transition outside the two tables ran.

## Configuration

None.

## Risks

| Risk | Mitigation |
|---|---|
| A mark lags the state it replaces, for example the Library button moves out of the tab bar | Each mark is set by the class that already follows that state; a unit test per mark covers set, removal and stop |
| A rewritten selector matches more or fewer elements than the `:has()` did | A match-set diff on the lab: the old and the new selector of each rule matched the same elements in nine states, including the ones that turn the marks off again (2026-12-10); the computed-style snapshot of T2 again in T8; the live scenarios of 028, 053, 076 and 097 |
| The compact wave rules lose specificity, from (1,8,1) to (1,5,1) for the toolbar buttons, and none is `!important`, so a rule of Vivaldi may win | It did: `t2-diff` in T8 found the workspace and New Tab buttons 34 px high instead of 28. The three blocks that start from `#tabs-container` now start from `#browser #tabs-container`, as the footer rules of the file already did, (2,5,1); `t2-diff` then showed only the transition changes |
| The single column rules lose specificity, from (2,3,0) to (1,2,0) | All but `-webkit-app-region` are `!important`; the checklist drags the docked panel |
| Hover-out of rows no longer fades | Accepted by FR-2; the fade-in stays (AC-6) |
| `npm run live` cannot start on macOS 27 | As decided in Q-3: the live checks run on the benchmark's re-signed lab or on Debian |
| The gain is below the target | The two changes are measured one by one: T5 -9% elements, T5 and T6 -10% elements and -21% recalculations; see Q-4 of the spec |
