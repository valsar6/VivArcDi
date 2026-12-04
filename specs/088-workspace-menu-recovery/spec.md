# 088 Workspace menu recovery

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | 2026-12-04 |
| Implemented | 2026-12-04 |
| Amends | [030 Workspace sync](../030-workspace-sync/spec.md) |
| Source | GitHub issue [#352](https://github.com/valsar6/VivArcDi/issues/352) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

On Debian 13 with Vivaldi 8.3.4191.35 and VivArcDi 0.78.2 (apt), a Vivaldi Sync retry storm delivered
two workspaces created on the other computer. The module of [030](../030-workspace-sync/spec.md) opened
Vivaldi's workspace menu to create them. A menu step did not finish, Vivaldi's own workspace popup
stayed open over the sidebar, and the module disabled that command for the rest of the session
(`#failed`, `MenuCommand.ts:27,41-43,52-53`). The workspaces arrived only after a restart, 3 s later.
The issue's screenshot shows the popup still open.

This amendment makes the menu automation recover. Every menu command leaves no workspace popup open:
it checks that `.WorkspacePopup` is gone, and presses the workspace button again when Escape alone
does not close it. A failed step no longer disables the command for the session: the module leaves the
popup closed, warns once, and asks for another pass at a later quiet moment with a capped backoff. A
missing workspace is named once when those attempts are exhausted (030/AC-20), and created without a
restart when a later attempt succeeds.

The amendment also replaces the destructive reorder of `VivArcDi Sync/Spaces`: when only the order
differs, the module moves the existing bookmarks instead of removing and recreating them, so their ids
and their identity in Vivaldi Sync survive.

What this amendment does not do: it does not explain or claim to fix the Vivaldi hang itself. The code
contains no synchronous loop that would freeze the interface; the latch and the open popup explain "no
workspace and an open popup", not an unresponsive window. The issue has no logs of the hang. That
stays an open question.

## User stories

- **US-1.** As a user with Vivaldi on two computers, I want a workspace created on the other computer
  to appear here without a restart and without a popup staying open over my window.
- **US-2.** As a user, I want a transient failure (a slow interface, a network retry) not to disable
  workspace sync until the next start.
- **US-3.** As a user, I want the bookmarks of the workspace list to keep their identity when only
  their order changes, so sync does not churn on every creation.
- **US-4.** As the maintainer, I want a selector that no longer matches on a new Vivaldi to fail one
  step safely, with no popup left open and a retry, instead of silently freezing the feature.

## Expected behavior

### Today

The module creates and renames workspaces by driving Vivaldi's own menu. The relevant code is small
and shared by both commands.

| Case | What happens | Where |
|---|---|---|
| A workspace is missing here | The module creates the missing workspaces one at a time, then links and applies them | `SpaceSync.ts:104-121`, `WorkspaceCreator.ts:20-29` |
| A menu step fails | `MenuCommand.attempt` sets a permanent `#failed` flag; every later attempt of that command returns `failed` until Vivaldi restarts, with one warning that says so. The list stops and its names are announced once. | `MenuCommand.ts:27,41-43,52-53`, `SpaceSync.ts:117-119`, `MissingSpaces.ts:35-42` |
| Not a quiet moment | The command returns `deferred`; another pass is asked for after 5 s | `SpaceSync.ts:113-115`, `WorkspaceSync.ts:39,81,130` |
| Closing the popup | Escape on `document.body` in the `finally`; nothing checks that the popup disappeared, and there is no fallback | `WorkspaceMenu.ts:91-93`, `ElementGestures.ts:66-68`, `MenuCommand.ts:55-57` |
| Reordering the list | When the order differs, every kept entry is removed and created again. After a creation Vivaldi appends the workspace at the end while the base keeps the store's order, so the next pass finds the order changed and rewrites every entry once (the issue's id change 19195-19196, 4500-4501 to 19203-19206). | `SpaceList.ts:42-58`, `#sameOrder` `:85-89`, `PinnedMerge.ts:26-28`, `SpaceSync.ts:64,70` |
| Selectors on 8.3 | The catalog is 8.1 only; 8.3 uses it as a stand-in and the boot report says so. `workspaceCreate` is the wide `.WorkspacePopup .actions button[aria-label]`. | `src/selectors/index.json:2`, `SelectorCatalog.ts:48-53`, `BootReport.ts:83-88`, `src/selectors/8.1.json:26` |

The live harness already has the popup close this module lacks: Escape, wait 1 s, then press the
workspace button and wait for the popup to be gone (`scripts/live/checks/SelectorStates.ts:31-39`).

Measured on 2026-12-04 on Vivaldi 8.3.4191.35 (Debian 13 container, Xvfb, a profile with two
workspaces and no VivArcDi): a synthetic Escape on `document.body`, `document` or `window` never
closed `.WorkspacePopup`, with or without the inline editor open; a second synthetic press on the
workspace button closed it in about 30 ms; a successful save closed the popup by itself. The 8.1
selectors of the menu (`workspaceMenuButton`, `workspacePopup`, `workspaceCreate`, `workspaceTitle`,
`workspaceSave`) all matched on that build, the editor appeared in about 30 ms and the created
workspace was listed at once. Q-1 and Q-2 record the detail.

The design of [030](../030-workspace-sync/design.md), revision step 4, states the current rule: "On
any failed step the popup is closed, the remaining names are shown with the approved message
(AC-20), and creation is not retried until the next start." The first half holds only if Escape
closes the popup; the second half is what this spec replaces.

### After

**Closing the popup.** Every menu command, successful or failed, ends with the workspace popup absent:

- If no workspace popup is in the document, the command does nothing; it does not press Escape at
  the user's other popups.
- Else it presses Escape, waits a short fixed time for the popup to go, and presses the workspace
  button again when it does not.
- If the popup is still there after both gestures, it logs one warning per session and returns. The
  measurement of Q-1 shows these are the two gestures that work on 8.3.4191.35: Escape never closes
  the popup, and the second press does. No third gesture is needed.

The normal end of a command has the popup gone; the only case where it can stay is the one FR-2
reports. The interface is driven only at a quiet moment and one workspace at a time, as today, so the
repair cannot steal the user's typing or run in a busy loop.

**A failed step is not fatal.** `#failed` no longer disables a command for the session. On failure
the module:

- leaves no popup open, as above;
- logs one warning per session that names the step, with the retry promise instead of "not tried
  again until the next start";
- asks for another pass at the next quiet moment after a backoff that starts small and grows to a
  cap (Q-3);
- keeps the remaining workspaces of the list for that next pass.

A successful step resets the backoff. A deferred step (not a quiet moment) keeps today's 5 s retry.
When the attempts are exhausted, the module stops retrying that list until a new change, a workspace
event or the next start, and announces the missing names once (030/AC-20). A later attempt that
succeeds creates the workspace, links it and applies its pinned tabs, with no restart.

**The order write is non-destructive.** `SpaceList.write` no longer removes and recreates entries when
only the order differs:

- Entries that stay are moved into their new positions with `BookmarkWriter.move`, keeping their id
  and their sync id (the sync id is in the bookmark address, unchanged).
- Only entries added or removed are created or removed.
- A workspace created here does not make the next pass rewrite the other entries: the list is
  brought into Vivaldi's order with moves, or the order the merge agreed on is kept, without
  removing and creating the others.

Other computers see the same workspace entries, with the same sync ids, in the agreed order. 030/FR-9
and the merge rules of 030 and [043](../043-sync-robustness/spec.md) do not change.

**A selector that no longer matches.** The failure path above is also the guard for a new Vivaldi
whose menu changed, in the spirit of [070](../070-vivaldi-coupling-guards/spec.md): the step that
cannot find its element throws, the popup is closed and verified, one warning names the step, and a
later pass tries again. Narrowing or adding selectors waits for the probe of Q-2; guessing them is not
part of this spec.

### What the issue does not explain

The Vivaldi hang of 17:26 is not explained by the code. The menu driving awaits polls with sleeps
(`Poll.ts:27-35`), the passes are serialized (`SerialTask`), and nothing in the module loops
synchronously. The permanent latch and the popup close that does nothing on 8.3 (Q-1, measured)
explain why no workspace was created and why the popup stayed; they do not explain an unresponsive
window. The issue has no logs from the hang.
This spec guarantees a closed popup, a responsive module and a later retry; it does not claim to have
found the hang's cause (Q-6).

## Requirements

### Functional

- **FR-1.** WHEN a menu command ends, whether the step succeeded or failed, THE module SHALL leave no
  workspace popup open: it SHALL check that `.WorkspacePopup` is absent, SHALL press the workspace
  button again when Escape alone does not close it, and SHALL NOT press Escape when no workspace
  popup is open.
- **FR-2.** IF the workspace popup is still open after Escape and the second press, THEN THE module
  SHALL log one warning per session and SHALL return control; the module SHALL keep working.
- **FR-3.** IF a menu step fails, THEN THE module SHALL NOT disable that command for the session; it
  SHALL log one warning per session and SHALL ask for another pass at a later quiet moment after a
  backoff that grows to a cap.
- **FR-4.** A successful step SHALL reset the backoff; a deferred step SHALL keep the 5 s retry of
  today.
- **FR-5.** WHEN the attempts for a missing workspace are exhausted, THE module SHALL announce it
  once, as 030/AC-20; a later successful attempt SHALL create it, link it and apply its pinned tabs
  without a restart.
- **FR-6.** WHEN the order of the workspace list in the store differs from this computer's, THE
  module SHALL move the existing entries into the new order and SHALL NOT remove and recreate an
  entry that stays.
- **FR-7.** WHEN a workspace is created here, THE next pass SHALL NOT remove and recreate the other
  entries of the workspace list.
- **FR-8.** The module SHALL keep the store format, the sync ids and the merge rules of 030 and 043
  unchanged.
- **FR-9.** The menu SHALL still be driven only at a quiet moment and one workspace at a time, so the
  repair never interrupts the user's typing.

### Non-functional

- **NFR-1.** With the menu working and the order unchanged, the sync behaves as today; every existing
  test keeps its name and check, except the three that encode the permanent latch, the immediate
  announcement and the Escape after a successful save (see
  [Changes to existing tests](#changes-to-existing-tests)).
- **NFR-2.** No new bookmark folder, storage key or store bookmark. The order write uses the existing
  `BookmarkWriter.move` (`BookmarkWriter.ts:109-111`).
- **NFR-3.** No selector is narrowed or added until the probe of Q-2 measures it on the affected
  Vivaldi. A wrong selector fails one step safely and retries; it does not freeze the feature.
- **NFR-4.** Failure warnings go to the console, once per session. The user-facing announcement
  stays the toast of 030 and [041](../041-write-outcome/spec.md), once per name.
- **NFR-5.** When implemented on a `fix/` branch, the version changes by a patch. This spec lands on
  a `docs/` branch with no version change.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the sync store lists a workspace this computer lacks, THE module SHALL create it and leave Vivaldi responsive, with no popup left open. | live: `a workspace listed elsewhere appears with no popup left open` |
| AC-2 | IF a menu step fails, THEN THE module SHALL leave no popup open and SHALL try again later. | auto: `closes the popup and tries again after a failed step` |
| AC-3 | WHEN a menu command ends, THE module SHALL check the workspace popup and SHALL press Escape only while it is open. | auto: `checks the popup before pressing Escape` |
| AC-4 | IF Escape leaves the popup open, THEN THE module SHALL press the workspace button again and SHALL wait for the popup to be gone. | auto: `closes the popup with the workspace button when Escape does not` |
| AC-5 | IF the popup stays open after the second press, THEN THE module SHALL log one warning per session and SHALL return control to the pass. | auto: `warns once when the popup stays open` |
| AC-6 | WHEN a menu step fails, THE module SHALL ask for another pass after a backoff instead of disabling the step for the session. | auto: `tries a failed step again after a backoff` |
| AC-7 | WHEN the attempts for a missing workspace are exhausted, THE module SHALL name it once. | auto: `names a workspace once the attempts are exhausted` |
| AC-8 | WHEN a later attempt creates the workspace, THE module SHALL link it and apply its pinned tabs without a restart. | auto: `creates the workspace when the menu works again` |
| AC-9 | WHEN the order of the workspace list in the store differs, THE module SHALL move the existing entries and SHALL NOT remove and recreate them. | auto: `reorders the workspace list without new ids` |
| AC-10 | WHEN a workspace is created here, THE next pass SHALL keep the ids of the other entries. | auto: `keeps the list ids after creating a workspace` |
| AC-11 | WHEN Tore runs Vivaldi 8.3 on Debian 13 with the store listing a workspace this computer lacks, THE workspace SHALL appear with its pinned tabs and no popup SHALL stay open. | manual |

AC-1 is the first sentence of the issue's To do point 4; AC-2 is the second, kept in intent. AC-11 is
the same behavior on the affected machine and the only `manual` criterion. AC-7 refines 030/AC-20: the
name is announced once when the attempts are exhausted, not on the first failed step. The live
scenario of AC-1 keeps driving the window after the creation (it opens and closes the popup again and
checks that the tab strip still answers), so "responsive" is measured, not assumed.

### Changes to existing tests

Two tests state the rule this spec replaces and change with it:

- `stops after a failed step, closes the menu and does not try again`
  (`tests/shared/spaces/WorkspaceMenu.test.ts:75-87`) becomes the AC-2 check: the command closes the
  popup and asks for a retry instead of latching.
- `names a workspace it cannot create` (030/AC-20) becomes the AC-7 check: the name is announced once
  when the attempts are exhausted.
- `creates a workspace missing here` (`tests/shared/spaces/WorkspaceMenu.test.ts:35-50`) keeps its
  name and its other checks; its Escape assertion becomes "no Escape, the save closed the popup",
  because FR-1 forbids the Escape when no popup is open and the save already closed it.

Every other test of 030, 043 and the workspace menu keeps its name and check.

## Out of scope

- The cause of the Vivaldi hang. It is not reproducible from the code and the issue has no logs (Q-6).
- Vivaldi Sync's network error (`ERR_TIMED_OUT`) and its retry storm. The module cannot change how
  Vivaldi Sync retries.
- Making the workspace popup invisible, or driving the menu when the user is typing. The
  quiet-moment rule stays.
- The icon of a created workspace and its picker (030/Q-10).
- Deleting a workspace (030/FR-11).
- A new selector catalog or a narrower create-button selector before the probe measures one (Q-2).
- A new toast service. The announcement keeps using the existing toast of 030 and 041.
- Changing the merge rules, the store format or the sync ids (030/FR-9, 043).

## Open questions

- [x] **Q-1. Does Escape close `.WorkspacePopup` on Vivaldi 8.3, and does a second press on the
  workspace button?** **Answered (Tore, 2026-12-04), measured 2026-12-04.** On Vivaldi 8.3.4191.35
  (Debian 13 container, Xvfb, vanilla profile) a synthetic Escape on `body`, `document` and `window`
  never closed the popup, with or without the editor open; a second press on the workspace button
  closed it in about 30 ms; a successful save closed the popup by itself. Trusted Escape input was
  not tested, and the module sends synthetic events, so the measured answer is the one that matters.
  The read-only probe prepared for issue #352 stays for the affected Debian machine, to compare what
  VivArcDi's window does there.
- [x] **Q-2. Is the 8.3 selector for the create button different?** `workspaceCreate` is
  `.WorkspacePopup .actions button[aria-label]`, and the catalog is 8.1 only. On 8.3 the wide
  selector could match another button, time out the 1 s wait for the editor and fail the step.
  **Answered (Tore, 2026-12-04), measured 2026-12-04; partly.** On the same build and profile the 8.1
  selectors matched: `workspaceCreate` found exactly one button ("New Workspace"), the editor
  appeared in about 30 ms, and `workspaceSave` saved and listed the workspace. The wide selector is
  therefore not the trigger measured on a quiet profile; whether the 1 s waits are exceeded under the
  Sync retry storm stays unmeasured, and a future Vivaldi may still rename the elements, so the
  failure path of FR-1 to FR-3 stays the guard. No dedicated 8.3 catalog without a mismatch measured
  on the affected machine, guarded as in [070](../070-vivaldi-coupling-guards/spec.md).
- [x] **Q-3. Retry cadence and cap.** **Answered (Tore, 2026-12-04):** retry only at a quiet moment,
  after 5 s, 15 s and 60 s (three attempts), then stop until a new change, a workspace event or the
  next start; log one warning per session, announce the name once (AC-7), and leave no popup open. A
  successful step resets the backoff. The design fixes the exact numbers.
- [x] **Q-4. Does the non-destructive order write need a new primitive?** **Answered (Tore,
  2026-12-04): no new primitive; only `SpaceList.write` changes, and the pinned entries stay out of
  scope.** `BookmarkWriter.move(id, { parentId, index })` already exists
  (`BookmarkWriter.ts:109-111`) and `chrome.bookmarks.move` moves within the same folder, so only
  `SpaceList.write` changes. Move each staying entry to its final index, from left to right, then
  create the missing entries. Because the sync id is in the address and no id changes, other
  computers see the same entries in the agreed order and 030/FR-9, 043 and the merge are unaffected.
  043 left "reordering pinned entries with a move instead of removing and creating them again" out of
  scope (`SyncStore.ts:77-80`, `SpaceList.ts:45-48`); this amendment takes in the `SpaceList.ts` half,
  for the workspace list only. The pinned entries (`SyncStore.ts:77-80`) stay out of scope.
- [x] **Q-5. How does 030 show the amendment?** **Answered (Tore, 2026-12-04): as 043 does; the 030
  files are updated with this spec.** 030 keeps its status `Implemented` and its `Amended by` row
  lists both [043](../043-sync-robustness/spec.md) and this spec; its References gain a link. The
  design of 030, revision step 4, gets a pointer to FR-1 to FR-5 here, and its last sentence is
  superseded. Nothing else in 030 changes.
- [x] **Q-6. Is the Vivaldi hang in scope?** **Answered (Tore, 2026-12-04): no.** No synchronous loop
  explains it and the issue has no logs. This spec guarantees the popup is closed, the module
  responsive and the step retried; if the hang recurs with logs, it gets its own issue and spec.

## References

- GitHub issue [#352](https://github.com/valsar6/VivArcDi/issues/352): the Debian 13 report, the
  measured sequence and the read-only probe (M1).
- [030 Workspace sync](../030-workspace-sync/spec.md): FR-7 (revised), FR-9, AC-16, AC-20, Q-6, Q-10,
  and its [design](../030-workspace-sync/design.md), revision steps 3 and 4.
- [043 Sync robustness](../043-sync-robustness/spec.md): the model of an amendment, and the merge of
  the workspace list.
- [041 Write outcome](../041-write-outcome/spec.md): the toast used for the announcement.
- [070 Guards for the two couplings to Vivaldi's interface](../070-vivaldi-coupling-guards/spec.md):
  the guard this failure path follows.
- `src/shared/spaces/MenuCommand.ts`, `WorkspaceMenu.ts`, `ElementGestures.ts`, `WorkspaceCreator.ts`
- `src/modules/workspacesync/SpaceList.ts`, `SpaceSync.ts`, `PinnedMerge.ts`, `MissingSpaces.ts`,
  `WorkspaceSync.ts`
- `src/core/browser/bookmarks/BookmarkWriter.ts`, `src/core/dom/SelectorCatalog.ts`,
  `src/selectors/index.json`, `src/selectors/8.1.json`
- `scripts/live/checks/SelectorStates.ts`: the verified popup close the module lacks.
- `tests/shared/spaces/WorkspaceMenu.test.ts`, `tests/modules/workspacesync/WorkspaceSync.test.ts`,
  `tests/modules/workspacesync/fakes.ts`
