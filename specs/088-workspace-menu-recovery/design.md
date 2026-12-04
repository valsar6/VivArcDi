# 088 Workspace menu recovery: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |

## Approach

Three changes in `src/modules/workspacesync/` and the menu drivers it shares, and no change to the
store format, the keys, the sync ids or the merge rules of [030](../030-workspace-sync/spec.md) and
[043](../043-sync-robustness/spec.md).

1. **Every menu command leaves no workspace popup open** (FR-1, FR-2). `WorkspaceMenu.close` stops
   being a blind Escape: it looks at `.WorkspacePopup`, presses Escape only while it is open, waits,
   presses the workspace button again when Escape left it open, waits again, and warns once per
   session when both gestures fail. `MenuCommand` awaits that close in its `finally`.
2. **A failed step is no longer fatal** (FR-3 to FR-5). `MenuCommand` loses its `#failed` latch. The
   creation list in `SpaceSync` keeps a small `RetrySchedule` that asks for another pass after 5 s,
   15 s and 60 s, resets on a successful creation, and announces the remaining names once when the
   three retries are spent. A deferred step keeps today's 5 s retry.
3. **The workspace list is reordered with moves** (FR-6, FR-7). `SpaceList.write` moves the entries
   that stay to their new positions with the existing `BookmarkWriter.move`, creates only the
   missing ones, and removes only the ones gone from the list. Ids and sync ids survive.

The 2026-12-04 measurement on Vivaldi 8.3.4191.35 fixes the close: a synthetic Escape on `body`,
`document` or `window` never closes `.WorkspacePopup`, with or without the editor open; a second
synthetic press on `button[data-name="WorkspaceButton"]` closes it in about 30 ms; a successful save
closes it by itself. The button is drawn about 115 ms after the window target appears and the popup
opens about 55 ms after the click, both inside the existing 1 s waits of `WorkspaceMenu.open` and
`startCreate`, so those waits do not change.

```text
attempt(job) ── job throws ──▶ warnings.failed(what, error)   (once per session)
     │                                   │
     │                                   ▼
     │                           return 'failed'
     ▼
finally: await menu.close()
     ├─ no .WorkspacePopup ───────────────▶ nothing (no Escape)
     ├─ press Escape, wait 1 s ───────────▶ gone? done
     ├─ press workspaceMenuButton, wait 1 s ▶ gone? done
     └─ still open ───────────────────────▶ warnings.stuck()  (once per session)
```

### The close sequence

`WorkspaceMenu.close(): Promise<void>` replaces the synchronous Escape. `MenuTools` gains
`warnings: Pick<MenuWarnings, 'stuck'>`.

1. `popup = document.querySelector(selectors.get('workspacePopup'))`. When it is `null`, return:
   no Escape, no press (FR-1, AC-3). A successful save already closed the popup, so this is the
   normal path after a save.
2. `gestures.press(document.body, 'Escape')`, then `poll.until(() => popup gone, CLOSE_WAIT_MS)`.
3. When the popup is still there: `button = document.querySelector(selectors.get('workspaceMenuButton'))`;
   when it is not `null`, `gestures.click(button)` and `poll.until(() => popup gone, CLOSE_WAIT_MS)`.
   A missing button is skipped, not an error.
4. When the popup is still there: `warnings.stuck()` and return. The command keeps working (FR-2).

`CLOSE_WAIT_MS = 1000` for both waits, the same value the live check already uses
(`scripts/live/checks/SelectorStates.ts:21,31-39`). The Escape wait is generous on purpose: on a
future Vivaldi whose Escape does close, a short wait that missed it would press the button and reopen
the popup. On 8.3 the Escape never closes, so the wait runs its full second and the press closes in
about 30 ms. No third gesture is added: the measurement shows the two are the working pair.

`MenuCommand.attempt` keeps `#busy`, drops `#failed`, and always `await this.parts.menu.close()` in a
`finally`, so a failed, deferred or successful step ends with the same verified close.

### A failed step is not fatal

State lives in `SpaceSync`, one instance per module for the session (FR-3 to FR-5):

- `#schedule = new RetrySchedule()`, and `#missing: string[]` with the names of the last creation
  attempt.
- `run` compares the names of `plan.create` with `#missing`, in any order; when they differ (a new
  workspace in the store, a workspace created or renamed here, a later start), it calls
  `#schedule.reset()` and remembers the new names. A pinned-tab change does not touch the list, so it
  does not restart the attempts; only a change to the list that is missing can.
- `#create`:
  - `#schedule.spent` → return without driving the menu: the four attempts already happened and the
    names were announced.
  - `creator.create(name)` returns `'done'` → `#schedule.reset()`, link the created workspace's id
    to its sync id, continue.
  - `'deferred'` → `retry(QUIET_RETRY_MS)` and return, as today (FR-4).
  - `'failed'` → `delay = #schedule.next()`; when it is a number, `retry(delay)` and return; when it
    is `null`, `missing.announce(remaining names)` and return. The remaining names stay in the plan
    for the next pass.

`RetrySchedule` (new) holds `FAILED_DELAYS_MS = [5_000, 15_000, 60_000]` and
`QUIET_RETRY_MS = 5_000`. `next()` returns the next delay, or `null` once the three are used and
marks the schedule spent; `reset()` returns to the first. The first failure asks for a pass after
5 s, the next after 15 s, the third after 60 s, and the fourth failure gets `null`, so it announces
and stops: four attempts in all, then named once (030/AC-20). `spent` is checked before the loop, so
it is false on the fourth attempt and true only from the fifth pass on. A success resets the
schedule, so the next failure starts again at 5 s (FR-4). A pass that an unrelated change requests
before the delay is another attempt and advances the schedule; the four-failure cap still holds.

`SpaceSyncParts.retry` becomes `(delayMs: number) => void`. `WorkspaceSync` wires it to
`#retry.request(delayMs)`, and `Debounce.request` takes an optional delay that defaults to its
constructor delay, so the quiet retry of 5 s is unchanged. `QUIET_RETRY_MS` moves from
`WorkspaceSync.ts` to `RetrySchedule.ts` so `SpaceSync` can use it without importing the module class.

A later successful pass creates the workspace, links it and applies its pinned tabs in the same
`SyncPass`, exactly as today: `SyncPass.#sync` reads `names.names` after `SpaceSync.run`, so a
workspace created in that pass is in the list before the pinned merge (AC-8).

The renaming path is not counted in this schedule. A failed rename already leaves the base with the
old name, so the next pass recomputes the rename from the store (030 revision step 3) and warns once
(`#warnedRename`); it does not need the create backoff. The failed-step warning of `MenuCommand`
covers both commands.

### The order write moves

`SpaceList.write` keeps `ensurePath` and `#dropUnwanted` (entries gone from the list are removed, as
today), then, instead of removing every kept entry when the order differs:

1. **Move the entries that stay** to their final index, from left to right. For a kept node whose
   current index is `current` and whose final index is `wanted`: skip when equal; otherwise
   `writer.move(node.id, { parentId, index: current < wanted ? wanted + 1 : wanted })`. The extra one
   when moving right is the `BookmarkDestination` convention, "a position counted before the bookmark
   leaves its place" (`BookmarkWriter.ts:22`); the `FavoriteReorder` test states it verbatim.
2. **Create only the missing entries**, at their final index, as today.
3. **Refresh** the title and description of every entry, as today.

Worked example: the list wants `[A, NEW, B]` and the store holds `[B, A]`. Move A to 0 (left, index
0), move B to 2 (right, index 3, lands at the end), then create `NEW` at 1: `[A, NEW, B]`, A's and
B's ids untouched. Chrome clamps an index past the end, which is why the right move may land short
before the missing entry is created; the create at its index then lands before it.

`SpaceList` takes its writer as `StoreWriter & Pick<BookmarkWriter, 'move'>`, so `SyncStore.ts` does
not change: the only write that changes is `SpaceList.write` (Q-4). `SyncStore.writePinned` keeps its
remove-and-recreate reorder; the pinned entries stay out of scope (Q-4, 043).

### Rejected alternatives

- **Always press Escape, then the button** (what the live check does): presses Escape at the user's
  other popups and cannot say whether a popup stayed open; FR-1 requires the check.
- **A long fixed wait after Escape** (no button press): the measurement shows Escape never closes,
  so every command would fail after the wait.
- **Keep the `#failed` latch and only close the popup**: leaves the feature dead for the session,
  the issue's main complaint (FR-3).
- **Retry on a fixed interval** rather than a growing one: a menu that keeps failing would be driven
  forever; the cap names the workspace and stops (FR-3, AC-7).
- **Retry while the user types**: breaks the quiet-moment rule (FR-9). The retry goes through the same
  `Debounce` and `QuietMoment` as a deferred pass.
- **Remove and recreate only the moved entries**: changes their ids and sync ids, the issue's second
  complaint (FR-6, FR-7).
- **A new `BookmarkWriter.reorder` primitive**: `move` already exists and moves within a folder
  (Q-4, NFR-2).

## Components

| Class or file | Change | Pattern |
|---|---|---|
| `src/shared/spaces/MenuWarnings.ts` (new) | `constructor(logger: Logger)`, `failed(what: string, error: unknown): void`, `stuck(): void`. One private flag each, so each line is written once per session. Used by the two modules that build `MenuParts` | Once guard |
| `src/shared/spaces/MenuCommand.ts` | `MenuParts.logger` becomes `warnings: MenuWarnings`. `#failed` is removed; `#busy` stays. `attempt` warns through `warnings.failed` and `await`s `menu.close()` in `finally`. JSDoc of `attempt` and `WorkspaceCreator.create` updated: no latch | Command |
| `src/shared/spaces/WorkspaceMenu.ts` | `MenuTools.warnings: Pick<MenuWarnings, 'stuck'>`; `close(): Promise<void>` with the four steps above; `CLOSE_WAIT_MS = 1000` | Guard clause |
| `src/modules/workspacesync/RetrySchedule.ts` (new) | `QUIET_RETRY_MS = 5_000`, `FAILED_DELAYS_MS = [5_000, 15_000, 60_000]`, `class RetrySchedule { next(): number \| null; reset(): void; get spent(): boolean }` | State / policy |
| `src/modules/workspacesync/SpaceSync.ts` | `retry: (delayMs: number) => void`; `#schedule`, `#missing`; `run` resets on a changed missing list; `#create` as above; `#warnedRename` unchanged | State / policy |
| `src/modules/workspacesync/SpaceList.ts` | `write` moves instead of remove-and-recreate; the writer type gains `move` | Repository |
| `src/modules/workspacesync/Debounce.ts` | `request(delayMs = this.#delayMs)` | Timer |
| `src/modules/workspacesync/WorkspaceSync.ts` | `#menuParts` builds one `MenuWarnings` for the menu and the parts; `retry: (delayMs) => this.#retry?.request(delayMs)`; import `QUIET_RETRY_MS` from `RetrySchedule` | Composition root |
| `src/modules/folders/editing/LinkRelocationFactory.ts` | builds one `MenuWarnings` for the menu and the parts (056 keeps its own toast) | Composition root |

Signatures:

```ts
// src/shared/spaces/MenuWarnings.ts
export class MenuWarnings {
  constructor(logger: Logger);
  public failed(what: string, error: unknown): void;
  public stuck(): void;
}

// src/shared/spaces/WorkspaceMenu.ts
export interface MenuTools {
  gestures: Pick<ElementGestures, 'click' | 'write' | 'press'>;
  poll: Pick<Poll, 'until'>;
  editor: EditorOpener;
  warnings: Pick<MenuWarnings, 'stuck'>;
}
public close(): Promise<void>;

// src/modules/workspacesync/RetrySchedule.ts
export const QUIET_RETRY_MS = 5_000;
export const FAILED_DELAYS_MS: readonly number[];
export class RetrySchedule {
  public next(): number | null;
  public reset(): void;
  public get spent(): boolean;
}

// src/modules/workspacesync/SpaceSync.ts
export interface SpaceSyncParts {
  // ...
  retry: (delayMs: number) => void;
}

// src/modules/workspacesync/Debounce.ts
public request(delayMs?: number): void;
```

Call sites: `WorkspaceSync.#menuParts` (one `MenuWarnings`, passed to `WorkspaceMenu` and to
`MenuParts`), `LinkRelocationFactory.create` (the same), `WorkspaceSync.start` (`#retry` and the
`retry` callback), `SpaceSync.run` (the reset and `#create`), `MissingSpaces.announce` (moved from
the first failure to the spent schedule). `SpaceList.write` is still called from `SpaceSync.run` with
the same `plan.list`.

## Texts and log formats

All through the module's `Logger`; each once per session.

| When | Text |
|---|---|
| A menu step fails (FR-3) | `<what> through Vivaldi's workspace menu failed: it will be tried again later` |
| The popup stays open after both gestures (FR-2) | `the workspace menu stayed open after Escape and the workspace button: close it by hand` |

`<what>` is the string the command already passes: `creating "Work"` or `renaming "Work"`. The old
text ends `it is not tried again until the next start`; that clause is what FR-3 replaces.

The user-facing announcement is unchanged: `MissingSpaces.announce` still shows the toast of 030 and
[041](../041-write-outcome/spec.md), once per name (`Spaces from your other computers: Work. Create
them with the same name to get their pinned tabs.`). It now fires when the three retries are spent,
not on the first failed step (030/AC-20, AC-7).

## Vivaldi interface

No selector is added or narrowed (NFR-3). The command keeps `workspaceMenuButton`,
`workspacePopup`, `workspaceCreate`, `workspaceTitle`, `workspaceSave`, `workspaceForm` and
`workspaceRow` of `src/selectors/8.1.json`, which the 2026-12-04 measurement found working on
8.3.4191.35. A future Vivaldi whose menu changes makes `open` or `create` throw; `attempt` closes and
verifies, warns once, and the schedule retries: that is the guard of
[070](../070-vivaldi-coupling-guards/spec.md), in the spirit of its failure path. The popup close uses
the same two selectors the live harness already drives (`SelectorStates.ts:23-39`).

## Live scenario for AC-1

File `tests/live/scenarios/a-workspace-listed-elsewhere-appears-with-no-popup-left-open.live.ts`,
`name: 'a workspace listed elsewhere appears with no popup left open'`, `spec: '088'`.

**The button visible.** [056](../056-saved-tab-menu/design.md) F-3 found no
`button[data-name="WorkspaceButton"]` in the lab window, while the 2026-12-04 measurement on a
vanilla profile found it. The scenario does not depend on why the profile differs: it reads the two
toolbar lists with `Toolbars` (`tests/live/scenarios/toolbar.ts`), prepends `WorkspaceButton` to
`vivaldi.toolbars.tabbar_before` when it is missing (the default `SelectorStates.ts` records as
`VIVALDI_LISTS.before`), writes both, and waits for `selectors.get('workspaceMenuButton')`. The
115 ms draw is inside that wait. The original lists are written back in `finally`. Applying the compact
Breaking wave was rejected: it changes the layout the scenario measures in, and the list write is the
same lever the selector states already use.

**The seeded store.** `seedSpace(driver, name, syncId)`: find or create `VivArcDi Sync`, then
`Spaces`, then one link with title `Lab Three`, address `https://vivarcdi.invalid/space/live-088` and
description `{"icon":null,"iconId":null}`, using `chrome.bookmarks` as `tile.ts` and `savedTab.ts` do.
The lab profile already has `Lab One` and `Lab Two`, so the folder normally exists and the helper
adds only the link. No `Pinned` folder is seeded: AC-1 is about creation, the popup and
responsiveness; the pinned application is AC-8's test.

**The run.**
1. Wait for `document.hasFocus()` (bounded). If it stays false the sync defers forever; throw
   `the lab window has no focus: the workspace sync waits for a quiet moment` (a lab cause, not a
   product defect).
2. Ensure the toolbar button (above) and wait for it.
3. `seedSpace(driver, 'Lab Three', 'live-088')`. The bookmark writes fire `bookmarks.onChange`, so
   the module runs a pass.
4. Wait, up to 25 s, until `vivaldi.prefs.get('vivaldi.workspaces.list')` lists `Lab Three`. The
   generous bound covers the 500 ms debounce and a deferred 5 s retry; it fails with the names the
   list does have.
5. Wait until `.WorkspacePopup` is absent, then assert it with `driver.exists`.
6. Drive the window after the creation: click `workspaceMenuButton`, wait for `.WorkspacePopup`,
   close it with Escape and the second press as `closeWorkspacePopup` does, and assert it is gone;
   then `chrome.tabs.create({ url: 'about:blank' })`, wait for the row of that tab
   (`selector('tabWrapper')` with `[data-id="tab-<id>"]`, as
   `a-dropped-tab-shows-once-in-the-favorites.live.ts` does), then close it. This reads
   "responsive" from the DOM instead of assuming it.

**Cleanup.** The toolbar lists are restored in `finally`. The seeded `Lab Three` and the workspace the
module created stay in the throwaway profile: no API deletes a workspace (030/Q-6), the profile is
deleted at the end of the run, and `Lab Three` has no pinned tab, so no later scenario depends on it.

## Configuration

None. The option `folder` of 030 and the storage keys stay as they are; no new option, key or store item
(NFR-2). The module keeps `privateWindows = 'never'` from `Module`, so it never drives the menu in a
private window (the risk table repeats it).

## Tests

Every `auto:` check has a test with the name verbatim. The live and manual rows are the scenario above
and the checklist of the last task.

| AC | Test | File |
|---|---|---|
| AC-1 | live: `a workspace listed elsewhere appears with no popup left open` | `tests/live/scenarios/a-workspace-listed-elsewhere-appears-with-no-popup-left-open.live.ts` |
| AC-2 | `closes the popup and tries again after a failed step` | `tests/shared/spaces/WorkspaceMenu.test.ts` |
| AC-3 | `checks the popup before pressing Escape` | `tests/shared/spaces/WorkspaceMenu.test.ts` |
| AC-4 | `closes the popup with the workspace button when Escape does not` | `tests/shared/spaces/WorkspaceMenu.test.ts` |
| AC-5 | `warns once when the popup stays open` | `tests/shared/spaces/WorkspaceMenu.test.ts` |
| AC-6 | `tries a failed step again after a backoff` | `tests/modules/workspacesync/WorkspaceSync.test.ts` |
| AC-7 | `names a workspace once the attempts are exhausted` | `tests/modules/workspacesync/WorkspaceSync.test.ts` |
| AC-8 | `creates the workspace when the menu works again` | `tests/modules/workspacesync/WorkspaceSync.test.ts` |
| AC-9 | `reorders the workspace list without new ids` | `tests/modules/workspacesync/SpaceList.test.ts` |
| AC-10 | `keeps the list ids after creating a workspace` | `tests/modules/workspacesync/SpaceList.test.ts` |
| AC-11 | manual: the Italian checklist of the last task | `specs/088-workspace-menu-recovery/tasks.md` |

What each test proves:

- **AC-2.** A failed save: the command returns `failed`, the popup is closed, one warning; with the
  save accepted, a second `create` drives the menu again and returns `done` (no latch).
- **AC-3.** `menu.close()` on a closed popup sends no Escape and presses no button; opened, the first
  gesture is one Escape on `document.body`.
- **AC-4.** With Escape unable to close, `menu.close()` presses the workspace button, the popup is
  gone and no warning is logged.
- **AC-5.** With neither gesture able to close, two `close()` calls leave the popup open and log one
  warning.
- **AC-6.** A failing creator over three passes records the delays `5000`, `15000`, `60000` and never
  latches.
- **AC-7.** A fourth failing pass announces the name once; a fifth does not drive the menu or
  announce again; the announced key holds the name.
- **AC-8.** After a failed pass, a creator that works creates the workspace in the same pass, links
  its id to the sync id and opens its stored pinned tab.
- **AC-9.** The store order is made to differ from the base: the list is reordered with a `move`, no
  node is created or removed, and every node id is the same.
- **AC-10.** A workspace is created here at a store position that differs from Vivaldi's append
  position; the next pass reorders with a move and keeps the ids of the other entries.

The menu fake (`tests/shared/spaces/popup.ts`) gains `escapeCloses` (default `true`, so every other
test keeps its behaviour) and `stuck` (neither Escape nor the button closes), and the workspace button
toggles the popup instead of only opening it, which models the measured second press. `setup` passes
one `MenuWarnings` to `MenuTools` and to `MenuParts`.

## Changes to existing tests

- **`stops after a failed step, closes the menu and does not try again`**
  (`tests/shared/spaces/WorkspaceMenu.test.ts:75-87`) becomes **AC-2**, `closes the popup and tries
  again after a failed step`: it asserts the popup is closed, one warning, and a second call drives
  the menu again instead of returning `failed`.
- **`names a workspace it cannot create`** (030/AC-20, `WorkspaceSync.test.ts:300-310`) becomes
  **AC-7**, `names a workspace once the attempts are exhausted`: four failing passes, the name once,
  the announced key, the base without it.
- `tests/modules/workspacesync/fakes.ts`: the `retry` fake takes a delay and pushes it, so AC-6 can
  read `[5000, 15000, 60000]`. The deferred test `asks for another pass when it is not a quiet
  moment` keeps its name and `retries.length === 1`.
- `tests/shared/spaces/popup.ts`: the two fake flags and the toggle above.

**Note (the third changed test).** `creates a workspace missing here`
(`tests/shared/spaces/WorkspaceMenu.test.ts:35-50`) asserts that a `keydown` Escape reaches
`document.body` after a successful save. The fake, like the measured Vivaldi, closes the popup on
save, and FR-1 forbids the Escape when no popup is open, so the new close sends none. The test keeps
its name and its other checks; its Escape assertion becomes "no Escape, the save closed the popup".
It is the third entry of the spec's "Changes to existing tests", forced by FR-1: keeping the Escape
would break FR-1 and AC-3.

## The amendment of 030

As [043](../043-sync-robustness/spec.md) did (Q-5): 030 keeps `Implemented`; its `Amended by` row lists
043 and 088; its References gain the link; its design's revision step 4 adds a pointer to FR-1 to FR-5
and marks its last sentence superseded. Nothing else in 030 changes: FR-7 (revised), FR-9, AC-16 and
AC-20 keep their meaning; AC-20's announcement is now timed by FR-5 here.

## Risks

| Risk | Mitigation |
|---|---|
| The compact tab bar (074, 076) puts the workspace button in `tabbar_after` or hides it | `workspaceMenuButton` is a toolbar-agnostic selector; `open` fails safely when the button is hidden, no popup opens, and the schedule retries. The live scenario writes the default list |
| The sidebar on the right moves the popup and the button | The module uses selectors and element centres, never coordinates; `ElementGestures.click` reads the element's box at the click |
| A collapsed tab bar hides the workspace button | Same as the compact bar: the step fails safely, no popup is left, the schedule retries |
| A private window drives the menu or reads the store | `WorkspaceSync` keeps `privateWindows = 'never'` from `Module`; the module does not start there |
| [030](../030-workspace-sync/spec.md) creation, linking and pinned application change | They do not: only the retry timing and the announcement moment change (FR-5); AC-16 and AC-8 keep their tests |
| [043](../043-sync-robustness/spec.md) reserved names and missing stores regress | Untouched. The order write keeps `#dropUnwanted` and `ensurePath`; `SyncStore.writePinned` still reorders by remove-and-create, out of scope |
| [070](../070-vivaldi-coupling-guards/spec.md) wants a new selector for a new Vivaldi | NFR-3: none until a probe measures it; the failure path is the guard. No new catalog entry |
| [041](../041-write-outcome/spec.md) notices change | None: the announcement keeps its toast, once per name; the failed warning is console-only (NFR-4) |
| 056 (`folders`) loses its latch too, though its creation is user-driven | Intended: the same base class, a safe failure and no retry loop. 056 still shows its own error toast and has no backoff |
| A deferred rename is still reported as a failure (`WorkspaceRenamer.rename` returns a boolean) | Pre-existing and out of this spec: it warns once and the next pass recomputes the rename. A future spec can return `MenuResult` from the renamer |
