# 101 Fewer style recalculations in the sidebar: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. Each task names the acceptance criteria it satisfies
and is done when its check passes. Tests come before the code they check.

- [x] **T1.** Read-only probe on the benchmark's lab Vivaldi with the vertical tab bar: whether the
  space header and the New Tab row are inside `#tabs-tabbar-container`, and the `CSSTransition`s
  (element, property) that run while the window is resized and tabs are opened, closed, activated
  and hovered. Done when the findings are in the design and any missing rule is added to its
  tables, with the design approved again if it changes.
- [x] **T2.** Before/after material: a computed-style snapshot and a screenshot of the narrow
  tab bar, the single column with the Library, the compact Breaking wave, the clear row under
  pinned tabs and an active row and tile, taken on the current code. Needed by AC-4, AC-5 and T8.
- [x] **T3.** Tests first: `no style rule puts :has on the window, the tab bar or the column` (fails
  on the current styles), one test per new mark (fail), and the two live scenarios. Done when they
  fail for the expected reason.
- [x] **T4.** The three marks in `CompactWaveMark`, `ClearSeparator` and `StripOverflow`. Done when
  the mark tests pass and `make check` passes except AC-1, which turns green with T5.
- [x] **T5.** The five rules of the first table move to the marks, and the style tests that pin the
  old selectors follow. Satisfies AC-1. Done when `make check` passes and the match-set diff on the
  lab finds the same elements for the old and the new selectors.
- [x] **T6.** The transitions of the second table. Done when `make check` passes and the live
  scenarios pass on the benchmark's lab. Satisfies AC-2 and AC-3.
- [x] **T7.** Patch version bump on the `fix/` branch, read from `main` right before the bump.
- [x] **T8.** Invalidation benchmark on the built branch, once with T5 only and once with T5 and
  T6, against 2026-12-09; the T2 snapshot again, compared with t2-diff. Satisfies AC-7 and
  supports AC-4 to AC-6. Done when the gain of AC-7 is reached, `t2-diff` shows only the
  transition changes and the live scenarios of 053, 076 and 097 pass on the lab as on 0.91.1.
- [x] **T9.** Manual verification checklist for Tore from AC-4 to AC-7, with the docked panel dragged
  and the toolbar buttons of the Breaking wave seen with a wide and a narrow tab bar.
