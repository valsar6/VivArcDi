# 047 Snapshot watch: tasks

| | |
|---|---|
| Status | Approved, Tore, 2026-11-18; amendment Q-5 tasks approved by Tore, 2026-12-05; amendment Q-6 tasks NOT approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. Each task names the acceptance criteria it satisfies
and is done when its check passes. Starts after #184 is merged.

- [x] **T1.** `DebianVersion` and `AptIndex` with a fixture `Packages` file. Satisfies AC-1. Done when
  `picks the newest package of a channel from the apt index` passes.
- [x] **T2.** `PackageFetcher`: download, SHA256 check, `dpkg-deb -x`. Satisfies AC-2. Done when
  `refuses a package whose checksum differs` passes.
- [x] **T3.** `lab.py prepare --version`, and `--vivaldi-version` and `--no-sandbox` in the live CLI.
  Satisfies AC-3. Done when `test_lab_uses_the_given_version_for_an_unpacked_build` passes.
- [x] **T4.** DOM dump in `LiveRun` and `--password-store=basic` in `VivaldiProcess`. Satisfies AC-4.
  Done when `harness saves a dom dump on a failed check` passes.
- [x] **T5.** `IssueText` and `IssueTracker` with a fake `fetch`. Satisfies AC-5, AC-6, AC-7. Done
  when `a failed run opens one issue per channel and version`, `a failed run comments on the open
  issue` and `a passing run closes the open issue of its channel` pass.
- [x] **T6.** `WatchRun` and `cli.ts`, job summary; `npm run watch`. Satisfies AC-8. Done when
  `failures before the checks are labelled infrastructure` passes.
- [x] **T7.** The workflow, first with `workflow_dispatch` only; dispatch it on the branch for both
  channels and fix what the runner reveals. Then enable the schedule. Satisfies AC-9.
- [x] **T8.** `docs/architecture.md`, `CONTRIBUTING.md` and the skill notes on the watch.
- [x] **T9.** Write the manual verification checklist for Tore from AC-9, AC-10 and AC-11.

## Amendment Q-5

See [the design](design.md#amendment-q-5-pin-the-loaded-extensions-waiting-for-approval-not-approved).
Test first: write the named test, see it fail, then the code. Tooling, so no version bump. T10 to T13
run one after the other, in this order; none runs in parallel.

- [x] **T10.** `scripts/live/ExtensionPinner.ts` with `namesOf` and `pin`, the page states and the
  log lines. Satisfies AC-13. Done when `pins the loaded extensions to the toolbar` passes.
- [x] **T11.** `LiveRunParts.pinExtensions`, the call in `LiveRun.#open` and the wiring in `cli.ts`;
  the `harness` of `tests/live/LiveRun.test.ts` gets a no-op default. Satisfies AC-13 and AC-14. Done
  when `runs the checks when extensions cannot be pinned` passes.
- [x] **T12.** Lead: add `ExtensionPinner` to the live harness table of `docs/architecture.md`.
- [ ] **T13.** Write the manual verification checklist for Tore, in Italian, from AC-15: dispatch
  `snapshot-watch` with `channel: both` from the branch, then check in both job logs and reports that
  no failure says the address field has no extension shortcut, and read the pin log line (pinned on
  snapshot, expected unsupported on stable). The dispatch uses the real issue tracker, so it may
  open, comment on or close the watch issues.

## Amendment Q-6

See [the design](design.md#amendment-q-6-a-run-that-does-not-finish). Not to be started until Tore
approves that design. Test first: write the named test, see it fail, then the code. Tooling, so no
version bump. T14 to T18 run one after the other, in this order; none runs in parallel.

- [ ] **T14.** `scripts/watch/LiveHarness.ts`: process group, stop on abort, forwarding of `SIGINT`
  and `SIGTERM`, `reportDir` deleted only before the start. Satisfies AC-17 and AC-18. Done when
  `stops the harness and its processes at the time limit` and `keeps the saved files at the time
  limit` pass.
- [ ] **T15.** `TIME_LIMIT_MINUTES`, the signal in `WatchParts` and the time limit result in
  `WatchRun`; `dpkgUnpacker` in `PackageFetcher`; the wiring of `fetch`, the unpacker and
  `LiveHarness` in `cli.ts`. Satisfies AC-16. Done when `a check past the time limit is reported as
  infrastructure` and the other `tests/watch/` tests pass.
- [ ] **T16.** Lead: add `LiveHarness` and the time limit to the snapshot watch section of
  `docs/architecture.md`.
- [ ] **T17.** With Tore's agreement, push the branch and a throwaway branch from it with
  `TIME_LIMIT_MINUTES = 1`, for the checklist of T18. The throwaway branch is never merged.
- [ ] **T18.** Write the manual verification checklist for Tore, in Italian, from AC-19: dispatch
  `snapshot-watch` with `channel: both` from the throwaway branch; check that neither job is
  `cancelled`, that the issue of each channel has the infrastructure failure naming 1 min and the
  stage `live checks`, that each run has its artifact, and which orphan processes the job log lists.
  The dispatch uses the real issue tracker; a later passing run of `main` closes the issues. Then
  delete the throwaway branch.
