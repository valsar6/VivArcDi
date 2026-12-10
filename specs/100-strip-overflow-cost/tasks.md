# 100 Strip overflow measures only when the tabs change: tasks

| | |
|---|---|
| Status | Superseded |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Not done after T1: the spec is superseded, see [spec.md](spec.md). The code of T2 and T3 is in
the closed pull request #503.

Ordered, small and independently reviewable. Each task names the acceptance criteria it satisfies
and is done when its check passes.

- [x] **T1.** Read-only probe on a lab Vivaldi (`npm run live -- --probe`, with Tore's agreement):
  with enough tabs to overflow the strip, record the mutations inside the strip (type, target,
  attribute) and the strip's `scrollHeight`, `clientHeight` and `ResizeObserver` entries while a tab
  is hovered, focused, activated, added, hidden, moved with `chrome.tabs.move` and closed, while the
  window is resized, and after `--vivarcdi-strip-overflow` is written on the column. Answers Q-1.
  Done when the findings are written in the design's Vivaldi interface section, and the design is
  amended and approved again if a fact does not hold.
- [ ] **T2.** Before any change of the code, tests of the behaviors that the current document
  observer gives and the new watchers must keep: a measure after tabs are added, removed, hidden or
  moved, after the strip changes size, after Vivaldi replaces the strip or the column, and the
  reserved height removed and the watchers disconnected on stop. They drive `StripOverflow` with its
  default watchers through fake `MutationObserver` and `ResizeObserver` globals that deliver records
  as a browser would, so they do not depend on how the module observes. Done when they pass on the
  current code; the tests of AC-1 to AC-3 are written in the same file and fail on it.
- [ ] **T3.** `StripWatchers.ts` with the strip content, strip size and replacement watchers, and
  `StripOverflow.ts` moved to them; tests `does not measure for changes outside the tab strip`,
  `does not measure for a change of tab state`, `does not measure again after writing the reserved
  height`, `follows a replaced tab strip`, with `sets the strip height on the column` and `updates
  the strip height when the tabs change` kept. Satisfies AC-1 to AC-4 and AC-6. Done when
  `make check` passes.
- [ ] **T4.** Live scenario `the reserved height follows a window resize`, added with the design so
  that the approved spec has it, as for 096. Satisfies AC-5. Done when it passes with `npm run live`
  on the T3 code together with the 053 scenarios, with Tore's agreement.
- [ ] **T5.** Patch version bump on the `fix/` branch, read from `main` right before the bump.
- [ ] **T6.** Run the A/B benchmark again on the built branch (10 runs per condition and 3 CPU
  profiles) and compare with the run of 2026-12-09. Satisfies AC-7, NFR-1 and NFR-2. Done when the
  self time of the strip measure is at most 20 ms per run and the interaction script time with
  VivArcDi has dropped by at least 100 ms.
- [ ] **T7.** Write the manual verification checklist for Tore from AC-7 and a short check that the
  single scroll still looks as in 053.
