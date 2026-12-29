# 118 Import from Arc: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-27 (in chat: "approvo il design") |

It says **how**; the spec says **what**. File references are those of `0b64a1bf` (0.114.5).

## Approach

The import runs **in the settings page**, in a section of its own, and in four steps that do not know each
other's details:

```text
file text ─▶ ArcSidebarReader ─▶ ArcSidebar ─▶ ArcPlan ─▶ BookmarkImporter ─▶ bookmarks
             (Arc's format)      (plain data)  (choices)       │
                                                               ├─▶ ImportJournal ─▶ Undo
                                                               └─▶ SpaceRequests ─▶ Vivaldi's workspaces
```

**The page writes the bookmarks itself**, with the existing `BookmarkWriter` over its own `chrome.bookmarks`.
The settings page is a tab of the same extension origin as `window.html`, and the page already uses
`chrome.storage` and `vivaldi.prefs` there. That it has `chrome.bookmarks` too is expected and **not proven**:
T1 checks it. The sidebar follows the bookmarks, so it shows the import with no message between the two.

**Missing workspaces are asked for, not made.** No API creates a workspace. 030 already creates every one that
its list in the sync store names and this computer lacks: it drives Vivaldi's menu at a quiet moment, in one
window only, and tries again after a failure. The import adds the missing names to that list and waits until
Vivaldi's own list of workspaces shows them. The new workspaces then also reach the user's other computers, as
every workspace does.

Rejected:

- **Writing through the bridge of 075.** A request reaches every open window, so each would import the same file
  once. It stays the fallback if T1 finds no `chrome.bookmarks` in the page: a channel that only the window of
  the settings tab answers.
- **Driving the workspace menu from a second place.** Two drivers of one menu can meet, and the retries of 030
  would have to be written twice.
- **Reading the file in the installer.** Q-1 chose the settings page, which also serves Debian.

## Components

All in `src/settings/arcimport/` unless a path is given.

| Class or file | Responsibility | Pattern |
|---|---|---|
| `ArcSidebar.ts` | The types below; no logic | Data |
| `ArcSidebarReader.ts` | Turns the text of the file into an `ArcSidebar`; the only class that knows Arc's format (NFR-5) | Adapter |
| `ArcPlan.ts` | Applies the user's choices: names, web addresses only, open tabs, target folder of each part, counts | Pure function |
| `BookmarkImporter.ts` | Adds the missing folders and links of one target, in order | Collaborator |
| `ImportJournal.ts` | Remembers what was added and takes it back | Memento |
| `SpaceRequests.ts` | Adds missing workspaces to the list of 030 and waits for them | Collaborator |
| `ArcImport.ts` | Runs the three above, reports progress, returns the result | Facade |
| `ArcFilePlace.ts` | The text that says where the file is, for each system | Pure function |
| `src/settings/sections/ArcImportSection.ts` | Draws the states and calls the facade; no import logic | `SettingsSection` |
| `src/modules/workspacesync/SpaceList.ts` | New `append(entry)`: adds one workspace and touches no other | Existing class |
| `src/settings/PageStarter.ts` | Builds the parts and registers the section after **Features** | Composition root |
| `src/styles/settings-page.scss` | The drop area and the rows, with the tokens in use | Style |

### Signatures

```ts
export type ArcNode =
  | { readonly kind: 'link'; readonly title: string; readonly url: string }
  | { readonly kind: 'folder'; readonly title: string; readonly children: readonly ArcNode[] };

export interface ArcSpace {
  readonly name: string;
  readonly pinned: readonly ArcNode[];
  readonly open: readonly ArcNode[];
  readonly color: SpaceColor | null;
}

export interface ArcSidebar {
  readonly favorites: readonly ArcNode[];
  readonly spaces: readonly ArcSpace[];
}

export class ArcSidebarReader {
  public static read(text: string): ArcSidebar;
}

export interface ArcChoices {
  readonly favorites: boolean;
  readonly spaces: ReadonlySet<number>;
  readonly openTabs: boolean;
}

export interface ImportTarget {
  readonly path: readonly string[];
  readonly workspace: string | null;
  readonly nodes: readonly ArcNode[];
}

export interface ImportResult {
  readonly links: number;
  readonly folders: number;
  readonly workspaces: number;
  readonly alreadyThere: number;
  readonly notWebPages: number;
  readonly favoritesBeyondGrid: number;
  readonly foldersTooDeep: number;
  readonly missingWorkspaces: readonly string[];
  readonly complete: boolean;
}
```

`ArcSidebarReader.read` throws `ArcFormatError` for a text that is not JSON or holds no spaces.

### Rules

**ArcSidebarReader.** What is known of the format comes from the projects named in the spec, not from a file of
ours. Tore's Mac has no such file any more (Q-5), so each point waits for the first real file.

- `sidebar.containers` is a list. The one that has `spaces` is used, wherever it is.
- `items` and `spaces` mix ids and objects: only the objects count. Items are indexed by `id`.
- `space.newContainerIDs` mixes markers and ids. The id that follows the marker `{ pinned: … }` holds the pinned
  items, the one after `{ unpinned: … }` the open tabs, in either order. With one marker the other id takes the
  other role; with none, the first id is the pinned one (AC-4).
- `topAppsContainerIDs` mixes profile markers and ids. Every id that names an item is a Favorites container, in
  file order (AC-6).
- The kind of an item is the key of its `data`: `tab` gives a link, `list` a folder, `splitView` a folder of its
  links (AC-10). Any other kind gives the items inside it, in its place (AC-16).
- The name of a link is the item's `title`, else `tab.savedTitle`, else its address. A folder with no name is
  `Untitled`. A split view is named after its links, joined by ` + `.
- An id with no item is skipped. An id already on the path from the top is skipped too, so a file that refers to
  itself cannot loop.

**ArcPlan.** Takes an `ArcSidebar`, `ArcChoices` and the options of 001 and 009.

- Names are trimmed; an empty one is `Space`; a repeated one gets ` (2)`, ` (3)` (AC-9). It is done on all the
  spaces before the choice, so leaving one out does not rename another.
- The target of a space is `WorkspaceRoots.rootFor(name)`, so the options `root`, `workspaces` and
  `workspacesBase` are followed. When that is empty, which means no folders are shown, it is `[base, name]`.
- The Favorites are flattened, because the grid shows only the links right inside its folder.
- Addresses that are not `http` or `https` are dropped and counted (AC-11). A folder left empty by this is kept:
  it had a name in Arc.
- Open tabs, when chosen, are one folder `Open tabs from Arc` at the end of the target (AC-5).

The preview shows the counts of the same plan, so what it promises is what is written.

**BookmarkImporter.** For a target it takes the folder from `ensurePath`, reads `children`, and goes through the
nodes in order:

- a link is skipped when the folder holds the same address, compared as `new URL(url).href`. `AddressKey` is not
  used: it ignores the query, so two different pages would become one;
- a folder with the same name there is filled, else it is created;
- everything new goes to the end, with one `create` at a time. An import that stopped halfway therefore goes on
  in the same order (AC-12).

The importer receives `Pick<BookmarkWriter, 'ensurePath' | 'children' | 'create'>`, so it has no way to change,
move or delete (AC-13). The journal alone receives `get`, `children` and `remove`.

**ImportJournal.** Keeps, in memory, the id, title, address and parent of every bookmark added. The target folder
counts as added when it was not there before `ensurePath`; the base folder does not. **Undo** goes from the last to
the first and removes one node at a time: a link when its title, address and parent are the same, a folder when its
title and parent are the same and it is empty. `removeTree` is never used, so what the user put in a folder keeps
that folder (AC-14). A node that is gone is skipped.

**SpaceRequests.** After all the bookmarks are written (AC-7):

1. It reads the workspaces with `WorkspaceNames`; the names already there need nothing.
2. It reads the list of 030. When the module is off or the list does not exist, nothing is written, because a list
   made here with only the new names would read as "every other workspace was deleted on another computer". All the
   names are reported as missing.
3. It appends one entry for each name, with a new id and no icon, and asks the window to take the focus (AC-21): while
   a page has it, 030 sees no quiet moment. The window side is `FocusBridge`, a channel of the bridge of 075.
4. It follows Vivaldi's list until every name is there or none has arrived for 30 seconds. A merge of 030 that was
   already running can drop a new entry: an entry that is gone while its workspace is missing is appended again,
   once.
5. The names not there are in the result (AC-8). Their entries stay, so 030 goes on trying.

**ArcColorReader.** The color of a space is in `customInfo.windowTheme.background`: `single._0` is one look,
`appearanceBased` has a `light` and a `dark` one, and the light one is read first. In a look, `style.color._0` holds
`blendedSingleColor._0.color` or `blendedGradient._0.baseColors`, with `modifiers.intensityFactor` and `noiseFactor` from
0 to 1. A color is `red`, `green` and `blue`, which can go beyond 0 and 1 and are brought back. Up to three colors become
handles of 019, and the mode is Auto. As for the rest of the file, this comes from public projects and waits for a real file.

**SpaceColorRequests.** After the workspaces, it writes the color as the `themeColor` setting of 030, which `ColorSync`
applies in the windows. It does not write `vivarcdi.spaceColors`: a window keeps those colors in memory and would
overwrite the change. A workspace with a color in either place keeps it (FR-12). With the sync off, or a workspace that
is missing, the color is left out and counted; importing the file again gives it.

**ArcImport.** Runs the Favorites, then the spaces in order, then the workspaces and their colors. After each target it reports the
name in progress. A failed write stops the import: the result has `complete: false`, the journal stays usable, and
the section says that importing the same file again adds the rest.

**Privacy (NFR-1, AC-17).** The text and the parsed file live only in the section and are released by **Cancel** and
at the end. The new classes log counts and the name of an error, never its message, which may quote the file.

### The section

| State | What it shows |
|---|---|
| Start | Where the file is, **Choose file…**, the drop area; the reason when the last file was refused |
| Preview | One check box row for the Favorites and for each space with its counts, **Also import open tabs**, **Import**, **Cancel** |
| Running | The space in progress; no buttons |
| Result | The counts, what was left out and why, the missing workspaces, **Undo** |

- `SwitchRow` and `SettingsCard` draw the rows. The file comes from `<input type="file" accept=".json">` and
  `File.text()`; the drop reads the same `File`.
- The drop area cancels `dragover` and `drop`, so Vivaldi does not open the file as a page.
- `CommandRunner` is not used: it undoes a failed command, while a failed import keeps what it wrote.
- In a private window the section says to open the settings in a normal window and has no button.
- Without `chrome.bookmarks` the section says that the import is not available and logs one warning.

## Vivaldi interface

- No selector and no mark on Vivaldi's elements.
- `chrome.bookmarks` in the settings page: `getTree`, `getChildren`, `create`, `get`, `remove`.
- `vivaldi.prefs`: `vivaldi.workspaces.list`, read and followed.
- The menu of the workspaces is driven only by 030.

## Pressed Vivaldi elements

None by this feature. The presses of 030 are unchanged.

## Configuration

No new option. The page reads `config.json` with `ResourceLoader`, as **Features** does, and checks the sections
`favorites-grid` (`folder`, `maxTiles`), `bookmark-folders` (`root`, `workspaces`, `workspacesBase`, `maxDepth`) and
`workspace-sync` (`folder`, `enabled`) with the schema of each module. `SettingsChoices` says whether the user
switched `workspace-sync` off.

## Acceptance criteria to checks

Tests are in `tests/settings/arcimport/` unless a path is given. `fakes.ts` there builds made-up files and holds an
in-memory bookmark tree that records every call.

| AC | Test file |
|---|---|
| AC-3, AC-4, AC-10, AC-16 | `ArcSidebarReader.test.ts` |
| AC-5, AC-6, AC-9, AC-11 | `ArcPlan.test.ts` |
| AC-12, AC-13 | `BookmarkImporter.test.ts` |
| AC-14 | `ImportJournal.test.ts` |
| AC-7, AC-8, AC-17 | `ArcImport.test.ts` |
| AC-1, AC-2, AC-15 | `tests/settings/ArcImportSection.test.ts` |
| AC-18 | `tests/live/scenarios/an-imported-arc-space-shows-its-folders-and-favorites.live.ts` |
| AC-19 | `SpaceColorRequests.test.ts`, with the format in `ArcColorReader.test.ts` |
| AC-20 | Manual, by a tester with a real file |
| AC-21 | `SpaceRequests.test.ts`, with the window side in `tests/modules/settingspage/FocusBridge.test.ts` |

The live scenario gives the made-up file to the page's file input through `DataTransfer`, because a script cannot
drive the system's file dialog.

## Risks

| Risk | Mitigation |
|---|---|
| The page has no `chrome.bookmarks` | T1 checks it before any code; the fallback is the bridge channel above |
| With the focus in the settings page, 030 may see no quiet moment and wait | Measured on Vivaldi 8.3 on Linux: `hasFocus()` is false and nothing is created. The page asks the window to take the focus (`FocusBridge`), and the section still says to click the tab bar if nothing appears |
| Vivaldi moves to each workspace it creates and hides the settings tab (known from the live check of 088) | The section says so before it happens. The import goes on in the hidden tab, and the result is there when the user comes back |
| After the first new workspace the focus may be in the address field, so 030 waits before the next one | Measured on Vivaldi 8.3 on Linux with three workspaces: all were created in one pass, within 2 seconds |
| The real file differs from what the two projects show | The first person who brings a real file checks it (T9); unknown kinds are read through, not refused |
| Hundreds of bookmark events slow the sidebar | One write at a time, with a pause for the page after every 50. T7 measures 2,000 links |
| Two folders with the same name side by side in Arc become one | Their links are all kept. It is the price of an import that can be repeated |
| An Arc space named `Tabs` shares its folder with the area outside any workspace | Known limit of 012 and 030: its links are imported and shown there too |
