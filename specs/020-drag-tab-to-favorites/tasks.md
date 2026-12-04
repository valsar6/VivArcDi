# 020 Drag a tab into the Favorites: tasks

| | |
|---|---|
| Status | Draft |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. Each task names the acceptance criteria it satisfies
and is done when its check passes. Branch `features/drag-tab-to-favorites`, minor bump of the version.

- [x] **T1.** Probes for Tore on Vivaldi's tab drag (PR #118 and
  `pinned-regression/diagnostica-trascina-riquadro.md`). Done 2026-11-09; results in the spec.
- [x] **T2.** `FavoriteDrop`: add before a tile or at the end, skip pages already in the folder,
  create the folder when missing, link and pin the tab. AC-2, AC-4.
- [x] **T3.** `GridDropZone` and `TabToFavorite`: hit test, gap before the target tile, HTML5 path,
  one release per press; wired in `FavoritesGrid`. FR-1, FR-6.
- [x] **T4.** `LinkDropZone` in `src/core`, registered by the folders section;
  `WorkspaceFavorites.addLink`.
- [x] **T5.** `TileDrag` and `FavoriteRemoval`: release over the folders, the header or the tab list;
  tabs of other workspaces closed; bookmark removed last. AC-5, AC-6.
- [x] **T6.** Styles and tokens; version bump; manual and README updated (the roadmap entry moves to
  the tab bar page); `make check`.
- [x] **T7.** Manual verification checklist for Tore from AC-1, AC-3, AC-7 and AC-8
  (`pinned-regression/verifica-trascina-favorites.md` in the project files).
- [ ] **T8.** Manual checks on macOS and Debian.

Revision of 2026-11-12 (reordering), branch `features/tile-reorder`, minor bump of the version:

- [x] **T9.** `BookmarkWriter.move` and `FavoriteReorder`. AC-9, AC-10, AC-11.
- [x] **T10.** `GridDragging`: gap and hidden tile while a tile is over the grid; release over the grid
  goes to `FavoriteReorder`. FR-8.
- [x] **T11.** `docs/manual/tab-bar.md`; manual checklist for Tore from AC-12
  (`pin-tile/verifica-riordino-tile.md` in the project files).
- [ ] **T12.** Manual checks on macOS and Debian.

Revision of 2026-12-04 (the preview of [#379](https://github.com/valsar6/VivArcDi/issues/379)), branch
`fix/favorites-drop-preview`, patch bump per [006](../006-versioning-and-releases/spec.md) made by the
lead in the implementation pull request; this docs branch changes no version. TDD order: each test
comes before the change it drives; AC-13 starts red on today's code, AC-14 guards the layout that
must not change.

- [x] **T13.** The preview count tests, in `FavoritesGrid.test.ts`, driving the real grid through
  `#update` and reading the Favorites grid's `--vivarcdi-favorites-columns`. `lays out the preview with the
  tile the drop will add`: three real tiles plus a gap marked `data-vivarcdi-drop-gap="add"` must
  give `2` (`abc_`); on today's code they give `3`, the wrong `ab_c`, so it fails. `keeps the
  columns of the tiles when a tile is moved`: a tile marked `data-vivarcdi-moving` plus a `"move"`
  gap keeps `3` (`ab_c`); green today and after the change, it guards the count. Supporting, not
  the named checks: `preview(1)` and `preview(0)` in `GridLayout.test.ts`. AC-13, AC-14.
- [x] **T14.** The count and the gap kind: `GridLayout.preview(extra)`, `FavoriteDrop.willAdd(tab)` with
  `maxTiles` from `GridDragging`, `GridDropZone.mark(target, kind)` writing
  `data-vivarcdi-drop-gap="add"`/`"move"` and calling `redraw`, `GridDropZone.addsTile(grid)`,
  `TabToFavorite` marking `add` once `willAdd` resolves, `TileDrag` marking `move`, and
  `FavoritesGrid.#layOut` previewing one for an adding gap. T13 passes: AC-13 goes from the wrong
  3 to 2, AC-14 keeps 3. FR-10.
- [x] **T15.** The hysteresis in `GridDropZone` with `STICK_MARGIN_PX`; test first with
  `keeps the gap while the pointer stays near the last tile`. After T14 (same class and test file).
  AC-15.
- [x] **T16.** The `relatedTarget` guard in `TabDragRelease`; test first with
  `keeps the gap when the html5 drag crosses the grid`, and prove the folders' mark now stays across
  elements. Independent of T14 and T15 (other files), so it runs in its own worktree from the same base.
  AC-16.
- [ ] **T17.** The live scenario `the Favorites preview matches the drop`, written red with this
  revision in PR #382 so the live-check catalog test stays green, with synthetic mouse events that
  carry `buttons: 1` (`driver.drag` sends none); run alone on a machine with Vivaldi with Tore's
  agreement. AC-17.

Parallelism: T13 then T14 are sequential (test, then change). T15 follows T14, since it edits
`GridDropZone` and its test. T16 runs in parallel with T14 and T15 in its own worktree from the same
base commit, cherry-picked into the feature branch; it touches `TabDragRelease` and the folders only.
T17 runs last and alone. No new `manual` criterion, so this revision adds no checklist; the docs and
the version bump are the lead's.
