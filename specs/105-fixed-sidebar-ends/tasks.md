# 105 Fixed top and bottom of the sidebar: tasks

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-11 (in chat: "approvo tutto"). Amended 2026-12-11 after T1 (Tore, in chat): T1 rerun with Favorites, T3 bottom end, T4 fill |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/105-fixed-sidebar-ends` from `origin/main`, minor version bump (T7). Test-first: each
`auto:` test is written and seen to fail before its code, with the name verbatim; scenario names are the
`live:` checks verbatim. Every task ends green on its own tests, `npm run lint` and `npm run typecheck`.
One implementer per task, one commit each, integrated with `git cherry-pick`.

The pull request that approves 105 stays Draft until T5 is on it: approving the spec makes
`every live check has a scenario` (`tests/live/LiveChecks.test.ts`) expect the eight new scenarios.

## Order and parallel work

```text
T1 probe (alone) -> T2 top host -> T3 fixed ends
                 -> T4 styles
                 -> T5 scenarios
T3, T4, T5 -> T6 lab -> T7 docs and version -> T8 benchmark -> T9 manual checklist
```

- **In parallel (own worktree, same base commit, after T1):** T2, T4 and T5; T3 starts from T2's commit
  (it reads the top host selector) and runs in parallel with T4 and T5.
- **Alone:** T1, T6, T8.
- **Lead:** T1 (with Tore), T6 (with Tore), T7, T8 (with Tore), T9.
- `npm run live` runs only with Tore's agreement.

| Task | Files |
|---|---|
| T2 | `src/core/dom/TabBarAnchor.ts`, `src/modules/favorites/{BookmarkFavorites,PinnedFavorites,FirstTileArea}.ts`, `tests/core/dom/TabBarAnchor.test.ts` |
| T3 | `src/modules/columnscroll/{FixedEnds,ColumnMark,ColumnScroll}.ts`, `src/shared/tabs/TabBarMarks.ts`, `src/modules/toolbarwaves/CompactWaveMark.ts`, `tests/modules/columnscroll/{FixedEnds,ColumnScroll}.test.ts` |
| T4 | `src/styles/column-scroll.scss`, `src/styles/_tokens.scss`, `tests/styles/ColumnScroll.test.ts` |
| T5 | `tests/live/scenarios/fixedEnds.ts`, eight new `.live.ts`, `favorites-and-footer-stay-fixed-while-the-column-scrolls.live.ts` |

## Tasks

- [ ] **T1. Probe on the lab (design, Probe).** First run on `origin/main`, macOS lab and Debian
  container, 2026-12-11: findings in [T1 findings](design.md#t1-findings), the design amended and
  approved again the same day. Left: rerun the amended [probe.js](probe.js) with the temporary scenario
  of [Favorites for the probe](design.md#favorites-for-the-probe) (`npm run live -- --only probe-105`)
  on both systems, check `tileCount` is 3 and `elapsedMs` is under 30 000 with no wave `skipped`, and
  record the verdict of the tiles and the top host in the findings. Done when it is recorded and the tiles
  risk of the design reads as measured.
- [ ] **T2. Top host for the tiles (FR-1, Q-1).** `AnchorPlace`, `TOP_PLACE` and the second host as in
  [TabBarAnchor](design.md#tabbaranchor-a-top-host-fr-1-q-1); the three Favorites call sites pass
  `TOP_PLACE`. Tests in `tests/core/dom/TabBarAnchor.test.ts`:
  `the Favorites sections go to a top host before the list host`, plus the existing anchor tests with
  both hosts (each host removed with its last section, both out of a horizontal bar, mark written once).
  Done when those and the tests of the Favorites module pass.
- [ ] **T3. Fixed ends (FR-2, FR-5, FR-7, FR-8, NFR-3, NFR-4, AC-10).** `FixedEnds`, `ColumnMark.follow`,
  the wiring in `ColumnScroll` and `BOTTOM_FOOTER` in `TabBarMarks.ts`, as in the design, with
  `--vivarcdi-fixed-bottom-end` at 0 while the column does not overflow (amended after T1). Tests:
  `leaves the top and bottom of the sidebar untouched when the selectors do not match` in
  `tests/modules/columnscroll/ColumnScroll.test.ts`; `the fixed ends follow a new column`,
  `the fixed ends write a height only when it changes` and
  `the fixed ends mark only the toolbars that are children of the column` in
  `tests/modules/columnscroll/FixedEnds.test.ts`, with a fake `SizeWatcher`; the bottom end rule is
  checked inside `the fixed ends write a height only when it changes`. Done when they pass with the
  existing column scroll and compact wave tests.
- [ ] **T4. Styles (FR-1 to FR-5, NFR-2, AC-11).** The tokens and rules of
  [column-scroll.scss](design.md#styles-column-scrollscss-fr-1-to-fr-5-nfr-2): the fill is
  `var(--vivarcdi-space, var(--colorBg))`, opaque also with the sidebar look off, (`--colorTabBar` is empty, T1), and no rule for
  the compact footer (it stays on the row, T1). Test `the fixed top and bottom of the sidebar take the press` in
  `tests/styles/ColumnScroll.test.ts`: the compiled styles give `no-drag` to the controls of both marked
  toolbars, to `[data-vivarcdi-anchor]` and to the Library footer. Done when it passes and
  `every column scroll rule applies only under the mark`, `WholeWindowInvalidations` and `StyleRecalcs`
  stay green.
- [ ] **T5. Live scenarios (AC-1 to AC-9).** The helper and the eight scenarios of the
  [table](design.md#live-scenarios-ac-1-to-ac-9), `spec: '105'`, names verbatim:
  `the top toolbar stays fixed while the column scrolls`,
  `the bottom toolbar stays fixed while the column scrolls`,
  `the bottom toolbar stays at the edge when the list fits`,
  `the scroll bar stays between the top and bottom of the sidebar`,
  `the list never covers the top and bottom of the sidebar`,
  `the top and bottom of the sidebar stay fixed after a window resize`,
  `the top and bottom of the sidebar stay fixed in the compact bar`,
  `the top and bottom of the sidebar stay fixed after the tab bar changes side`; and the fix of
  `favorites and footer stay fixed while the column scrolls` (FR-9, still `spec: '053'`). Done when
  `npm test` is green (the catalog test loads them).
- [ ] **T6. Lab (AC-1 to AC-9, NFR-1).** On the integrated branch, macOS lab and Debian container:
  `npm run live -- --only 105`, the 053 scenarios (`--only 053`), `tab list scrolls in the compact bar`,
  `the Favorites preview matches the drop`, `a dropped tab shows once in the favorites`, the compact
  Breaking wave scenarios of 076 and the popup scenarios that scroll the list; then the probe again
  (step 5 of the design). Classify each failure as product, scenario or lab. Done when the results are
  in the pull request.
- [ ] **T7. Documentation, changelog and version (lead).** The manual says that the top and the bottom
  of the sidebar stay fixed; `docs/architecture.md` names `FixedEnds` and the top host; a `CHANGELOG.md`
  entry; minor bump in `package.json` and `installer/vivarcdi/__init__.py`, read from `main` right before
  the bump (0.92.9 at the time of the design, so 0.93.0). Done when `npm test` (docs tests) is green.
- [ ] **T8. Invalidation benchmark (AC-12, NFR-3).** The benchmark of 101 (vertical tab bar, 30 cycles)
  on the built branch against the last run before the change. Done when the restyled elements and the
  recalculations are in the pull request with the difference in percent.
- [ ] **T9. Manual verification checklist for Tore (AC-12, AC-13).** In Italian, for macOS and Debian:
  scroll a long list in Arc Light and in a dark theme, tab bar left and right, expanded, compact and
  compact with hover, in each wave; check A and B stay fixed with no gap and no row showing through, the
  scroll bar only beside the list, a short list with B at the edge; drag a tab in the list, a tab into
  the Favorites and a tile to reorder; drag the window by an empty part of A and B; read the T8 numbers
  against 1.4%. Tore runs it; the spec stays `Approved` until then.
