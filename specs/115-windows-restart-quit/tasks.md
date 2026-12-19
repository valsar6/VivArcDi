# 115 Restart the lab Vivaldi on Windows after a full run: tasks

| | |
|---|---|
| Status | Approved |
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
- [ ] **T4.** The lab runs of NFR-4: 8 Windows and 2 Debian full-catalog dispatches of T3's commit, with Tore's
  agreement. Satisfies AC-7 and NFR-4. Done when the restart scenario passes in all 10, no check fails that
  passes on `main`, and the pull request names the runs.
- [ ] **T5.** Mark the spec `Implemented` in its header and in `specs/README.md`. Done when T1 to T4 are
  merged. This spec has no `manual` criterion, so no manual checklist.
