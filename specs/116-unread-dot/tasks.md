# 116 Unread dot on Favorite tiles: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/unread-dot` from `origin/main` (a feature: minor bump). Each implementer works in its own
worktree from the same base commit and returns one commit; the checks are written red first. Only the lead
bumps the version (T7). `npm run live` and the lab workflow only with Tore's agreement.

Order and parallelism: **T1 then T2 then T3** are one chain (one implementer, in order). **T4** and **T5**
need only the mark name `data-vivarcdi-unread` and run in parallel with the chain, each in its own worktree.
**T6** runs alone after T1 to T5 are merged. **T7** is the lead's. **T8** is last.

Amendment of 2026-12-23, branch `test/116-automate-checklist` (no version change): **T9 then T10**, one
implementer, in order; **T11** is the lead's.

- [x] **T1.** `src/modules/unreaddot/UnreadRule.ts` and `UnreadTiles.ts`, with
  `tests/modules/unreaddot/UnreadRule.test.ts` and `UnreadTiles.test.ts`. Satisfies AC-3, AC-7, AC-12
  (FR-2, FR-5, FR-6, FR-10). Done when `node --import tsx --test tests/modules/unreaddot/*.test.ts` passes.
  Done: written red (modules missing), then green: 6 tests pass in the two files; `npx tsc --noEmit` and
  `npx eslint src/modules/unreaddot tests/modules/unreaddot` are clean.
- [x] **T2.** `src/modules/unreaddot/UnreadDot.ts`, `DotMarks.ts`, `TileRedraws.ts`, `TabEvents.ts` and
  `tests/modules/unreaddot/fakes.ts`, `UnreadDot.test.ts` (AC-2, AC-4, AC-8, AC-11, AC-13, AC-14, AC-15,
  AC-18). Satisfies those criteria (FR-3, FR-4, FR-7, FR-9, FR-11, FR-12, NFR-1, NFR-2). Done when the
  folder's tests pass and `npx tsc --noEmit` and `npx eslint src/modules/unreaddot tests/modules/unreaddot`
  are clean.
  Done: written red (`UnreadDot.js` missing), then green: 18 tests pass in the folder; `npx tsc --noEmit` and
  `npx eslint src/modules/unreaddot tests/modules/unreaddot` are clean. The registry half of AC-2 and AC-18
  comes with T3. `TileRedraws` takes `(root, onDrawn)`: the `document` of the design was unused.
- [x] **T3.** Register and list the module: `src/modules/index.ts`, `src/config.json` (`enabled: false` and the
  style), `src/settings/sections/FeatureTexts.ts`, `src/settings/FeatureGroups.ts`,
  `tests/settings/FeatureCatalog.test.ts`, and the test of AC-1 and AC-18's registry half in
  `UnreadDot.test.ts`. Satisfies AC-1, AC-16, AC-17 (existing test), FR-1, FR-13. Done when
  `node --import tsx --test tests/settings/*.test.ts tests/core/boot/options/*.test.ts tests/loader/*.test.ts tests/structure/*.test.ts tests/modules/unreaddot/*.test.ts`
  passes.
  Done: written red (4 tests failed before the registration), then green: the listed folders pass, 233 tests;
  `npx tsc --noEmit` and `npx eslint` on `src/modules`, `src/settings`, `tests/settings`, `tests/modules/unreaddot`
  are clean. `styles/unread-dot.css` is listed; `tests/styles/WholeWindowInvalidations` and `StyleRecalcs`
  fail only until T4 adds `src/styles/unread-dot.scss`.
- [x] **T4.** `src/styles/unread-dot.scss`, the tokens in `src/styles/_tokens.scss`, and
  `tests/styles/UnreadDot.test.ts` (`the unread dot style applies only to a marked tile`). Satisfies FR-8 and
  NFR-4 (look measured in T6). Done when `node --import tsx --test tests/styles/*.test.ts` passes and
  `npx stylelint src/styles/unread-dot.scss` is clean. Runs in parallel with T1 to T3. Done: the style tests pass (134), stylelint clean.
- [x] **T5.** `tests/live/scenarios/unreadDot.ts` (`withUnreadDot`, `startTitleSite`) and the four scenarios
  `a tile shows a dot while its page title has a count`, `a pinned tile shows the dot like a Favorite`,
  `the dot stays after the favorites are rebuilt`, `the dot sits at the bottom right of the tile`. Satisfies
  AC-5, AC-6, AC-9, AC-10 (written red against `main`, green only after T1 to T4). Done when
  `npx tsc --noEmit` and `npx eslint tests/live` are clean and `tests/structure/*.test.ts` passes. Runs in
  parallel with T1 to T4. Done: tsc and eslint clean, the structure tests pass (82); not yet run in the lab.
- [x] **T6.** The lab run of the four scenarios (`npm run live -- <name>` or the lab workflow of 106 with
  `only`), on the merged T1 to T5, with Tore's agreement; fix the three style tokens from the measured
  boxes and report the tile height below which the dot touches the minus. Satisfies AC-5, AC-6, AC-9, AC-10
  and the open inferences (Q-8 title on discard, compact mode). Done when the four pass on Debian and
  Windows, or each failure is classified as product, scenario or lab.
  Done on 2b274b28: GitHub lab runs 51218035113 (Debian) and 51218506676 (Windows), 3 each, all four
  scenarios pass 3 of 3; AC-10 passes with the design's tokens (8 px dot, 2 px and 4 px insets), so they
  stay. On the 44 px tile the free band under the 24 px minus is 10 px: a `tileHeight` below 44 px can make
  the dot touch the minus on hover (inferred, not measured). Q-8 (title of a discarded tab) not measured.
- [x] **T7.** Lead: bump `package.json` and `installer/vivarcdi/__init__.py` one minor above the version on
  `main` read right before (0.111.2 today), `docs/manual/tab-bar.md` and `docs/manual/settings.md` (the
  dot and the restart note), `docs/architecture.md` (module list), remove the 116 row of `docs/not-yet.md`,
  and set the spec and design to `Implemented` in the headers and in `specs/README.md` once T1 to T6 are
  merged. Done when `make check` passes.
- [x] **T8.** Superseded on 2026-12-23: Tore asked to automate the checklist on the live lab instead (the
  amendment of the spec). T9 to T11 replace it; no manual checklist remains.
- [x] **T9.** The private window of the lab: `PrivateWindow` and `privateWindow()` in `LabControl` and
  `LabRestart`, passed through by `LiveRun`, with tests in `tests/live/LabRestart.test.ts`:
  `a private window opens a new window target and starts the payload there`,
  `a private window names the stage that failed and the targets it saw`,
  `a private window left open is closed once at the end of the run`. Done when the tests pass.
  Done on 37f73c2e plus this commit: the three tests pass in `tests/live/LabRestart.test.ts` (16 in the file);
  `npx tsc --noEmit` and `npx eslint scripts/live tests/live` are clean. The tests were written after the code
  (no red run). The opening lives in `scripts/live/PrivateWindows.ts`; `RestartParts` moved to
  `scripts/live/RestartParts.ts` (re-exported) to keep `LabRestart.ts` under 200 lines. Not run on a real Vivaldi.
- [x] **T10.** The four scenarios of AC-19 to AC-22 (design, amendment) and the move of `layoutOf`,
  `overlaps` and `describe` to `unreadDot.ts`. Done when `tests/live/LiveChecks.test.ts` and the structure
  tests pass.
  Done on 8d4852da plus this commit: `tests/live/LiveChecks.test.ts`, `ScenarioPauses.test.ts`, `LabRestart.test.ts`
  and the structure tests pass (137); `npx tsc --noEmit` and `npx eslint tests/live scripts/live` are clean. The
  theme and colour helpers are in `tests/live/scenarios/dotTheme.ts`. AC-19 watches the private window for one
  second with a 100 ms poll in the page (no fixed pause over 500 ms). Not run in the lab.
- [x] **T11.** Lead: GitHub lab runs of spec 116 on Debian and Windows, 3 each. Done when the eight scenarios
  pass 3 of 3 on both.
  Done on 2026-12-29: the eight scenarios pass 3 of 3 on Debian (Vivaldi 8.3.4191.64) and on Windows
  (8.3.4191.57). The first runs, 52517285469 and 52517291372, failed AC-19, AC-21 and AC-22 for flaws of the lab
  and the scenarios. After the fixes: AC-10, AC-19 and AC-22 in 52518415602 and 52518447358, AC-21 in 52519682443
  and 52519702740. The other four passed in the first runs. A private window is its own `window.html` target.
  The contrast of the dot is 4.30:1 (Debian) and 5.16:1 (Windows) on the light theme "Subtle", and 3.72:1 on
  the dark theme "Private".
