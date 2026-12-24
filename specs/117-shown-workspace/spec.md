# 117 The sidebar follows the workspace Vivaldi shows

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-24 |
| Follow-up to | [064 Stable workspace view](../064-stable-workspace-view/spec.md), whose FR-2 it revises; GitHub issue #677 |
| Amends | [030 Workspace sync](../030-workspace-sync/spec.md) (FR-7 and FR-10, when the name is taken here) |
| Related | [056 Saved tab menu](../056-saved-tab-menu/spec.md) (New Space); [097 Single column sidebar](../097-single-column-sidebar/spec.md) (New space in the "+" menu) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

After the last tab of a workspace is closed, Vivaldi keeps showing that workspace while the active
tab belongs to no workspace. VivArcDi takes the workspace from the active tab, so the space header
reads `Tabs`, and a tab pinned there gets no tile and stays in Vivaldi's tab strip. This spec makes
the whole sidebar follow the workspace Vivaldi shows when the two disagree.

VivArcDi reads the id of that workspace from the state of Vivaldi's interface (Q-2), so names play no
part in it. This spec also stops VivArcDi from giving two workspaces the same name (Tore, 2026-12-24).

This is a new spec and not an edit of 064: 064 is `Implemented`, and the change also reaches Clear
([071](../071-clear-active-tab/spec.md)), the Favorites and the unread dot
([116](../116-unread-dot/spec.md)), and needs its own measurements.

## Measured

Vivaldi 8.3.4191.64 (stable) and 8.4.4255.6 (snapshot), Linux lab, VivArcDi 0.112.0, reproduced 3 of
3 times on each by a temporary scenario (branch `test/673-last-tab-probe`, commit bacda00a; runs
[stable](https://github.com/valsar6/VivArcDi/actions/runs/51430730228) and
[snapshot](https://github.com/valsar6/VivArcDi/actions/runs/51430124800)). The state below was read
from the artifacts of the stable run.

- The last tab of `Lab Two` is pinned and closed with **Close tab** in the menu of its tile.
- Vivaldi's workspace button still reads `Lab Two`; its tab strip is empty.
- The active tab is a start page with no `workspaceId`, and it is not in the strip.
- The space header reads `Tabs`.
- A tab then created in the background and pinned gets the `workspaceId` of `Lab Two`, shows in the
  strip and gets no tile.
- Outside any workspace the button reads `Workspaces` (seen in the window dump of the same run).

### Probe of Q-2 (2026-12-24)

A temporary scenario (branch `test/117-shown-workspace-probe`, commit 0633841d) ran on the GitHub lab,
Linux, VivArcDi 0.112.0: [stable 8.3.4191.64](https://github.com/valsar6/VivArcDi/actions/runs/51626737908)
and [snapshot 8.4.4255.6](https://github.com/valsar6/VivArcDi/actions/runs/51626079914).

- A React component above the tab bar, the tab strip and the workspace button has a state property
  `workspaceId`. It holds the id of the **shown** workspace, also in the state of the issue. The
  component's name is minified and differs between the two versions.
- Outside the workspaces the property holds no id. The notes skip an undefined value, so `undefined`
  against `null` is inferred, not measured.
- It was reached from `#tabs-tabbar-container` with the bar left, right, top and bottom, the name
  hidden, the button removed, the compact sidebar, the 48px bar and the waves. From the top bar layout
  on, the state of the issue no longer held, so those readings only show that the id follows the button.
- The reverse case exists when tabs are activated by script: the button reads `Workspaces` while the
  active tab is in a workspace. Stable and snapshot differ in which steps reach it, and the property
  was not recorded in those steps.
- No preference or storage event names a workspace switch.

Not measured: private windows, macOS, Windows, a profile without workspaces; see also Q-8.

## User stories

- **US-1.** As a user, I want the sidebar to name the same workspace as Vivaldi, so that I know where
  I am after closing its last tab.
- **US-2.** As a user, I want a tab I pin there to become a tile, as in any workspace.
- **US-3.** As a user, I want Clear to touch only the workspace I see.
- **US-4.** As a user, I want VivArcDi never to give two workspaces the same name.

## Expected behavior

The **shown workspace** is the one Vivaldi's interface holds as shown: the one its workspace button
names and its tab strip lists. Every part of the sidebar that depends on a workspace uses it: the
header and its collapsed state, the folders and live folders, the open-link rows, the Favorites and
their state, the pinned tiles, the unread dot, Clear, and the tabs VivArcDi opens. When Vivaldi shows
the area outside the workspaces, so does the sidebar, whatever the active tab.

When that state cannot be read, or holds an id Vivaldi does not list, VivArcDi follows the active tab
as today, with the rules of 064 for tab removals. An inspection page keeps the selected workspace in
every case (064/FR-1). Nothing else changes: no tab is opened, moved or activated to bring the two into
line.

### Today

| Surface | Workspace it uses | Where |
|---|---|---|
| Shared state | Active tab's `vivExtData` | `ActiveWorkspace.ts:123-134` |
| Header, collapse, hidden pinned tabs | Shared state | `SpaceHeader.ts:93,138,144` |
| Folders, open-link rows, editing | Shared state | `FolderSection.ts:132-138` |
| Live folders, folder preview, Little Arc | Shared state | `LiveFolders.ts:174,187`, `FolderPreview.ts:30`, `MainWindowRole.ts:123` |
| Pinned tiles | Active tab, read on its own | `PinnedFavorites.ts:101-109` |
| Favorites state and click | Active tab, read on its own | `LinkedTabs.ts:42-58`, `FavoriteOpener.ts:40-43` |
| Unread dot | Active tab, read on its own | `UnreadTiles.ts:25-30` |
| Clear | Active tab, read on its own | `ArchiveSweeper.ts:120-131` |
| Tab of a saved link (menu, split, move) | Active tab, read on its own | `LinkedTab.ts:21-27` |
| Tab of a link dragged out of its folder | Active tab, read on its own | `LinkRemoval.ts:158-163` |
| New tab of a folder link | Active tab, read on its own | `LinkActivator.ts:68-71` |

Paths are under `src/`. From the code, not measured: in the state of the issue, Clear would archive
the Today tabs outside any workspace, which the user does not see.

### After

| Surface | After |
|---|---|
| Shared state | The shown workspace; the active tab only as fallback |
| Surfaces on the shared state | Unchanged code paths, now correct in the measured state |
| Surfaces that read the active tab on their own | Use the shared state, and redraw when it changes |

### Workspace names

The sidebar no longer depends on names; the rules below stay because Tore asked for them.

Two workspaces have the same name when the texts are exactly equal, as New Space compares them
today. The routes that name a workspace, from the code:

| Route | Today | After |
|---|---|---|
| New Space in Move to (056) | A taken name is refused in the dialog | Unchanged |
| Sync creates a missing workspace (030) | Can create a taken name | Not created |
| Sync follows a rename (030) | Can rename to a taken name | Not renamed |
| New space of the "+" menu (097) | Opens Vivaldi's form, empty | Unchanged (Q-9) |
| Vivaldi's own menu and settings | Vivaldi's | Unchanged: VivArcDi does not control it |

Sources, under `src/`: `modules/folders/editing/LinkRelocation.ts:99-128`,
`modules/workspacesync/SpaceSync.ts:98-139`, `modules/singlecolumn/PlusMenu.ts:96-105`. VivArcDi
never writes `vivaldi.workspaces.list` (030 Q-6), and no rename command of its own exists.

Sync can meet a taken name when the store lists a second workspace with that name, or one whose
namesake here is already linked to another entry or detached. Nothing is renamed on either computer
to make names differ: adding a number would rename a workspace the user did not touch. Pinned tabs
and folders already go by name, so the workspace here keeps receiving those of the name.

## Requirements

### Functional

- **FR-1.** WHILE Vivaldi's interface holds the id of a listed workspace as shown, THE shown workspace
  SHALL be that workspace, whatever the workspace of the active tab; an inspection page keeps the
  selected one (064/FR-1).
- **FR-2.** IF that state cannot be read or holds an id Vivaldi does not list, THEN the shown
  workspace SHALL be found from the active tab as in 064. While the list of workspaces cannot be read,
  every id is accepted, as today.
- **FR-3.** WHILE Vivaldi's interface holds no workspace, THE shown workspace SHALL be the area outside
  any workspace, whatever the active tab. FR-1 and FR-3 revise 064/FR-2: the active tab selects `Tabs`
  only in the case of FR-2.
- **FR-4.** WHEN what that state holds changes, to and from outside included, THE shown workspace SHALL
  be updated without waiting for a tab event, also after Vivaldi rebuilds the tab bar.
- **FR-5.** While a gesture holds the workspace state (064/FR-4 and FR-5), a change of Vivaldi's state
  SHALL NOT move it.
- **FR-6.** The header, the folders, the live folders, the open-link rows, the Favorites, the pinned
  tiles and the unread dot SHALL use the one shown workspace and SHALL redraw when it changes.
- **FR-7.** Clear SHALL archive Today tabs of the shown workspace only; while the active tab is not one
  of them, it SHALL neither activate nor open a tab.
- **FR-8.** A tab VivArcDi opens for a Favorite or a saved link SHALL get the shown workspace, and the
  tab of a saved link or a Favorite SHALL be looked up there. A link tiled with the active tab stays in
  the workspace of that tab (Out of scope).
- **FR-9.** New Space SHALL refuse a name a workspace here already has, in its dialog, and create
  nothing.
- **FR-10.** Workspace sync SHALL NOT create a workspace whose name one here already has, including
  one created earlier in the same pass; it SHALL log it once and SHALL NOT offer to create it by
  hand. This revises 030/FR-7.
- **FR-11.** Workspace sync SHALL NOT rename a workspace to a name another one here has; it SHALL
  treat it as a rename that could not be made, and follow it once the name is free. This revises
  030/FR-10.

### Non-functional

- **NFR-1.** No polling: the state is followed with DOM observation coalesced to one read per frame at
  most, tabs are queried only when the read value changed, and every observer is removed by `stop()`.
- **NFR-2.** The state is found above the tab bar (`tabBar` in the selector catalog) by the name of the
  property, never by a component name. On a Vivaldi without it, FR-2 applies, Vivaldi is never blocked
  and the boot self-check reports one shape warning.
- **NFR-3.** No new module, option in `config.json`, stored data or runtime dependency.
- **NFR-4.** Works on macOS, Debian and Windows.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria). Test names and live scenario names are exact.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE Vivaldi shows a listed workspace and the active tab is outside it, THE shown workspace SHALL be Vivaldi's. | auto: `shows the workspace Vivaldi shows when the active tab is outside it` |
| AC-2 | IF Vivaldi's state holds an id it does not list, THEN the active tab SHALL decide. | auto: `follows the active tab when Vivaldi shows a workspace it does not list` |
| AC-3 | IF the state cannot be read, THEN the active tab SHALL decide. | auto: `follows the active tab when the shown workspace cannot be read` |
| AC-4 | WHILE Vivaldi's state holds no workspace and the active tab is in one, THE shown workspace SHALL be the area outside. | auto: `shows the area outside the workspaces when Vivaldi shows it` |
| AC-5 | WHEN the state changes with no tab event, also after the tab bar is rebuilt, THE listeners SHALL get the new workspace. | auto: `follows a change of the shown workspace with no tab event` |
| AC-6 | WHILE the state is held, THE shown workspace SHALL NOT follow Vivaldi's. | auto: `does not follow Vivaldi while the workspace is held` |
| AC-7 | THE pinned tiles SHALL be those of the shown workspace and SHALL change with it. | auto: `the pinned tiles follow the shown workspace` |
| AC-8 | THE Favorites SHALL take their state from, and open their tab in, the shown workspace. | auto: `a Favorite opens in the shown workspace` |
| AC-9 | THE unread dot SHALL count the tabs of the shown workspace. | auto: `the unread dot follows the shown workspace` |
| AC-10 | WHEN Clear runs while the active tab is outside the shown workspace, THE module SHALL archive no tab outside it. | auto: `clear archives only the tabs of the shown workspace` |
| AC-11 | THE tab of a saved link SHALL be looked up in the shown workspace. | auto: `a saved link finds its tab in the shown workspace` |
| AC-12 | WHEN a folder link is opened while the active tab is outside the shown workspace, THE new tab SHALL get the shown workspace. | auto: `a link opened from an emptied workspace gets that workspace` |
| AC-13 | WHEN the last tab of a workspace is closed from the menu of its tile, THE header SHALL keep the name on Vivaldi's button. | live: `closing the last tab of a workspace keeps the sidebar on that workspace` |
| AC-14 | WHEN a tab is then pinned, IT SHALL get a tile and SHALL NOT show in the strip. | live: `a tab pinned in an emptied workspace becomes a tile` |
| AC-15 | WHEN Clear runs in that state, THE tab outside any workspace SHALL stay open. | live: `Clear in an emptied workspace keeps the tabs outside it` |
| AC-16 | IF the name typed in New Space is taken, THEN THE dialog SHALL refuse it. | auto: `moves a saved tab to a new space` |
| AC-17 | IF the store lists a missing workspace whose name is taken here, THEN THE module SHALL NOT create it, SHALL log it once and SHALL show no message to create it. | auto: `does not create a workspace whose name is taken here` |
| AC-18 | WHEN the store lists two missing workspaces with one name, THE module SHALL create only one. | auto: `creates only one of two stored workspaces with the same name` |
| AC-19 | IF a rename from another computer gives a name another workspace has, THEN THE module SHALL NOT rename it, and SHALL once the name is free. | auto: `does not follow a rename to a name another workspace has` |
| AC-20 | IF the tab bar has React state but none holds the workspace, THEN THE boot self-check SHALL report it. | auto: `reports a Vivaldi without the shown workspace state` |

The existing scenario `space header shows each workspace name` (011/AC-13) and the test
`selects the Tabs area for a tab outside any workspace` (064/AC-2, now the case where the shown state
cannot be read) keep guarding the ordinary cases. No `manual` criterion: the state is read from the
interface and `chrome.tabs`, and the lab checks it.

## Out of scope

- Names typed in Vivaldi's own workspace menu and settings, the form opened by New space included:
  VivArcDi does not check them (Q-9). The sidebar reads the id, so equal names do not mislead it.
- Renaming or merging workspaces that already share a name; numbering a name that is taken.
- The page Vivaldi shows in the content area of an emptied workspace, a tab outside it.
- Opening, moving or activating a tab to repair the disagreement (Q-7).
- Auto-archive by age, reopening pinned tabs (007) and workspace sync (030): they go by the
  workspace of each tab, not by the shown one.
- Splitting with the active tab: it stays in the workspace of that tab.
- Vivaldi's own inspection workspace (064).

## Open questions

- [x] **Q-1. Should the sidebar follow the workspace Vivaldi shows?** Answered (Tore, 2026-12-24):
  yes. New tabs already land there, and 064 states that the selected workspace is what the user sees.
- [x] **Q-2. How is the shown workspace read?** `chrome.tabs` does not say it, and no preference or
  API for it is used or known here. Options: (a) the text of the workspace button
  (`workspaceButtonName`, already in the catalogs), matched against `vivaldi.workspaces.list`;
  (b) the workspace of the tabs in the strip, which fails in the measured case because the strip is
  empty; (c) a data of the window or of React's internals, not measured. Answered (Tore,
  2026-12-24): (a); the design starts with a lab probe of (c), and takes it only if it gives the id
  directly. The probe (see Measured) gives the id directly: the design takes (c).
- [x] **Q-3. What if the button names no listed workspace?** Answered (Tore, 2026-12-24): the active
  tab decides, as today, so that only the measured disagreement changes. The reverse case (Vivaldi
  showing the area outside workspaces while the active tab is in one) is not measured; if the probe
  finds it, the design says how to tell the `Workspaces` label from an unreadable button before FR-2
  changes. The probe found it; with (c) a state without a workspace and a missing state are different
  readings, so the first is now FR-3 and only the second follows the active tab.
- [x] **Q-4. Two workspaces with the same name?** Answered (Tore, 2026-12-24): a rule to pick one;
  matching the icon too would narrow it but not settle it. Where possible, VivArcDi also prevents the
  user from giving two workspaces the same name (FR-9 to FR-11). With (c) the id is read, so the
  picking rule is gone; the prevention stays.
- [x] **Q-5. Layouts without a readable button.** Not measured: button removed from the toolbar,
  top or bottom tab bar, compact sidebar and the compact waves (icon only), right side, private
  windows, `vivaldi.workspaces.button.show_name` off. Answered (Tore, 2026-12-24): fall back to the
  active tab (FR-2) without a warning, and have the design probe whether the name stays in the DOM
  in each. With (c) the id was read in every layout probed; the only warning left is that of NFR-2, for
  a Vivaldi without the property.
- [x] **Q-6. Which surfaces change?** Answered (Tore, 2026-12-24): all those of the Today table,
  Clear and the Favorites included; fixing only the header and tiles would leave two workspaces in
  one sidebar, against 064/FR-3.
- [x] **Q-7. Should VivArcDi open a blank tab in the emptied workspace instead?** Answered (Tore,
  2026-12-24): no. It adds a tab the user did not ask for and covers only the close routes VivArcDi
  can see.
- [x] **Q-8. Other ways of emptying a workspace** (Vivaldi's close button, Cmd/Ctrl+W, moving the
  last tab away) are not measured. Answered (Tore, 2026-12-24): do not measure each before approval;
  the fix reads what Vivaldi shows, whatever the route. The live scenarios use the measured route.
- [x] **Q-9. Should VivArcDi also check the name in Vivaldi's form that New space opens?** It would
  have to block or rewrite the save of a form that is Vivaldi's, and the same form opened from
  Vivaldi's menu would stay free. Answered (Tore, 2026-12-24): no; only the routes where VivArcDi
  writes the name. Accepted: sync skips a taken name rather than numbering it.

## References

- GitHub issue #677; issue #673, where the same state made a live check fail.
- [030 Workspace sync](../030-workspace-sync/spec.md): creation, renames and matching by name.
- [056 Saved tab menu](../056-saved-tab-menu/spec.md) and
  [097 Single column sidebar](../097-single-column-sidebar/spec.md): the routes to a new space.
- [064 Stable workspace view](../064-stable-workspace-view/spec.md): one shared workspace state.
- [010 Folders per workspace](../010-folders-per-workspace/spec.md) and
  [011 Space header](../011-space-header/spec.md): the list of workspaces and the `Tabs` name.
- [059 Pinned tabs and Favorites like Arc](../059-pinned-tabs-arc/spec.md): the pinned tiles.
- [069 Clear like Arc](../069-clear-like-arc/spec.md) and
  [071 Clear archives the active tab too](../071-clear-active-tab/spec.md).
- [116 Unread dot](../116-unread-dot/spec.md): its design takes the workspace from the active tab,
  to agree with the tiles; both change together here.
