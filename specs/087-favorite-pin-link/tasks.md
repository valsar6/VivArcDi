# 087 A dropped tab keeps its Favorite link: tasks

| | |
|---|---|
| Status | Draft |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |
| Approved | – |

Test first: every named test is written before the code of its task and must fail on the base. Each
task ends green, and every existing test keeps its name (042/NFR-3). `make check` stays
offline: the `auto` criteria use fake tabs and no lab (NFR-4).

The implementation runs on `fix/favorite-pin-link`, with a patch version change in `package.json`,
`package-lock.json` and `installer/vivarcdi/__init__.py` per [006](../006-versioning-and-releases/spec.md).
This docs branch keeps no version change and only carries the spec, this list and the design.

Order and parallel work, for `vivarcdi-implementer` agents (one worktree and one task each):

- **T1 runs alone** and is the base for T2: its red tests are what the later tasks turn green.
- **T2a and T2b run in parallel** from T1's commit: T2a touches the favorites module and
  `FavoriteDrop.test.ts`; T2b touches only `SavedAddresses.ts`. They share no file; integrate with
  `git cherry-pick`.
- **T3 runs after T2a**, in the same file (`LinkedTabs.ts`).
- **T4 is already written red** with the spec, in PR #384 and only under `tests/live/scenarios/`; it
  **runs after T2a**, with Tore's agreement.
- **T5 runs last, alone**, and is owned by the lead.

- [x] **T1. The failing tests and their fakes.** Add `PinDroppingTabs` in
  `tests/modules/favorites/linked.ts`: on `update(tabId, { pinned: true })` it keeps Vivaldi's keys
  (`workspaceId`, `tiling`) and drops only `vivarcdi`; a `failRepair` flag makes the next `vivExtData`
  write reject. Add a `staleUnpin(tabs, tabId)` helper in `tests/modules/pinned/PinnedTabs.test.ts`
  that emits `{ pinned: false }` without changing the stored tab. Let `setup` in
  `tests/modules/favorites/FavoriteDrop.test.ts` take the tabs fake and a `Logger` over a
  `SilentSink`. Write, red on the base:
  `keeps the link to the favorite after the tab is pinned` (AC-1),
  `restores the link dropped by the pin` (AC-4),
  `a pinned tab of a favorite never becomes a pinned tile` (AC-3, through the drop and
  `PinnedFavorites.tilesOf`), all in `FavoriteDrop.test.ts`; and
  `keeps the favorite link when a stale unpin arrives` (AC-2) in `PinnedTabs.test.ts`. The AC-5 and
  AC-6 tests come with T3. The AC-4 test reads the `SilentSink` lines.
- [x] **T2. The shared verification step and the stale-unpin check.** Two halves that run in
  parallel from T1's commit.
  - [x] **T2a. Verification (AC-1, AC-3, AC-4; AC-7 wiring).** `src/modules/favorites/LinkedTabs.ts`:
    optional `logger` (default as `TabDataWriter`), the private `#linked` builder shared by `link`,
    and `verify(tabId, favorite)` that, through the shared `TabDataWriter`, stops when the fresh
    `favoriteId` is this Favorite's id, else writes the link once with `TabData.withOwn` (Vivaldi's
    keys and `tiling` kept) and logs the repair at warn. Widen `FavoriteDrop.links` and
    `FavoriteOpener.links` to include `verify`; call it in `FavoriteDrop.#pin` after the try/catch and
    in `FavoriteOpener.#openNew` after `link`. Pass the logger at the three production
    `new LinkedTabs(tabs, logger)` sites (`BookmarkFavorites.ts:68`, `GridDragging.ts:74`,
    `TileLinkCommands.ts:73`). Turns AC-1, AC-3 and AC-4 green.
  - [x] **T2b. Stale unpin (AC-2).** `src/modules/pinned/SavedAddresses.ts`: `forget` returns null
    while the fresh tab read by the writer is still pinned, and removes `favoriteId` and `pinnedUrl`
    only when it is not. Turns AC-2 green.
- [x] **T3. The failure path and the tiling (AC-5, AC-6).** After T2a, in `LinkedTabs.ts`. Wrap the
  `verify` write in try/catch: a rejected write logs
  `Could not restore the Favorite link of tab <id> ("<title>")` at error and never rejects, so the
  Favorite and the tab are left as they are. Write, in `FavoriteDrop.test.ts`:
  `logs the link it could not restore` (AC-5, with `failRepair`: `add` returns `added`, the bookmark
  stays, one error line names the tab and the Favorite) and
  `keeps the tiling group when it restores the link` (AC-6: the tab starts with a `tiling` group, and
  the drop leaves it unchanged while bringing the link back). Both fail on the base and pass after
  T2a plus this task's try/catch.
- [x] **T4. The live scenario (AC-7).** New
  `tests/live/scenarios/a-dropped-tab-shows-once-in-the-favorites.live.ts`, with the scenario name
  `a dropped tab shows once in the favorites` and `spec: '087'`. Create a web-page tab, make sure the
  Favorites folder exists, drag the tab from `.tab-wrapper[data-id="tab-<id>"]` onto the bookmark grid
  (`[data-vivarcdi-tiles]:not([data-vivarcdi-tile-source="pinned"])`) with synthetic mouse events
  that carry `buttons: 1`, wait for the tile, then read `chrome.tabs` for the tab's `vivarcdi.favoriteId`
  and the DOM: the Favorites
  grid shows `[data-vivarcdi-tile="<favoriteId>"]` and the pinned grid
  (`[data-vivarcdi-tile-source="pinned"] [data-vivarcdi-tile]`) has no tile for the tab. Remove the
  bookmark and close the tab at the end. Written in parallel; run only after T2a is integrated and
  with Tore's agreement.
- [x] **T5. Version and `make check`.** On `fix/favorite-pin-link`: patch version bump in
  `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py` per 006; `make check`;
  `npm run release -- check --base origin/main --branch fix/favorite-pin-link`. Last, alone, owned by
  the lead. No `manual` criterion exists, so there is no Italian checklist; AC-7 is the live check of
  T4.

## Amendment of 2026-12-30 (issue #380)

On `fix/dropped-tab-stays-in-window`, in order:

- [x] **T6. Keep a taken drop from Vivaldi (AC-8, AC-9).** Red tests first, then `TabDragRelease` and
  `TabEntries.includes`.
- [ ] **T7. The live scenarios (AC-10 to AC-12).** `systemDrag.ts`, the three scenarios, `NotCheckedHere`, `xdotool` in
  `live-lab-job.yml` and `snapshot-watch.yml`; green on the GitHub lab.
- [ ] **T8. Version and changelog.** Patch bump.
