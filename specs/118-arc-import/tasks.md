# 118 Import from Arc: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/arc-import` from `origin/main`, after the design is approved (a feature: minor bump). The checks are
written red first. `npm run live` runs only with Tore's agreement.

Order: **T1** can run beside the code, but before the code is merged, since it can change the design. **T2** and **T3** are one chain; **T4** and **T5** need only the
types of T2 and can run in parallel with T3. **T6** joins them, then **T7**, **T8** and **T9**.

- [x] **T1.** Check what the design assumes, on a real Vivaldi:
  (a) `chrome.bookmarks` with `getTree`, `getChildren`, `create`, `get` and `remove` exists in
  `vivarcdi/settings/settings.html`; (b) `document.hasFocus()` in `window.html` while the settings page has the focus;
  (c) whether 030 creates three workspaces in a row without a click. Done when the three answers are in the design and the
  design is corrected where they differ. The rules of `ArcSidebarReader` are checked in T9: Tore's Mac has no file (Q-5).
- [x] **T2.** `ArcSidebar.ts`, `ArcSidebarReader.ts` and the made-up files of `fakes.ts`. Satisfies AC-3, AC-4, AC-10,
  AC-16 and the reading half of AC-15 (FR-6, FR-13, NFR-2, NFR-5). Done when `ArcSidebarReader.test.ts` passes, with a
  case for a file that refers to itself.
- [x] **T3.** `ArcPlan.ts`. Satisfies AC-5, AC-6, AC-9, AC-11 (FR-3, FR-4, FR-7). Done when `ArcPlan.test.ts` passes.
- [x] **T4.** `BookmarkImporter.ts` and `ImportJournal.ts`. Satisfies AC-12, AC-13, AC-14 (FR-8, FR-9, FR-11). Done when
  their two test files pass.
- [x] **T5.** `SpaceList.append` with its test in `tests/modules/workspacesync/`, and `SpaceRequests.ts`. Satisfies the
  waiting half of AC-7 and AC-8 (FR-5). Done when the tests pass, with a case for a list that does not exist and one
  for an entry dropped by a merge.
- [x] **T6.** `ArcImport.ts`, `ArcFilePlace.ts`, `ArcImportSection.ts`, the registration in `PageStarter.ts` and the
  style. Satisfies AC-1, AC-2, AC-7, AC-8, AC-15, AC-17 (FR-1, FR-2, FR-10, NFR-1). Done when the tests pass and
  `make check` is clean.
- [ ] **T7.** The live scenario of AC-18, and a measure of NFR-3 with a made-up file of 20 spaces and 2,000 links.
  Done when the scenario passes on macOS and Debian and the times are written here.
  On Linux (Vivaldi 8.3.4191.64, 2026-12-29) the scenario `an imported Arc space shows its folders and favorites` passed
  3 times out of 3, colors included. Three spaces, their colors and Undo also passed 3 times out of 3. macOS is not run.
  Measured in Chromium with bookmarks kept in memory: preview 61 ms, import of 2,100 links 12 s. Vivaldi is not measured.
- [x] **T8.** `docs/manual/settings.md`, `docs/manual/getting-started.md`, `docs/not-yet.md` and the version
  bump. Done when `make check` passes.
- [ ] **T9.** The manual checklist for AC-20, in English. Done when a tester has imported the file of their old Arc and
  says that spaces, folders and Favorites match.
- [x] **T10.** `ArcColorReader.ts` and `SpaceColorRequests.ts`, since 019 is in `main`. Satisfies AC-19 (FR-12). Done when
  `gives a workspace the color of its Arc space` passes.
- [x] **T11.** `FocusBridge.ts` and the request of `SpaceRequests`, for the workspaces that were never created while the
  settings page had the focus. Satisfies AC-21. Done when its tests pass and the scenario of T7 passes on Linux.
