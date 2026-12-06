# 094 Nested folders and folder icons: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |

Line numbers are those of `origin/main` at `a4a61930` (2026-12-06).

## Approach

Four pieces, each in the place the layering gives it. The rows, the tree and the open state already
handle nested folders (`FolderTree.ts` line 33, `FolderRows.#folder`, `OpenFolders`); what is missing is
a way to create one below a folder, a place to keep an icon, and a picker that fits a folder.

**Creating.** `WorkspaceFavorites.addFolder` takes a place, `{ parentId, index }`, the `AddPlace` the
other methods already take (`WorkspaceFavorites.ts` lines 39-43, 102); with no `parentId` it still
creates `Untitled` at the end of the root, so the `+` button is unchanged (FR-4). A new class,
`NestedFolders`, owns the menu command: it asks `addFolder({ parentId })`, opens the parent through a new
`OpenFolders.open`, asks the section to draw, and calls `view.edit(newId)`, which waits for the row
exactly as `#newFolder` does today (`FolderEditing.ts` lines 135-140). The folder is the last child
because `create` with no `index` appends (`BookmarkDestination`, `BookmarkWriter.ts`). The parent opens
only after the write succeeded, so a failure changes nothing (NFR-1). `FolderEditing` is already at the
200-line limit, so the logic lives in `NestedFolders` and `FolderEditing` only wires it.

**The depth rule.** A folder row of depth `d` is drawn when `d < maxDepth` (`FolderTree.ts` line 33), so
a child is drawn when `d + 1 < maxDepth`. `FolderMenu` reads the depth from the row it was opened on
(`data-vivarcdi-depth`, set at `FolderRowElement.ts` line 47) and passes it to `FolderMenuItems.for`,
which lists `New Nested Folder…` with `disabled: true` when `canNest(depth)` is false (`CommandItem.disabled`,
`ContextMenu.ts`). `maxDepth` reaches the items through `EditingSources.maxDepth`, filled by
`FolderSection` from its settings.

**The icon.** A folder icon is a label of the folder in `LinkLabels` under `LabelKeys.bookmark(id)`, with
`icon: { symbol: <id> }`: the form `LinkLabels` already stores (`LinkLabels.ts` lines 14-23), so the
local format `vivarcdi.labels` does not change and needs no new version (037). `FolderRows.#folder` copies
the label's icon into the `FolderRow` (the source `RowSources.labels` already serves any bookmark id,
`FolderSection.ts` line 229) and `FolderRowElement.#folderIcon` draws it. `FolderIcons.change` opens the
picker beside the row and writes the result through `LinkLabels.set` (`icon: null` for Reset, which
drops an entry left empty, `LinkLabels.#store`).

**The sync.** The icon travels in the workspace settings of 030, beside the names, under the key
`icon:uuid:<uuid>` of the folder's bookmark, with the value `{ "v": 1, "symbol": "<id>" }` and `null`
for a removed icon. Only folder nodes (`children` present) carry icons; the icons of link rows stay
local, as 027 decided. A reader accepts a value only when it is an object with `v === 1` and a text
`symbol`; anything else (a newer `v`, an emoji, another shape) is ignored, and, because the sync only
ever writes the keys it changed, the foreign value stays in the store untouched, so a newer version can
still read it (FR-15, 037). A symbol id this version does not know is stored as it came and drawn as the
default icon (`LabelIcon.create` returns null for an unknown symbol, `LabelIcon.ts` lines 40-43).
Locating a folder by `id` or `uuid` and its workspace area is what `LabelSync` already does for names
(`LabelSync.ts` lines 122-162, 190-212), at any depth, because it walks the whole tree. That logic moves
to a new `LabelPlaces`, which both `LabelSync` (names) and a new `IconSync` (icons) use; `LabelSync`
keeps its public surface and starts, stops and applies the `IconSync` too, so `WorkspaceSync` does not
change.

**The picker.** `IconPicker` is 250 lines and gains three options, so two parts leave it: `SymbolGrid`
(the grid of symbols) and `PickerHeader` (tabs or title, Refresh, Reset). `PickOptions` gains
`title?: string` (a title replaces the tab buttons, and Reset is drawn as a trash) and
`resettable?: boolean` (default true: the link picker is unchanged). `catalog` becomes optional in
`IconPickerDependencies`, since an icons-only picker never reads it. The folder module builds its own
`IconPicker` with `IconSymbols.all()`; `IconSymbols` is one set for both pickers (Q-10), so the 11 new
symbols reach the link picker with no change to `LabelCommands`.

**Cleanup.** `Delete` does not touch the labels: the folder moves into the Trash with its icon (Tore,
2026-12-06). Only a start-up sweep cleans: after the tree is read, `FolderLabelSweep.run` clears the
`bookmark:<id>` labels whose id is in no node of the whole tree, the Trash's children included, because
`BookmarkWriter.tree()` returns every top-level node; it does nothing when the tree is empty or cannot be
read (FR-18). `FolderDeletion` does not change.

**Duplicate.** `BookmarkCopier.copy` gets an optional callback `onCopy(from, toId)` called for every
node it creates; `FolderDuplication` uses it to call `LinkLabels.copy` for the folders, so the copy and its
subfolders get the icon (FR-13). The other callers pass nothing and do not change.

### Rejected alternatives

- **A field of the bookmark node:** decided against by Tore (Q-1); 027's probe found no free field.
- **The icon in the title or `description`:** both show in Vivaldi's panel and mean something else.
- **A second `LabelSync`-like store for icons:** one place that finds the folder by uuid is enough.
- **A new stored format for the local icon:** the label already holds `icon`; only the sync value is new.
- **Passing the depth through `FolderActions.canNest(folderId)`:** the id alone does not give the depth
  without a lookup; the row already carries it.
- **Clearing the labels in `FolderDeletion`:** it would lose the icon of a folder restored from the Trash,
  so only the sweep cleans.

## Components

### `src/shared/icons/`

| Class or file | Responsibility | Pattern |
|---|---|---|
| `IconSymbols.ts` | Adds the 11 symbols of the comparison table (`asterisk`, `bulb`, `tools`, `drop`, `circle`, `planet`, `leaf`, `paw`, `cutlery`, `video`, `skull`), one path each in the 24 by 24 box, unique ids; `all()` returns 35 | Static registry |
| `SymbolGrid.ts` (new) | `SymbolGrid.create(document, symbols, choose)` builds the `data-vivarcdi-picker-grid="icons"` grid, one `data-vivarcdi-picker-cell` button per symbol (moved out of `IconPicker.#symbolGrid` and `#symbolCells`, lines 200-216) | Extracted builder |
| `PickerHeader.ts` (new) | `PickerHeader.create(document, options, choose)`: the tab buttons, or the title when `title` is set; the Refresh button; the Reset button, as text or as a trash glyph, present only when `resettable` is not false (moved out of `#header`, lines 189-198) | Extracted builder |
| `IconPicker.ts` | `PickOptions` gains `title` and `resettable`; `IconPickerDependencies.catalog` is optional; builds the header and the grid through the two classes; without a catalog the emoji pane says `Emoji are not available` | Facade |

### `src/modules/folders/`

| Class or file | Responsibility | Pattern |
|---|---|---|
| `editing/NestedFolders.ts` (new) | `create(parentId)`: `favorites.addFolder({ parentId })`; on an id, `openFolders.open(parentId)`, `redraw()`, `view.edit(id)`; on null, a toast `Could not create the folder` and nothing else | Command with injected collaborators |
| `editing/FolderIcons.ts` (new) | `change(folderId)`: finds the row element, opens the picker with `tabs: ['icons']`, `title: 'Icon'`, `resettable: labels.get(key)?.icon !== undefined`; applies `{ icon }` or `{ icon: null }` with `LinkLabels.set`; a null result changes nothing | Command |
| `editing/FolderLabelSweep.ts` (new) | `run(tree: BookmarkNode[])` clears the `bookmark:` labels whose id is in no node of the tree, at any depth and in the Trash; does nothing for an empty tree | Service |
| `editing/FolderMenuItems.ts` | `FolderActions` gains `newNested`, `changeIcon`, `canNest(depth)`; `for(folderId, depth)`; groups become `[New Nested Folder…]`, `[Change Icon…, Rename…]`, `[Duplicate, Move to]`, `[Delete]` (lines 36-49); the label `New Nested Folder…` is a constant, `Change Icon…` is `CHANGE_ICON_LABEL` of `CommandLabels.ts` line 12 | Existing class, extended |
| `editing/FolderMenu.ts` | Reads `data-vivarcdi-depth` of the clicked row and passes it to `items.for` (lines 43-56) | Existing class, extended |
| `editing/FolderActionsFactory.ts` | `create` splits into private builders (`#relocation`, `#deletion`, `#nested`, `#icons`) to stay within 40 lines; takes `favorites` and the labels; wires the three new actions | Factory |
| `editing/FolderDuplication.ts` | Dependency `labels: Pick<LinkLabels, 'copy'>`; passes `onCopy` to the copier so each copied folder gets `labels.copy(LabelKeys.bookmark(from), LabelKeys.bookmark(to))` | Existing class, extended |
| `editing/FolderNameEditor.ts` | `focus()` calls `input.scrollIntoView?.({ block: 'nearest' })` the first time (when `draft === null`, line 114), before `select()` (FR-3) | Existing class, extended |
| `editing/FolderEditing.ts` | Passes `favorites` to the factory (line 172); nothing else | Wiring only |
| `favoritelinks/WorkspaceFavorites.ts` | `addFolder({ parentId, index }: AddPlace = {})`: `parentId ?? await #rootId()`; the rest as now (lines 125-133) | Existing class, extended |
| `tree/OpenFolders.ts` | `open(id)`: adds the id and saves, does nothing when it is open | Existing class, extended |
| `view/FolderRows.ts` | `FolderRow.icon?: LabelIcon`; `#folder` adds it from `sources.labels?.(folder.id)?.icon` for bookmark folders (lines 6-16, 70-85) | Existing class, extended |
| `view/FolderRowElement.ts` | `#folderIcon(row)` appends a `vivarcdi-folders-folder-glyph` span with the symbol drawn by `LabelIcon.create` when the row has a `symbol` icon that is known; an emoji, an unknown symbol or a live folder draw as before (line 91) | Existing class, extended |
| `dragdrop/OpeningFavorites.ts` (new), `editing/FolderEditing.ts` | Not named above: wraps `WorkspaceFavorites` for `FolderDragDrop`; after `add`, `addLink` or `copy` on a folder row wrote successfully, `OpenFolders.open(parentId)` and a redraw (AC-10, any depth; no `RowTransition`, which only a click starts, 009 FR-19); `FolderEditing` passes it in place of the plain favorites | Decorator |
| `BookmarkFolders.ts` | Not named above: starts the `FolderLabelSweep` after `section.start()`, because `FolderSection.ts` is at the 200-line limit; the sweep reads the tree itself (`tree: () => writer.tree()`) and never throws | Existing class, extended |
| `FolderSection.ts` | Gives `maxDepth` to `EditingSources`; runs `sweep.run(await bookmarkWriter.tree())` once after `source.start()`; the section already redraws on `labels.onChange` (line 123) | Existing class, extended |

`src/shared/linkmenu/BookmarkCopier.ts`: `copy(ids, parentId, index?, onCopy?)` (four parameters, the limit), `onCopy: (from: BookmarkNode, toId: string) => void` called after each `create` in `copy` and `#copyChildren` (lines 27-53).

### `src/modules/workspacesync/`

| Class or file | Responsibility | Pattern |
|---|---|---|
| `LabelPlaces.ts` (new) | Moved from `LabelSync`: `place(key, tree)` (the area and the uuid or page of a label key, or `'later'`/null), `keyOf(token, area, tree)`, `areas()`, `#areaOf`, `#locate`, `#startsWith`, `#endsWith` (lines 122-162, 164-166, 190-219). A place carries a token, `uuid:<uuid>` or `page:<key>`; the entry is `<field>:<token>`, so `name:uuid:<uuid>` is unchanged | Extracted helper |
| `LabelSync.ts` | Names only, through `LabelPlaces`; `start`, `stop`, `settled` and `apply` also run the `IconSync` it builds from the same parts | Facade |
| `IconSync.ts` (new) | Watches the labels' `icon` of folder nodes; writes `icon:uuid:<uuid>` with `{ v: 1, symbol }` or null; applies the store's valid values to the labels with `fromSync: true`; ignores a value that is not `{ v: 1, symbol: text }` and never deletes a value it ignored; warns once on error | Mirror of `LabelSync` for one field |

### Styles

`src/styles/folders.scss`: `.vivarcdi-folders-folder-glyph`, absolutely centered on the front of the
folder icon, `$folders-glyph-size` (new token, 10px) in `_tokens.scss`, in `currentcolor`, in both the
closed and the `[data-vivarcdi-open]` state. `src/styles/icon-picker.scss`: the title row
(`data-vivarcdi-picker-title`) centered, the trash button at its side.

## Vivaldi interface

None added. The bookmarks API is used through `BookmarkWriter` and `BrowserBookmarks` as now; the
selectors are unchanged (`context.selectors.get('browser')` for the picker's parent).

## Configuration

None: `maxDepth` already exists (`BookmarkFoldersOptions.ts`, default 3, 1 to 10).

## Test map

| AC | Test | File |
|---|---|---|
| AC-1 | `offers New Nested Folder on a folder row of any depth` | `tests/modules/folders/editing/FolderMenu.test.ts` |
| AC-2 | `leaves live folder rows without the nested folder and icon items` | same |
| AC-3 | `creates a nested folder as the last child of the folder` | `tests/modules/folders/editing/NestedFolders.test.ts` |
| AC-4 | `opens the parent and edits the name of a new nested folder` | same; the scroll has its own test, `scrolls the field of a new folder into view`, in `tests/modules/folders/view/FolderSectionView.test.ts` |
| AC-5 | `disables New Nested Folder on a folder of the last level` | `FolderMenu.test.ts` |
| AC-6 | `keeps the rows when a nested folder cannot be created` | `NestedFolders.test.ts` |
| AC-7 | manual | the checklist of the last task |
| AC-8 | `keeps the plus button creating a top-level folder` | `tests/modules/folders/favoritelinks/WorkspaceFavorites.test.ts` |
| AC-9 | `opens and closes a nested folder and keeps its open links when closed` | `tests/modules/folders/view/FolderRows.test.ts` |
| AC-10 | `drops a tab on a nested folder and opens it` | `tests/modules/folders/dragdrop/NestedDrops.test.ts` (new) |
| AC-11 | `indents each level by the folder indent` | `tests/styles/Folders.test.ts` |
| AC-12 | `runs the folder menu items on a nested folder row` | `FolderMenu.test.ts` |
| AC-13 | `leaves folders deeper than the maximum depth hidden and in the bookmarks` | `tests/shared/links/FolderTree.test.ts` |
| AC-14 | `restores the open state of a nested folder per workspace` | `tests/modules/folders/tree/OpenFolders.test.ts` |
| AC-15 | `draws a nested folder without a transition under reduced motion` | `tests/styles/Folders.test.ts` |
| AC-16 | `opens the icon picker of a folder with the icons tab only` | `tests/modules/folders/editing/FolderIcons.test.ts` |
| AC-17 | `shows the chosen icon on a closed and an open folder row` | `tests/modules/folders/view/FolderRowLabels.test.ts` |
| AC-18 | `shows reset only while the folder has an icon and brings back the folder icon` | `FolderIcons.test.ts` |
| AC-19 | `keeps the icon of a folder through a redraw and a move` | `FolderRowLabels.test.ts` |
| AC-20 | `copies the icons of a folder when it is duplicated` | `tests/modules/folders/editing/FolderDuplication.test.ts` |
| AC-21 | `carries the icon of a folder through the sync by uuid` | `tests/modules/workspacesync/IconSync.test.ts` (new) |
| AC-22 | `shows the default folder icon when the icon cannot be used` | `FolderRowLabels.test.ts`; the sync side has its own test in `IconSync.test.ts`, `keeps a value it cannot read` |
| AC-23 | manual | the checklist of the last task |
| AC-24 | manual; the scroll call itself has the unit test `scrolls the field of a new folder into view` | the checklist of the last task |
| AC-25 | `registers the new symbols with unique ids and one path each` | `tests/shared/icons/IconSymbols.test.ts` |
| AC-26, AC-27 | manual | the checklist of the last task |
| AC-28 | `clears the icon labels of folders missing from the tree and keeps those in the Trash` | `tests/modules/folders/editing/FolderLabelSweep.test.ts` (new) |

Existing tests that change: `IconSymbols.test.ts` (`has the 24 symbols of the design with unique ids and
a path each` compares the exact id list: it becomes the 35 ids and its name keeps no number), the calls
of `FolderMenuItems.for` in `FolderMenu.test.ts`, the fakes of `FolderActions`, and the live scenario
`the icon picker keeps its grid inside the popover` (`checkIcons` expects 24 cells, lines 86-91; it
expects 35).

## Changes asked of 033 and 027

A follow-up, not part of this commit or of the implementation pull request; Tore approves it and a
separate docs commit makes it:

- 033: Delivery step 3 marked as moved to 094; FR-8, FR-9, AC-11, AC-12, AC-17 point to 094; `tasks.md`
  T9 closed toward 094 with no probe; Q-5 answered as "a label in `LinkLabels`, synced by `uuid`".
- 027: FR-6, "the icons tab has the 24 symbols of 033 FR-9", becomes "the symbols of `IconSymbols`" with a
  pointer to 094 FR-17.

## Risks

| Risk | Mitigation |
|---|---|
| `FolderEditing.ts` (205 lines) and `WorkspaceFavorites.ts` (240) are near or over the 200-line limit, which skips blank lines and comments | New logic goes in new classes; each task runs `npx eslint` on its files and moves code out before adding; `FolderActionsFactory.create` is split first |
| Moving `LabelSync`'s placement code breaks the names | `LabelSync.test.ts` stays green with no edit before the icon work starts; the move is its own commit |
| A folder restored from the Trash must keep its icon (033 AC-14) | `Delete` leaves the label; the sweep treats an id in the Trash as present (AC-28) |
| The start sweep clears the label of a bookmark that is only missing because the tree is not loaded | `run` is called after `source.start()`, skips an empty or unreadable tree, and clears only ids absent from the whole tree, Trash included |
| Two computers write different icons for one folder | Last write wins in the settings store, as for names; no merge |
| A folder at the last level shows no `New Nested Folder…` result and the user does not know why | The item is listed and disabled, as Tore decided; no extra text |
| The picker's new options change the link picker | `title` and `resettable` default to the old behavior; the picker tests of 027 stay as they are |
| `scrollIntoView` is missing in jsdom | Called as `scrollIntoView?.(...)`; the test installs a spy on the element |
| AC-7, AC-23 and AC-24 have no scenario, so a regression in them is caught only by Tore's checklist | They are `manual` because `tests/live/LiveChecks.test.ts` fails an Approved spec whose `live:` check has no scenario; scenarios may follow later as their own spec, creating folders through `chrome.bookmarks` as `savedTab.ts` does |
| More symbols make the grid taller | 35 symbols in 6 columns are 6 rows, which fit the popover; 095 changes the columns |
