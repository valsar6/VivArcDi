# 105 Fixed top and bottom of the sidebar: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-11: spec in chat ("approvo tutto"), design in chat after its review on PR #535 |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-11; Q-1 to Q-6 answered 2026-12-10) |
| Tasks | [tasks.md](tasks.md) |
| Probe | [probe.js](probe.js), run as in [Probe](#probe) |
| Builds on | [053](../053-single-scroll/spec.md) (the column is the scroller, Q-4), [103 design](../103-horizontal-tab-bars/design.md) (the anchor), [101](../101-fewer-style-recalcs/spec.md) and [102](../102-whole-window-invalidations/spec.md) (marks, no `:has()`, writes only on change) |

It says **how**; the spec says **what**. Line numbers are those of `origin/main` at `26843ad0` (version
`0.92.9`, 2026-12-11).

## Cause

`#tabs-container` is the only scroller of the sidebar (`column-scroll.scss` lines 3-4, marked by
`ColumnMark`). Its children, in order, are Vivaldi's `.toolbar-tabbar-before`, VivArcDi's anchor
`[data-vivarcdi-anchor]` (`TabBarAnchor.#hostBefore`, lines 141-151), the tab strip frame `.resize`,
Vivaldi's `.toolbar-tabbar-after` and the bottom footer (`KeptElement`, last child). The two toolbars and
the anchor scroll with everything else. The anchor holds the Favorites grid (order 10 and 11) and the
middle sections (space header 15, folders 20, new tab row 30), so sticky on the tiles is bounded by the
anchor and cannot work (lab, 2026-12-10). The footer is already sticky (lines 20-24) and stays.

## Approach

The column stays the one scroller (053 Q-4). A and B become sticky children of it, the tiles move to a
second VivArcDi host that is a child of the column too, and one `ResizeObserver` gives the sticky offsets,
the scroll bar track and the scroll padding the heights of A and B.

```text
#tabs-container[data-vivarcdi-column-scroll]     the scroller; --vivarcdi-fixed-* written here
  .toolbar-tabbar-before[data-vivarcdi-fixed-top]  sticky top: 0                      A
  [data-vivarcdi-anchor="top"]  (new)              sticky top: --vivarcdi-fixed-top-bar  A (tiles)
  [data-vivarcdi-anchor]                           space header, folders, new tab row  middle
  .resize > .tab-strip                             Vivaldi's tabs                      middle
  .toolbar-tabbar-after[data-vivarcdi-fixed-bottom] sticky bottom: --vivarcdi-fixed-footer,
                                                   margin-block-start: auto            B
  [data-vivarcdi-library-footer | archive-footer]  sticky bottom: 0 (as today)         B
```

| Concern | Unit (new or changed) | File |
|---|---|---|
| Tiles outside the middle (FR-1, Q-1) | `TabBarAnchor.add(…, place)`, top host | `src/core/dom/TabBarAnchor.ts` |
| The three tile sections use it | call sites pass `'top'` | `BookmarkFavorites.ts`, `PinnedFavorites.ts`, `FirstTileArea.ts` |
| Marks on Vivaldi's toolbars, heights (FR-1, FR-2, FR-7, Q-5) | `FixedEnds` (new) | `src/modules/columnscroll/FixedEnds.ts` |
| Follow a new column (FR-7) | `ColumnMark.follow` | `src/modules/columnscroll/ColumnMark.ts` |
| Missing selectors (FR-8, AC-10) | `ColumnScroll.start` | `src/modules/columnscroll/ColumnScroll.ts` |
| The bottom footer selector, shared | `BOTTOM_FOOTER` | `src/shared/tabs/TabBarMarks.ts` |
| Sticky A and B, track, padding (FR-1 to FR-5) | rules under the column mark | `src/styles/column-scroll.scss`, `_tokens.scss` |
| Press on controls (NFR-2, AC-11) | `no-drag` rule | `src/styles/column-scroll.scss` |
| Live proof (AC-1 to AC-9) | eight scenarios, one helper, one fix | `tests/live/scenarios/` |

## The units

### Answers to the questions, in the design

- **A (FR-1).** `.toolbar-tabbar-before` is sticky at `top: 0`, as measured on the lab. The tiles are
  sticky under it at `top: var(--vivarcdi-fixed-top-bar)`, in their own host (next section).
- **Tiles (Q-1).** They leave the shared anchor for a second VivArcDi host, a direct child of the column.
  No Vivaldi element is moved or wrapped (NFR-4): only VivArcDi's sections change host.
- **B (Q-2).** One block: the bottom toolbar is sticky at `bottom: var(--vivarcdi-fixed-footer)`, the
  footer stays sticky at `bottom: 0` right under it, so they never compete. `margin-block-start: auto`
  on the toolbar pushes the block to the edge when the list is short (FR-5). In the compact Breaking wave
  the footer is anchored to the toolbar's row (`compact-breaking-wave.scss` lines 80-93) and out of the
  flow, so the footer height is 0 and the toolbar sits at `bottom: 0` with the footer on its row.
- **Scroll bar (Q-3).** It stays the column's scroll bar (053 Q-4 holds); its track gets
  `margin-block: var(--vivarcdi-fixed-top-end) var(--vivarcdi-fixed-bottom-end)`, so it runs only beside
  the middle. The same two values are the column's `scroll-padding-block`, so an element scrolled into
  view (the active tab, a highlighted row) is not left under A or B.
- **Observer (Q-5).** One `ResizeObserver`, read through `FrameTask`. New elements are found on the
  document watcher that `ColumnMark` already has; no new `MutationObserver`.

### TabBarAnchor: a top host (FR-1, Q-1)

```ts
export type AnchorPlace = 'top' | 'list';
export const TOP_PLACE = 'top';

public add(element: HTMLElement, order: number, place: AnchorPlace = 'list'): () => void;
```

- An entry keeps its place. The `list` entries go to the host of today, `[data-vivarcdi-anchor]` with an
  empty value; the `top` entries go to a second host, `[data-vivarcdi-anchor="top"]`.
- Each host exists only while it has entries. `#sync` puts the list host before the tab list, as today,
  and the top host right before the list host, or before the tab list when there is no list host. A host
  is moved only when its next sibling or its parent is wrong, so the two never undo each other.
- `#withdraw` and `#dispose` handle both hosts; a horizontal bar keeps both out (103 FR-2).
- The top host carries `ANCHOR_ATTRIBUTE` too, so `base.scss` lines 9-20 give it the column rules and
  `no-drag` with no new rule. The mark is written only when missing (102 AC-6).
- Call sites: `BookmarkFavorites.ts` line 144 and `PinnedFavorites.ts` line 162 pass `TOP_PLACE`;
  `FirstTileArea.ts` line 55 too, so the drop place of the first tile sits where the grid appears. The
  private window header and its new tab row (`Incognito.ts` line 96) stay in the list host.

### ColumnMark.follow (FR-7)

```ts
public follow(listener: (column: HTMLElement | null) => void): () => void;
```

The listeners run at the end of every `#sync` (lines 63-72), also when the marked column did not change,
with the marked column or `null`. `#sync` already runs once per frame after any added or removed node in
the document, which covers new toolbars, a new column, a move of the bar and a recreated footer.

### FixedEnds (FR-1, FR-2, FR-5, FR-7, NFR-3)

```ts
export const FIXED_TOP_ATTRIBUTE = 'data-vivarcdi-fixed-top';
export const FIXED_BOTTOM_ATTRIBUTE = 'data-vivarcdi-fixed-bottom';
export const FIXED_TOP_BAR = '--vivarcdi-fixed-top-bar';
export const FIXED_TOP_END = '--vivarcdi-fixed-top-end';
export const FIXED_FOOTER = '--vivarcdi-fixed-footer';
export const FIXED_BOTTOM_END = '--vivarcdi-fixed-bottom-end';

export interface FixedEndsSelectors { top: string; bottom: string }
export interface SizeWatch { observe(element: Element): void; unobserve(element: Element): void; disconnect(): void }
export type SizeWatcher = (onResize: () => void) => SizeWatch;
export interface FixedEndsOptions { sizes?: SizeWatcher; timing?: FrameTiming }

export class FixedEnds {
  constructor(document: Document, selectors: FixedEndsSelectors, options?: FixedEndsOptions);
  public sync(column: HTMLElement | null): void;
  public stop(): void;
}
```

`sync(column)`:

1. Finds the four parts among the column's **direct children**: the top toolbar (`toolbarBefore`), the
   top host (`[data-vivarcdi-anchor="top"]`), the bottom toolbar (`toolbarAfter`) and the footer
   (`BOTTOM_FOOTER`). A part that is not a direct child does not count: sticky would not hold there.
2. Moves `FIXED_TOP_ATTRIBUTE` and `FIXED_BOTTOM_ATTRIBUTE` to the toolbars found, removing them from
   old ones; writes an attribute only when it is missing (102 AC-6).
3. Observes the parts found with the one `SizeWatch` and unobserves those gone; then requests a measure.

The measure (a `FrameTask`, also requested by every resize callback) writes on the column, each only
when its text changes (102 FR-3):

| Property | Value |
|---|---|
| `--vivarcdi-fixed-top-bar` | height of the top toolbar |
| `--vivarcdi-fixed-top-end` | top toolbar plus top host |
| `--vivarcdi-fixed-footer` | footer height if its computed `position` is not `absolute`, else 0 |
| `--vivarcdi-fixed-bottom-end` | bottom toolbar plus that footer height |

Heights are `Math.ceil` of `getBoundingClientRect().height`, in `px`; a missing part counts 0. With no
column, `sync(null)` unobserves everything and removes the marks; the properties go with the old column.
`stop()` cancels the task, disconnects, removes the marks and the four properties. The default
`SizeWatcher` wraps `new ResizeObserver(onResize)`.

### ColumnScroll (FR-8, AC-10)

After the existing check of the column selectors (lines 21-24):

- With `toolbarBefore` and `toolbarAfter` in the catalog (`src/selectors/8.1.json` lines 46-47),
  `FixedEnds` is built and `this.#mark.follow((column) => ends.sync(column))` is called before
  `this.#mark.start()`.
- Without them, the log gets once
  `the toolbar selectors are missing: the top and bottom of the sidebar scroll with the list` and no mark,
  property or observer is added; the column is still marked (053 stays as today).
- `stop()` stops `FixedEnds` before the mark.

A toolbar that is in the catalog but not in the window is simply not marked, with no warning: Vivaldi
draws the toolbars after the column and rebuilds them on every layout change.

`BOTTOM_FOOTER` (`':is([data-vivarcdi-archive-footer], [data-vivarcdi-library-footer])'`) moves to
`src/shared/tabs/TabBarMarks.ts`; `CompactWaveMark.ts` line 10 imports it instead of its own copy
(modules never import each other).

### Styles: column-scroll.scss (FR-1 to FR-5, NFR-2)

New tokens in `_tokens.scss`: `$fixed-top: '[data-vivarcdi-fixed-top]'`,
`$fixed-bottom: '[data-vivarcdi-fixed-bottom]'`, `$anchor-top: '[data-vivarcdi-anchor="top"]'`,
`$fixed-top-layer: 3`, `$fixed-bottom-layer: 2`, `$fixed-fill: var(--vivarcdi-space, var(--colorTabBar))`.
All rules sit under `#{$root} #{$tabs-container}#{$column-scroll}`, as the test
`every column scroll rule applies only under the mark` requires:

```scss
scroll-padding-block: var(--vivarcdi-fixed-top-end, 0px) var(--vivarcdi-fixed-bottom-end, 0px);

> #{$fixed-top}    { position: sticky; top: 0; z-index: $fixed-top-layer; background-color: $fixed-fill; }
> #{$anchor-top}   { position: sticky; top: var(--vivarcdi-fixed-top-bar, 0px); z-index: $fixed-top-layer;
                     background-color: $fixed-fill; }
> #{$fixed-bottom} { position: sticky; bottom: var(--vivarcdi-fixed-footer, 0px); z-index: $fixed-bottom-layer;
                     margin-block-start: auto; background-color: $fixed-fill; }
#{$bottom-start}   { /* lines 20-24 as today */ z-index: $fixed-bottom-layer; }
:is(#{$fixed-top}, #{$fixed-bottom}) :is(button, input, #{$address-field}) { -webkit-app-region: no-drag; }
&::-webkit-scrollbar-track { margin-block: var(--vivarcdi-fixed-top-end, 0px) var(--vivarcdi-fixed-bottom-end, 0px); }
```

Rules:

- A is above B (3 over 2), so a popup of the address field that reaches down over B stays visible; both
  are above the rows, which have no `z-index` in the column (FR-4).
- The fill is the space colour of 028 when the sidebar look is on, else Vivaldi's tab bar colour; the
  probe prints both before T4 relies on `--colorTabBar`.
- No `:has()`, no transition, no rule on `#browser` or `body` (101 FR-1, FR-2, 102 FR-1): the states come
  from the marks and the four properties live on the column.
- The empty parts of A and B get no `-webkit-app-region` of ours, so they stay what Vivaldi makes them.
- The hover rule of lines 40-42 keeps `overflow: hidden auto` in the expanded compact bar, so sticky holds
  there too (FR-6).

### Live scenarios (AC-1 to AC-9)

A helper `tests/live/scenarios/fixedEnds.ts` reads the boxes of the parts (selectors from the catalog:
`toolbarBefore`, `toolbarAfter`, `tabAddressField`; marks for the tiles and the footer), scrolls the
column to the middle and to its end with `scrollColumn` (`addressPopups.ts` line 458), and returns the
moves of each part beyond `TOLERANCE` (`column.ts`, 1 px). The long list is `withLongList`
(`addressPopups.ts` line 250); waves come from `Toolbars.choose` and `restore` (`toolbar.ts` lines
129-147), placements from `inPlacement` (line 526), the window size from `readBounds` and `writeBounds`
(`popupWindows.ts`). Every scenario restores what it changed in `finally`.

| AC | Scenario file (`spec: '105'` unless said) | What it does |
|---|---|---|
| AC-1 | `the-top-toolbar-stays-fixed-while-the-column-scrolls.live.ts` | each of the four waves, then once with the address field in the tab bar (`withAddressInTabBar`): top toolbar and address field move 0 |
| AC-2 | `the-bottom-toolbar-stays-fixed-while-the-column-scrolls.live.ts` | each wave: bottom of the toolbar and of the Library button within 1 px of the column bottom at 0, middle and end |
| AC-3 | `the-bottom-toolbar-stays-at-the-edge-when-the-list-fits.live.ts` | one tab, each wave: `scrollHeight - clientHeight` ≤ 1 and the lowest bottom of B within 1 px of the column bottom |
| AC-4 | `the-scroll-bar-stays-between-the-top-and-bottom-of-the-sidebar.live.ts` | the track margins (computed `::-webkit-scrollbar-track` margins, or the two properties if the probe shows the pseudo is not readable) start at or below A and end at or above B |
| AC-5 | `the-list-never-covers-the-top-and-bottom-of-the-sidebar.live.ts` | at middle and end, `elementFromPoint` at the centre of the address field, a tile and the Library button is that control or inside it |
| AC-6 | `the-top-and-bottom-of-the-sidebar-stay-fixed-after-a-window-resize.live.ts` | 1200 x 700, then 1200 x 900: A and B inside the column, then the AC-1 and AC-2 reads |
| AC-7 | `the-top-and-bottom-of-the-sidebar-stay-fixed-in-the-compact-bar.live.ts` | `inPlacement(driver, 'compact')`, reads with the bar narrow and again after `hoverNarrowBar` |
| AC-8 | `the-top-and-bottom-of-the-sidebar-stay-fixed-after-the-tab-bar-changes-side.live.ts` | `inPlacement` right, then left: the AC-1 and AC-2 reads on the new column each time |
| AC-9 | `favorites-and-footer-stay-fixed-while-the-column-scrolls.live.ts` (existing, `spec: '053'`) | reads `[data-vivarcdi-tiles]` (`TILES_ATTRIBUTE`) instead of `pinnedTab`; throws `the Favorites tiles are missing or 0 px high` before scrolling when absent or 0 px high |

## Requirements and criteria

| Item | Unit | Test or scenario |
|---|---|---|
| FR-1, AC-1 | sticky top toolbar, top host | live `the top toolbar stays fixed while the column scrolls`; auto `the Favorites sections go to a top host before the list host` (`tests/core/dom/TabBarAnchor.test.ts`) |
| FR-2, AC-2 | sticky bottom toolbar over the sticky footer | live `the bottom toolbar stays fixed while the column scrolls` |
| FR-3, AC-4 | track margins, scroll padding | live `the scroll bar stays between the top and bottom of the sidebar` |
| FR-4, AC-5 | layers and fill | live `the list never covers the top and bottom of the sidebar` |
| FR-5, AC-3 | `margin-block-start: auto` on the bottom toolbar | live `the bottom toolbar stays at the edge when the list fits` |
| FR-6, AC-6, AC-7 | rules by mark, hover rule kept | live `the top and bottom of the sidebar stay fixed after a window resize`, live `the top and bottom of the sidebar stay fixed in the compact bar`; themes in AC-13 |
| FR-7, AC-8 | `ColumnMark.follow`, `FixedEnds.sync` | live `the top and bottom of the sidebar stay fixed after the tab bar changes side`; auto `the fixed ends follow a new column` (`tests/modules/columnscroll/FixedEnds.test.ts`) |
| FR-8, AC-10 | `ColumnScroll.start` | auto `leaves the top and bottom of the sidebar untouched when the selectors do not match` (`tests/modules/columnscroll/ColumnScroll.test.ts`) |
| FR-9, AC-9 | the 053 scenario reads the tiles | live `favorites and footer stay fixed while the column scrolls` |
| NFR-1 | no change to drag code | live `the Favorites preview matches the drop`, `a dropped tab shows once in the favorites` (existing); AC-13 |
| NFR-2, AC-11 | `no-drag` rule; anchor and footer rules kept | auto `the fixed top and bottom of the sidebar take the press` (`tests/styles/ColumnScroll.test.ts`) |
| NFR-3 | one observer, writes on change, no `:has()` | auto `the fixed ends write a height only when it changes` (`FixedEnds.test.ts`); `WholeWindowInvalidations` and `StyleRecalcs` (existing) stay green; AC-12 |
| NFR-4 | marks only, selectors from the catalog | auto `the fixed ends mark only the toolbars that are children of the column` (`FixedEnds.test.ts`) |
| NFR-5 | rules by class, not platform | AC-13 on macOS and Debian |
| AC-12 | benchmark of 101 | manual (T8, T9) |
| AC-13 | | manual, Tore (T9) |

Tests without an AC of their own (FR-1, FR-7, NFR-3, NFR-4) keep the names above.

## Probe

[probe.js](probe.js) answers, in every wave, which containers stay fixed and which scroll, before and
after the change. It is a read-only probe in the sense of `ProbeGuard`: it writes no storage, bookmark or
preference itself. It does open 40 blank tabs and choose each wave through the toolbar waves service, the
same path as the settings page; both happen only in the throwaway lab profile, which is removed after the
run.

What it reports, per wave (`still-water`, `ripple`, `swell`, `breaking-wave`, the last in its compact form
when the footer and both buttons are there) and once with one tab (`start`):

- `verdict`: for the top toolbar, the address field, the top host, the list host, the tiles, the bottom
  toolbar, the footer and the Library button, `fixed`, `scrolls N px` or `absent`, after a scroll to the
  end;
- `scrollers`: every element of the tab bar that overflows with `overflow-y: auto | scroll` (expected:
  `tabs-container` only);
- `positions.middle` and `.end`: moves and `elementFromPoint` hits (`own` or `covered by …`);
- `gapBelowBottom`: column bottom minus the lowest bottom of B (expected 0 with one tab);
- `parents`: the chain from each part up to `#tabs-container` (the Cause above);
- `styles`, `properties`, `trackStyle`: computed `position`, `z-index`, fill and `app-region`, the four
  `--vivarcdi-fixed-*` values, `--colorTabBar`, and whether the track margins are readable;
- `preview`: the same, with the sticky rules of this design applied by a temporary `<style>` (removed
  afterwards). The preview cannot fix the tiles, which need the top host of T2.

Run it, on a Mac or Debian desktop with Vivaldi, and only with Tore's agreement (AGENTS.md):

1. `git fetch origin && git worktree add ../vivarcdi-105-probe origin/main` (or the branch to check).
2. `cd ../vivarcdi-105-probe && npm ci`.
3. `npm run live -- --probe specs/105-fixed-sidebar-ends/probe.js > ../105-probe-main.json`; it builds,
   starts the lab Vivaldi on a throwaway profile, prints the JSON and closes Vivaldi. With the snapshot:
   add `--channel snapshot`.
4. Read `verdict` and `scrollers` in each wave block. Before the change: A and the tiles `scrolls`, the
   footer `fixed`. With `preview`: the toolbars and the footer `fixed`, B with no gap.
5. After T2 to T4, run step 3 on the feature branch: every part of A and B `fixed`, every hit `own`,
   `gapBelowBottom` 0, `tabs-container` the only scroller.
6. `git worktree remove ../vivarcdi-105-probe`.

The probe cannot reach the narrow compact bar of 032 or move the bar to the right: both need a write to
Vivaldi's preferences, which `ProbeGuard` refuses. AC-7 and AC-8 cover them in the scenarios, which may
write preferences.

## Compatibility

- Horizontal bars: no column mark (`ColumnMark` needs a vertical bar), so none of the rules apply and
  both hosts stay out (103).
- Auto-hide of 021, on or off: the column is the same element inside the wrapper (lab, 2026-12-10), so the
  same rules hold.
- Private windows: no tiles; the header stays in the list host and scrolls with the list.
- Without single column or Today: no footer, `--vivarcdi-fixed-footer` is 0 and the bottom toolbar sits
  at `bottom: 0`.

## Risks

| Risk | Handling |
|---|---|
| In the compact Breaking wave the footer is placed by anchor positioning against a toolbar that becomes sticky; Chromium may not follow a sticky anchor | The preview of the probe shows it (T1). If the footer leaves the row, T4 makes the footer sticky at `bottom: 0` in that wave too, and the design is amended before T4 |
| `--colorTabBar` is not the tab bar fill on this Vivaldi | The probe prints it and `--vivarcdi-space` (T1); T4 takes the value the probe shows |
| Chromium may not return the track margins from `getComputedStyle(…, '::-webkit-scrollbar-track')` | AC-4 then compares the two properties with the boxes of A and B, and a style test pins that the track rule uses them |
| Vivaldi scrolls the active tab with `scrollTop` instead of `scrollIntoView`, so the scroll padding does not apply and the tab may sit under B | `the active tab scrolls into view` (053) runs in T6; if it fails, the design is amended |
| Draggable regions of the window may not follow sticky elements while the list scrolls | AC-5 hits and AC-13 drags; Vivaldi's own controls keep `no-drag` from our rule |
| `margin-block-start: auto` gives no space if the strip frame takes all the free room | `gapBelowBottom` in the probe and AC-3 |
| Approving 105 makes `every live check has a scenario` fail until T5 lands | The pull request of this design stays Draft until T5 is on it (see tasks) |
