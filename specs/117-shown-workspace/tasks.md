# 117 The sidebar follows the workspace Vivaldi shows: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `fix/shown-workspace` from `origin/main` (a fix: patch bump). One commit per task, checks written
red first. Only the lead bumps the version (T8). `npm run live` and the lab workflow only with Tore's
agreement.

Order and parallelism: **T1 runs alone and first.** **T2, T3 and T4** need T1 and touch different files:
in order for one `vivarcdi-chain-implementer`, or in parallel, each in its own worktree from the T1
commit. **T5** needs nothing and may run in parallel from the base. **T6** needs only the base and may run
in parallel too. **T7** runs alone after T1 to T6 are merged. **T8** is the lead's. No manual checklist:
the spec has no `manual` criterion.

- [x] **T1.** `ReactFiber.ts`, `ShownWorkspace.ts`, `ActiveWorkspace.attach`, the boot wiring and the
  comments of `ReactInternals` and `ReactProbe` (design, "The reader", "ActiveWorkspace", "Boot"), with
  `tests/core/workspaces/ShownWorkspace.test.ts` and `ActiveWorkspace.test.ts`. Satisfies AC-1 to AC-6,
  AC-20 (FR-1 to FR-5, NFR-1, NFR-2). Done when
  `node --import tsx --test "tests/{core,loader,structure}/**/*.test.ts"`,
  `npx tsc --noEmit` and `npx eslint src tests` pass.
- [x] **T2.** Pinned tiles, Favorites and unread dot: `PinnedFavorites`, `LinkedTabs`,
  `BookmarkFavorites`, `FavoritesGrid`, `GridDragging`, `TileLinkCommands`, `UnreadTiles`, `UnreadDot`,
  with their tests and fakes. Satisfies AC-7, AC-8, AC-9 (FR-6, FR-8). Done when the tests of
  `tests/modules/favorites` and `tests/modules/unreaddot`, `tsc` and eslint pass.
- [x] **T3.** Saved links: `TabData.visibleIn`, `LinkedTab`, `LinkActivator`, `LinkRemoval` and their
  call sites, with their tests. Satisfies AC-11, AC-12 (FR-8). Done when the tests of
  `tests/shared`, `tests/modules/folders`, `tests/modules/folderpreview`, `tsc` and eslint pass.
- [x] **T4.** Clear: `ArchiveSweeper` and `TodayArchive`, with `ArchiveSweeper.test.ts`; also a case
  where the active tab is outside the shown workspace and no tab is activated or opened. Satisfies AC-10
  (FR-7). Done when `tests/modules/today`, `tsc` and eslint pass.
- [x] **T5.** Taken names in `SpaceSync`, with `WorkspaceSync.test.ts`, each case run for two passes; AC-19
  also frees the name. Run the existing test of AC-16. Satisfies AC-16 to AC-19 (FR-9, FR-10, FR-11). Done
  when `tests/modules/workspacesync`, `tests/modules/folders/editing`, `tsc` and eslint pass.
- [x] **T6.** `tests/live/scenarios/emptiedWorkspace.ts` and the three scenarios of AC-13 to AC-15, one
  file each, `spec: '117'` (design, "Live scenarios"). Written red against `main`. Done when `tsc`,
  `npx eslint tests/live` and `tests/structure/*.test.ts` pass.
- [x] **T7.** With Tore's agreement, run the three scenarios and `space header shows each workspace name`
  on the GitHub lab, stable and snapshot; read `report.json`, and check that the console has no
  `Vivaldi UI shape` line. Satisfies AC-13 to AC-15. Done when they pass, or each failure is classified as
  product, scenario or lab.
- [x] **T8.** Lead: bump `package.json` and `installer/vivarcdi/__init__.py` one patch above the version on
  `main` read right before; drop the row of 117 from `docs/not-yet.md` if the structure tests ask it for
  an implemented spec; update `docs/manual/` where it says how the sidebar picks the workspace or how sync
  treats names; set the spec, design, tasks and README to `Implemented`. Done when `make check` passes.
