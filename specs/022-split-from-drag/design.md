# 022 Split from a dragged tab: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-27 (in chat: "approvati"), with the proposals under Doubts |

It says **how**; the spec says **what**. File references are those of `8f2fab13` (0.114.6). What needed a real
Vivaldi was measured by the probe task T1 on 2026-12-27; the facts are in [Measured by T1](#measured-by-t1). Step 1
(links and tiles to the edge) ships alone; step 2 (pinned split) is a separate section at the end, with an approach
only.

## Approach (step 1)

A new module `drag-split` (`src/modules/dragsplit/`) draws and handles the drop areas for **links of the folders
and Favorites tiles only**; the tabs of today stay with Vivaldi 8.3 (Q-6, AC-16).

```text
RowDrag (shared, used by folders and favorites)
   │ vivarcdi:row-drag-start / -move / -release (cancelable) / -end   on document
   ▼
DragSplit ─▶ DragSession ─▶ DropAreaOverlay      (one element over the page, only during the drag)
                 │  └────▶ PageEdges             (pure geometry)
                 ▼  on a claimed release
             SplitDrop ─▶ SavedPageTab            (finds or opens the tab of the link or tile)
                      └─▶ TabTiler                (writes the tiling group; extended)
```

### How the module learns about a drag, and how it claims the release (design point 1)

Both sources move rows with the mouse, not with HTML5 drag: `RowDrag` (`src/shared/dragdrop/RowDrag.ts`,
lines 37-141) listens to `mousedown`, `mousemove` and `mouseup` on the document in the capture phase and is
built by `FolderDragDrop` (`src/modules/folders/dragdrop/FolderDragDrop.ts:115`) for link rows and by
`GridDragging` (`src/modules/favorites/GridDragging.ts:99`) for tiles. `src/modules/*` never import each other
(`tests/structure/ModuleBoundaries.test.ts`).

**Chosen: `RowDrag` announces its drag with DOM events on the document**, the way `ROWS_DRAWN_EVENT`
(`src/shared/links/InPlaceEditor.ts:21`) already crosses modules. The release event is cancelable: a
listener that claims the release calls `preventDefault()`, and `RowDrag` then skips its `onDrop` for that
release (it still ends the drag, removes the pill and swallows the click). One shared class changes; the two
sources only name their kind.

```ts
// src/shared/dragdrop/RowDragEvents.ts
export const ROW_DRAG_START = 'vivarcdi:row-drag-start';
export const ROW_DRAG_MOVE = 'vivarcdi:row-drag-move';
export const ROW_DRAG_RELEASE = 'vivarcdi:row-drag-release'; // cancelable
export const ROW_DRAG_END = 'vivarcdi:row-drag-end';

export interface RowDragDetail {
  readonly kind: 'link' | 'tile';
  /** Bookmark id of the link row, or of the Favorite. */
  readonly id: string;
  readonly x: number;
  readonly y: number;
}
export type RowDragEvent = CustomEvent<RowDragDetail>;
```

`RowDragDependencies` gets `announce?: 'link' | 'tile'`; without it nothing is dispatched, so every other use is
unchanged. In `RowDrag`: `#move` dispatches START once, when `dragging` turns true (line 101), then MOVE with each
move (before `onMove`); `#up` dispatches RELEASE before `onDrop` (line 115) and calls `onDrop` only when
`dispatchEvent` returned true; `#end` dispatches END when a dragging press ends (line 124). `FolderDragDrop` passes
`announce: 'link'` and `GridDragging` passes `announce: 'tile'`; nothing else changes in them.

What the sources do today with a release outside their places (FR-5): `LinkRemoval.release`
(`src/modules/folders/favoritelinks/LinkRemoval.ts:105-110`) and `FavoriteRemoval.release`
(`src/modules/favorites/FavoriteRemoval.ts`, `release`) act only when `placeAt` finds the grid, the folders or
Today's list, which are all in the sidebar; over the page they do nothing, and `TileDrag.release`
(`TileDrag.ts:53-60`) with no zone reaches the same `removal.release`. So a release not claimed over the page
changes nothing and the module has to do nothing to keep it so.

Rejected:

- **A registry like `LinkDropZone` / `FavoriteDropZone`** (`src/shared/dragdrop/`): the sources would ask the zone
  from `placeAt` and `release` (two classes, six call sites), and the pattern has no signal for the start and the
  end of a drag, which the overlay needs.
- **Listening to `mousedown`/`mousemove`/`mouseup` in the new module**: it would repeat the press and distance
  logic of `RowDrag`, would not know whether the press is on a draggable row (`accepts`), and could only stop the
  source's `mouseup` handling by registering its listener before `RowDrag`'s, which depends on module start order.
- **Importing a hook from `folders` and `favorites`**: forbidden by the module boundaries.
- **A drag service in `ModuleContext`**: widens the boot contract (`src/core/boot/Module.ts:24-71`) and its tests
  for one consumer.

### The overlay (design point 2)

Measured in Q-5: without an element over the page `window.html` stops getting `mousemove` once the pointer is on
the page; with one it gets every move and the `mouseup`. So `DropAreaOverlay` creates **one** `div` when a link or
tile drag starts and removes it when the drag ends:

- appended to `#webview-container` (`webviewContainer` in `src/selectors/8.3.json`), as Peek's panel is
  (`src/modules/peek/Peek.ts`, `PeekPanel` with `container`); `position: fixed`, set to the rectangle of the
  container once at the start and again only when that rectangle changes (the tab bar side or the window size
  changed); transparent; above the webviews, one page or a split, with no `z-index` (M-1).
- it holds one child, the area, always present and `hidden` when no edge is chosen. The edge is the attribute
  `data-edge="left|right|top|bottom"` on the child, and the share of the page is the variable
  `--vivarcdi-drop-share` on the overlay, written once per drag: `1 / (n + 1)` with `n` pages on screen, so half
  with one page, a third with two, a quarter with three (M-3, D-3). Rounded corners and a margin come from CSS.
  Moving from one edge to another is one attribute write; the pointer moving inside one edge writes nothing (spec
  102 FR-3: write only when the value changes).
- it ends on the first of: the `row-drag-end` event, `Escape` (keydown in the capture phase), `blur` of the
  window, and a `mousemove` with `buttons === 0` on the overlay (a lost `mouseup`). A watchdog timer is rejected:
  four events already cover the cases.
- the overlay takes the focus at the start and gives it back at the end, unless something else took it. While a web
  page has the focus, the keys go to that page and `window.html` never sees `Escape`: measured on 2026-12-28 on
  macOS with keys sent by the system, 4 drags of 4. The lab cannot see this, because it sends the key to the window.
- after `Escape` the session is **cancelled**: the overlay is removed and nothing is drawn for the rest of that
  drag, even if the pointer returns to the page. `RowDrag` itself has no Escape handling today and keeps the drag
  alive; a later release over the sidebar does what it does today, one over the page does nothing (AC-7).

Performance (specs [101](../101-fewer-style-recalcs/spec.md) and [102](../102-whole-window-invalidations/spec.md)):
no `:has()`; no transition on the area (the area follows at once, FR-2 of 101); the pointer is stored on each
event and a `FrameTask` (`src/core/support/FrameTask.ts`) computes the edge once per frame; nothing is created
without a drag; marks are `data-vivarcdi-*` attributes; no write when the value is unchanged.

## Components

New files in `src/modules/dragsplit/` unless a path is given.

| Class or file | Responsibility | Pattern |
|---|---|---|
| `DragSplit.ts` | The `Module`: checks `tabs.available`, listens to the four events, builds the parts | Composition root |
| `PageEdges.ts` | Pure geometry: the closest allowed edge in the outer third | Pure function |
| `DropAreaOverlay.ts` | Creates, shows and removes the overlay and its area; one frame per redraw | Collaborator |
| `DragSession.ts` | One drag: reads the tab state once, tells which edges are allowed, claims the release | State |
| `SplitState.ts` | Reads the active tab, its split and the tab of the dragged item from `tabs.query` | Collaborator |
| `SavedPageTab.ts` | Finds the tab of a link or tile in the shown workspace, or opens it | Collaborator |
| `SplitDrop.ts` | Carries out a drop: leave, tile or join, activate; reports a failure | Command |
| `src/shared/dragdrop/RowDragEvents.ts` | The events above | Data |
| `src/shared/dragdrop/RowDrag.ts` | Dispatches them (changed) | Existing class |
| `src/shared/tabs/TilingGroup.ts` | Reads a tiling group from `vivExtData`; says whether it is plain | Pure function |
| `src/shared/tabs/TabTiler.ts` | `layout` argument, `join`, `leave` (changed) | Existing class |
| `src/styles/drag-split.scss` | The overlay and the area | Style |

### Signatures

```ts
export type Edge = 'left' | 'right' | 'top' | 'bottom';
export interface Box { readonly left: number; readonly top: number; readonly width: number; readonly height: number }

export class PageEdges {
  /** One third: the approved rule (Vivaldi uses 30%). */
  public static readonly SHARE = 1 / 3;
  /** The allowed edge whose distance to the pointer is smallest among those within the outer third; null in the middle. */
  public static closest(point: { x: number; y: number }, box: Box, allowed: readonly Edge[]): Edge | null;
}

export type TilingLayout = 'row' | 'column';
export interface TilingGroup {
  readonly id: string;
  readonly layout: TilingLayout;
  /** Tab ids in the order of `index`. */
  readonly tabs: readonly number[];
  /** The tiling object of the first member without `index`, copied to a joining tab (keeps `type`). */
  readonly template: Readonly<Record<string, unknown>>;
  /** True when every member has the same layout and distinct indexes, and the window keeps no other direction for it. */
  readonly plain: boolean;
}
export class TilingGroups {
  /** The group the tab belongs to among the tabs of the window, or null. `windowData` is the `vivExtData` of the window. */
  public static of(tab: chrome.tabs.Tab, tabs: readonly chrome.tabs.Tab[], windowData?: string): TilingGroup | null;
}

export class TabTiler {
  public tile(tabIds: number[], layout: TilingLayout = 'row'): Promise<void>; // 'row' keeps today's writes
  public join(group: TilingGroup, tabId: number, end: 'before' | 'after'): Promise<void>;
  public leave(group: TilingGroup, tabId: number): Promise<void>;
}

export type SavedPage = { readonly kind: 'link' | 'tile'; readonly id: string };
export class SavedPageTab {
  public find(page: SavedPage): Promise<chrome.tabs.Tab | undefined>;
  public open(page: SavedPage): Promise<chrome.tabs.Tab>;
}
export class SplitDrop {
  public run(page: SavedPage, edge: Edge): Promise<void>;
}
```

## Rules

**PageEdges (AC-5, AC-6; design point 6).** `box` is the rectangle of the overlay. An edge is a candidate when the
pointer is within `SHARE` of the size of the box on that side (`x - left < width / 3` for `left`, and so on) and the
edge is in `allowed`. `allowed` is filtered **before** the choice, so in a corner of a row split the side edge
wins even if the top is closer. Among the candidates the smallest distance in pixels wins; a tie goes to
`left`, `right`, `top`, `bottom` in that order. Outside the box, or with no candidate, the result is null. The
area is always on that side of the box, as wide as the pane that the page will get.

**SplitState and DragSession.** At START the session reads, **once**, `tabs.query({ currentWindow: true })` and the
`vivExtData` of the window (a new `BrowserRuntime.currentWindowData()`, beside `currentWindowId`), and fixes:
`active` (the active tab), `group = TilingGroups.of(active, tabs)`, and `dragged` (the tab of the link or tile
through `SavedPageTab.find`, which may be undefined). No area is drawn until this read ends (a few milliseconds);
nothing calls `chrome.tabs` while the pointer moves. `allowed` is:

| State | Allowed edges |
|---|---|
| No split on screen | `left`, `right`, `top`, `bottom` |
| Plain split, layout `row`, fewer than 4 tabs | `left`, `right` |
| Plain split, layout `column`, fewer than 4 tabs | `top`, `bottom` |
| Split of 4 tabs (AC-11) | none |
| The dragged tab is the active tab | none |
| A split that is not plain (mixed by Vivaldi, point 4; D-1) | none |
| The dragged tab is already in the split on screen (D-2) | none |

At RELEASE with an edge chosen and not cancelled the session calls `preventDefault()` and starts `SplitDrop.run`;
the work reads the tabs again, because the first read may be old, and does nothing (logged at debug) if the edge
is no longer allowed. At RELEASE with no edge it does nothing and does not claim, so the source handles the release
as today (FR-5, AC-7).

**SplitDrop (AC-1, AC-2, AC-10, AC-12; point 3).** In order, each step awaited:

1. Read `active` and its group, and check that the edge is still allowed. This comes **before** the tab is opened:
   `open` creates an active tab, so a later read would find the dragged page itself as the page on screen. Then
   `dragged = find(page) ?? open(page)` (point 5).
2. If `dragged` is in a group `other` that is not the group of the active tab: `tiler.leave(other, dragged.id)`
   (AC-12). `leave` clears the tab by writing `tiling: null` (M-5); the remaining members are renumbered `0..n-1`
   in their order, and a group left with one member has that member's tiling cleared too: Vivaldi draws it as a
   single page but leaves the key in it (M-4).
3. No split on screen: `tiler.tile(order, layout)` with `layout` `row` for `left`/`right` and `column` for
   `top`/`bottom`, and `order = [dragged, active]` for `left`/`top`, `[active, dragged]` for `right`/`bottom`.
   Split on screen: `tiler.join(group, dragged.id, edge is left or top ? 'before' : 'after')`.
4. `tabs.activate(dragged.id)` (FR-2).
5. On any failure: `logger.warn`, `notices.show(SPLIT_FAILED_TEXT, 'error')` (the text of
   `src/shared/linkmenu/SplitView.ts:16`); if step 3 started, a best-effort `tiler.leave` on the tabs it touched.
   An unloaded or loading page needs no special care: tiling is written to `vivExtData`, not to the page.

**TilingGroups and TabTiler (point 3).** Today `TabTiler.tile` writes `{ id, index, layout: 'row', type:
'selection' }` into each tab (`TabTiler.ts:25-30`), `untile` is meant to clear it (M-5), and `SplitView`
(`SplitView.ts:98,139,146`), `TileLinkCommands` (`TileLinkCommands.ts:81`) and Peek (`Peek.ts:100`) call only these
two. The extension adds three things and corrects `untile`; what `tile` writes for them does not change:

- `tile(tabIds, layout = 'row')`: the default keeps every existing call byte for byte (a regression test pins it);
  `column` writes the same object with `layout: 'column'`.
- `join(group, tabId, end)`: writes the new order `before ? [tabId, ...group.tabs] : [...group.tabs, tabId]`; the
  members get `{ ...theirTiling, index }` read fresh inside the `TabDataWriter` change (so other keys Vivaldi
  stored survive), the new tab gets `{ ...group.template, index }`. The members are written first, together, and
  the new tab **last**: Vivaldi then redraws once, in the right order (M-3). A call that would make 5 tabs throws.
- `leave(group, tabId)`: as in step 2 above.
- `untile` and `leave` write `null`, not a missing key: Vivaldi keeps a key that the new text lacks (M-5). A
  reader treats `tiling: null` as no group.
- `tile` always makes a **new** group id, as today: the window remembers the directions of an id, and an id used
  again draws the old ones whatever the tabs say (M-6).

All writes go through `TabDataWriter` (`src/core/tabs/TabDataWriter.ts:52`), which queues by tab and re-reads
the tab, as the existing `#mark` does. `TilingGroups.of` reads `TabData.extDataOf(tab)['tiling']`
(`{ id, index, layout }`), as `SplitView.#groupOf` (`SplitView.ts:167-170`) reads the id; `SplitView` is not
changed.

**Mixed splits (point 4).** The tabs do **not** tell a mixed split: in one that Vivaldi built with three pages (one
at the left, two stacked at the right) all three hold `layout: 'row'` (M-6). The directions are in the
`vivExtData` of the **window**: `tiles[<group id>]` is a tree `{ direction, first, second }`, whose leaves are the
indexes. So `plain` is false when any `direction` in the tree of the group differs from the layout of its members,
and a missing tree counts as plain. **A group that is not plain gets no drop area** (D-1): a page joined to it
makes Vivaldi drop the mix and draw all the pages in one row (M-6), which would undo what the user arranged. The
tree is not cleaned when a page leaves, so a split that was mixed once can stay without areas: the safe side.

**SavedPageTab (point 5).** `find` runs `tabs.query({ currentWindow: true })` and keeps the tabs whose own data
(`TabData.ownOf`, `src/core/tabs/TabData.ts:103`) holds `bookmarkId === id` for a link or `favoriteId === id` for a
tile. A link follows `LinkedTab.of` (`src/shared/linkmenu/LinkedTab.ts:24-29`): the tab is visible in the shown
workspace (`TabData.visibleIn`, with `context.activeWorkspace.current`), the most recently accessed first. A tile
follows `LinkedTabs.snapshot`, as its click does: `TabData.of(tab)` is exactly the shown workspace. It is a small class of its own because `LinkedTab` knows only links and `LinkedTabs` is in
`modules/favorites`. `open`:

- a link: `WorkspaceTabs.open(url, shown, { bookmarkId })`, the call of a click (`LinkActivator.#open`,
  `src/shared/links/LinkActivator.ts:70-72`), with `url` from `bookmarkWriter.get(id)`;
- a tile: `tabs.create({ url, active: true })`, then `tabs.update(id, { pinned: true })`, because `create` ignores
  `pinned` on this version (M-7), then one `TabDataWriter` write with
  `TabData.withOwn(tab, { favoriteId, pinnedUrl: url }, { workspaceId })`, then the same write again if the link
  is missing, as `FavoriteOpener.#openNew` does (`src/modules/favorites/FavoriteOpener.ts:68-74`). That is a copy
  of 15 lines; moving `LinkedTabs` to `src/shared/` is a separate refactor.

The click matches an open tab of the same address when the tab has no link yet (`OpenLinks`,
`src/shared/links/OpenLinks.ts`); `find` does not, so it never starts a watcher of its own. Flagged under Doubts.

**Registration (point 7).**

- `src/modules/index.ts`: `.register(DragSplit)` at the end of the chain.
- `src/config.json`: `"drag-split": { "enabled": true }` in `modules`, and `"styles/drag-split.css"` in `styles`.
- `FeatureCatalog.read` (`src/settings/FeatureCatalog.ts:27-35`) lists every id of `config.json`, so the switch (NFR-3)
  appears by itself; add the text to `src/settings/sections/FeatureTexts.ts` ("Drops a link or a favorite on the
  edge of the page to see both side by side") and the id to the `tabs` group of
  `src/settings/FeatureGroups.ts:10-16`.
- `privateWindows = 'never'` (the default): the folders and the Favorites are not drawn in a private window, so
  there is nothing to drag, and step 2 stores data.
- `start`: `if (!context.tabs.available)` → one `logger.warn('chrome.tabs is missing: Drag split is off')` and
  return, with no listener (NFR-2, AC-14). If `#webview-container` is missing when a drag starts, no overlay is made
  and the reason is logged once. A write that fails at drop is the failure above; it does not turn the module off.
- `stop`: remove the four listeners, the overlay and the cancel listeners.

**Logs.** `drag-split` (module tag), children `DragSession`, `SplitDrop`: `warn` for the cases above; `debug` for
"edge no longer allowed". No titles or addresses are logged.

## Vivaldi interface

- `#webview-container` (`webviewContainer`, exists in `8.1`, `8.3`, `8.4` selector files).
- `vivExtData.tiling` of tabs: `{ id, index, layout, type }` with `layout` `row` or `column`; index 0 is the left
  or the top (M-2).
- `vivExtData.tiles` of the window, read only: the directions of each group (M-6).
- `chrome.tabs`: `query`, `get`, `update` (through `TabDataWriter`), `create`, `activate`.
- `--colorHighlightBg` for the accent of the space (used by `favorites.scss:188`, `dialog.scss:81`), with
  `$accent-fallback`.

## Measured by T1

Vivaldi 8.3.4191.64 on macOS, a new profile **without** VivArcDi, on 2026-12-27; positions read at every frame.
Not measured: Windows and Linux (T7 covers what a drop does there), a trackpad (AC-15), panes resized by hand.

| # | Fact |
|---|---|
| M-1 | With a mouse driven by the system and a press in the sidebar, a fixed child of `#webview-container` got 73 moves over the page and the `mouseup`. Without it, 1 move over the page. It is the topmost element over one page and over a split |
| M-2 | Index 0 is the left for `row` and the top for `column`, with 2, 3 and 4 tabs |
| M-3 | The panes are equal: 1/2, 1/3, 1/4. Joined at the front with the new tab written last, there is one redraw, in the right order, 61 to 89 ms after the start, in both layouts. With the new tab written first, the wrong order shows for about 70 ms |
| M-4 | A tab that leaves 4, 3 or 2, with or without renumbering, leaves the others in order and in equal parts after one redraw, in both layouts. The last one is shown alone and keeps its `tiling` |
| M-5 | `chrome.tabs.update({ vivExtData })` merges the first level of keys: a key that the new text lacks **stays**, `null` removes it. So, by the code, today's `untile`, which drops the key, does not untile (not seen in the product) |
| M-6 | The window keeps `tiles[<id>]`, the tree of directions, written about half a second after a change. An id used again as `row` after `column` was still drawn as a column. A page joined to a mixed split of 3 turned it into 4 equal columns |
| M-7 | `chrome.tabs.create({ pinned: true })` gives a tab that is not pinned; `tabs.update({ pinned: true })` pins it. A pinned tab tiles with a Today tab in both layouts, and create, pin and tile in a row end with both pages side by side 341 ms after the start |
| M-8 | The rectangle of `#webview-container` is the same with one page and with a split, and follows the tab bar on the four sides |

## Pressed Vivaldi elements

None. No element of Vivaldi is clicked or marked; the overlay is ours and is removed at the end of the drag.

## Configuration

Only `enabled` (NFR-3). No other option: the third is the approved rule, not a setting.

## Acceptance criteria to checks

Tests are in `tests/modules/dragsplit/` unless a path is given; the names are the `auto:` texts of the spec,
verbatim. `fakes.ts` there builds tabs with `vivExtData`, a recording `TabTiler` and a fake document.

| AC | Check | File |
|---|---|---|
| AC-1 | live: `a link dropped on a side edge splits the page side by side` | `tests/live/scenarios/a-link-dropped-on-a-side-edge-splits-the-page-side-by-side.live.ts` |
| AC-1 | live: `a tile dropped on a side edge splits the page side by side` | `tests/live/scenarios/a-tile-dropped-on-a-side-edge-splits-the-page-side-by-side.live.ts` |
| AC-2 | live: `a link dropped on the top edge splits the page in two rows` | `tests/live/scenarios/a-link-dropped-on-the-top-edge-splits-the-page-in-two-rows.live.ts` |
| AC-2 | live: `a tile dropped on the bottom edge splits the page in two rows` | `tests/live/scenarios/a-tile-dropped-on-the-bottom-edge-splits-the-page-in-two-rows.live.ts` |
| AC-5 | auto: `picks the closest edge of the page` | `PageEdges.test.ts` |
| AC-6 | auto: `shows no drop area in the middle of the page` | `PageEdges.test.ts` |
| AC-7 | auto: `a drag that ends elsewhere changes no tab` | `DragSession.test.ts` |
| AC-8 | live: `a link dropped on an edge opens in the split and stays in its folder` | `tests/live/scenarios/a-link-dropped-on-an-edge-opens-in-the-split-and-stays-in-its-folder.live.ts` |
| AC-9 | live: `a tile dropped on an edge opens in the split and stays in the grid` | `tests/live/scenarios/a-tile-dropped-on-an-edge-opens-in-the-split-and-stays-in-the-grid.live.ts` |
| AC-10 | auto: `a link or tile joins a split at the end where it is dropped` | `SplitDrop.test.ts` |
| AC-11 | auto: `a split of four pages takes no more` | `DragSession.test.ts` |
| AC-12 | auto: `a page leaves its split before it joins another` | `SplitDrop.test.ts` |
| AC-13 | auto: `nothing lies over the page without a drag` | `DropAreaOverlay.test.ts` |
| AC-14 | auto: `shows no drop area when tiling is not available` | `DragSplit.test.ts` |
| AC-15 | manual | the checklist of T9 |
| AC-16 | auto: `a drag of a tab of today shows no drop area and changes no tab` | `DragSplit.test.ts` |
| AC-3 (step 2) | auto: `stores a split with its layout` | `StoredSplit.test.ts` |
| AC-4 (step 2) | live: `a pinned split reopens its pages tiled` | `tests/live/scenarios/a-pinned-split-reopens-its-pages-tiled.live.ts` |

Tests of the shared changes, not named by the spec: `tests/shared/dragdrop/RowDrag.test.ts` (announces only with
`announce`; a prevented release skips `onDrop` and still ends the drag), `tests/shared/tabs/TilingGroup.test.ts`,
`tests/shared/tabs/TabTiler.test.ts` (`tile` with the default writes exactly what it wrote before; `join` at both
ends, the new tab written last; `leave` of a group of two clears both; `untile` and `leave` write `null`; at most
4), and `tests/modules/dragsplit/SavedPageTab.test.ts`. `DragSession.test.ts` also holds the Escape, the blur and
the lost-`mouseup` cases of the overlay, and the two proposals (not plain, already in the split) under their own
names.

The live scenarios drive the mouse through CDP (`Input.dispatchMouseEvent`, `Driver.ts:343`), which sends the events
to `window.html` itself. They prove what a drop does, not that the overlay receives a real mouse over a web page:
that is T1 (a), with a mouse driven by the system, and AC-15. `Driver.drag(from, to)` (`scripts/live/Driver.ts:246`) takes two
selectors; T7 adds `dragToPoint(from, point)` with its test in `tests/live/Driver.test.ts`, and the scenarios
compute the point inside the outer third of `#webview-container`. They wait for the `tiled` class of the
webviews with the helpers of `tests/live/scenarios/savedTab.ts` (`waitForTiledWebviews`, `tiledTabs`,
`sideBySide`).

## Step 2: a pinned split (approach only)

Not detailed until step 1 ships. **Approach:** the pinned split is one **bookmark** in the folder of the workspace,
so that Vivaldi's sync, the order of the rows, the rename and the icon of 027 and 012 already work; a row is drawn
as a split because its address is a VivArcDi address. **Storage shape (proposal):** the bookmark's title is the name;
its address is `vivarcdi-split:<base64url of {"v":1,"layout":"row|column","pages":[{"url":"…"}]}>` with 2 to 4
pages in order. A module that stores data keeps `privateWindows = 'never'`. **Pin split** is an item of the
tab menu (the menu of a tab in a split, Vivaldi's) and **Unpin split** an item of the row. A click opens or finds
each page with `SavedPageTab`/`WorkspaceTabs`, then `TabTiler.tile(ids, layout)`. The row is drawn by the folders
section, so step 2 needs a decision on how a module that must not import `folders` adds a row kind to it
(probably a shared row-kind registry like `LinkDropZone`); that decision belongs to the design review of step 2.

## Doubts for Tore

| # | Doubt | Recommendation |
|---|---|---|
| D-1 | A split that Vivaldi mixed (rows and columns): no drop area | Kept. T1: a joined page destroys the mix, and the window tells which splits are mixed (M-6) |
| D-2 | A link or tile whose tab is already in the split on screen: the spec does not say | No area (nothing to add); reordering is Vivaldi's |
| D-3 | The area is half of the page; with 3 panes Vivaldi may give the newcomer a third | T1: the panes are equal (M-3), so the area is 1/(n+1); the spec says so now |
| D-4 | A click reuses an unlinked tab of the same address; `find` does not | Add the same rule with `AddressKey` if Tore wants identical clicks and drags |
| D-5 | The pill (`DragPill`) is hidden over the page, so only the area shows what is dragged | Leave as is: the area is the feedback |
| D-6 | Rows of a live folder are not dragged today (`accepts` refuses virtual links, `FolderDragDrop.ts:120`) | Out of step 1; they have no bookmark |
| D-7 | In a corner the closest edge is in pixels, not in share of the side | Keep pixels; a wide page favors the top, which is the shorter way |
| D-8 | A tile opened by a drop opens pinned, as a click is meant to | Kept: a pinned tab tiles (M-7), but it must be pinned after it is created |
| D-9 | **New.** `untile` cannot untile on this version, by the code (M-5); it serves the undo of `SplitView` | Correct it in T3, since `leave` needs the same write |
| D-10 | **New.** Two other places rest on what M-5 and M-7 contradict: `TabData.withOwn` when no own value is left, and `FavoriteOpener` and `WorkspaceTabs.openPinned`, which create with `pinned: true`. Read in the code, not seen in the product | A separate fix, after a check with VivArcDi running; not part of this spec |

## Risks

| Risk | Mitigation |
|---|---|
| The overlay does not get the moves or sits under the webviews on Windows or Linux (M-1 is macOS only) | Fallback: an overlay on `#browser` with the rectangle of the container |
| The measurements used a mouse driven by the system; a real trackpad drag was never tested | AC-15 stays manual (T9); no automated check can claim it |
| Vivaldi draws a half-written group when the members are written one by one | The members first, the new tab last (M-3); a test pins the order of the writes |
| Vivaldi changes the shape of `tiles` in the window, so a mixed split looks plain | A tree that is present and cannot be read counts as not plain |
| `RowDrag` keeps dragging after Escape | By design: only the split is cancelled; the source keeps today's behavior |
| A listener added to `RowDrag` slows every drag | Three `dispatchEvent` calls with a small detail, only for `announce` rows |
| Lab runs | Only on GitHub (`live-lab.yml`), with Tore's agreement; none here |
