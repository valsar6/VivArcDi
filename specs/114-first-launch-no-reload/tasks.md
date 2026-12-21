# 114 Start the lab payload on the first launch without a reload: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `test/114-first-launch-no-reload` from `origin/main`, one worktree, one commit per task. A lab change
keeps the version, as 112 T2 and T16 did: no payload version bump. `npm run live` and the lab workflow only
with Tore's agreement.

- [x] **T1.** The first launch through `interface` and `inject` in `scripts/live/LabRestart.ts`, `start()`
  alone in `PayloadInjector.ts`, the neutral message in `RestoredInterface.ts`, `servePayload` out of
  `LiveRun.ts` and `cli.ts`, `PayloadServer.ts` and its tests deleted, `answerLabWindow` in
  `tests/live/fakes.ts`, the tests of AC-1 to AC-4 red first, the changed tests of the design, the headers
  of 046, 083 and 112 and the AC-3 row of 112 (FR-8), and the row of `docs/architecture.md`. Satisfies AC-1
  to AC-4 (FR-1 to FR-8). Done when
  `node --import tsx --test tests/live/LabRestart.test.ts tests/live/LiveRun.test.ts tests/structure/*.test.ts`
  passes and `npx tsc --noEmit` and `npx eslint scripts/live tests/live` are clean.
  Branch `test/114-first-launch-no-reload`.
- [x] **T2.** The lab runs of NFR-4: 8 Windows and 2 Debian full-catalog dispatches of T1's commit, the
  checks that fail dispatched again on `main`; with Tore's agreement. The local macOS run is struck out
  (Tore, 2026-12-21): lab runs go to GitHub only, and a macOS run, if one is needed, goes to the self-hosted
  macOS runner as `package-macos` does. Satisfies AC-5 and NFR-4. Done when no run has a broken first
  launch, no check fails that passes on `main`, and the pull request names the runs.
  Runs on d1b861ac (50769711677 to 50769945686): no broken first launch, the restart passed in all 10; every
  check that failed also fails in the full runs of `main` (50523816148, 50523822385, 50523829223); the
  reruns on `main` 50773381451 (Windows) and 50773409541 (Debian), 3 each, fail dragging a tile 3 of 3.
- [x] **T3.** Mark the spec `Implemented` in its header and in `specs/README.md`. Done when T1 and T2 are
  merged. This spec has no `manual` criterion, so no manual checklist.
