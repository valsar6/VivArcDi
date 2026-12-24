# 117 The sidebar follows the workspace Vivaldi shows: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-24 |

It says **how**; the spec says **what**. File and line references are those of `b09d69f7` (`main`).

## Approach

**A reader in `src/core` takes the shown workspace id from Vivaldi's React state, and
`ActiveWorkspace` prefers it to the active tab.** Every surface then uses `ActiveWorkspace`, also those
that today read the active tab on their own (FR-6 to FR-8).

Rejected:

- **The text of the workspace button** (Q-2 a). It needs a match by name, cannot tell equal names apart
  and is missing when the button is removed. The id is read directly (spec, Measured).
- **The state of the workspace button's own component** (`activeWorkspaceId`). It goes away with the
  button, and its `alternate` copy was stale in the probe.
- **A preference or a storage event.** None names a workspace switch (spec, Measured).
- **The reader in `src/shared/spaces/ReactInternals.ts`.** `ActiveWorkspace` is in `core`, which cannot
  import `shared`.

## Components

| File | Change |
|---|---|
| `src/core/dom/ReactFiber.ts` | New: the fiber of an element |
| `src/core/workspaces/ShownWorkspace.ts` | New: reads and follows the shown id; shape probe |
| `src/core/workspaces/ActiveWorkspace.ts` | `attach`, the order of `#read`, two types |
| `src/core/boot/VivArcDi.ts` | Builds, attaches and registers the reader |
| `src/shared/spaces/ReactInternals.ts`, `ReactProbe.ts` | Use `ReactFiber`; class comment |
| `src/core/tabs/TabData.ts` | `visibleIn` |
| `src/modules/favorites/`, `unreaddot/`, `today/` | Take the shown workspace |
| `src/shared/linkmenu/LinkedTab.ts`, `links/LinkActivator.ts` | Take the shown workspace |
| `src/modules/folders/favoritelinks/LinkRemoval.ts` | Takes the shown workspace |
| `src/modules/workspacesync/SpaceSync.ts` | Taken names |

No new selector, module, option, stored data or dependency.

## The reader

```ts
// src/core/dom/ReactFiber.ts
export interface Fiber {
  return?: Fiber | null;
  memoizedProps?: Record<string, unknown> | null;
  memoizedState?: unknown;
  stateNode?: unknown;
}
export class ReactFiber {
  /** @returns The fiber React keeps on the element, or null. */
  public static of(element: Element): Fiber | null;
}

// src/core/workspaces/ShownWorkspace.ts
export class ShownWorkspace implements ShownSource, ShapeProbe {
  public readonly name = 'shown-workspace';
  public readonly expects =
    'a React state above the tab bar holding the shown workspace: without it the sidebar follows the active tab';
  constructor(
    document: Document,
    selectors: Pick<SelectorCatalog, 'get'>,
    options?: { watch?: (target: Node, onChange: () => void) => () => void; timing?: FrameTiming },
  );
  public read(): ShownReading;
  public holds(): boolean;
  public follow(onChange: () => void): () => void;
}
```

Rules of `read()`:

- Start at `document.querySelector(selectors.get('tabBar'))`, take `ReactFiber.of`, walk `return`.
- The first fiber whose `stateNode.state` is an object with an **own** property `workspaceId` answers.
  Read `stateNode.state`, never `memoizedState` or `alternate`: the instance is shared by both copies of
  a fiber and holds the committed state. DOM fibers have no `stateNode.state`.
- A finite number or a non-empty string is the id, as `String(value)`. `undefined` or `null` is `null`
  (outside). Anything else is `undefined`.
- No element, no fiber, no such property, a missing selector or a thrown error: `undefined`.

The probe measured the property from `tabBar`, three levels up. The walk has no level limit.

`holds()` returns false only when the tab bar element has a fiber and no fiber above it has the own
property. A missing element or fiber is the business of the selector check and of `react-fiber`, and the
fake documents of the loader tests stay silent.

`follow()` observes the `browser` element (else `body`) with `childList`, `subtree`, `characterData`
and `attributes`, coalesced by a `FrameTask`. Each frame calls `read()` and calls `onChange` only when
the reading differs from the last one seen (NFR-1). The default watcher returns a no-op when
`MutationObserver` is undefined. The returned function cancels the frame and disconnects.

## ActiveWorkspace

```ts
/** A workspace id; null outside the workspaces; undefined when it cannot be read. */
export type ShownReading = string | null | undefined;
export interface ShownSource {
  read(): ShownReading;
  follow(onChange: () => void): () => void;
}
export type ShownWorkspaceId = () => string | null;

/** Call before `start`. */
public attach(source: ShownSource): void;
```

Both types of the reader are declared here and imported by `ShownWorkspace`. `start()` adds
`source.follow(() => void this.refresh())` to `#unsubscribe`, so `stop()` removes it. `#read()`:

1. Query the active tab. An inspection page returns `undefined` (keep; 064/FR-1).
2. `shown = source?.read()`. `null`, or an id `listed` accepts, is the answer, with or without an
   active tab (FR-1, FR-3).
3. Otherwise today's rules: no active tab keeps, then `TabData.of(active)`, an unlisted id keeps and
   warns (FR-2).

`hold`, `release` and the generation check are unchanged (FR-5). A change consumed while held is not
replayed by `release`: the next change or tab event reads again, as 064 does today.

## Boot

In `VivArcDi.#run`, inside `if (this.#tabs.available)`, between `workspaces.start()` and
`activeWorkspace.start()`:

```ts
const shown = new ShownWorkspace(this.#document, selectors);
services.shape.add(shown);
this.#activeWorkspace.attach(shown);
```

**When a Vivaldi update removes the property**: `read()` answers `undefined`, the sidebar behaves as
today (FR-2), the boot logs `Vivaldi UI shape: a React state above the tab bar ...` once and counts it in
`shape warnings` of the self-check line. The lab catches it because the three live scenarios fail; the
boot check of the lab does not fail on a warning.

## The surfaces

Modules build the getter as `const shown = (): string | null => context.activeWorkspace.current;`.

| Unit | New signature | Rule |
|---|---|---|
| `PinnedFavorites.tilesOf` | `(windowTabs, maxTiles, workspace)` | No active tab lookup |
| `PinnedFavorites` | dependency `shown`; `refresh()` | |
| `LinkedTabs` | `(tabs, shown, logger?)` | See below |
| `BookmarkFavorites` | dependency `shown`; `refresh()` | Passes it to `LinkedTabs` |
| `GridDragging`, `TileLinkCommands.of` | pass `shown` | To their `LinkedTabs` |
| `UnreadTiles.of` | `(windowTabs, detection, workspace)` | Empty only when detection is off |
| `ArchiveSweeper` | dependency `shown` | See below |
| `LinkedTab` | `(tabs, shown)` | `TabData.visibleIn(tab, shown())` |
| `LinkActivator` | `(tabs, openLinks, logger, shown)` | New tab gets `shown()` |
| `LinkRemoval` | dependency `shown` | `#tabOf` uses `visibleIn` |

`TabData.visibleIn(tab, workspace: string | null): boolean` is true for a tab outside any workspace or in
`workspace`; `TabData.shares` uses it.

`LinkedTabs.snapshot()`: `workspace = shown()`; `LinkSnapshot.workspaceId` is
`TabData.rawWorkspace(workspace)`, or `undefined` outside. Its doc says "the shown workspace".

`FavoritesGrid.start` subscribes `context.activeWorkspace.onChange` once and calls `refresh()` on both
tile sources; `UnreadDot.start` subscribes it to its `request`. Both unsubscribe in `stop()`.

Call sites of `LinkedTab`: `SplitView.of`, `SavedTabActions.ts` (lines 86 and 103),
`LinkRelocationFactory.ts`. Of `LinkActivator`: `FolderSection.ts`, `FolderPreview.ts`. Of
`LinkRemoval`: `FolderDragDrop.ts`, which gets `shown` from `FolderEditing`.

`SplitView.#open` keeps `TabData.of(selected)`: the link is tiled with the selected tab (FR-8).

`ArchiveSweeper.#clearNow` (FR-7): `workspace = shown()`; `closing` and `staying` as today. Only when
`closing` contains the active tab is another tab shown or a blank one opened; otherwise `#archive` runs
with no `beforeClose`.

Unchanged: auto-archive by age, `ActivityStamps`, the reopen finders, `FavoriteDrop` (a dragged tab keeps
its workspace), and the surfaces already on `ActiveWorkspace`.

## Workspace names

FR-9 is already in `LinkRelocation` (`#refusal`); AC-16 is its existing test.

`SpaceSync.#create` first filters `plan.create`: the taken names are those of `names.entries` plus those
already kept in this pass. A dropped entry is logged once per name, is not created, not tracked as missing
and not announced. It stays out of the base, so a later pass creates it once the name is free.

`SpaceSync.#renameHere`: when an entry of `names.entries` already has `to`, the renamer is not called and
the store folder is not moved. `#agreed` keeps the name here in the base, so the next pass tries again.

Log lines (logger of the module, once per name per window):

- `the workspace "<name>" of another computer is not created: another workspace has that name`
- `the workspace "<from>" was renamed "<to>" on another computer but another workspace here has that name: it keeps its name`

## Acceptance criteria to tests

| AC | Test file | Name |
|---|---|---|
| AC-1 | `tests/core/workspaces/ActiveWorkspace.test.ts` | `shows the workspace Vivaldi shows when the active tab is outside it` |
| AC-2 | same | `follows the active tab when Vivaldi shows a workspace it does not list` |
| AC-3 | same | `follows the active tab when the shown workspace cannot be read` |
| AC-4 | same | `shows the area outside the workspaces when Vivaldi shows it` |
| AC-5 | same | `follows a change of the shown workspace with no tab event` |
| AC-6 | same | `does not follow Vivaldi while the workspace is held` |
| AC-7 | `tests/modules/favorites/PinnedFavorites.test.ts` | `the pinned tiles follow the shown workspace` |
| AC-8 | `tests/modules/favorites/BookmarkFavorites.test.ts` | `a Favorite opens in the shown workspace` |
| AC-9 | `tests/modules/unreaddot/UnreadDot.test.ts` | `the unread dot follows the shown workspace` |
| AC-10 | `tests/modules/today/ArchiveSweeper.test.ts` | `clear archives only the tabs of the shown workspace` |
| AC-11 | `tests/shared/linkmenu/LinkedTab.test.ts` | `a saved link finds its tab in the shown workspace` |
| AC-12 | `tests/shared/links/LinkActivator.test.ts` | `a link opened from an emptied workspace gets that workspace` |
| AC-13 | `tests/live/scenarios/` | `closing the last tab of a workspace keeps the sidebar on that workspace` |
| AC-14 | same | `a tab pinned in an emptied workspace becomes a tile` |
| AC-15 | same | `Clear in an emptied workspace keeps the tabs outside it` |
| AC-16 | `tests/modules/folders/editing/LinkRelocation.test.ts` (exists) | `moves a saved tab to a new space` |
| AC-17 | `tests/modules/workspacesync/WorkspaceSync.test.ts` | `does not create a workspace whose name is taken here` |
| AC-18 | same | `creates only one of two stored workspaces with the same name` |
| AC-19 | same | `does not follow a rename to a name another workspace has` |
| AC-20 | `tests/core/workspaces/ShownWorkspace.test.ts` | `reports a Vivaldi without the shown workspace state` |

`ShownWorkspace.test.ts` also covers, with fake fibers: number, `undefined`, missing property, stale
`alternate`, and a frame with no change calling nothing. AC-5 uses a `ShownWorkspace` with an injected
watcher, its element replaced between two frames.

## Live scenarios

Shared set-up in `tests/live/scenarios/emptiedWorkspace.ts`: select `Lab Two`, leave it one tab, pin it,
close it with **Close tab** on its tile, wait until the active tab has no `workspaceId`, then wait 1 s.
If that state is not reached the scenario fails saying so. It restores the workspace and closes what it
opened. The header already reads `Lab Two` before the close, so it is checked after the wait, never with
a `waitFor` that passes at once.

- AC-13: the header reads `Lab Two`.
- AC-14: a tab created in the background and pinned gets a pinned tile and its wrapper in the strip has
  no height.
- AC-15: with one background Today tab in `Lab Two`, a click on `[data-vivarcdi-clear]` closes it; the
  start page stays open and active and no tab is added. A background file tab, which Clear could
  archive, opened outside every workspace before the state is reached, stays open too.

## Risks

- The property is an internal of Vivaldi's interface; see Boot for the fallback.
- A profile with no workspaces was not probed. If the property is not an own property there, the boot
  logs a false shape warning; behavior is that of today.
- `undefined` outside is inferred (spec, Measured). If it were an absent property instead, outside would
  follow the active tab (FR-2) and the boot would warn there. T1 has a test for each reading; T6 looks at
  the lab console for the warning.
- 8.1 and 8.2 were not probed: at worst FR-2.
