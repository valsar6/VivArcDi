# 110 Automate the manual acceptance criteria

| | |
|---|---|
| Status | Implemented |
| Phase | Tooling |
| Owner | Tore |
| Approved | 2026-12-17 |
| Builds on | [046 Live verification](../046-live-verification/spec.md), [106 Live lab on demand](../106-live-lab-on-demand/spec.md), [109 Presses on elements Vivaldi is still settling](../109-settled-press/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Many acceptance criteria are checked `manual` and end up in a checklist that Tore runs by hand.
Tore decided on 2026-12-17 to automate them instead: a `manual` criterion becomes `auto:` or `live:`
when a test or scenario with the name written in the criterion exists and passes. This spec sets the
rule of the conversion, lists the first wave (64 criteria of eight specs) and names the later waves
with the lab capability each one needs. It changes how a criterion is checked, not what the product
does.

## User stories

- **US-1.** As Tore, I want the criteria that a lab can prove to be proven by the lab, so that I do not
  repeat them by hand at every release.
- **US-2.** As a developer, I want a plain rule for when a criterion may stop being `manual`, so that
  a check name in a spec never points at a test that does not exist.
- **US-3.** As Tore, I want the checklist at the end of a feature to hold only what a person must
  judge, so that it is short and every line of it is worth my time.

## Expected behavior

### Today

| Topic | What happens | Where |
|---|---|---|
| Manual criteria | 345 criteria are checked `manual`, by a read-only classification (not verified row by row) | [classification](#the-classification-and-its-limits) |
| Checklist step | The work ends with the manual verification checklist built from the `manual` criteria | [AGENTS.md](../../AGENTS.md), [CONTRIBUTING.md](../../CONTRIBUTING.md) (workflow, step 4) |
| Names of live checks | `every live check has a scenario` fails when a `live:` name in a non-Draft spec has no scenario | `tests/live/LiveChecks.test.ts` |
| Names of auto checks | No test checks that an `auto:` name matches a test | none found in `tests/structure/` and `tests/live/` |
| Index and headers | `the spec folders and the index agree` | `tests/structure/SpecAudit.test.ts`, `tests/structure/SpecIndex.test.ts` |

### After

| Topic | What happens |
|---|---|
| A converted criterion | Its check column names a test or scenario that exists and passes; the name is identical (FR-1, FR-2) |
| Wave 1 | The 64 criteria of the [annex](#annex-wave-1) are converted one by one, or split and partly kept `manual` (FR-3 to FR-5) |
| The checklist | Holds only criteria still `manual`; a feature with none gets no checklist (FR-7) |
| Honesty | A converted check fails first, and its result is the lab's, platform stated (FR-6, FR-8) |
| Later waves | Listed with the capability each needs; not part of this spec (FR-9) |

### The classification and its limits

A sonnet agent classified every `manual` row of `specs/*/spec.md` on `main` (c61134db, 2026-12-17): the
rows, group, difficulty and reason are in a private scratch file, not in the repository. **It is a
first reading, not verified row by row.** In particular the "closest existing" names in the annex come
from file and scenario names; nobody opened each test to prove it asserts the same thing, and a name
marked `(auto)` is a unit test with fakes, which does not replace a lab run.

| Group | Rows | Meaning |
|---|---|---|
| A live-lab | 206 (S 32, M 108, L 66) | A scenario on a lab Vivaldi can read the result |
| B ci-auto | 37 | A test or a CI job can prove it |
| C macos-only | 48 | Vivaldi Sync between two computers, Picture-in-Picture, macOS app, brew, window chrome |
| D human judgement | 28 | How it looks or feels |
| E already covered | 25 | A live or auto check exists, or the behavior is obsolete |
| Superseded spec | 1 | Counted, skipped |

S, M, L is the size of the work (small, medium, large). L rows need a lab capability that does not
exist yet (FR-9).

## Requirements

### Functional

- **FR-1.** A criterion SHALL change from `manual` to `auto:` or `live:` only when a test or scenario
  with exactly the name written in the criterion exists in the same pull request and passes.
- **FR-2.** The pull request that adds the test or scenario SHALL change the check column of the
  source spec in the same pull request. It SHALL change nothing else of that spec: criterion text,
  requirements and status stay as they are. This is a change of a check, not of behavior, so it needs
  no new approval of the behavior (Q-1).
- **FR-3.** Wave 1 SHALL be the criteria of the [annex](#annex-wave-1): groups A and B, difficulty S or
  M, of specs 000, 001, 002, 009, 012, 015, 028 and 032. Each conversion SHALL be a small pull request
  that does not depend on another conversion, except where the annex says that a fixture is shared.
- **FR-4.** WHEN the wording of a criterion hides several checks (flag H in the annex), THE conversion
  SHALL split it: each sub-check gets its own test or scenario, and the criterion names them all in its
  check column. The annex names the sub-checks that the classification found.
- **FR-5.** WHEN a part of a criterion cannot be automated (a shortcut that CDP keys do not reach, a
  media emulation, a macOS effect), THE criterion SHALL keep `manual` for that part, and its check
  column SHALL say which part.
- **FR-6.** A converted check SHALL be able to fail: before the test or scenario passes, the pull
  request SHALL show that it fails on the behavior it checks (red first, the practice of the repo), by a
  stated mutation or by running it before the code that it checks.
- **FR-7.** WHEN every criterion of a feature is automated, THE work SHALL end without a manual
  checklist; criteria still `manual` SHALL still produce one. The text of
  [AGENTS.md](../../AGENTS.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) is changed accordingly (Q-3).
- **FR-8.** The result of a `live:` check SHALL be the result of the lab, with the platform stated
  (Debian, Windows). Criteria that are about macOS only are not converted in wave 1.
- **FR-9.** The later waves, each blocked by a lab capability, SHALL NOT be started by this spec:
  a second browser window as target; real shortcut delivery; restart on the same profile; installer
  inside the lab and a Debian container; Vivaldi context menus; media emulation; private window;
  pointer moves to window edges and drops on the page; stubs of GitHub and fixture pages; style
  invalidation trace. Each needs its own spec (Q-5).

### Non-functional

- **NFR-1.** A conversion SHALL NOT slow a normal lab run more than its scenarios need: a scenario that
  is a few reads of the DOM SHALL reuse a shared scenario fixture rather than open its own.
- **NFR-2.** A scenario SHALL NOT press a Vivaldi element during a settling without the procedure of
  [109](../109-settled-press/spec.md).

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a row of the annex is marked `Converted`, THE check column of its source spec SHALL name a test or scenario that exists, with the same name (FR-1, FR-2). | auto: `every converted criterion names a test or scenario that exists` |
| AC-2 | WHEN a row of the annex is marked `Converted`, THE source spec SHALL NOT say `manual` for it, except for a part that the row names (FR-5). | auto: `a converted criterion keeps manual only for the part the annex names` |
| AC-3 | WHEN a spec that is neither `Draft` nor an unbuilt `Approved` one names a `live:` check, THE scenario of that name SHALL exist (FR-1). | auto: `every live check has a scenario` |
| AC-4 | THE annex SHALL list the 64 criteria of wave 1, each with the closest existing check named as unverified, and the sub-checks of every split criterion (FR-3, FR-4). | auto: `the annex lists the criteria of wave 1` |
| AC-5 | THE spec index SHALL hold the row of this spec, and the index and the headers SHALL agree. | auto: `the spec folders and the index agree` |
| AC-6 | A converted check SHALL have been seen failing before it passed (FR-6). | manual |
| AC-7 | THE text of AGENTS.md and CONTRIBUTING.md SHALL say that a feature with no `manual` criterion gets no checklist, and that the others still do (FR-7). | manual |

AC-3 and AC-5 are tests that exist today. AC-1, AC-2 and AC-4 are new structure tests, to be written in
the first conversion pull request; they read the annex of this spec (rows with state `Converted`) and the
specs it names, in the way `tests/live/LiveChecks.test.ts` reads the `live:` names. Whether AC-1 can
also match `auto:` names is limited by how the tests are named: Python tests are named by function, not
by sentence (Q-2). AC-6 and AC-7 are one review each, of the pull request that does the work; no
user-visible behavior has a manual check, and no scenario can prove a rule of process.

## Annex: wave 1

64 criteria: 000 (5), 001 (8), 002 (10), 009 (10), 012 (11), 015 (5), 028 (8), 032 (7); 59 in group A
and 5 in group B; difficulty S or M. The column "Closest existing" is from the classification and is
**unverified**: it may not assert what the criterion says. The new name is chosen by the pull request
that converts the criterion (it is the new text of the check column); the state of every row is
`Planned` until then. A flag H in the notes marks a criterion that hides several checks.

| Criterion | Group, size | Closest existing (unverified) | Notes | State |
|---|---|---|---|---|
| [000/AC-19](../000-foundations/spec.md) | B S | tests/installer/test_uninstall.py | the file check (window.html restored); the restart of a real Vivaldi is not measured; manual part: the restart of Vivaldi | Converted, part manual |
| [000/AC-21](../000-foundations/spec.md) | B S | .github/workflows/tests.yml publish-dist job | needs a real publish on GitHub | Kept manual |
| [000/AC-22](../000-foundations/spec.md) | B S | .github/workflows/tests.yml publish-dist job | needs a real publish on GitHub | Kept manual |
| [000/AC-23](../000-foundations/spec.md) | B M | .github/workflows/tests.yml publish-dist job | needs a real publish on GitHub | Kept manual |
| [000/AC-24](../000-foundations/spec.md) | B S | .github/workflows/tests.yml publish-dist job | needs a real publish on GitHub | Kept manual |
| [001/AC-12](../001-favorites-grid/spec.md) | A M | tests/styles/Favorites.test.ts (auto, CSS); live the-favorites-preview-matches-the-drop | manual part: the title in Vivaldi's tooltip on hover | Converted, part manual |
| [001/AC-13](../001-favorites-grid/spec.md) | A S | tests/styles/Favorites.test.ts |  | Converted |
| [001/AC-14](../001-favorites-grid/spec.md) | A M | live the-favorites-preview-matches-the-drop; tests/modules/favorites/FavoriteReorder.test.ts |  | Converted |
| [001/AC-15](../001-favorites-grid/spec.md) | A M | live space-header-shows-each-workspace-name; tests/modules/favorites/FavoritesView.test.ts |  | Converted |
| [001/AC-16](../001-favorites-grid/spec.md) | A M | none found | needs an audio fixture page; kept manual: the audio icon rule applies to tabs marked by FavoriteTagger, which is off while the pinned tiles are drawn (FavoritesGrid.ts, `tagger.maxTiles = 0`), so no tile of the default setup shows an audio icon; no fixture page written | Kept manual |
| [001/AC-17](../001-favorites-grid/spec.md) | A S | live a-long-folder-does-not-squeeze-todays-tabs |  | Converted |
| [001/AC-18](../001-favorites-grid/spec.md) | A M | tests/styles/Favorites.test.ts | split: gap between tile rows; other tabs one gap below the grid; favicon 24 px centered; no loading bar; audio badge corner (shares the fixture of AC-16); kept manual: the 24 px favicon, the loading bar and the badge corner are rules of the pinned-tab marking that the drawn tiles replace (tile icon 20 px, no badge); needs a decision on the criterion | Kept manual |
| [001/AC-20](../001-favorites-grid/spec.md) | A M | tests/modules/favorites/GridLayout.test.ts (auto); live the-favorites-preview-matches-the-drop |  | Converted |
| [002/AC-1](../002-peek/spec.md) | A M | tests/modules/peek/LinkOpener.test.ts (auto) |  | Converted |
| [002/AC-2](../002-peek/spec.md) | A M | tests/modules/peek/LinkClassifier.test.ts (auto) |  | Converted |
| [002/AC-3](../002-peek/spec.md) | A M | tests/modules/peek/LinkClassifier.test.ts (auto) |  | Converted |
| [002/AC-4](../002-peek/spec.md) | A M | tests/styles/ (none for Peek) |  | Converted |
| [002/AC-5](../002-peek/spec.md) | A M | tests/modules/peek/PeekKeys.test.ts (auto) | split: outside click; Esc; Cmd/Ctrl+W; no tab closed. The key closers may need real shortcut delivery (later wave) and then stay manual; manual part: Cmd/Ctrl+W | Converted, part manual |
| [002/AC-6](../002-peek/spec.md) | A M | tests/modules/peek/PeekController.test.ts (auto) | split: Expand; Cmd/Ctrl+O (same key remark); new tab index right after the current one; manual part: Cmd/Ctrl+O | Converted, part manual |
| [002/AC-7](../002-peek/spec.md) | A M | live opens-a-saved-tab-in-split-view-with-a-new-tab |  | Converted |
| [002/AC-8](../002-peek/spec.md) | A M | tests/modules/peek/PeekController.test.ts (auto) |  | Converted |
| [002/AC-16](../002-peek/spec.md) | A M | tests/modules/peek/PeekPanel.test.ts (auto) |  | Converted |
| [002/AC-17](../002-peek/spec.md) | A M | tests/modules/peek/PeekPanel.test.ts (auto) |  | Converted |
| [009/AC-11](../009-bookmark-folders-in-tab-bar/spec.md) | A M | live moving-the-tab-bar-between-a-side-and-the-top-keeps-the-tabs |  | Converted |
| [009/AC-12](../009-bookmark-folders-in-tab-bar/spec.md) | A M | tests/modules/folders/BookmarkFolders.test.ts (auto) |  | Converted |
| [009/AC-13](../009-bookmark-folders-in-tab-bar/spec.md) | A M | tests/styles/Folders.test.ts (auto, CSS) |  | Converted |
| [009/AC-14](../009-bookmark-folders-in-tab-bar/spec.md) | A M | live the-reserved-height-follows-a-window-resize | split: workspace switch; window resize; sidebar toggle | Converted |
| [009/AC-16](../009-bookmark-folders-in-tab-bar/spec.md) | A S | live a-long-folder-does-not-squeeze-todays-tabs; tab-list-still-scrolls-with-no-popup |  | Converted |
| [009/AC-17](../009-bookmark-folders-in-tab-bar/spec.md) | A S | tests/styles/Folders.test.ts (auto, CSS) | the CSS property only (computed `app-region`); the macOS click effect stays manual or in group C; manual part: the click on macOS | Converted, part manual |
| [009/AC-18](../009-bookmark-folders-in-tab-bar/spec.md) | A S | tests/styles/Folders.test.ts (auto, CSS) |  | Converted |
| [009/AC-25](../009-bookmark-folders-in-tab-bar/spec.md) | A M | tests/modules/folders/LinkTabRace.test.ts (auto) | fixture redirect page instead of the real login | Converted |
| [009/AC-26](../009-bookmark-folders-in-tab-bar/spec.md) | A M | tests/modules/folders/favoritelinks (auto) |  | Converted |
| [009/AC-32](../009-bookmark-folders-in-tab-bar/spec.md) | A M | tests/styles/Folders.test.ts (auto, CSS) | split: icon change; about 200 ms by computed style; reduced motion needs media emulation (later wave) and stays manual; manual part: reduced motion | Converted, part manual |
| [012/AC-11](../012-editable-folders/spec.md) | A S | live a-dropped-tab-shows-once-in-the-favorites |  | Converted |
| [012/AC-39](../012-editable-folders/spec.md) | A M | live the-favorites-preview-matches-the-drop | split: line follows the pointer; placement on release; timing bound | Converted |
| [012/AC-40](../012-editable-folders/spec.md) | A M | tests/modules/folders/dragdrop (auto) |  | Converted |
| [012/AC-42](../012-editable-folders/spec.md) | A M | tests/modules/favorites/FavoriteRemoval.test.ts (auto) |  | Converted |
| [012/AC-27](../012-editable-folders/spec.md) | A M | tests/modules/favorites/TabToFavorite.test.ts (auto) | split: first Cmd/Ctrl+D; second press; real shortcut delivery may be needed (later wave); manual part: the real Cmd/Ctrl+D press in Vivaldi | Converted, part manual |
| [012/AC-28](../012-editable-folders/spec.md) | A M | live a-dropped-tab-shows-once-in-the-favorites |  | Converted |
| [012/AC-13](../012-editable-folders/spec.md) | A M | tests/modules/folders/editing (auto) |  | Converted |
| [012/AC-14](../012-editable-folders/spec.md) | A M | tests/modules/folders/dragdrop (auto) | the folder opens after the drop; the check proves the tab leaves today and shows under the folder | Converted |
| [012/AC-15](../012-editable-folders/spec.md) | A M | live the-separator-and-the-minus-work-on-the-pinned-group (nearest) | same scenario as AC-11: the pinned tabs are the Favorites grid | Converted |
| [012/AC-16](../012-editable-folders/spec.md) | A M | tests/modules/folders/editing (auto) |  | Converted |
| [012/AC-17](../012-editable-folders/spec.md) | A M | tests/modules/spaceheader/CollapsedPinned.test.ts (auto) | repeats 011/AC-14 after the 012 steps; may be a duplicate (group E); duplicate of 011/AC-14; 011 is not in wave 1 and its row stays manual | Converted |
| [015/AC-1](../015-peek-new-tab-links/spec.md) | A M | tests/modules/peek/LinkClassifier.test.ts (auto) |  | Converted |
| [015/AC-2](../015-peek-new-tab-links/spec.md) | A M | tests/modules/peek/LinkClassifier.test.ts (auto) |  | Converted |
| [015/AC-3](../015-peek-new-tab-links/spec.md) | A M | tests/modules/peek/PeekController.test.ts (auto) |  | Converted |
| [015/AC-4](../015-peek-new-tab-links/spec.md) | A M | live opens-a-saved-tab-in-split-view-with-a-new-tab | the closest scenario splits a saved tab of spec 056, not a Peek; a new scenario reuses its tiling helpers | Converted |
| [015/AC-5](../015-peek-new-tab-links/spec.md) | A S | tests/modules/peek/PeekPanel.test.ts (auto) |  | Converted |
| [028/AC-1](../028-arc-sidebar-look/spec.md) | A S | tests/modules/sidebarlook/SidebarLook.test.ts |  | Converted |
| [028/AC-2](../028-arc-sidebar-look/spec.md) | A S | tests/styles/SidebarLook.test.ts (auto, CSS) |  | Converted |
| [028/AC-3](../028-arc-sidebar-look/spec.md) | A S | tests/styles/SidebarLook.test.ts (auto, CSS) |  | Converted |
| [028/AC-4](../028-arc-sidebar-look/spec.md) | A S | tests/styles/SidebarLook.test.ts (auto, CSS) | computed background and shadow only; the look stays a judgement; manual part: the look | Converted, part manual |
| [028/AC-5](../028-arc-sidebar-look/spec.md) | A S | tests/styles/SidebarLook.test.ts (auto, CSS) |  | Converted |
| [028/AC-6](../028-arc-sidebar-look/spec.md) | A M | tests/modules/sidebarlook/Palettes.test.ts (auto) |  | Converted |
| [028/AC-12](../028-arc-sidebar-look/spec.md) | A S | tests/modules/sidebarlook/Palettes.test.ts (auto) |  | Converted |
| [028/AC-13](../028-arc-sidebar-look/spec.md) | A S | tests/styles/Favorites.test.ts (auto, CSS) | four tiles show two columns by 001/AC-19; the test covers five or more | Converted |
| [032/AC-3](../032-compact-tab-bar/spec.md) | A M | live moving-the-tab-bar-between-a-side-and-the-top-keeps-the-tabs |  | Converted |
| [032/AC-6](../032-compact-tab-bar/spec.md) | A S | live the-compact-workspace-button-shows-only-its-icon |  | Converted |
| [032/AC-7](../032-compact-tab-bar/spec.md) | A S | live the-compact-workspace-button-opens-its-popup-in-place (nearest) |  | Converted |
| [032/AC-8](../032-compact-tab-bar/spec.md) | A S | live the-compact-buttons-keep-their-labels |  | Converted |
| [032/AC-9](../032-compact-tab-bar/spec.md) | A S | live the-compact-form-switches-off-with-the-breaking-wave (nearest) | kept manual: spec 097 FR-2 replaced the archive footer with the icon-only Library button in the default setup, so the archive footer AC-9 describes is retired; the library footer's icon is checked by the remaining 032 scenarios | Kept manual |
| [032/AC-10](../032-compact-tab-bar/spec.md) | A M | live the-compact-bar-shows-the-address-actions-on-every-entry (nearest) |  | Converted |
| [032/AC-11](../032-compact-tab-bar/spec.md) | A M | live the-compact-form-switches-off-with-the-breaking-wave | split: space header; New Tab row; manual part: the archive footer shows the icon beside "Archive"; kept manual: spec 097 FR-2 replaced the archive footer with the icon-only Library button in the default setup, so the footer no longer shows a label | Converted, part manual |

## Out of scope

- The later waves of FR-9: each needs a lab capability, and a spec of its own (Q-5).
- Group C (macOS only) and group D (human judgement): they stay `manual` until a macOS lab or a
  measurable proxy exists (Q-4).
- Group E: criteria already covered by a check, or obsolete; they need a change of the check column
  only, listed when a later wave reaches them.
- Draft and Approved specs: a criterion of a spec that is not implemented cannot have a scenario yet.
- Changing the behavior, the wording or the status of any spec.
- Procedures for a person that are not behavior (release gates, one-time measurements).

## Open questions

- [x] **Q-1.** One amendment per touched spec, or a single conversion table here? **Recommendation:**
  the single table (the annex): spec 110 lists, per criterion, the old check, the new `auto:` or
  `live:` name and the state; each touched spec changes only the check column of its criteria when the
  conversion is implemented. It is a change of a check, not of behavior, so the behavior is not approved
  again. Alternative: an amendment in each spec, which keeps the history in the spec but touches many
  specs for the full effort.
  Answered (Tore, 2026-12-17): as recommended; the single table (the annex) in this spec; each touched spec changes only its check column.
- [x] **Q-2.** How far does the check of names go? **Recommendation:** only the criteria of the annex
  marked `Converted`, with TypeScript test names read from `tests/`; for Python tests, the name is the
  function name or the pytest id written in the check, decided in the first conversion. Alternative: one
  audit of every `auto:` name in every spec; it is a bigger change and the classification did not
  count how many existing names would fail it.
  Answered (Tore, 2026-12-17): as recommended; only the `Converted` rows of the annex; TypeScript names read from `tests/`, Python names are the function names.
- [x] **Q-3.** Where is the checklist step edited (FR-7)? **Recommendation:** in a small documentation
  pull request after wave 1 shows the effect, as a follow-up of this spec, not before: until a feature
  has all its criteria automated the step does not change. Alternative: in this spec's own first pull
  request.
  Answered (Tore, 2026-12-17): as recommended; a small documentation pull request after wave 1, as the last task.
- [x] **Q-4.** What happens to groups C and D? **Recommendation:** nothing in this spec. They stay
  `manual`; a spec asks for a macOS lab (the recorder runs on macOS) or for a measurable proxy per
  criterion (for example a computed style for a look) only when Tore wants it. The classification says
  the Picture-in-Picture rows (10) may work on a Linux lab with a fake page; that is untested.
  Answered (Tore, 2026-12-17): as recommended; groups C and D stay `manual`; nothing in this spec.
- [x] **Q-5.** Which later wave first? **Recommendation:** decided after wave 1, from what it cost. By
  the classification the counts of criteria per missing capability are: second window 19, real shortcuts
  18 (081 S-3: CDP keys do not reach Vivaldi's own handlers), restart on the same profile 17, installer
  in the lab and a Debian container 22, context menus 12, media emulation 5, private window 5, edge
  pointer moves and drops 6, stubs and fixture pages 5, style invalidation trace 3. Starting with
  restart or second window opens the most criteria per capability; wave 1 itself meets the shortcut
  limit in 002/AC-5, 002/AC-6 and 012/AC-27.
  Answered (Tore, 2026-12-17): as recommended; the later wave is chosen after wave 1, from what it cost.
- [x] **Q-6.** How is a criterion that is a duplicate (group E, for example 012/AC-17 and 011/AC-14)
  handled? **Recommendation:** convert one and point the other at the same check by name; both rows
  keep their own AC id.
  Answered (Tore, 2026-12-17): as recommended; convert one, point the other at the same check by name; both keep their AC id.

## References

- [046 Live verification](../046-live-verification/spec.md): scenarios, `--probe`
- [106 Live lab on demand](../106-live-lab-on-demand/spec.md): the lab in GitHub Actions
- [109 Presses on elements Vivaldi is still settling](../109-settled-press/spec.md): the procedure for presses
- [Specs index](../README.md#acceptance-criteria): `auto:`, `live:`, `manual`
- `tests/live/LiveChecks.test.ts`, `tests/structure/SpecAudit.test.ts`
