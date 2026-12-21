# 115 Restart the lab Vivaldi on Windows after a full run: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `test/115-windows-restart-quit` from `origin/main`, one worktree, one commit per task. A lab change
keeps the version, as 112 and 114 did: no payload version bump. The lab workflow only with Tore's agreement,
and never `npm run live` on Tore's Mac.

- [x] **T1.** `scripts/live/ProfileProcesses.ts` with `list`, `stopTree`, `kill`, `waitUntilFree` and
  `describe`, `fakeProcessTable` in `tests/live/fakes.ts`, and the test of AC-5 red first in
  `tests/live/ProfileProcesses.test.ts`. Satisfies AC-5 (FR-5). Done when
  `node --import tsx --test tests/live/ProfileProcesses.test.ts` passes.
- [x] **T2.** `VivaldiProcess.start` and `stop` with `StartOptions.processes`, the wiring in `cli.ts`, and the
  tests of AC-4 and AC-6 red first in `tests/live/VivaldiProcess.test.ts`. Satisfies AC-4 and AC-6 (FR-1,
  FR-4, FR-6). Done when `node --import tsx --test tests/live/VivaldiProcess.test.ts` passes.
- [x] **T3.** `LabRestart.#quit` with the count in the note and the wait until the profile is free,
  `RestartParts.profileProcesses` and `profileWaitMs`, the tests of AC-1 to AC-3 red first and the changed
  test of 112 AC-4, the header of 112 and the rows of `docs/architecture.md`. Satisfies AC-1 to AC-3 (FR-1
  to FR-3). Done when `node --import tsx --test tests/live/LabRestart.test.ts tests/live/LiveRun.test.ts
  tests/live/VivaldiProcess.test.ts tests/live/ProfileProcesses.test.ts tests/structure/*.test.ts` passes
  and `npx tsc --noEmit` and `npx eslint scripts/live tests/live` are clean.
- [x] **T4.** The lab runs of NFR-4: 8 Windows and 2 Debian full-catalog dispatches of the commit of T8, with Tore's agreement. A first round on T3's commit (50553495721 to 50553567211) failed the restart in
  all 8 Windows runs, which led to the amendment. Satisfies AC-7 and NFR-4. Done when the restart scenario passes in all 10, no check fails that
  passes on `main`, and the pull request names the runs. Second round on 2669a741 (50642996531 to
  50643152312): the restart passed in all 10.
- [x] **T5.** Mark the spec `Implemented` in its header and in `specs/README.md`. Done when T1 to T4 and T6
  to T8 are merged. This spec has no `manual` criterion, so no manual checklist.

### Amendment of 2026-12-20

Same branch and pull request (#660). T6 first: it decided that T9 does not run. T7 and T8 are independent.

- [x] **T6.** The probe of the design on the throwaway branch `test/115-updater-probe`: run A (updater deleted)
  and run B (updater kept, ended by pid), one Windows full-catalog dispatch each, with Tore's agreement. Done
  when the warnings of run A and the kill of run B are written in the pull request and in the spec section
  (FR-11 kept, or AC-12 struck out). The branch is deleted afterwards. Runs 50613473426 (A) and 50615122158
  (B): AC-12 struck out.
- [x] **T7.** `lab.py`: `file_version`, the version check before the copy, the naming after the executable's
  version, `strip_updates`, the notes in the result; the tests of AC-8 to AC-10 red first in
  `tests/live/test_lab.py`. Satisfies AC-8 to AC-10 (FR-7 to FR-9, NFR-5). Done when
  `python3 -m unittest discover -s tests/live -p 'test_lab.py'` passes.
- [x] **T8.** `StagedUpdate.ts`, `LabBuild.notes`, the end-of-run check in `LiveRun.ts` and its wiring in
  `cli.ts`; the test of AC-11 red first. Satisfies AC-11 (FR-10). Done when
  `node --import tsx --test tests/live/LiveRun.test.ts tests/live/StagedUpdate.test.ts` passes and
  `npx tsc --noEmit` and `npx eslint scripts/live tests/live` are clean.
- ~~**T9.** Only if T6 measured a warning: `UpdaterStop` and its calls, `lab.py` keeping the updater, the
  test of AC-12 red first. Satisfies AC-12 (FR-11). Done when
  `node --import tsx --test tests/live/UpdaterStop.test.ts tests/live/LabRestart.test.ts` passes.~~ Skipped:
  T6 struck out FR-11 and AC-12.
