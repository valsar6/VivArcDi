# 094 Nested folders and folder icons

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-06 (in chat) |
| Amends | [033 Folder menu](../033-folder-menu/spec.md) (step 3 moves here, see [Changes asked of 033](#changes-asked-of-033)) |
| Extended by | [095 Sea folder icons](../095-sea-folder-icons/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The folders of the workspace area (the section of [009](../009-bookmark-folders-in-tab-bar/spec.md),
[010](../010-folders-per-workspace/spec.md) and [012](../012-editable-folders/spec.md), not the tile grid
of the Favorites) already draw folders inside folders, but a new folder can only be made at the top
level, and every folder wears the same icon. This spec lets the user make a folder inside any folder
from its menu, with `New Nested Folder…`, and give any folder its own symbol with `Change Icon…`, as in
Arc. It takes over step 3 of [033](../033-folder-menu/spec.md): 033 keeps Delete, Rename, Duplicate,
Move to and Turn into Space; this spec owns `New Nested Folder…` and `Change Icon…`.

## User stories

- **US-1.** As a user, I want to right-click a folder at any level and choose `New Nested Folder…`, so
  that I group links in levels without opening the Bookmarks panel.
- **US-2.** As a user, I want the new folder to appear at the end of its parent, ready to be named, so
  that I can type its name at once.
- **US-3.** As a user, I want to open and close a nested folder with a click, and to drop a tab or link
  on it, as I do on a top-level folder.
- **US-4.** As a user, I want to give a folder, top-level or nested, a symbol of my own, so that I
  recognize it at a glance, and to go back to the folder icon when I change my mind.
- **US-5.** As a user of two computers, I want a folder's icon to follow it, so that I do not choose it
  twice.

## Expected behavior

### What Arc does and what VivArcDi chooses

Arc is the reference, not Vivaldi. Observed in Tore's recording of Arc (41 s, read at 10 frames per
second, times to about 0.1 s) and the choice VivArcDi makes where Arc and Vivaldi differ:

| Topic | Observed in Arc | VivArcDi |
|---|---|---|
| Menu | A right click on a folder or nested folder offers `New Nested Folder…` | Same, on bookmark folder rows at any level; live folders keep their menu of [026](../026-live-folders/spec.md) |
| New folder | `Untitled`, last child of the parent (after its links and tabs); the parent opens, the list scrolls to show it, the name is edited in place with the text selected; Enter confirms | Same |
| Levels | Three seen (`Hobbies` > `My Nested Folder` > `Another SubNestedFolder`) | The existing `maxDepth` option (3 by default, at most 10, 009 FR-10) |
| Indent | About 16 px per level | The existing token `$folders-indent` (14 px) with `--vivarcdi-depth` |
| Look of rows | Folder names bold, link names normal, no guide lines | Same; no guide lines |
| Click on a folder row | Opens or closes it; a closed folder shows only its active children | Same; the children of a closed folder that stay are the open links (`FolderRows.#staying`) |
| Drop a tab or link on a nested folder | Row highlighted, the item goes inside, the folder opens, the child is one level deeper | Same |
| Motion | Open, close, insert and remove take about 0.2 to 0.3 s; the menu and the picker fade in about 0.2 s | `$folders-transition` (200 ms); only a click animates (009 FR-19); `prefers-reduced-motion` turns it off |
| Icon | `Change Icon…` opens a popover `Icon` with a grid of 8 by 3 symbols; the chosen symbol replaces the front of the folder icon, closed and open; with an icon set a trash button restores the default | Same popover, only the `Icons` tab (no emoji, no search), the symbols of `IconSymbols` plus the ones of Arc's grid it lacks (11, see [the comparison](#the-24-symbols-of-arc-and-the-repo)), a Reset (trash) button beside the title `Icon`, shown only while an icon is set |
| Same mechanism | Top-level and nested folders alike | Same |
| Move to space | A moved nested folder becomes a top-level folder of the other space, with its content | Already in 033 step 2; not repeated here |

### New Nested Folder…

A right click on a bookmark folder row, at any depth, opens the folder menu of 033 with `New Nested
Folder…` in the first group, as Arc places it. The command creates a bookmark folder `Untitled` as the
last child of that folder, opens the folder, scrolls the list so the new row is visible and starts
editing its name as the double click of [012](../012-editable-folders/spec.md) FR-2, FR-3 does. This
lifts the limit of 012 FR-1: `+` stays top-level only; the menu reaches any level.

The folder shows to `maxDepth` levels (a folder at level `d` is drawn when `d` is below `maxDepth`,
`FolderTree.ts` line 33). A new folder inside a folder of the last drawn level would not show, so the menu lists the item disabled there (FR-9). Folders deeper than `maxDepth` that
already exist stay in the bookmarks and stay hidden, as in 009 FR-6.

### Change Icon…

`Change Icon…` is in the second group of the folder menu, before `Rename…`, as in Arc. It opens the
`IconPicker` beside the row with `PickOptions.tabs` limited to `icons`: the title `Icon` and the line
symbols of `IconSymbols`, with no emoji and no search. A Reset button, a trash beside the title, shows
only while the folder has an icon (Arc does the same). Choosing a symbol closes the popover and draws it
on the front of the folder icon, closed and open; Reset gives the folder icon back. The same on a
top-level and a nested folder; not on a live folder. The title `Icon` with the trash beside it does not
exist in the picker today and is built here.

**Where the icon lives (decided by Tore, 2026-12-06).** The icon is tracked by the `uuid` of the bookmark
folder, as 030 does with the names of saved rows. Locally it is a label in `LinkLabels` under
`bookmark:<id>`, read like the label of a link row; between computers `LabelSync` carries it keyed by
`uuid` (today it carries only names, `LabelSync.ts` lines 42-44). No field of the bookmark node holds it,
so no probe of a field is needed. When the icon does not come back (not synced yet, a symbol this version
does not know, a missing label) the folder shows the default closed or open icon and nothing is
reported as an error. What remains to check on two computers is that the icon arrives and that a value
written by a newer version does not break an older one ([037](../037-versioned-storage/spec.md)).

### The 24 symbols of Arc and the repo

Read from the frame `04_icon_picker.png` (8 by 3 grid), compared with the 24 symbols of `IconSymbols`
(`IconSymbols.ts`). A concept counts as present when the repo has a symbol of the same thing; the
drawing is never copied: a missing one gets a symbol drawn anew, a single path in the 24 by 24 box.

| Row, place | Arc | In the repo | To add (id) |
|---|---|---|---|
| 1, 1 | star | `star` | – |
| 1, 2 | bookmark | `bookmark` | – |
| 1, 3 | heart | `heart` | – |
| 1, 4 | bolt | `bolt` | – |
| 1, 5 | triangle | `triangle` | – |
| 1, 6 | asterisk | no (`gear` is a different thing) | `asterisk` |
| 1, 7 | bell | `bell` | – |
| 1, 8 | light bulb | no | `bulb` |
| 2, 1 | chat bubble | `chat` | – |
| 2, 2 | people | `people` | – |
| 2, 3 | tools (hammer and wrench) | no | `tools` |
| 2, 4 | drop | no | `drop` |
| 2, 5 | circle | no (`ball` is a football) | `circle` |
| 2, 6 | moon | `moon` | – |
| 2, 7 | planet with a ring | no (`globe` is a different thing) | `planet` |
| 2, 8 | leaf | no | `leaf` |
| 3, 1 | cloud | `cloud` | – |
| 3, 2 | paw | no | `paw` |
| 3, 3 | fork and knife | no | `cutlery` |
| 3, 4 | paper plane | `plane` | – |
| 3, 5 | music note | `music` | – |
| 3, 6 | video camera | no (`camera` is a still camera) | `video` |
| 3, 7 | code `</>` | `code` | – |
| 3, 8 | skull | no | `skull` |

13 of Arc's 24 are in the repo, 11 are to add. The repo keeps its 11 others (`gear`, `pin`, `ball`,
`globe`, `smile`, `home`, `book`, `mail`, `flag`, `key`, `camera`): the picker of a folder then holds 35
symbols. `IconSymbols` is shared with the link picker of [027](../027-rename-pinned-tabs/spec.md), so the
11 new symbols also appear there (Q-10).

## Requirements

### Functional

- **FR-1.** The folder menu of a bookmark folder row, at any depth, offers `New Nested Folder…` in the
  first group, before `Turn "<name>" into Space` once that item exists. Live folder rows do not offer it.
- **FR-2.** `New Nested Folder…` creates a bookmark folder `Untitled` as the last child of the folder
  that was clicked, after its links and subfolders, in the same workspace.
- **FR-3.** After the folder is created, the parent is open (and stays open after a restart, as every
  open folder does), the list scrolls so the new row is visible, and its name is edited in place with the
  text selected; Enter or leaving the field saves, Escape or an empty name keeps `Untitled` (012 FR-2).
  The scroll does not exist today and is added here.
- **FR-4.** The `+` button of the space header keeps creating a top-level folder at the end of the root
  (012 FR-1).
- **FR-5.** A nested folder behaves as a top-level one: a click on its row opens or closes it; a closed
  one shows only the links with an open tab; a tab or link dropped on it goes inside, highlights the
  row, opens the folder and draws the child one level deeper (009 FR-2, 012 FR-6).
- **FR-6.** Each level is indented by `$folders-indent`, through `--vivarcdi-depth`; folder names are
  bold and link names normal; there are no guide lines.
- **FR-7.** `Rename…`, `Duplicate`, `Delete` and `Move to ▸` of 033 work on a folder at any level, with
  the meaning 033 gives them (Q-5 asks Tore to confirm).
- **FR-8.** `Change Icon…` is in the folder menu of every bookmark folder row, top-level or nested, in
  the second group before `Rename…`. It opens the `IconPicker` with only the `Icons` tab, the title
  `Icon`, the symbols of `IconSymbols` and no search.
- **FR-9.** On a folder at the last drawn level (level `maxDepth` minus one), `New Nested
  Folder…` is listed but disabled, so no hidden folder is created.
- **FR-10.** The chosen symbol is stored as `{ symbol: <id> }`, the form of `LabelIcon` in
  `LinkLabels.ts` line 14, as a label of the folder under `LabelKeys.bookmark(<id>)`, and read when the
  row is drawn, as a link row reads its label.
- **FR-11.** The folder row draws the symbol on the front of its icon, closed and open. A folder with an
  icon keeps drawing it after a redraw, a restart and a move to another workspace. A folder with no
  icon, or whose icon is unusable, shows the default closed or open folder icon.
- **FR-12.** A Reset button, a trash beside the title, is shown only when the folder has an icon, as in
  Arc; pressing it removes the icon and the row draws the folder icon again.
- **FR-13.** `Duplicate` gives the copy the icon of the original, and so do the subfolders it copies: the
  label with the icon is copied with `LinkLabels.copy` (`LinkLabels.ts` line 191), folder by folder. Today `BookmarkCopier` copies only title and address (`BookmarkCopier.ts` lines
  74-76) and no label.
- **FR-14.** `LabelSync` carries the folder icon between computers, keyed by the `uuid` of the folder (the
  way it keys a name, `name:uuid:<uuid>`), in the workspace settings of 030; the design chooses the key
  (for example `icon:uuid:<uuid>`). A removed icon travels as a removal.
- **FR-15.** IF the icon is missing, not yet synced, a symbol this version does not know, an emoji or a
  value of a newer format, THEN the folder SHALL show the default icon and the module SHALL neither log an
  error nor lose the value, so a newer version can still read it. The sync value is a versioned format
  ([037](../037-versioned-storage/spec.md)).
- **FR-16.** The open and closed state of a nested folder is saved per workspace by `OpenFolders`, as for
  a top-level folder (Q-3, decided).
- **FR-17.** `IconSymbols` gains the 11 symbols of the comparison table (`asterisk`, `bulb`, `tools`,
  `drop`, `circle`, `planet`, `leaf`, `paw`, `cutlery`, `video`, `skull`), each drawn anew as one path in
  the 24 by 24 box, with a unique id and a name for the picker, in the form of the existing symbols.
  They are not copies of Arc's drawings. `IconSymbols` is one set for both pickers: the symbols added
  here also show in the link picker of 027 (Tore, 2026-12-06).
- **FR-18.** `Delete` leaves the label of the folder and of the folders inside it as it is, because the
  folder sits in the Trash and can be restored with its icon. At start, the module clears the labels
  of folders whose id is in no node of the bookmark tree, the Trash included (Q-4, decided).

### Non-functional

- **NFR-1.** If a bookmark write fails, no row is added, nothing else changes, the problem is logged and
  a toast says it (the rule of 033 NFR-1).
- **NFR-2.** Animations use `$folders-transition` (200 ms) and only on a click; under
  `prefers-reduced-motion: reduce` they do not run (009 FR-19, `folders.scss` lines 139-143).
- **NFR-3.** The picker and the menu are outside the window drag region and work on macOS and Debian
  (033 NFR-2).
- **NFR-4.** Uninstalling VivArcDi leaves every nested folder an ordinary bookmark folder; the icon is
  data of VivArcDi and Vivaldi ignores it.
- **NFR-5.** Nothing is written for a folder that has no icon, until the user chooses a symbol.
- **NFR-6.** The code respects the module boundaries of [034](../034-module-boundaries/spec.md): the
  picker and the symbols stay in `src/shared/icons/`, the folder module does not import another module,
  and any stored format is versioned as 037 says.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a bookmark folder row of any depth is right-clicked, THE module SHALL list `New Nested Folder…` in the first group of the menu. | auto: `offers New Nested Folder on a folder row of any depth` |
| AC-2 | WHEN a live folder row is right-clicked, THE module SHALL show neither `New Nested Folder…` nor `Change Icon…`. | auto: `leaves live folder rows without the nested folder and icon items` |
| AC-3 | WHEN `New Nested Folder…` is chosen, THE module SHALL create `Untitled` as the last child of that folder, after its links. | auto: `creates a nested folder as the last child of the folder` |
| AC-4 | WHEN a nested folder is created, THE module SHALL open the parent, scroll the new row into view and start editing its name with the text selected. | auto: `opens the parent and edits the name of a new nested folder` |
| AC-5 | WHILE a folder is at the last drawn level, THE menu SHALL list `New Nested Folder…` disabled. | auto: `disables New Nested Folder on a folder of the last level` |
| AC-6 | IF the bookmark write of a nested folder fails, THEN THE module SHALL add no row, change nothing else and show an error toast. | auto: `keeps the rows when a nested folder cannot be created` |
| AC-7 | WHEN a nested folder is created on three levels of the lab profile, THE rows SHALL show each level under its parent, one level of indent deeper. | manual |
| AC-8 | WHEN the `+` of the space header is pressed, THE module SHALL still create the folder at the top level. | auto: `keeps the plus button creating a top-level folder` |
| AC-9 | WHEN the row of a nested folder is clicked, THE module SHALL open or close it and show only the links with an open tab while it is closed. | auto: `opens and closes a nested folder and keeps its open links when closed` |
| AC-10 | WHEN a tab or link is dropped on a nested folder row, THE module SHALL add it inside, open the folder and draw it one level deeper. | auto: `drops a tab on a nested folder and opens it` |
| AC-11 | THE rows SHALL be indented by `$folders-indent` for each level of depth. | auto: `indents each level by the folder indent` |
| AC-12 | WHEN `Rename…`, `Duplicate`, `Delete` or `Move to ▸` is chosen on a nested folder row, THE module SHALL do what 033 says of it. | auto: `runs the folder menu items on a nested folder row` |
| AC-13 | THE module SHALL leave folders deeper than `maxDepth` in the bookmarks and not draw them. | auto: `leaves folders deeper than the maximum depth hidden and in the bookmarks` |
| AC-14 | THE module SHALL save the open state of a nested folder per workspace and restore it. | auto: `restores the open state of a nested folder per workspace` |
| AC-15 | WHILE `prefers-reduced-motion` is set, THE rows of a nested folder SHALL open and close with no animation. | auto: `draws a nested folder without a transition under reduced motion` |
| AC-16 | WHEN `Change Icon…` is chosen, THE module SHALL open the picker with only the `Icons` tab, the title `Icon` and every symbol of `IconSymbols`. | auto: `opens the icon picker of a folder with the icons tab only` |
| AC-17 | WHEN a symbol is chosen, THE folder row SHALL draw it on the front of its icon, closed and open, and store it as the label of the folder. | auto: `shows the chosen icon on a closed and an open folder row` |
| AC-18 | WHILE a folder has an icon, THE picker SHALL show Reset; WHILE it has none, THE picker SHALL not show it; WHEN Reset is pressed, THE row SHALL draw the folder icon again. | auto: `shows reset only while the folder has an icon and brings back the folder icon` |
| AC-19 | THE icon of a folder SHALL stay after the section is drawn again and after the folder moves to another workspace. | auto: `keeps the icon of a folder through a redraw and a move` |
| AC-20 | WHEN a folder with an icon is duplicated, THE copy and its subfolders SHALL have the same icons. | auto: `copies the icons of a folder when it is duplicated` |
| AC-21 | WHEN the icon of a folder changes, THE sync SHALL write it under the `uuid` of the folder, and WHEN a synced icon arrives, THE folder SHALL draw it. | auto: `carries the icon of a folder through the sync by uuid` |
| AC-22 | IF an icon is missing, unknown, an emoji or of a newer format, THEN THE folder SHALL show the default icon with no error and the value SHALL be kept. | auto: `shows the default folder icon when the icon cannot be used` |
| AC-23 | WHEN a symbol is chosen on a folder in the lab, THE row SHALL draw it and keep it after the section is rebuilt. | manual |
| AC-24 | WHEN a nested folder is created in a list longer than the area, THE list SHALL scroll so that the new row is visible. | manual |
| AC-25 | THE `IconSymbols` set SHALL have unique ids, every one of the 11 new symbols of the comparison table and one path for each. | auto: `registers the new symbols with unique ids and one path each` |
| AC-26 | WHEN Tore sets an icon on a folder on one computer, THE icon SHALL show on his other computer after Vivaldi Sync, and an icon written by a newer version SHALL leave the older one working. | manual |
| AC-27 | WHEN Tore creates a nested folder on three levels with the menu and changes an icon, THE rows SHALL slide in and out in about 0.2 s, the menu and the picker SHALL fade in, and the symbols, the new ones included, SHALL look right at the small size on macOS and Debian. | manual |
| AC-28 | WHEN the module starts, THE module SHALL clear the icon labels of folders that are in no node of the bookmark tree and SHALL keep those of folders in the Trash, so a restored folder keeps its icon. | auto: `clears the icon labels of folders missing from the tree and keeps those in the Trash` |

## Out of scope

- Dragging a folder between levels, and the cycles that would allow (a folder dropped into itself or its
  descendants); a folder keeps the place the menu gives it.
- Live folders inside nested folders: live folders stay top-level ([026](../026-live-folders/spec.md),
  [040](../040-live-folders-writes/spec.md)).
- Icons on live folders.
- Syncing the icons by any route other than `LabelSync` (Q-1).
- Emoji and a search field in the folder icon picker.
- A probe of a bookmark field for the icon (dropped by Q-1).
- Moving a nested folder to another space: 033 step 2 does it, as a top-level folder with its content.
- Turn into Space, Delete, Rename, Duplicate and the toast: 033.
- The tile grid of the Favorites ([001](../001-favorites-grid/spec.md)); this spec is about the folder
  section of the workspace.
- A new `maxDepth` default or limit.

## Open questions

- [x] **Q-1. Which field carries the icon, and what is the fallback?** Answered (Tore, 2026-12-06):
  the icon is tracked by the `uuid` of the folder, as 030 does with names: a label in `LinkLabels`
  (`bookmark:<id>`) read as local data, and `LabelSync` extended to carry icons keyed by `uuid`. No
  bookmark field, so no probe of one (the probe of 027 stays the reason). If the icon does not come
  back, the folder shows the default icon (FR-15).
- [x] **Q-2. What does `New Nested Folder…` do on a folder of the last drawn level?** Answered (Tore,
  2026-12-06): the item is listed and disabled (FR-9).
- [x] **Q-3. Open state.** Answered (Tore, 2026-12-06): the proposal. No new storage; the parent opens
  and is saved, the new folder is closed (FR-16).
- [x] **Q-4. Labels of deleted folders.** Answered (Tore, 2026-12-06): `Delete` does not clear the
  label, since the folder is recoverable from the Trash; only an id found at start in no node of the tree,
  Trash included, is cleared (FR-18, AC-28).
- [x] **Q-5. Rename, Duplicate, Delete and Move to on nested folders.** Answered (Tore, 2026-12-06):
  confirmed; they apply at every level, Move to makes a nested folder top-level in the other workspace
  (FR-7, AC-12). Duplicate also copies the icon label (FR-13, AC-20).
- [x] **Q-6. What does the minus (`–`) of a nested folder do?** Answered (Tore, 2026-12-06): out of
  scope; it keeps the rule of [063](../063-minus-closes-folder-tabs/spec.md).
- [x] **Q-7. Which symbols?** Answered (Tore, 2026-12-06): keep the symbols of `IconSymbols`, compare
  them with Arc's grid and add a revised version, not a copy, of each one Arc has and the repo lacks:
  see the comparison table and FR-17.
- [x] **Q-8. Reset only when an icon is set?** Answered (Tore, 2026-12-06): yes, as Arc (FR-12). The
  title `Icon` with the trash beside it is to be built.
- [x] **Q-9. Scroll to the new row.** Answered (Tore, 2026-12-06): a requirement (FR-3), proved by AC-4
  and the manual AC-24.
- [x] **Q-10. The new symbols in the link picker.** Answered (Tore, 2026-12-06): one set of symbols for
  the link picker (027) and the folder picker, so the 11 new symbols (and the sea symbols of
  [095](../095-sea-folder-icons/spec.md)) show in both; 027 is touched (see below).

## Risks

Tests that assume a fixed number of symbols, found in `tests/` on 2026-12-06:

- `tests/shared/icons/IconSymbols.test.ts`, test `has the 24 symbols of the design with unique ids and a
  path each`: compares the list of ids with the 24 current ones (`deepEqual`); it breaks on the first
  added symbol and is rewritten to the 35 of this spec (AC-25).
- `tests/shared/icons/IconPicker.test.ts` draws its own 24 fake symbols, independent of `IconSymbols`: not
  at risk.
- Live scenario `the icon picker keeps its grid inside the popover`
  (`tests/live/scenarios/the-icon-picker-keeps-its-grid-inside-the-popover.live.ts`): `checkIcons`
  expects exactly 24 cells and six to a row; it breaks with 35 symbols and is updated by the
  implementation (the columns change in [095](../095-sea-folder-icons/spec.md)).

## Changes asked of 033

Follow-up, to be approved by Tore and made in its own commit; this spec does not edit 033.

- Delivery, step 3: mark `New Nested Folder…` and `Change Icon…` as moved to 094.
- FR-8, FR-9, AC-11, AC-12, AC-17: say "moved to 094" and point to the new ids.
- `tasks.md`: T9 closed toward 094 (no probe of a bookmark field any more).
- Q-5 of 033 resolved: the icon is a label in `LinkLabels` (`bookmark:<id>`), carried between computers
  by `LabelSync` keyed by `uuid`, not a field of the bookmark node.
- Spec 027 is touched by the shared set: FR-6 says the icons tab has "the 24 symbols of 033 FR-9"; it
  should say the symbols of `IconSymbols`, now 35 here and more with 095, and point to 094 FR-17.
- Its menu stays the whole menu: `FolderMenuItems` gains the two items from 094 only.

## References

- Arc recording of the author, 41 s, key frames `01` to `06` (PNG) in
  `/private/tmp/claude-501/-Users-salvatoredessupoiu-Repos-VivArcDi/f64bafea-3574-42c9-bd3f-1d3c0d9123f7/scratchpad/video/key/`,
  author's material, not copied into the repository.
- [033 Folder menu](../033-folder-menu/spec.md): the menu, Q-5, step 3 that moves here, step 2 for
  Move to.
- [095 Sea folder icons](../095-sea-folder-icons/spec.md): more symbols for this picker.
- [009](../009-bookmark-folders-in-tab-bar/spec.md): FR-2, FR-6, FR-10, FR-18, FR-19.
  [010](../010-folders-per-workspace/spec.md). [012](../012-editable-folders/spec.md): FR-1 to FR-3, FR-6.
- [027](../027-rename-pinned-tabs/spec.md) and its [design](../027-rename-pinned-tabs/design.md):
  the picker, `LinkLabels`, the probe of the node members (no `vivExtData`).
- [026](../026-live-folders/spec.md), [040](../040-live-folders-writes/spec.md): live folders.
- [030](../030-workspace-sync/spec.md): the workspace settings that carry the names.
- [034](../034-module-boundaries/spec.md), [037](../037-versioned-storage/spec.md),
  [063](../063-minus-closes-folder-tabs/spec.md).
- Code read for this spec: `src/shared/links/FolderTree.ts` (line 33),
  `src/modules/folders/editing/FolderEditing.ts` (`#newFolder`, line 135),
  `src/modules/folders/favoritelinks/WorkspaceFavorites.ts` (`addFolder` line 125, `addLink` line 102),
  `src/modules/folders/editing/FolderMenuItems.ts`, `src/modules/folders/view/FolderRowElement.ts`
  (`#folderIcon`, line 91), `src/modules/folders/view/FolderRows.ts` (`FolderRow` line 6, `#staying`
  line 87), `src/shared/icons/IconPicker.ts`, `src/shared/icons/IconSymbols.ts`,
  `src/styles/_tokens.scss` (lines 43-44), `src/styles/folders.scss`, `src/shared/linkmenu/BookmarkCopier.ts`.
