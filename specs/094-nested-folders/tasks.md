# 094 Nested folders and folder icons: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. Every code task is test first: the tests of its
acceptance criteria are written red, with the names of the spec copied word for word, then the code
turns them green. Each task ends with `npx eslint` on the files it owns and `npx tsc --noEmit`.

Branch `features/nested-folders`, version bump `0.81.4` to `0.82.0` (a `features/` branch is a minor;
read `origin/main` again when the pull request is opened). Spec [095](../095-sea-folder-icons/spec.md)
builds on T1 and T2.

**Parallel work.** T1, T2 and T3 touch disjoint files: each runs in its own worktree from the same base
commit, with `vivarcdi-implementer`. T4 and T5 share files with T3 and with each other, so they run one
after the other in the same worktree, after T3. T6 is the lead's, with Tore's agreement for the lab.

## Files owned by each task

| Task | Files |
|---|---|
| T1 | `src/shared/icons/*`, `src/styles/icon-picker.scss`, `tests/shared/icons/*`, `tests/live/scenarios/the-icon-picker-keeps-its-grid-inside-the-popover.live.ts` |
| T2 | `src/modules/workspacesync/*`, `tests/modules/workspacesync/*` |
| T3 | `src/modules/folders/editing/{NestedFolders,FolderMenu,FolderMenuItems,FolderActionsFactory,FolderEditing,FolderNameEditor}.ts`, `src/modules/folders/favoritelinks/WorkspaceFavorites.ts`, `src/modules/folders/tree/OpenFolders.ts`, `src/modules/folders/FolderSection.ts` (maxDepth only), their tests |
| T4 | `src/modules/folders/editing/{FolderIcons,FolderDuplication}.ts`, `FolderMenuItems.ts` and `FolderActionsFactory.ts` (the icon item), `src/modules/folders/view/{FolderRows,FolderRowElement}.ts`, `src/shared/linkmenu/BookmarkCopier.ts`, `src/styles/{folders.scss,_tokens.scss}`, their tests |
| T5 | `src/modules/folders/editing/{FolderLabelCleanup,FolderDeletion}.ts`, `FolderActionsFactory.ts` and `FolderSection.ts` (the cleanup), their tests |
| T6 | `tests/live/scenarios/*` of the three scenarios below |

## Tasks

- [ ] **T1. Symbols and picker options** (parallel, no dependency). Tests first: `registers the new
  symbols with unique ids and one path each` (AC-25), and the rewrite of the exact-list test of
  `IconSymbols.test.ts` to the 35 ids; picker tests for `title`, `resettable` and an absent `catalog`
  (names free, in `IconPicker.test.ts`). Then the 11 symbols (drawn anew, one path each),
  `SymbolGrid`, `PickerHeader`, the new `PickOptions`, the trash and the title in `icon-picker.scss`.
  The live scenario `the icon picker keeps its grid inside the popover` expects 35 cells. Satisfies
  AC-25 and prepares AC-16, AC-18. Done when the shared icon tests are green and the link picker is
  unchanged for its callers.
- [ ] **T2. The icon in the sync** (parallel, no dependency). Tests first: `carries the icon of a folder
  through the sync by uuid` (AC-21) and `keeps a value it cannot read`; `LabelSync.test.ts` untouched
  and green after the move of `LabelPlaces`. Then `LabelPlaces` (a commit of its own, no behavior
  change), `IconSync` (`icon:uuid:<uuid>`, `{ v: 1, symbol }`, folders only), and `LabelSync`
  starting, stopping and applying it. Satisfies AC-21, AC-22 (sync side). Done when the sync tests are
  green and `WorkspaceSync` has no change.
- [ ] **T3. New Nested Folder** (parallel with T1 and T2). Tests first: AC-1, AC-3, AC-4 and the
  scroll test, AC-5, AC-6, AC-8, AC-12, and AC-9, AC-10, AC-11, AC-13, AC-14, AC-15 (these prove what
  already works at depth, and may be green at once; each is kept as a regression test). Then
  `addFolder({ parentId, index })`, `OpenFolders.open`, `NestedFolders`, the depth in `FolderMenu`, the
  `New Nested Folder…` item with `canNest`, the split of `FolderActionsFactory.create`, `maxDepth` in
  `EditingSources`, and the scroll in `FolderNameEditor.focus`. The `Change Icon…` item is T4's.
  Satisfies AC-1, AC-3 to AC-6, AC-8 to AC-15. Done when its tests are green.
- [ ] **T4. Change Icon and the icon on the row** (after T1 and T3, alone). Tests first: AC-2 (neither the nested
  nor the icon item on live rows), AC-16, AC-17, AC-18, AC-19, AC-20, AC-22 (row side). Then `FolderIcons`,
  the `Change Icon…` item and its place before `Rename…`, `FolderRows` and `FolderRowElement` with the
  glyph and its styles, and `BookmarkCopier` with `onCopy` and `FolderDuplication` copying the labels.
  Satisfies AC-2, AC-16 to AC-20, AC-22. Done when its tests are green and the copier tests of the other
  callers still pass.
- [ ] **T5. Clean the labels** (after T4, alone). Tests first: `clears the icon labels of a deleted
  folder and of unknown folders` (AC-28), plus a `FolderDeletion` test that the cleanup runs only after
  a successful move. Then `FolderLabelCleanup`, its call in `FolderDeletion` and the sweep in
  `FolderSection.start`. Satisfies AC-28. Done when its tests are green.
- [ ] **T6. The live scenarios** (after T3, T4 and T1; the lead, with Tore's agreement). Three
  scenarios named as the spec says: `nested folders show under their parent on three levels` (AC-7),
  `a chosen folder icon is kept after the section is rebuilt` (AC-23), `a new nested folder scrolls
  into view` (AC-24). Each creates its folders through `chrome.bookmarks` as `savedTab.ts` does and
  removes them in `finally`; run with `vivarcdi-lab-runner`. Done when they pass on the lab and
  `the icon picker keeps its grid inside the popover` still passes.
- [ ] **T7. Documentation and version** (the lead). Bump `package.json` and
  `installer/vivarcdi/__init__.py` to `0.82.0`; a section on nested folders and folder icons in
  `docs/manual`; a line in `docs/architecture.md` for `LabelPlaces`, `IconSync` and the picker parts;
  tick this file; set the spec and the design to `Implemented` and the index row with it. The follow-up
  on 033 and 027 (design, "Changes asked of 033 and 027") is a separate docs commit after Tore agrees.
  Done when `make check` is green.
- [ ] **T8. The manual checklist** (the lead). Write, in Italian, the verification checklist for Tore
  from AC-26 and AC-27: set an icon on a nested folder, restart Vivaldi, wait for Sync on the other
  computer; a value of a newer version leaves the older one working; three levels, the animations of
  about 0.2 s, the fade of the menu and of the picker, the look of the symbols on macOS and Debian.
