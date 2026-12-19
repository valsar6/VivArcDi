# 112 Restart Vivaldi on the same lab profile: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/112-<name>` from `origin/main` for tasks that change `scripts/live/` or add scenarios,
`test/112-<spec>` for a conversion that touches only tests, scenarios and `specs/`, one worktree per task,
one commit per task. The lead owns the pull-request merges and the order at the borders of the annex
([110 merging the annex](../110-automate-manual/design.md#merging-the-annex)). Each conversion follows
[the rule of one conversion](../110-automate-manual/design.md#the-rule-of-one-conversion): open the closest
existing check, red first, then green, then the check column of its spec and the annex state of its row,
nothing else of that spec. `npm run live` only with Tore's agreement; otherwise the pull request says so and
stays Draft. The lab runs only the scenario names of the task (`npm run live -- <name>`). The restart
changes the lab, not the payload: no payload version bump unless a task touches `src/`.

## Structure tests (run alone, first)

- [x] **T1.** Parametrize `tests/structure/support/ConversionAnnex.ts` and `ConversionAudit.ts` (wave
  heading, `AuditProfile`, state `Deferred`, the rule that a `Deferred` row keeps its check `manual`) and
  add the wave-2 tests to `tests/structure/SpecConversions.test.ts`, red first. Satisfies AC-10 to AC-12.
  Done when the wave-1 tests pass unchanged, the three wave-2 tests pass on the annex of this spec, and each
  fails when one row is changed (wrong count, a `Deferred` row with a made-up `auto:` name, a `Converted`
  row naming a missing test).

## The restart capability (after T1; T2 alone, then T3)

- [x] **T2.** `scripts/live/LabRestart.ts`, `LabControl`, the `RestartError` of the stages, the processes
  list of `LiveRun`, the multi-process `#collectCrashReports`, `Scenario.run(driver, lab)` and the
  `ScenarioCheck` wiring, `VivaldiProcess` quit through `Browser.close` with the 15 s grace and the
  fallback note. Tests in `tests/live/LabRestart.test.ts` with the names of AC-1 to AC-7 and the AC-8 test
  in `tests/live/LiveRun.test.ts`, each red first. Satisfies AC-1 to AC-8. Done when
  `node --import tsx --test tests/live/LabRestart.test.ts tests/live/LiveRun.test.ts` passes, `npx tsc
  --noEmit` and `npx eslint scripts/live tests/live` are clean, and a run with no restart writes the same
  report as before (AC-8).
- [x] **T16 (amendment of 2026-12-19).** In `scripts/live/LabRestart.ts` and `PayloadInjector.ts`: the stage
  `interface` and `PayloadInjector.start` for a relaunch, with no reload, and `interfaceWaitMs` in
  `RestartParts`; the first launch unchanged; the import is Q-6 (b), the copy deployed by 083. Tests of AC-14
  to AC-16 in `tests/live/LabRestart.test.ts`, red first, and the fakes of AC-2 and AC-6 updated. Satisfies
  AC-14 to AC-16 (FR-13 to FR-16). Branch `test/112-restart-start`, as T2: a lab change keeps the version.
  Done when `node --import tsx --test tests/live/LabRestart.test.ts tests/live/LiveRun.test.ts` passes and
  `npx tsc --noEmit` and `npx eslint scripts/live tests/live` are clean.
- [x] **T3.** The scenario `the-lab-restarts-vivaldi-on-the-same-profile.live.ts` (`spec: '112'`): pin a
  tab, restart, assert the new process booted, the window size and the pinned tab. Satisfies AC-9. T3 needs
  T2 and T16. Done when the scenario compiles and its name is the check column of AC-9; it runs on a lab
  Vivaldi only with Tore's agreement. This is where Q-3's flush risk is measured: record the result in the
  pull request. After the scenario pins its tab, it waits for the tab to finish loading and lets the
  session save it before the restart: a restart sent less than 1 s after the tab loaded lost the pinned tab
  (run 50478705227). After T16 it proves NFR-7: 8 Windows and 2 Debian dispatches, each its own, named in the
  pull request; if they end at `inject` with a refusal, T16's pull request or a follow-up switches to Q-6 (b)
  as the design says.

## Wave 2 (T4 to T12: parallel, one worktree per spec, all from the base commit after T3)

Every task below is independent. They edit different specs and different annex rows; a scenario uses
`lab.restart()` once and asserts everything of its criterion after it. A task that finds the closest
existing check useless adds its own and says so in the annex notes.

- [ ] **T4. Spec 003, AC-18.** Favorites and pinned tabs keep their tabs and pages across a restart.
- [ ] **T5. Spec 004, AC-8.** The archive lists earlier entries after a restart.
- [ ] **T6. Spec 007, AC-11.** The last-opened dates are kept after a restart.
- [ ] **T7. Spec 010, AC-12.** The open folders of each workspace as left, after a restart.
- [ ] **T8. Spec 011, AC-15.** Each workspace collapsed or open as left, after a restart.
- [ ] **T9. Spec 020, AC-12.** Split into its three sub-checks; the tile after a restart through
  `lab.restart()`. State `Converted`, or `Converted, part manual` with `manual part:` in the notes.
- [ ] **T10. Spec 027, AC-1.** A renamed pinned row shows the new name after a restart.
- [ ] **T11. Spec 056, AC-13.** The saved-tab row menu and edit dialog, opened by a dispatched
  `contextmenu`, edit a tab; the row shows the edit after a restart.
- [ ] **T12. Spec 059, AC-21.** Each pinned tab and Favorite keeps its page and each workspace its pinned
  tabs after a restart.

Done for each of T4 to T12: the criterion's check column names the new scenario or test verbatim, its annex
row says `Converted` (or `Converted, part manual`), and `npx tsx --test tests/structure/SpecConversions.test.ts`
passes. T4 to T12 need T3 merged.

## After wave 2 (run alone)

- [ ] **T13.** The lead merges the conversion pull requests one at a time and resolves the borders of the
  annex. Done when the structure tests pass on the merged branch and the annex has no `Planned` row except
  those the pull requests explain.
- [ ] **T14.** Report to Tore the cost of wave 2 (time, lab runs, the flush result of T3, limits met) so
  that he chooses the next wave (second window, installer in the lab). No spec is written by this task.
- [ ] **T15.** Set the status of the spec, design and tasks to `Implemented` and the index row, when T1 to
  T13 and T16 are merged. Done when the index and the headers agree.

No `manual` acceptance criterion: no manual checklist task. AC-13 is a test that exists today.
