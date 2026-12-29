# 118 Import from Arc

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-27 (in chat: "approvo tutto"): every open question as proposed |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Arc stopped working on macOS and Windows on 22 December 2026. Vivaldi's own importer brings over Arc's
history, passwords and extensions, but not its Spaces, pinned tabs and folders. This spec adds **Import
from Arc** to VivArcDi Settings: the user picks the file in which Arc kept its sidebar, sees what is in
it, and gets the same Favorites, spaces, folders and links in Vivaldi.

## User stories

- **US-1.** As someone who used Arc, I want my spaces with their folders and links in Vivaldi, so that I
  do not rebuild them by hand.
- **US-2.** As that user, I want to see what will be imported and leave some spaces out, so that I do not
  bring over what I no longer need.
- **US-3.** As a user who already has bookmarks and workspaces in Vivaldi, I want the import to change or
  delete none of them.
- **US-4.** As a Debian user, I want to import a file I copied from the Mac or PC where Arc was.

## Expected behavior

### The file

Arc kept its whole sidebar in one file, `StorableSidebar.json`:

| System | Folder |
|---|---|
| macOS | `~/Library/Application Support/Arc/` |
| Windows | `%LOCALAPPDATA%\Packages\TheBrowserCompany.Arc_<id>\LocalCache\Local\Arc\` |
| Debian | None: Arc never ran on Linux. The user copies the file from another computer |

VivArcDi Settings gets a section **Import from Arc**. It says where the file is on the system in use and,
on macOS, that Cmd+Shift+G in the file dialog opens a folder by its path, since `Library` is hidden.
**Choose file…** opens the file dialog; the file can also be dropped on the section.

The file is read on the computer and nothing leaves it. VivArcDi keeps no copy of it.

### The preview

Nothing is written when the file is chosen. The section lists the spaces of the file in Arc's order,
each with a check box, its name and the number of folders and links, and one row for the Favorites.
Everything is checked at first. **Also import open tabs** is off at first: Arc's open tabs below the line
are often many and short-lived. **Import** starts the import and **Cancel** forgets the file.

### What becomes what

| In Arc | In Vivaldi with VivArcDi |
|---|---|
| Favorites, the icons at the top | Links of the Favorites folder ([003](../003-pinned-tabs-and-folders/spec.md)), so tiles of the grid, in Arc's order |
| A space | The workspace with the same name; a missing one is created as in [030](../030-workspace-sync/spec.md) |
| Folders and pinned tabs of a space | Folders and links of the workspace's root ([012](../012-editable-folders/spec.md) FR-4), in the same order and nesting, with the names given in Arc |
| A pinned split view | A folder named after its pages, holding their links |
| Open tabs of a space, when chosen | Links of a folder `Open tabs from Arc` at the end of the root |
| The color of a space | The color of the workspace, once [019](../019-space-theme-color/spec.md) is implemented |

Arc could keep a different set of Favorites for each profile, while VivArcDi has one grid. The Favorites
of every profile are joined in Arc's order and the same address is added once. The grid shows its first
`maxTiles` links ([001](../001-favorites-grid/spec.md), 12 by default): the others stay in the Favorites
folder and the result says how many there are.

Folders nested deeper than `maxDepth` ([094](../094-nested-folders/spec.md)) are imported as bookmarks
and the result says that the sidebar does not show them.

Two spaces with the same name in the file become `Name` and `Name (2)`. A space without a name becomes
`Space`.

### What is already there stays

The import only adds. A link is skipped when the folder it would go to already has the same address, and
a folder with the same name in the same place is filled instead of made twice. So importing the same file
again adds only what is missing, and it also completes an import that stopped halfway.

### The result

While it runs, the section shows the space in progress. At the end it says how many links, folders and
workspaces were added, how many links were skipped because they were already there, and how many were
left out because their address is not a web page, such as Arc's own pages. **Undo** removes the
bookmarks and folders that this import added, except those the user changed or filled in the meantime.
It stays until the settings page is closed. Workspaces are kept, since they may already hold tabs.

If Vivaldi cannot create a workspace, its folders are imported all the same and the result names it: as
soon as the user creates a workspace with that name, its folders appear in it.

### Where Arc and VivArcDi differ

- The logins of a space are not separate in Vivaldi: its workspaces share the profile.
- A space takes Vivaldi's default icon (030, Q-10).
- Easels, notes, Boosts and link rules are not imported.

## Requirements

### Functional

- **FR-1.** VivArcDi Settings has a section **Import from Arc** that reads a `StorableSidebar.json` chosen
  in the file dialog or dropped on it, and shows the folder of the file for the system in use.
- **FR-2.** Before anything is written, the section lists the spaces and the Favorites with their counts,
  each with a check box, and the option **Also import open tabs**, off at first.
- **FR-3.** The Favorites of every Arc profile are added to the Favorites folder in Arc's order, one link
  for each address.
- **FR-4.** Each chosen space is written in the root of the workspace with its name, with Arc's order,
  nesting and names.
- **FR-5.** A chosen space with no workspace of its name gets one, after its bookmarks are written.
- **FR-6.** A pinned split view becomes a folder of its links.
- **FR-7.** Only `http` and `https` addresses are imported; the others are counted and left out.
- **FR-8.** The import never changes, moves or deletes a bookmark, folder, workspace or tab that was there.
- **FR-9.** Importing a file again adds only the links and folders that are missing.
- **FR-10.** The result shows the counts of what was added, already there and left out, the Favorites
  beyond `maxTiles`, the folders beyond `maxDepth` and the workspaces that could not be created.
- **FR-11.** **Undo** removes the bookmarks and folders added by the last import that were not changed
  since, until the settings page is closed.
- **FR-12.** WHERE 019 is implemented, a workspace without a color takes the color, intensity and grain of
  its Arc space.
- **FR-13.** An item of the file that VivArcDi does not know is skipped, and the items inside it are read.

### Non-functional

- **NFR-1.** The file is read on the computer only: no network request, no copy kept, and no title or
  address in the log.
- **NFR-2.** A file that is not valid JSON, or holds no spaces, writes nothing and shows a message that
  says which file is expected.
- **NFR-3.** A file with 20 spaces and 2,000 links shows its preview within 2 seconds, and the sidebar
  stays usable during the import.
- **NFR-4.** Works on macOS, Debian and Windows, with the same file.
- **NFR-5.** The reader of the file is a class of its own with no access to Vivaldi, so a change of the
  format touches one place. The tests use made-up files, never a real sidebar.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a sidebar file is chosen, THE section SHALL list its spaces in Arc's order with the number of folders and links. | auto: `lists the spaces of an Arc sidebar with their counts` |
| AC-2 | WHEN a sidebar file is chosen, THE section SHALL write nothing until **Import** is pressed. | auto: `writes nothing before the import is confirmed` |
| AC-3 | THE import SHALL keep the order, the nesting and the names of the folders and links of a space. | auto: `keeps the order, nesting and names of an Arc space` |
| AC-4 | THE import SHALL tell the pinned items from the open tabs whichever comes first in the file. | auto: `tells pinned items from open tabs in either order` |
| AC-5 | WHILE **Also import open tabs** is off, THE import SHALL leave the open tabs out. | auto: `leaves the open tabs out unless asked` |
| AC-6 | THE import SHALL join the Favorites of every Arc profile and add each address once. | auto: `joins the Favorites of every profile without duplicates` |
| AC-7 | WHEN a space has no workspace of its name, THE import SHALL create one after writing its bookmarks. | auto: `creates a missing workspace after its bookmarks` |
| AC-8 | IF a workspace cannot be created, THEN THE import SHALL keep its bookmarks and name it in the result. | auto: `keeps the bookmarks of a workspace that could not be created` |
| AC-9 | WHEN two spaces have the same name, THE import SHALL keep them apart. | auto: `keeps two spaces with the same name apart` |
| AC-10 | THE import SHALL turn a pinned split view into a folder of its links. | auto: `turns a split view into a folder of its links` |
| AC-11 | THE import SHALL leave out and count the addresses that are not `http` or `https`. | auto: `counts and leaves out addresses that are not web pages` |
| AC-12 | WHEN the same file is imported again, THE import SHALL add nothing. | auto: `a second import of the same file adds nothing` |
| AC-13 | THE import SHALL not change, move or delete an existing bookmark. | auto: `never changes a bookmark that was already there` |
| AC-14 | WHEN **Undo** is pressed, THE section SHALL remove what the import added and keep what the user changed since. | auto: `undo removes only what the import added` |
| AC-15 | IF the file is not an Arc sidebar, THEN THE section SHALL write nothing and say which file it expects. | auto: `refuses a file that is not an Arc sidebar` |
| AC-16 | IF an item has an unknown kind, THEN THE reader SHALL skip it and read the items inside it. | auto: `reads the items inside an unknown item` |
| AC-17 | THE import SHALL send no request and log no title or address. | auto: `logs no title or address of the imported file` |
| AC-18 | WHEN a made-up sidebar is imported, THE Favorites grid and the folders of the workspace SHALL show its links. | live: `an imported Arc space shows its folders and favorites` |
| AC-19 | WHERE 019 is implemented, WHEN a space with a color is imported, THE workspace SHALL take that color unless it has one. | auto: `gives a workspace the color of its Arc space` |
| AC-20 | WHEN a tester imports the sidebar file of their own Arc, THE spaces, folders and Favorites SHALL match the ones they had. | manual |
| AC-21 | WHEN the import asks for missing workspaces, THE settings page SHALL give the focus back to the window, so that they are created without a click. | auto: `gives the focus back to the window before it waits for a missing workspace` |

## Out of scope

- Passwords, history and extensions: Vivaldi's own importer brings them.
- The list of links that Arc's **Export Data** makes: it is another format.
- The icon of a space, Easels, notes, Boosts, Live Folders and the rules that send a link to a space.
- Finding the file without the user: the settings page cannot read the disk, and a file dialog works on
  every system without a new permission.
- Keeping Arc and Vivaldi in sync: the import is a one-time copy.

## Open questions

- [x] **Q-1. Where does the import live?** Accepted (Tore, 2026-12-27): in VivArcDi Settings with a file dialog. It
  needs no permission, no terminal and no change to the installer, and it is the only way that also
  serves Debian. The installer app could find the file by itself on macOS and Windows; that can follow.
- [x] **Q-2. Are the open tabs of Arc imported?** Accepted (Tore, 2026-12-27): only when the user asks, into one folder
  for each workspace.
- [x] **Q-3. Is Undo part of the first version?** Accepted (Tore, 2026-12-27): yes, until the page is closed. An import
  may add hundreds of bookmarks, and Vivaldi has no way to take them back together.
- [x] **Q-4. Does the import wait for 019?** Accepted (Tore, 2026-12-27): no. It ships without colors, and AC-19 is
  added by whichever of the two comes second.
- [x] **Q-5. Is the file still on disk now that Arc is closed?** Not on Tore's Mac: checked on 2026-12-27, the
  folder above has no `StorableSidebar.json`, Arc is no longer installed and there is no backup. The format is still
  not checked against a real file, so a tester who still has one checks AC-20 (Tore, 2026-12-28). The file stays with
  the tester: it holds private addresses.

## References

- [Arc is officially dead](https://www.neowin.net/news/arc-is-officially-dead-all-services-have-been-shut-down/),
  Neowin, December 2026.
- [How to move from Arc to Vivaldi](https://supasidebar.com/blog/arc-browser-to-vivaldi): what Vivaldi's
  importer leaves out.
- What is known of the file format comes from reading two MIT projects,
  [Vivarc](https://github.com/KASOGIT/vivarc) and [arc2vivaldi](https://github.com/sshanky/arc2vivaldi).
  No code of either is copied.
- Specs [003](../003-pinned-tabs-and-folders/spec.md), [012](../012-editable-folders/spec.md),
  [019](../019-space-theme-color/spec.md), [030](../030-workspace-sync/spec.md),
  [075](../075-settings-page/spec.md), [094](../094-nested-folders/spec.md).
