# 087 A dropped tab keeps its Favorite link

| | |
|---|---|
| Status | Implemented |
| Phase | 1 |
| Owner | Tore |
| Approved | Tore, 2026-12-04 |
| Implemented | 2026-12-04 |
| Amendment | 2026-12-30, issue [#380](https://github.com/valsar6/VivArcDi/issues/380), reopened: a tab dragged with a sideways move ends in a new window and loses its link (FR-9 to FR-11, AC-8 to AC-12 added; AC-1 to AC-7 are not changed). See [the amendment](#amendment-of-2026-12-30-a-dropped-tab-stays-in-its-window-issue-380). Approved by Tore, 2026-12-30. |
| Related | [issue #380](https://github.com/valsar6/VivArcDi/issues/380); [001 Favorites grid](../001-favorites-grid/spec.md); [003 Favorites and pinned tabs](../003-pinned-tabs-and-folders/spec.md); [020 Drag a tab into the Favorites](../020-drag-tab-to-favorites/spec.md); [031 Pin and tile commands](../031-pin-and-tile-commands/spec.md); [042 vivExtData owner](../042-vivextdata-owner/spec.md); [057 Menu of a Favorites tile](../057-tile-menu/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

A tab dropped into the Favorites grid becomes the pinned tab of that Favorite, but it also shows a
second time, under the grid, as a full-width pinned tile ([issue #380](https://github.com/valsar6/VivArcDi/issues/380)).
The cause is the loss of the Favorite link: when the pin rewrites the tab's `vivExtData`, or when an
unpin reaches VivArcDi for a tab that is still pinned, `vivarcdi.favoriteId` disappears, and the
pinned grid draws every pinned tab that has no link. This spec keeps the link across the pin: it verifies the
link after the pin, restores it once when it is missing, and makes an unpin count only when the tab
is really unpinned. A Favorite-linked tab then appears once, in the Favorites.

## User stories

- **US-1.** As a user, I want a tab I drop into the Favorites to appear once, as a Favorite tile, so
  that the grid does not repeat the page as a full-width tile.
- **US-2.** As a user, I want a pinned tab to stay the tab of its Favorite across the pin and a
  restart, so that clicking the tile keeps bringing me to that tab.
- **US-3.** As a user, I want a tab that belongs to a Vivaldi tiling group to keep that group when
  VivArcDi touches it, so that the page stays where I put it.
- **US-4.** As a user, I want a repair VivArcDi cannot complete to be logged and leave the browser
  working, so that nothing is lost silently and no tab is blocked.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| A tab is released over the grid | The drop writes the Favorite link into `vivExtData`, then pins the tab; nothing reads the tab again to check the link | `FavoriteDrop.ts:101-109` |
| The link disappears | A pin can rewrite `vivExtData` (Vivaldi's own writes are the open unknown of 042), or a stale `pinned:false` makes VivArcDi forget the link | `PinWatcher.ts:46-59`, `SavedAddresses.ts:47-53` |
| A pinned tab without a link | `tilesOf` keeps every pinned tab whose `favoriteId` is undefined; one tile is one column, so the pinned grid draws it full width under the Favorites | `PinnedFavorites.ts:100-108`, `GridLayout.ts:40-52` |
| A tile is clicked with no linked tab | The tab is created pinned and linked afterwards, again without checking that the link survived | `FavoriteOpener.ts:68-73` |
| A restore writes the link | `TabData.withOwn` keeps every other field of `vivExtData`, `tiling` included; VivArcDi never untiles on this path | `TabData.ts:116-128` |
| The dropped page | It shows as the new Favorite tile and, at the same time, as a full-width pinned tile between the grid and the tab list | [issue #380](https://github.com/valsar6/VivArcDi/issues/380) |

### After

- **One representation.** A tab linked to a Favorite is never a pinned tile, and the page appears
  once, in the Favorites, with its tab hidden from the tab list as 003/FR-3 says.
- **The link survives the pin.** After a tab is made the pinned tab of a Favorite, VivArcDi reads the
  tab again. When the link is there, nothing more happens. When it is missing, VivArcDi writes the
  link again once and logs the repair, so the Favorite keeps its tab.
- **An unpin is read before it is trusted.** On a reported unpin, VivArcDi reads the tab: only a tab
  that is really not pinned loses its own page and its link. A stale event leaves both in place. This
  refines 003/AC-8: the module forgets the own page when the tab is not pinned, not merely when an
  unpin is reported.
- **The tiling group is untouched.** The restore writes only VivArcDi's own key and keeps Vivaldi's
  keys, `tiling` included; no tab is taken out of its group.
- **One step, every place.** The drop into the grid and the tab the Favorite opener creates use the
  same verification, so a new way of pinning a Favorite tab cannot skip it.
- **A failure never blocks.** When the link cannot be written again, VivArcDi logs an error, keeps
  the Favorite and the tab as they are, and lets Vivaldi continue. The wide tile is the visible
  symptom of that failure, not a reason to hide or untile a tab.

## Requirements

### Functional

- **FR-1.** WHEN a tab becomes the pinned tab of a Favorite, THE module SHALL read the tab again and
  SHALL keep the link to the Favorite on it.
- **FR-2.** WHEN the link is missing right after the pin, THE module SHALL write it again once and
  SHALL log the repair.
- **FR-3.** WHEN the link is written again, THE module SHALL keep every other field of the tab's
  `vivExtData`, Vivaldi's `tiling` included, and SHALL NOT change the tiling group.
- **FR-4.** IF the link cannot be written again, THEN THE module SHALL log an error, keep the
  Favorite and leave the tab as it is; it SHALL NOT untile the tab and SHALL NOT block Vivaldi.
- **FR-5.** WHEN an unpin is reported, THE module SHALL forget the own page and the Favorite link
  only after a fresh read of the tab says it is not pinned.
- **FR-6.** WHILE a pinned tab is linked to a Favorite, THE pinned tiles SHALL not draw it; a pinned
  tab without the link SHALL still become a tile of the pinned grid.
- **FR-7.** THE verification SHALL be one step used wherever VivArcDi makes a tab the pinned tab of a
  Favorite, the drop into the grid and the tab the Favorite opener creates included.
- **FR-8.** THE verification and the unpin check SHALL read and write only tabs of their own window,
  as 042 rules.

### Non-functional

- **NFR-1.** Vivaldi is never blocked: the verification is one read after the pin and at most one
  extra write, and only when the link is missing.
- **NFR-2.** No new module, no `config.json` option and no selector; the behavior sits in the
  existing favorites and pinned modules on every Vivaldi version VivArcDi supports today.
- **NFR-3.** The repair and the failure name the tab and the Favorite in the log, so a failure is
  diagnosable without a probe.
- **NFR-4.** `make check` stays offline: the `auto` criteria are unit tests with fake tabs; no lab
  and no real Vivaldi.
- **NFR-5.** AC-7 is the `live` check of [046](../046-live-verification/spec.md) on a lab Vivaldi;
  the result is read from the DOM (`data-vivarcdi-tile-source="pinned"`) and from `chrome.tabs`.
- **NFR-6.** The spec ships on a `docs/` branch with no version change, the fix on a `fix/` branch
  with a patch bump ([006](../006-versioning-and-releases/spec.md)).

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `live` names the scenario that proves it on a lab Vivaldi.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a tab is pinned as the tab of a Favorite, THE module SHALL keep the link to the Favorite on it | auto: `keeps the link to the favorite after the tab is pinned` |
| AC-2 | IF a stale unpin is reported for a tab that is still pinned, THEN THE module SHALL keep the Favorite link | auto: `keeps the favorite link when a stale unpin arrives` |
| AC-3 | WHILE a pinned tab is linked to a Favorite, THE pinned tiles SHALL not show it | auto: `a pinned tab of a favorite never becomes a pinned tile` |
| AC-4 | WHEN the link is missing right after the pin, THE module SHALL write it again once and log it | auto: `restores the link dropped by the pin` |
| AC-5 | WHEN the link cannot be restored, THE module SHALL log an error and leave the tab as it is | auto: `logs the link it could not restore` |
| AC-6 | WHEN the pinned tab of a Favorite belongs to a Vivaldi tiling group, THE repair SHALL keep the tiling group | auto: `keeps the tiling group when it restores the link` |
| AC-7 | WHEN a tab is dropped into the Favorites, THE page SHALL show once in the Favorites | live: `a dropped tab shows once in the favorites` |

AC-1 to AC-6 are written to fail on today's code first: the tab fake drops VivArcDi's key when it
pins a tab, and a second fake reports an unpin for a tab that is still pinned. AC-1 and AC-2 are the
two ways the link is lost; AC-3 is the symptom in the Favorites; AC-4 to AC-6 are the repair and what
it must not change. AC-7 proves the whole path on a real Vivaldi.

## Amendment of 2026-12-30: a dropped tab stays in its window (issue #380)

The extra tab was reported again on 0.122.0, on macOS. The lab reproduces the same result this way: when the
pointer leaves the tab list sideways, Vivaldi turns the drag into a native one. On the release VivArcDi takes the
drop, but Vivaldi handles it too and moves the tab to a new window. The tab is then pinned there without the link, because the link is written only to tabs of the own window (FR-8),
and the repair of FR-2 is skipped for the same reason. A pinned tab without a link is drawn as a full-width tile.

Measured on GitHub with a real pointer (Linux, Vivaldi 8.3.4191.69, VivArcDi 0.126.0), in the runs
[52829893759](https://github.com/valsar6/VivArcDi/actions/runs/52829893759) and
[52830560877](https://github.com/valsar6/VivArcDi/actions/runs/52830560877):

| Release of a native drag | On the grid | On the folders |
|---|---|---|
| Today | new window, no link: 5 of 5 | new window, no link: 2 of 2 |
| The drop is hidden from Vivaldi | new window, no link: 2 of 2 | not measured |
| The drop is hidden, and Vivaldi is told that it was handled | same window, link kept: 4 of 4 | same window, link kept: 2 of 2 |

Hiding the drop is not enough: when no drop handler of Vivaldi ran, Vivaldi moves the tab at the end of the drag.
AC-7 did not see the defect because its scenario sends mouse events from the page, which never start a native drag.
Not measured: macOS, so that the reported tab took this path is inferred, and Windows. That Vivaldi ends the drag this
way was also read in its own code.

### Expected behavior

- A tab that VivArcDi takes from a native drag stays in its window, on the grid, the folders and the space header.
- When several selected tabs are dragged, only the pressed one is added, as today; the others stay where they are
  instead of moving to a new window.
- A release that VivArcDi does not take is left to Vivaldi, which can still move a tab to a new window or tile it.

### Requirements

- **FR-9.** WHEN VivArcDi takes the drop of a native tab drag, THE dragged tabs SHALL stay in their window and in
  their tiling group, and no window SHALL open.
- **FR-10.** WHEN VivArcDi takes the drop of a native tab drag, THE next tab drag SHALL work as the first one, with no
  state of the drag left in Vivaldi.
- **FR-11.** IF VivArcDi does not take the drop of a tab drag, THEN Vivaldi SHALL receive it unchanged.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-8 | WHEN a native tab drag is released over a target, THE original drop SHALL not reach Vivaldi, and Vivaldi SHALL be told once that a drop was handled. | auto: `tells Vivaldi that a taken drop was handled` |
| AC-9 | IF a native tab drag is released outside every target, THEN THE drop SHALL reach Vivaldi unchanged. | auto: `leaves a drop outside the targets to Vivaldi` |
| AC-10 | WHEN a tab is dragged sideways out of the list and released over the Favorites, THE tab SHALL stay in its window, pinned and linked, and THE page SHALL show once. | live: `a tab dragged sideways into the favorites stays in its window` |
| AC-11 | WHEN a tab is dragged sideways out of the list and released over the folders, THE tab SHALL stay in its window and become a link there. | live: `a tab dragged sideways into the folders stays in its window` |
| AC-12 | WHEN a second tab is dragged the same way right after the first, THE second tab SHALL also stay in its window, linked. | live: `a second tab dragged sideways also stays in its window` |

AC-10 to AC-12 need a pointer of the system, because only that starts the native drag: the Linux lab installs
`xdotool` for them. They run on Linux only. They do not prove macOS or Windows.

### Out of scope of the amendment

- Tabs that already lost their link: VivArcDi does not guess which Favorite they belong to.
- Dragging a tab from one window to a grid or a folder of another window.

## Out of scope

- Changing Vivaldi's pin behavior or what Vivaldi writes into `vivExtData`; the unknown of 042 stays
  open.
- Untiling a tab or changing its tiling group; the repair keeps the group.
- Any UI change: no message, no placeholder, no new option or setting.
- The duplicate tab that a click on a dimmed tile can create; it needs its own issue.
- The drop itself and its preview, which stay [020](../020-drag-tab-to-favorites/spec.md)
  ([issue #379](https://github.com/valsar6/VivArcDi/issues/379) covers the preview).
- Filtering tiled tabs in `tilesOf`: tried, and it replaces the wide tile with a dimmed Favorite
  tile and a pinned row, so the link rule is the fix.

## Open questions

- [x] **Q-1. Repair once, or retry on every tab update?** Recommendation: once, per pin, with a
  warning; the measured loss is a single rewrite at pin time, and a retry loop would fight Vivaldi's
  own updates and could undo a deliberate unlink. A later pin of the same tab verifies again.
  Answered (Tore, 2026-12-04): once, per pin, with a warning; the measured loss is a single rewrite
  at pin time, and a retry loop would fight Vivaldi's own updates and could undo a deliberate
  unlink. A later pin of the same tab verifies again.
- [x] **Q-2. Where the verification lives.** Recommendation: one shared step used by the drop and
  by the Favorite opener, since both make a tab the pinned tab of a Favorite; the alternative, only
  in the drop, leaves the opener exposed to the same rewrite.
  Answered (Tore, 2026-12-04): one shared step used by the drop and by the Favorite opener, since
  both make a tab the pinned tab of a Favorite; the alternative, only in the drop, leaves the opener
  exposed to the same rewrite.
- [x] **Q-3. A defensive filter on `vivExtData.tiling` in `tilesOf`.** Recommendation: no. It was
  measured to make the symptom worse (the wide tile goes, but the Favorite tile stays dimmed and the
  tab becomes a pinned row), and a linked tab is already excluded.
  Answered (Tore, 2026-12-04): no. It was measured to make the symptom worse (the wide tile goes,
  but the Favorite tile stays dimmed and the tab becomes a pinned row), and a linked tab is already
  excluded.
- [x] **Q-4. A restore write that fails.** Recommendation: log an error and leave the tab visible,
  as FR-4 says; never block Vivaldi, untile the tab or remove the Favorite.
  Answered (Tore, 2026-12-04): log an error and leave the tab visible, as FR-4 says; never block
  Vivaldi, untile the tab or remove the Favorite.

## References

- [Issue #380: a tab dropped into the Favorites appears twice](https://github.com/valsar6/VivArcDi/issues/380)
- [001 Favorites grid](../001-favorites-grid/spec.md): the grid and the tile layout.
- [003 Favorites and pinned tabs](../003-pinned-tabs-and-folders/spec.md): FR-3 (linked tabs hidden
  from the list), FR-7 (a removed Favorite unlinks its tabs), AC-8 (forget on unpin, refined here).
- [020 Drag a tab into the Favorites](../020-drag-tab-to-favorites/spec.md): the drop that starts the
  path; AC-1 makes refusing the drop impossible.
- [031 Pin and tile commands](../031-pin-and-tile-commands/spec.md): Pin tab and Tile tab, which may
  pin a tab with the same rewrite.
- [042 vivExtData owner](../042-vivextdata-owner/spec.md): the single writer, the window rule and the
  unknown of what Vivaldi writes when it pins, tiles or stacks a tab.
- [057 Menu of a Favorites tile](../057-tile-menu/spec.md): Pin tab and Untile tab on a tile.
- Code: `src/modules/favorites/FavoriteDrop.ts`, `FavoriteOpener.ts`, `PinnedFavorites.ts`,
  `LinkedTabs.ts`; `src/modules/pinned/PinWatcher.ts`, `SavedAddresses.ts`;
  `src/core/tabs/TabData.ts`, `TabDataWriter.ts`.
