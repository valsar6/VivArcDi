# 022 Split from a dragged tab: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/drag-split` from `origin/main`, after the design is approved (a feature: minor bump). The checks
are written red first. `npm run live` and the lab run only with Tore's agreement, and on GitHub (`live-lab.yml`).

Order: **T1** first and alone, because it can change the design. **T2**, **T3** and **T4** run in parallel, each in
its own worktree from the same base commit. **T5** needs the types of T3. **T6** joins T2, T4 and T5 and runs alone.
**T7** follows T6. **T8** is the lead's. **T9** ends step 1. Step 2 (**T10** to **T14**) starts only after step 1 ships.

## Step 1: links and tiles to the edge

- [x] **T1.** (done 2026-12-27, facts M-1 to M-8 of the design) Probe on a lab Vivaldi 8.3 (unproven items of the
  design), with the result written into the design: (a) a child of `#webview-container`, fixed, transparent and
  above the webviews, receives every `mousemove` and the `mouseup` after a press that began in the sidebar, with a
  mouse driven by the system as in Q-5 (CDP sends the events to `window.html` and proves nothing here); (b) which
  `index` is the top for `column`, and `row` index 0 is the left; (c) writing a group of 3 and of 4 members one tab
  at a time, at either end, draws the right panes and nothing half drawn lasts; (d) `leave` of one tab of a group
  of 3, and of 2, with and without renumbering; (e) the tab of a tile (pinned) tiles with a Today tab in both
  layouts, and a tile tab made by `create` + link write tiles; (f) the stored `vivExtData` of a split that Vivaldi
  mixed with its own drop areas, and the pane sizes of 2, 3 and 4 tabs; (g) the rectangle of `#webview-container`
  in a tiled split and with the tab bar left, right, top and bottom. Done when the design says measured or
  corrected for each, and D-1, D-3 and D-8 have their facts.
- [x] **T2.** `RowDragEvents.ts`, `RowDrag` (events, `announce`, prevented release) and the one-line `announce` in
  `FolderDragDrop` and `GridDragging`. Satisfies FR-5, AC-7 (the claim). Done when `tests/shared/dragdrop/RowDrag.test.ts`
  passes with the new cases and the existing tests of both modules are unchanged and green.
- [x] **T3.** `TilingGroup.ts`, `BrowserRuntime.currentWindowData()` and the `TabTiler` extension (`layout`, `join`,
  `leave`, and `untile` that writes `null`). Satisfies FR-2, FR-4 and the
  rules for AC-10, AC-12. Done when `TilingGroup.test.ts` and `TabTiler.test.ts` pass, with the case that `tile(ids)`
  writes what it wrote before, and `SplitView`, `TileLinkCommands` and Peek tests are untouched and green.
- [x] **T4.** `PageEdges.ts`, `DropAreaOverlay.ts` and `src/styles/drag-split.scss`. Satisfies AC-5, AC-6, AC-13, FR-1,
  NFR-1. Done when `PageEdges.test.ts` and `DropAreaOverlay.test.ts` pass (Escape, blur, lost `mouseup`, one frame per
  redraw, no write when the edge is unchanged) and the style test of the repo shows no `:has()` and no transition.
- [ ] **T5.** `SavedPageTab.ts`, `SplitState.ts` and `SplitDrop.ts`. Satisfies AC-10, AC-12, FR-2, FR-3, FR-4. Done when
  `SavedPageTab.test.ts` and `SplitDrop.test.ts` pass, with a case for a tab that leaves a split of two and one for a link
  with no tab, where the page on screen before the drop is the one that is tiled.
- [ ] **T6.** `DragSession.ts`, `DragSplit.ts`, the registration in `src/modules/index.ts`, `src/config.json`,
  `FeatureTexts.ts` and `FeatureGroups.ts`. Satisfies AC-7, AC-11, AC-14, AC-16, NFR-2, NFR-3. Done when
  `DragSession.test.ts`, `DragSplit.test.ts` and `FeatureCatalog.test.ts` pass and `make check` is clean.
- [ ] **T7.** `Driver.dragToPoint` with its test, and the six live scenarios of AC-1, AC-2, AC-8 and AC-9 (side edges and
  top and bottom, with a link and with a tile). Done when each passes on Debian and Windows in the GitHub lab (it has no macOS runner), read in
  `report.json`.
- [ ] **T8.** (owned by the lead) `docs/manual/`, `docs/not-yet.md`, `docs/manual/README.md`, the README, the index and the
  version bump. Done when `make check` passes.
- [ ] **T9.** The manual checklist for AC-15, in Italian: drag a link and a tile with the mouse and with the trackpad
  and watch the area follow without flicker. Done when Tore has done it and says so.

## Step 2: pinned split (after step 1 ships; its design is reviewed first)

- [ ] **T10.** `StoredSplit.ts`: the shape of the bookmark address, encode and decode, at most 4 pages. Satisfies FR-6,
  AC-3. Done when `StoredSplit.test.ts` passes.
- [ ] **T11.** The menu item **Pin split** and **Unpin split**, with the same rules as the item of the tab menu.
  Satisfies FR-6.
- [ ] **T12.** The row of a pinned split in the folders section, through the shared way decided in the step 2 design,
  with the icons of its pages and the rename and icon of 027. Satisfies US-4.
- [ ] **T13.** The click: open or find each page, then tile with the stored order and direction. Satisfies FR-7, AC-4. Done
  when `a pinned split reopens its pages tiled` passes in the lab.
- [ ] **T14.** Docs and version (the lead), and the checklist if a `manual` criterion is added.
