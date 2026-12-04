# 020 Drag a tab into the Favorites: design

| | |
|---|---|
| Status | Draft |
| Spec | [spec.md](spec.md) |

Written after the spec was approved on 2026-11-09 (PR #119) and the two probes Tore ran the same day
(PR #118 and `pinned-regression/diagnostica-trascina-riquadro.md` in the project files). Extended
after the revision of 2026-12-04 (issue #379) was approved (PR #382): the preview of the drop, its
gap and the stability of the gap. It says **how**; the spec says **what**.

## Approach

### A tab released over the grid

Vivaldi moves its tabs with the mouse and sends no reliable drag event to the interface (probe of
PR #118); 012 already follows such a drag with `TabPointerDrag`. A second `TabPointerDrag`, owned by
the Favorites, follows the same press: while the pointer is over the Favorites grid it shows a gap
before the tile under the pointer (FR-6), and on release over the grid it adds the Favorite (FR-1,
FR-2). The grid is the element of `BookmarkFavorites`, and the pinned tiles grid of 028 right under
it counts as its end.

The second probe saw once an HTML5 `drop` on a tile with `vivaldi/x-tab-entries`, and no `mouseup`
follows an HTML5 drag. So the grid also accepts `dragover` and `drop` that carry
`vivaldi/x-tab-entries`; the tab is the one under the last `mousedown`, which `TabPointerDrag`
already knows. Both ways end in the same `FavoriteDrop.add(tabId, beforeId)`.

Adding a Favorite:

1. The page is already a Favorite (same address as a link of the folder): nothing changes (FR-3).
2. The Favorites folder is created with `BookmarkWriter.ensurePath` when it is missing.
3. A bookmark with the tab's title and address is created before the tile under the pointer, or at
   the end of the folder.
4. The tab is linked to the new Favorite with `LinkedTabs.link` and pinned. `BookmarkFavorites`
   already hides linked tabs and draws the tile, the same in every workspace (FR-7).

The tile seen in the 0.29.0 recording came from Vivaldi pinning a tab moved among the pinned
positions. With the Favorites drop in place the release lands on the grid, so Vivaldi has no pinned
position to move it to; nothing else is cancelled.

### A tile dragged out of the grid

The tiles are VivArcDi's own elements, so `TileDrag` follows `mousedown`, `mousemove` and `mouseup`
on them, with the same 6 px threshold. While a tile is dragged it is dimmed, the click that follows
the release is swallowed so the tile does not open, and the place under the pointer is marked.
On release:

- **Over the folders or the space header** (FR-5): the Favorite bookmark is removed and the page
  becomes a link of the workspace at that place. The folders section owns its drop targets (012), so
  the Favorites do not call it: a shared `LinkDropZone` in `src/core`, like `FolderCommands`, lets the
  folders section register `at(x, y)`, `mark`, `clear` and `drop(target, page)`. The page is the tab of
  the Favorite in the active workspace when there is one (unlinked and unpinned first, then
  `WorkspaceFavorites.add`), otherwise its title and address (`WorkspaceFavorites.addLink`, new).
- **Over the tab list below the separator** (FR-4): the Favorite bookmark is removed; the tab of the
  Favorite in the active workspace is unlinked and unpinned, so Vivaldi shows it as a Today tab, and
  moved to the index of the row under the pointer. Without a tab, a tab is opened on the address.
- **Over the grid** (FR-8, FR-9, revision of 2026-11-12): the tile is reordered, see below.
- **Outside the tab bar**: nothing changes.

The Favorite's tabs in other workspaces are closed, so the tile is gone everywhere (AC-8) and no
other workspace is left with an unlinked pinned tab that would turn into a pinned tile. The page is
removed from the Favorites only after the link or the Today tab exists, so a failure leaves the
Favorite in place (AC-6).

Rejected:

- Letting Vivaldi pin the dropped tab and promoting pinned tabs to Favorites: pinned tabs belong to
  one workspace, the Favorites to all (Tore, 2026-11-09).
- Making the tiles `draggable` and using HTML5 drag: Vivaldi's tab list does not accept HTML5 drops
  of foreign elements, so the drop below the separator would have no target.

### Reordering a tile (FR-8, FR-9)

The tile drag (`RowDrag` over `[data-vivarcdi-tile]`, created in `GridDragging`) already reports each
move and the release. It asks `GridDropZone` first:

- **Move.** When `GridDropZone.at(x, y)` gives a target, the dragged tile is hidden
  (`data-vivarcdi-moving`, `display: none`) so its place closes, and `GridDropZone.mark` puts the gap
  before the target tile; the marks of `FavoriteRemoval` are cleared. Elsewhere the tile shows again
  faded, the gap goes and `FavoriteRemoval.over` marks the folders or the tab list, as today.
- **Release.** Over the grid, `FavoriteReorder.move(favoriteId, beforeId)` moves the bookmark; elsewhere
  `FavoriteRemoval.release` keeps its role. A target equal to the tile itself or to the tile right
  after it is its own place, so nothing is written (AC-11).
- **`FavoriteReorder`** (new, Favorites module) reads the children of the Favorites folder and calls
  `BookmarkWriter.move(id, { parentId, index })` (new; `chrome.bookmarks.move`): the index of
  `beforeId`, or the end. Chrome counts the index before the bookmark leaves its place, so the same
  index works upward and downward. The grid redraws from the `onMoved` event that `BookmarkFavorites`
  already follows, in every workspace.

Rejected: changing the order only on screen and keeping it in storage. The Favorites folder is the
order everywhere, Vivaldi Sync included (030).

## Preview of the drop (FR-10 to FR-12, AC-13 to AC-17)

Issue [#379](https://github.com/valsar6/VivArcDi/issues/379) shows a grid of three tiles whose preview
flips between the layout with three columns (`ab_c`, the gap in the first row) and the one with two
(`abc_`, the gap at the end, the four-tile square of [001](../001-favorites-grid/spec.md) AC-19), and a
drop that lands on the layout the grid shows after the last flip. The changes below make the preview
the one the drop leaves, and keep the gap still.

### The column count of the preview (FR-10, AC-13, AC-14)

The gap carries its kind in the value of `GAP_ATTRIBUTE` (`data-vivarcdi-drop-gap`):
`data-vivarcdi-drop-gap="add"` when the drop will add a tile, `data-vivarcdi-drop-gap="move"` when a
tile changes place and the gap takes its slot. The gap stays a child of the Favorites grid, the same
element `GridDropZone` appends it to today (`src/modules/favorites/GridDropZone.ts:91-96`).

- **Who writes it.** `GridDropZone.mark(target, kind)` writes the value, with `kind` `'add'`, `'move'`
  or `null` (the plain gap, no value). `TabToFavorite`, the `TabDragRelease` path, passes `'add'` once
  the dragged tab is known to become a new tile; `TileDrag.over` passes `'move'`
  (`src/modules/favorites/TileDrag.ts:35-46`). `GridDropZone.clear` removes the element as today.
- **When the drop will add one.** FR-3 and `maxTiles` mean a drop can leave the count unchanged: a
  page already in the folder adds no tile, and a folder already holding `maxTiles` links shows no
  extra one (`src/modules/favorites/BookmarkFavorites.ts:153`). `FavoriteDrop` gains `willAdd(tab)`:
  the test of `#newPage` (an `http`/`https` page the tab does not stand for), no child with the same
  address (what `#create` checks), and fewer than `maxTiles` children in the folder. `FavoriteDrop`
  takes `maxTiles` in its dependencies, passed by `GridDragging` from the module. `TabToFavorite`
  reads the dragged tab once, asks `willAdd`, and re-marks the current target as `'add'` or `null`
  when the answer arrives. Until then the gap is plain and the columns are the existing ones: the
  first frame shows the old count, which Tore accepted on 2026-12-04.
- **How the layout learns it.** `FavoritesGrid.#layOut` asks the main grid for an adding gap through
  `GridDropZone.addsTile(grid)`, a static that checks `[data-vivarcdi-drop-gap="add"]`, and sets
  `GridLayout.preview(1)` or `preview(0)`. `GridLayout` adds that number to the tile count it gives
  `columnsFor` (`src/modules/favorites/GridLayout.ts:42-50`), so three tiles plus the gap lay out as
  four: two columns (`abc_`), the square of 001 AC-19. The pinned grid under it always previews zero.
  The AC-13 and AC-14 tests drive this path in `FavoritesGrid.test.ts`, with the real grid.
- **A move keeps the count.** `TileDrag` hides the moving tile (`data-vivarcdi-moving`,
  `display: none`) and marks the gap `'move'`; `#layOut` previews zero, so the columns stay the ones of
  the tiles (AC-14). The hidden tile is not a grid cell, the gap takes its place, and the number of
  cells does not change.
- **The redraw.** The gap insertion is a child-list mutation and redraws the grid through the
  `MutationObserver`; changing the value on an existing gap is not, because the observer filters on
  `class` (`src/modules/favorites/FavoritesGrid.ts:91-97`). `GridDropZone` takes a `redraw` callback,
  wired to the module's `FrameTask`, and calls it when it writes or changes the kind.

### Hysteresis (FR-11, AC-15)

`GridDropZone` stops re-flipping the gap under a still pointer. It keeps the last `GridTarget` and the
point where it was chosen. `at(x, y)` returns that target again while the point stays within
`STICK_MARGIN_PX` (a named constant, 12 px) of the last point; only a move past the margin runs
`GridDropZone.#reaches` again and picks a new tile. `#reaches` hit-tests the current, reflowed
rectangles (`src/modules/favorites/GridDropZone.ts:102-106`), so the choice is made against the layout
on screen, not against rectangles remembered before the gap moved, which go stale on a resize (the
rejected option). `clear` forgets the last target, so a new drag starts afresh.

### The dragleave guard (FR-12, AC-16)

`TabDragRelease` clears its place on every `dragleave`
(`src/shared/dragdrop/TabDragRelease.ts:36`). An HTML5 drag that moves from one tile to another inside
the grid sends a `dragleave` for the element it leaves, so the gap vanished and came back: the flicker
of #379. The listener now guards on `relatedTarget`, as `PanelBookmarkDrop` already does
(`src/modules/folders/dragdrop/PanelBookmarkDrop.ts:84-88`): it clears only when `relatedTarget` is
`null`, that is when the drag leaves the window or its last element. Crossing inside the grid keeps the
gap until the pointer leaves the grid; the next `dragover` over a spot outside the grid clears it
through `#over`.

The guard sits in the shared class, so it also changes the folders. `FolderDragDrop` builds its own
`TabDragRelease` over `DropTargets` (`src/modules/folders/dragdrop/FolderDragDrop.ts:87-97`): the mark
of a tab dropped on a folder or the section now stays while the drag crosses between rows inside the
section, instead of blinking off and on at each element; the drop and the `dragend` still clear it.

### The live scenario (AC-17)

`tests/live/scenarios/the-favorites-preview-matches-the-drop.live.ts`, with `name`
`the Favorites preview matches the drop` and `spec` `020`:

- Three tiles from `createTile` (`tests/live/scenarios/tile.ts`) and a draggable tab at
  `https://example.com/#379-preview`, an `http`/`https` page, waiting for its `url` to be that page
  (not just `pendingUrl`) so `FavoriteDrop` reads an address the drop adds.
- The mouse events the module follows, dispatched with `driver.evaluate`: `mousedown` on the tab's
  wrapper, then `mousemove` with `buttons: 1` onto the centre of the third tile. Vivaldi sends no drag
  events to the interface and `TabPointerDrag` reads the mouse, so synthetic mouse events drive the
  same path as a real drag.
- While the button stays down, it waits for `--vivarcdi-favorites-columns` to become `2` and for a
  `[data-vivarcdi-drop-gap]` to be in the grid, then samples the variable while it crosses the tiles:
  it must stay `2` (no flicker).
- `mouseup` on the same point, wait for the fourth tile of the folder, read the columns again: they are
  `2`, the same as the preview. It asserts preview columns equal columns after the drop.

The scenario is written red with this revision in PR #382, so the live-check catalog test stays green.
`driver.drag` cannot drive it: it sends CDP mouse moves without `buttons`, and `TabPointerDrag` ends
the drag on `buttons === 0`; the scenario dispatches the events with `buttons: 1` through
`driver.evaluate` instead.
- Cleanup in `finally`: remove the tab and the four bookmarks.

Run only with Tore's agreement (`npm run live` on a machine with Vivaldi), as
[046](../046-live-verification/spec.md) says.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/modules/favorites/FavoriteDrop.ts` | Adds a tab as a Favorite before a given tile or at the end; ignores pages already in the folder; creates the folder when missing; links and pins the tab; gains `willAdd(tab)` for the preview | Command |
| `src/modules/favorites/GridDropZone.ts` | Hit test of the grid and of its tiles under the pointer; the gap element before the target tile and its kind (`add`/`move`); the hysteresis that keeps the gap; HTML5 `dragover`/`drop` with `vivaldi/x-tab-entries` | Adapter |
| `src/modules/favorites/GridLayout.ts` | Column count from the tab bar width and the tile count; `preview(extra)` adds the tile a drop will leave | |
| `src/modules/favorites/TabToFavorite.ts` | Wires a `TabPointerDrag` and the HTML5 path to `GridDropZone` and `FavoriteDrop`; marks the gap `add` once `FavoriteDrop.willAdd` resolves | Mediator |
| `src/shared/dragdrop/TabDragRelease.ts` | Follows a dragged tab over a place through the mouse and the HTML5 drag; gains the `relatedTarget` guard on `dragleave`, shared with the folders | |
| `src/modules/favorites/TileDrag.ts` | Follows the press, move and release on a tile; dims it; swallows the click after a drag; reports the place of the release; marks the gap `move` | Observer |
| `src/modules/favorites/FavoriteReorder.ts` | Moves a Favorite bookmark before another or to the end of the folder; skips a move to its own place | Command |
| `src/core/browser/bookmarks/BookmarkWriter.ts` | Gains `move(id, destination)` | |
| `src/modules/favorites/FavoriteRemoval.ts` | Turns a released tile into a link through `LinkDropZone` or into a Today tab, closes the Favorite's tabs of the other workspaces, then removes the bookmark | Command |
| `src/shared/dragdrop/LinkDropZone.ts` | Shared, per window: the folders section registers its targets; the Favorites ask for them | Mediator, like `FolderCommands` |
| `src/modules/folders/favoritelinks/WorkspaceFavorites.ts` | Gains `addLink(page, place)` for a link without a tab | |
| `src/modules/folders/BookmarkFolders.ts` | Registers its `DropTargets` and `WorkspaceFavorites` in `LinkDropZone` | |
| `src/modules/favorites/FavoritesGrid.ts` | Starts and stops `TabToFavorite` and `TileDrag` with the bookmark Favorites; `#layOut` previews the incoming tile from the adding gap | |
| `src/styles/favorites.scss`, `_tokens.scss` | Gap tile, dimmed dragged tile, mark of the drop below the separator; sizes as tokens | |

## Vivaldi interface

No new selector: the tab list uses `tabStrip` and `tabWrapper`, the drag uses `TabSlot`. New marks:
`data-vivarcdi-drop-gap="add"` or `"move"` on the gap element (the kind of the gap),
`data-vivarcdi-dragging` on the dragged tile, `data-vivarcdi-drop-today` on the tab list while a tile
is over it, `data-vivarcdi-moving` on a tile dragged over its own grid. Every element the user drags
or drops on keeps `-webkit-app-region: no-drag` (issue #30).

## Configuration

None. The Favorites folder is the `folder` option of `favorites-grid` (003).

## Tests (revision of 2026-12-04)

| AC | Check, verbatim | File | What it proves |
|---|---|---|---|
| AC-13 | `lays out the preview with the tile the drop will add` | `tests/modules/favorites/FavoritesGrid.test.ts` | Three real tiles plus a gap marked `data-vivarcdi-drop-gap="add"`, then `#update`: the Favorites grid's `--vivarcdi-favorites-columns` is `2` (`abc_`); on today's code it is `3`, the wrong `ab_c` |
| AC-14 | `keeps the columns of the tiles when a tile is moved` | `tests/modules/favorites/FavoritesGrid.test.ts` | Three real tiles, one marked `data-vivarcdi-moving`, plus a `"move"` gap, then `#update`: the columns stay `3` (`ab_c`, the tiles' columns); green today, the count change must keep it |
| AC-15 | `keeps the gap while the pointer stays near the last tile` | `tests/modules/favorites/GridDropZone.test.ts` | Inside `STICK_MARGIN_PX` a jitter keeps the target; past it a new tile is chosen |
| AC-16 | `keeps the gap when the html5 drag crosses the grid` | `tests/shared/dragdrop/TabDragRelease.test.ts` | A `dragleave` with a non-null `relatedTarget` does not clear; a null one does |
| AC-17 | `the Favorites preview matches the drop` | `tests/live/scenarios/the-favorites-preview-matches-the-drop.live.ts` | On a lab Vivaldi, the columns of the preview and of the grid after the drop are the same |

Supporting, not the named checks: `tests/modules/favorites/GridLayout.test.ts` covers `preview(1)`
and `preview(0)` directly; `tests/modules/favorites/GridDropZone.test.ts` proves the gap carries
`add` or `move`; `tests/modules/favorites/TabToFavorite.test.ts` proves the gap starts plain and
turns `add` when `willAdd` resolves.

## Risks

| Risk | Mitigation |
|---|---|
| Vivaldi pins the tab anyway when it computes a pinned position under the grid | `FavoriteDrop` links the tab whatever its pinned state, so the result is the same; manual check AC-7 |
| The HTML5 path and the pointer path both fire for one release | `TabToFavorite` handles one release per press |
| Closing the Favorite's tabs in other workspaces loses their history | Same as removing the bookmark in the panel today, where 003 unlinks them; the user moved the page out on purpose |
| A move to an index Vivaldi rejects | The tab stays a Today tab at Vivaldi's index; logged |
| The exact trigger of the oscillation is not fully reproduced; the pointer may need to move | The count and the hysteresis cover the measured layouts (`ab_c` and `abc_`), and the live scenario AC-17 measures the real Vivaldi |
| A first frame shows the old column count while the dragged tab is read | Accepted by Tore on 2026-12-04; the live scenario waits for the preview to settle before it drops |
| A narrow bar already gives three tiles two columns | The preview keeps two columns, so AC-13 holds; the fitting width caps both counts at two |
| The `dragleave` change touches the folders' drop mark | The guard skips a clear only on a non-null `relatedTarget`; a `dragover` outside the target or a `dragend` still clears it, and the folders tests cover it |
