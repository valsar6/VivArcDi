# 094 Nested folders and folder icons

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – |
| Amends | [033 Folder menu](../033-folder-menu/spec.md) (step 3 moves here, see [Changes asked of 033](#changes-asked-of-033)) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

The number is provisional: 093 is claimed by a local branch that is not pushed yet. Recheck it against
`origin/main` and the open pull requests before the Draft pull request.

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
| Icon | `Change Icon…` opens a popover `Icon` with a grid of 8 by 3 symbols; the chosen symbol replaces the front of the folder icon, closed and open; with an icon set a trash button restores the default | Same popover, only the `Icons` tab (no emoji, no search), the 24 symbols of `IconSymbols`, a Reset (trash) button beside the title `Icon` |
| Same mechanism | Top-level and nested folders alike | Same |
| Move to space | A moved nested folder becomes a top-level folder of the other space, with its content | Already in 033 step 2; not repeated here |

### New Nested Folder…

A right click on a bookmark folder row, at any depth, opens the folder menu of 033 with `New Nested
Folder…` in the first group, as Arc places it. The command creates a bookmark folder `Untitled` as the
last child of that folder, opens the folder, scrolls the list so the new row is visible and starts
editing its name as the double click of [012](../012-editable-folders/spec.md) FR-2, FR-3 does. This
lifts the limit of 012 FR-1: `+` stays top-level only; the menu reaches any level.

The folder shows to `maxDepth` levels (a folder at level `d` is drawn when `d` is below `maxDepth`,
`FolderTree.ts` line 33). A new folder inside a folder of the last drawn level would not show; what the
menu does there is Q-2. Folders deeper than `maxDepth` that already exist stay in the bookmarks and stay
hidden, as in 009 FR-6.

### Change Icon…

`Change Icon…` is in the second group of the folder menu, before `Rename…`, as in Arc. It opens the
`IconPicker` beside the row with `PickOptions.tabs` limited to `icons`: the title `Icon`, the 24 line
symbols of `IconSymbols`, and a Reset button (a trash) beside the title. Choosing a symbol closes the
popover and draws the symbol on the front of the folder icon, closed and open; Reset gives the folder
icon back. The same on a top-level and a nested folder; not on a live folder.

Where the icon lives is the one thing the code cannot say yet. Tore decided it belongs in a field of the
bookmark that Vivaldi Sync carries (033 Q-5), not only in VivArcDi's own storage. That field is not
verified: the probe of [027](../027-rename-pinned-tabs/design.md) (2026-11-22) found that a bookmark node
has no `vivExtData` and that `nickname` and `description` mean something else; it could not prove that a
write to a candidate field round-trips. So the design starts with a probe (FR-9) and the result decides
Q-1.

## Requirements

### Functional

- **FR-1.** The folder menu of a bookmark folder row, at any depth, offers `New Nested Folder…` in the
  first group, before `Turn "<name>" into Space` once that item exists. Live folder rows do not offer it.
- **FR-2.** `New Nested Folder…` creates a bookmark folder `Untitled` as the last child of the folder
  that was clicked, after its links and subfolders, in the same workspace.
- **FR-3.** After the folder is created, the parent is open (and stays open after a restart, as every
  open folder does), the list scrolls so the new row is visible, and its name is edited in place with the
  text selected; Enter or leaving the field saves, Escape or an empty name keeps `Untitled` (012 FR-2).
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
  `Icon`, 24 symbols and no search.
- **FR-9.** Before the design is approved, a probe finds which field of a bookmark folder can carry the
  icon and be read back after a restart and after Vivaldi Sync, and records the finding in `design.md`
  (as 027 did in its F-table). `npm run live -- --probe <file>` reads the node members; a write to a
  candidate field is tried in a temporary scenario on the lab profile; the sync between two computers is
  Tore's check (AC-23).
- **FR-10.** The chosen symbol is stored as `{ symbol: <id> }`, the form of `LabelIcon` in
  `LinkLabels.ts` line 14, in the field the probe chose (Q-1), and read when the row is drawn. A folder
  with no icon shows the folder icon.
- **FR-11.** The folder row draws the symbol on the front of its icon, closed and open. A folder
  with an icon keeps drawing it after a redraw, a restart and a move to another workspace.
- **FR-12.** A Reset button, a trash beside the title, is shown only when the folder has an icon, as in
  Arc; pressing it removes the icon and the row draws the folder icon again (Q-8).
- **FR-13.** `Duplicate` gives the copy the icon of the original, and so do the subfolders it copies.
  Today `BookmarkCopier` copies only title and address (`BookmarkCopier.ts` lines 74-76), and no label.
- **FR-14.** Today `LabelSync` carries only names (`LabelSync.ts` lines 42-44). The icon follows the
  folder to another computer through the field of FR-10; if Q-1 ends in the fallback, the icon stays
  local and this requirement is dropped by amending the spec.
- **FR-15.** The open and closed state of a nested folder is saved per workspace by `OpenFolders`, as
  for a top-level folder (Q-3).

### Non-functional

- **NFR-1.** If a bookmark write fails, no row is added, nothing else changes, the problem is logged and
  a toast says it (the rule of 033 NFR-1).
- **NFR-2.** Animations use `$folders-transition` (200 ms) and only on a click; under
  `prefers-reduced-motion: reduce` they do not run (009 FR-19, `folders.scss` lines 139-143).
- **NFR-3.** The picker and the menu are outside the window drag region and work on macOS and Debian
  (033 NFR-2).
- **NFR-4.** Uninstalling VivArcDi leaves every nested folder an ordinary bookmark folder; a stored icon
  is ignored by Vivaldi (033 NFR-3).
- **NFR-5.** No change to a bookmark of a folder that has no icon; nothing is written until the user
  chooses a symbol.
- **NFR-6.** The code respects the module boundaries of [034](../034-module-boundaries/spec.md): the
  picker and the symbols stay in `src/shared/icons/`, the folder module does not import another module,
  and a stored format, if one is added, is versioned as [037](../037-versioned-storage/spec.md) says.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a bookmark folder row of any depth is right-clicked, THE module SHALL list `New Nested Folder…` in the first group of the menu. | auto: `offers New Nested Folder on a folder row of any depth` |
| AC-2 | WHEN a live folder row is right-clicked, THE module SHALL show neither `New Nested Folder…` nor `Change Icon…`. | auto: `leaves live folder rows without the nested folder and icon items` |
| AC-3 | WHEN `New Nested Folder…` is chosen, THE module SHALL create `Untitled` as the last child of that folder, after its links. | auto: `creates a nested folder as the last child of the folder` |
| AC-4 | WHEN a nested folder is created, THE module SHALL open the parent, scroll the new row into view and start editing its name with the text selected. | auto: `opens the parent and edits the name of a new nested folder` |
| AC-5 | WHEN the user chooses `New Nested Folder…` on a folder of the last drawn level, THE menu SHALL behave as Q-2 decides. | auto: `handles New Nested Folder on a folder of the last level` |
| AC-6 | IF the bookmark write of a nested folder fails, THEN THE module SHALL add no row, change nothing else and show an error toast. | auto: `keeps the rows when a nested folder cannot be created` |
| AC-7 | WHEN a nested folder is created on three levels of the lab profile, THE rows SHALL show each level under its parent, one level of indent deeper. | live: `nested folders show under their parent on three levels` |
| AC-8 | WHEN the `+` of the space header is pressed, THE module SHALL still create the folder at the top level. | auto: `keeps the plus button creating a top-level folder` |
| AC-9 | WHEN the row of a nested folder is clicked, THE module SHALL open or close it and show only the links with an open tab while it is closed. | auto: `opens and closes a nested folder and keeps its open links when closed` |
| AC-10 | WHEN a tab or link is dropped on a nested folder row, THE module SHALL add it inside, open the folder and draw it one level deeper. | auto: `drops a tab on a nested folder and opens it` |
| AC-11 | THE rows SHALL be indented by `$folders-indent` for each level of depth. | auto: `indents each level by the folder indent` |
| AC-12 | WHEN `Rename…`, `Duplicate`, `Delete` or `Move to ▸` is chosen on a nested folder row, THE module SHALL do what 033 says of it. | auto: `runs the folder menu items on a nested folder row` |
| AC-13 | THE module SHALL leave folders deeper than `maxDepth` in the bookmarks and not draw them. | auto: `leaves folders deeper than the maximum depth hidden and in the bookmarks` |
| AC-14 | THE module SHALL save the open state of a nested folder per workspace and restore it. | auto: `restores the open state of a nested folder per workspace` |
| AC-15 | WHILE `prefers-reduced-motion` is set, THE rows of a nested folder SHALL open and close with no animation. | auto: `draws a nested folder without a transition under reduced motion` |
| AC-16 | WHEN `Change Icon…` is chosen, THE module SHALL open the picker with only the `Icons` tab, the title `Icon` and 24 symbols. | auto: `opens the icon picker of a folder with the icons tab only` |
| AC-17 | WHEN a symbol is chosen, THE folder row SHALL draw it on the front of its icon, closed and open, and store it in the field chosen by the probe. | auto: `shows the chosen icon on a closed and an open folder row` |
| AC-18 | WHILE a folder has an icon, THE picker SHALL show Reset; WHILE it has none, THE picker SHALL not show it; WHEN Reset is pressed, THE row SHALL draw the folder icon again. | auto: `shows reset only while the folder has an icon and brings back the folder icon` |
| AC-19 | THE icon of a folder SHALL stay after the section is drawn again and after the folder moves to another workspace. | auto: `keeps the icon of a folder through a redraw and a move` |
| AC-20 | WHEN a folder with an icon is duplicated, THE copy and its subfolders SHALL have the same icons. | auto: `copies the icons of a folder when it is duplicated` |
| AC-21 | WHEN a symbol is chosen on a folder in the lab, THE row SHALL carry it and the field of the probe SHALL hold it after the section is rebuilt. | live: `a chosen folder icon is kept by the bookmark field` |
| AC-22 | THE probe SHALL record in `design.md` which field of a bookmark folder holds the icon and is read back after a restart. | manual |
| AC-23 | WHEN Tore sets an icon on a folder and restarts Vivaldi, THE icon SHALL show again; WHEN Vivaldi Sync runs to his other computer, THE icon SHALL show there. | manual |
| AC-24 | WHEN Tore creates a nested folder on three levels with the menu, THE rows SHALL slide in and out in about 0.2 s, the menu and the picker SHALL fade in, and the 24 symbols SHALL look right at the small size on macOS and Debian. | manual |

## Out of scope

- Dragging a folder between levels, and the cycles that would allow (a folder dropped into itself or its
  descendants); a folder keeps the place the menu gives it.
- Live folders inside nested folders: live folders stay top-level ([026](../026-live-folders/spec.md),
  [040](../040-live-folders-writes/spec.md)).
- Icons on live folders.
- Syncing the icons by any route other than the field chosen in Q-1.
- Emoji and a search field in the folder icon picker.
- Moving a nested folder to another space: 033 step 2 does it, as a top-level folder with its content.
- Turn into Space, Delete, Rename, Duplicate and the toast: 033.
- The tile grid of the Favorites ([001](../001-favorites-grid/spec.md)); this spec is about the folder
  section of the workspace.
- A new `maxDepth` default or limit.

## Open questions

- [ ] **Q-1. Which field carries the icon, and what is the fallback?** Decided by Tore: a field of the
  bookmark that Vivaldi Sync carries (033 Q-5). The probe (FR-9) says whether `nickname`, `description`
  or another member of a folder node survives a restart and Sync. 027 already found `nickname` (a
  synced keyword) and `description` (used by the `Settings` bookmark of 030) taken, and no
  `vivExtData`. Proposal if no field is kept: first the way 030 carries the names, one key per folder in
  the workspace settings, keyed by the folder `uuid`, in a `LabelSync`-like class; only then VivArcDi's
  local storage under `LinkLabels` key `bookmark:<id>`, on this computer only. Decide after the probe.
- [ ] **Q-2. What does `New Nested Folder…` do on a folder of the last drawn level?** The new folder
  would be hidden by `maxDepth`. Proposal: the item is shown disabled (the context menu supports
  `disabled`). Alternative: it creates the folder and a toast says it is hidden until `maxDepth` is
  raised.
- [ ] **Q-3. Open state.** `OpenFolders` already saves the open ids per workspace. Proposal: no new
  storage; the parent opens and is saved, the new folder is closed.
- [ ] **Q-4. Labels of deleted folders.** Only if the icon stays outside the bookmark (Q-1 fallback):
  the label of a deleted folder would stay. Proposal: `Delete` clears it, and so does an unknown id found
  at start. With a bookmark field the question disappears.
- [ ] **Q-5. Rename, Duplicate, Delete and Move to on nested folders.** 033 FR-1 already says they
  apply at any depth; Move to makes a nested folder top-level in the other workspace. Proposal: confirm,
  no new rule here, and AC-12 proves it.
- [ ] **Q-6. What does the minus (`–`) of a nested folder do?** Out of scope. Proposal: it keeps the rule
  of [063](../063-minus-closes-folder-tabs/spec.md), closing the open tabs of the links inside at any depth.
- [ ] **Q-7. Which 24 symbols?** The repo's `IconSymbols` (033 FR-9, 027) has gear, pin, plane, ball,
  globe, smile, home, book, mail, flag, key; Arc's grid in the recording has asterisk, lightbulb, tools,
  drop, circle, planet, leaf, paw, cross, paper plane, music note, video camera, `</>` and skull in their
  place. Proposal: keep the repo's set, shared with the link icons of 027; changing it would also change
  the link picker.
- [ ] **Q-8. Reset only when an icon is set?** Arc shows the trash once an icon is set; the current
  `IconPicker` always shows Reset (`IconPicker.ts` line 196). Proposal: as Arc for the folder picker.
- [ ] **Q-9. Scroll to the new row.** The code scrolls nowhere today; Arc scrolls the list. Proposal:
  `scrollIntoView({ block: 'nearest' })`, as `ArchiveList` does, applied after the row exists.

## Changes asked of 033

Follow-up, to be approved by Tore and made in its own commit; this spec does not edit 033.

- Delivery, step 3: mark `New Nested Folder…` and `Change Icon…` as moved to 094.
- FR-8, FR-9, AC-11, AC-12, AC-17: say "moved to 094" and point to the new ids.
- `tasks.md`: T9 closed toward 094; Q-5 answered "the field of the bookmark, probe in 094".
- Its menu stays the whole menu: `FolderMenuItems` gains the two items from 094 only.

## References

- Arc recording of the author, 41 s, key frames `01` to `06` (PNG) in
  `/private/tmp/claude-501/-Users-salvatoredessupoiu-Repos-VivArcDi/f64bafea-3574-42c9-bd3f-1d3c0d9123f7/scratchpad/video/key/`,
  author's material, not copied into the repository.
- [033 Folder menu](../033-folder-menu/spec.md): the menu, Q-5, step 3 that moves here, step 2 for
  Move to.
- [009](../009-bookmark-folders-in-tab-bar/spec.md): FR-2, FR-6, FR-10, FR-18, FR-19.
  [010](../010-folders-per-workspace/spec.md). [012](../012-editable-folders/spec.md): FR-1 to FR-3, FR-6.
- [027](../027-rename-pinned-tabs/spec.md) and its [design](../027-rename-pinned-tabs/design.md):
  the picker, `LinkLabels`, the probe of the node members.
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
