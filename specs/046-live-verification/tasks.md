# 046 Live verification: tasks

| | |
|---|---|
| Status | Approved, Tore, 2026-11-17; T11 and T12 approved 2026-11-18; T13 to T18 approved 2026-12-04; T20 to T23 approved 2026-12-05; T24 and T25 approved 2026-12-05 |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. Each task names the acceptance criteria it satisfies
and is done when its check passes.

- [x] **T1.** `lab.py prepare` and `LabVivaldi`: find the installation, copy it once per version,
  deploy and patch the copy, refuse targets inside a real installation; `tests/live/test_lab.py`
  and `make test-py` discovering it. Satisfies AC-4. Done when `test_harness_patches_only_the_lab_copy`
  passes.
- [x] **T2.** Read the tab bar position key from Tore's profile with a read-only probe, then write
  `ProfileDirectory` and `tests/live/profile/Preferences.json`. Satisfies AC-2. Done when
  `harness refuses a directory that holds a profile` passes.
- [x] **T3.** `VivaldiProcess` and `Cleanup`, with `FakeSpawner`. Satisfies AC-1, AC-3. Done when
  `harness starts Vivaldi on a temporary profile and a local port` and
  `harness cleans up after a failed run` pass.
- [x] **T4.** `CdpConnection`, `WindowTarget`, `ConsoleLog` and `Driver`, with `FakeCdp`. Done when
  their unit tests pass against the fake.
- [x] **T5.** `BootCheck`, `SelectorCheck`, `SelectorStates` and `tests/live/selector-states.json`.
  Satisfies AC-5, AC-6. Done when `selector check reports every selector of the version` and
  `selector check matches versions like the catalog` pass.
- [x] **T6.** `Report`, `LiveRun` and `cli.ts`; `npm run live` and `make live`. Satisfies AC-7, AC-8.
  Done when `harness saves a screenshot and fails on a failed check` and
  `report lists versions, results and console lines` pass.
- [x] **T7.** `ProbeGuard` and `ProbeRunner`, `--probe`. Satisfies AC-9. Done when
  `probe with a write call is rejected` passes.
- [x] **T8.** `ScenarioCatalog`, the scenario `space header shows each workspace name` and the test
  `every live check has a scenario`. Done when the unit tests pass and a local run lists the scenario.
- [x] **T9.** The `live` check kind in `specs/README.md`, `CONTRIBUTING.md`, `AGENTS.md`,
  `docs/architecture.md` and the `vivarcdi-verifica-vivaldi` skill; 000/AC-17 and 011/AC-13 marked
  `live` after the first green run. Satisfies FR-10.
- [x] **T10.** Write the manual verification checklist for Tore from AC-10, AC-11 and AC-12.
- [x] **T11.** Amendment: `lab.py` copies and unpatches instead of deploying and patching, and
  verifies the macOS signature; `PayloadServer` and `PayloadInjector` wired into `LiveRun`.
  Satisfies AC-4, AC-4a, FR-3, FR-3a. Done when `test_lab_copy_stays_as_vivaldi_shipped_it` and
  `harness injects the served payload before window.html loads` pass.
- [x] **T12.** Unit tests clean up their temporary folders; run `npm run live` on Tore's Mac and
  attach the report to the pull request.

## Amendment: browser diagnostics and fail-fast (2026-12-04)

Issue #339: the lab Vivaldi crashes on the pinned-group scenario of
[058](../058-pinned-tabs-83/spec.md) and the harness then waits out the 30-second command timeout
instead of failing. T13 to T15 touch disjoint files and can run in parallel, each in its own
`vivarcdi-implementer` worktree from the same base commit (`origin/main`); the API they expose to
each other is fixed by [design.md](design.md#browser-diagnostics-and-fail-fast), so neither needs
the other merged first. T16 integrates all three into `LiveRun`, `Report` and `cli.ts` and runs
alone, after T13 to T15 are on the feature branch (`git cherry-pick`). T17 is the docs task, owned
by the lead. T18 is the lab run that measures the Crashpad path against a real crash and closes the
amendment; it needs Tore's agreement to run (spec 046, `npm run live`) and is last.

```text
T13 VivaldiProcess (stdio, pid, onExit) --+
T14 CdpConnection (die, close)      ------+--> T16 LiveRun/Report/cli wiring (AC-13, AC-14) --> T17 docs --> T18 lab run
T15 CrashReports (AC-15)            ------+
```

- [x] **T13. `VivaldiProcess` keeps the browser's output and its exit.** Files
  `scripts/live/VivaldiProcess.ts` (`spawnVivaldi(logPath: string): Spawner` opening `logPath` once
  for append and passing its descriptor as `stdout` and `stderr`; `pid`; `onExit(listener)` wired
  once in `start()` to the child's `exit` event, firing only when a `#stopping` flag set at the top
  of `stop()` is not set) and `tests/live/fakes.ts` (`FakeChild` gains `pid` and fires queued exit
  listeners separately from `kill()`). No acceptance criterion's own test lives here; supporting
  tests under free names, for example `redirects the child's stdout and stderr to the log file`,
  `onExit tells the listener only when stop() did not cause the exit`. Runs in parallel with T14 and
  T15. Done when `tests/live/VivaldiProcess.test.ts` is green.
- [x] **T14. `CdpConnection.die` and the unsolicited `close`.** Files
  `scripts/live/cdp/CdpConnection.ts` (`CdpSocket` gains the `close` event; `die(reason)` rejects
  every pending command and remembers the error so a later `send()` rejects with it at once; the
  connection's own `close()` sets a flag first, so the trailing `close` event is recognized as
  self-inflicted and never calls `die()`) and `tests/live/fakes.ts` (`FakeSocket` gains
  `emitClose()`). Supporting tests under free names, for example `die rejects every pending command
  at once`, `an unsolicited close calls die, a requested close does not`. Runs in parallel with T13
  and T15. Done when `tests/live/CdpConnection.test.ts` is green.
- [x] **T15. `CrashReports` (AC-15, FR-13, NFR-6).** New files `scripts/live/CrashReports.ts`
  (`collect(options)`: the Crashpad `pending`/`completed` `*.dmp` of the profile, under `Crashpad/` on
  macOS and `Crash Reports/` on Debian,
  plus, only on `darwin`, `*.ips` files of `~/Library/Logs/DiagnosticReports` and
  `/Library/Logs/DiagnosticReports` whose name starts with the lab executable's process name; kept
  only inside the run's time window; copied into a `crashes/` folder; `[]`, never a thrown error,
  when nothing matches) and `tests/live/CrashReports.test.ts` with temporary fixture folders, no
  real `$HOME`. Test first, verbatim: `harness keeps the crash report of a crashed browser` (a
  `.dmp` inside the window is copied, one outside it or an unrelated process's `.ips` is not).
  Supporting tests: `skips the macOS diagnostic reports on Debian`, `returns an empty list and does
  not throw when nothing matches`. Runs in parallel with T13 and T14. Done when
  `tests/live/CrashReports.test.ts` is green.
- [x] **T16. Wire diagnostics into `LiveRun`, `Report` and `cli.ts` (AC-13, AC-14).** Files
  `scripts/live/LiveRun.ts` (`LiveRunParts.browserLog: string` read into `RunFacts` at
  construction; right after `attach`, `vivaldi.onExit((code, signal) => cdp.die(explainExit(code,
  signal)))`; a `Cleanup` step added after `profile.remove()` and before `vivaldi.stop()` that calls
  `CrashReports.collect` and stores the result for `Report`), `scripts/live/Report.ts`
  (`RunFacts.browserLog` and `RunFacts.crashReports: string[]` written into `report.json`;
  `report.md` names `vivaldi.log` and, when the list is not empty, a `Crash reports` section), and
  `scripts/live/cli.ts` (`build/live/vivaldi.log` passed to `spawnVivaldi`). Needs T13, T14 and T15
  on the feature branch. Test first, verbatim: `harness keeps the browser output in the run folder`
  (the fake spawner receives a log path under the report's temporary folder; `report.json` names it
  even when `prepareLab` throws before `launch`) and `harness stops at once when the lab browser
  exits` (a fake `RunningVivaldi.onExit` fired while a check awaits a command resolves `run()`
  without advancing a 30-second timer, exit code 1, the report text contains "the lab browser
  exited" and not "got no answer", and `vivaldi stopped`, `profile removed`, `payload closed` still
  fire). Runs alone, after T13 to T15. Done when `tests/live/LiveRun.test.ts` and `npm run typecheck`
  are green.
- [x] **T17. Docs (lead).** `docs/architecture.md:249` (the `VivaldiProcess` row names the log file
  and `onExit`) and a new row for `CrashReports`; the `Report` row names `vivaldi.log` and
  `crashes/`. No version change (`docs/` branch, spec 006). Done when the rows are updated and
  `make check` is green.
- [x] **T19. Wait for a late crash report (AC-15; approved by Tore, 2026-12-04).** Files
  `scripts/live/CrashReports.ts` (an optional bounded wait: poll every 500 ms, at most 15 s, stop at
  the first match; interval, limit and clock injected), `scripts/live/LiveRun.ts` (wait only when
  `onExit` fired, timed from the exit), `tests/live/CrashReports.test.ts` and
  `tests/live/LiveRun.test.ts`. Supporting tests under free names, for example `waits for a crash
  report that appears late` and `does not wait when the harness stopped the browser`; the AC-15
  test keeps its name. Done when `tests/live/*.test.ts` is green; then T18 runs again.
- [x] **T18. Lab run against the known crash (lead, with Tore's agreement, last).** After T13 to
  T17: `npm run live` on Tore's Mac, repeating the pinned-group scenario of 058 that crashes today
  (issue #339), to measure: the run fails fast instead of hanging, `vivaldi.log` and the crash
  report are both present and named in `report.md`, and whether the crash also leaves a `.dmp` in the
  profile's `Crashpad/` before cleanup (the `.ips` location is already measured); record the commit and the measured paths in this file, and fix the
  path in T15 with a new commit if it differs. The product fix of issue #339 stays open; this task
  only confirms the diagnostics it needs.

  **First run, 2026-12-04, macOS, commit e9f866cd, genuine 8.3.4191.47, 3 attempts.** The browser
  crashed in all three. AC-13 passes: `vivaldi.log` present and named in `report.md`. AC-14 passes:
  the harness exited by itself with code 1 within 7 to 9 s of the start, reporting `The browser
  exited: the connection closed` (the socket closes before the process exit arrives, so the message
  carries no exit code; AC-14 does not ask for one). AC-15 fails: no `crashes/` folder; the one
  `.ips` (attempt 1) was written about 1 s after the harness exited, attempts 2 and 3 got none, and no
  `.dmp` was found at collection time. Fixed by T19, then this run repeats.

  **Second run, 2026-12-04, macOS, commit d626905f, 3 attempts 95 s apart.** The harness exited by
  itself in 10, 17 and 29 s with code 1 and `The browser exited: the connection closed`; `vivaldi.log`
  present and named. `crashes/` held one `.ips` each time, but it was a report of pid 58219 from
  15:22, whose time macOS moved to the end of each run; no report with the lab pid and no `.dmp`
  appeared. Corrected by matching a `.ips` on its `pid` (design.md), then this run repeats.

  **Third run, 2026-12-04, macOS, commit 36f27b25, genuine 8.3.4191.47, 3 attempts 125 s apart.**
  The browser crashed in all three; the harness exited by itself in 29 to 34 s with code 1 and `The
  browser exited: the connection closed`; `vivaldi.log` present and named (AC-13, AC-14 pass). Attempt 1:
  macOS wrote `Vivaldi-2026-12-04-201137.ips` (pid 67186, the lab pid, `EXC_BREAKPOINT`, the frames of
  issue #339) about 1 s before the harness exited; it was copied to `crashes/` and listed in
  `report.md` (AC-15 passes). Attempts 2 and 3: macOS wrote no report, so there was nothing to keep
  and nothing stale was copied. A temporary listing showed the lab profile never gets a `Crashpad/`
  folder, so on macOS the `.ips` is the only crash report; the `.dmp` scan stays for Debian, where it
  is not yet measured.

## Amendment: no automatic update of the lab copy (2026-12-05)

AC-16 and AC-17 ([design.md](design.md#amendment-no-automatic-update-of-the-lab-copy-2026-12-05)).
T20 is one `vivarcdi-implementer` task and runs alone; T21 is the docs task, owned by the lead; T22 and
T23 are the lead's, last.

- [x] **T20. Switch the update check off on macOS (AC-16).** Files `scripts/live/LiveOptions.ts`
  (`launchFlags` gains `platform: NodeJS.Platform = process.platform` and appends
  `-SUEnableAutomaticChecks`, `NO` on `'darwin'` only) and `tests/live/LiveOptions.test.ts` (the
  existing calls pass `'linux'`). Test first, verbatim: `harness starts the lab Vivaldi with automatic
  updates off` (darwin ends with the two arguments, with and without `noSandbox` and an extension;
  linux carries neither). Runs alone. Done when `tests/live/LiveOptions.test.ts` and `npm run
  typecheck` are green.
- [x] **T21. Docs (lead).** `docs/architecture.md`, the `VivaldiProcess` row of the Live verification
  table (about line 249): name the macOS update flag, or add a short sentence if the launch flags are
  not described there. No version change (`docs/` branch, spec 006). Done when the row is updated and
  `make check` is green.
- [x] **T22. Ship the code (lead).** Merge T20 and T21 and bump the version per the branch type.
- [x] **T23. Lab run (lead, with Tore's agreement, last; AC-17 manual).** On Tore's Mac, first note
  `CFBundleShortVersionString` in the lab copy's `Info.plist` and `defaults read com.vivaldi.Vivaldi
  SULastCheckTime`; run `npm run live` twice; both values must be unchanged after each run. Record the
  commit and the values in this file. Needs a lab copy that is still at an older build to prove more
  than "no change": see the known limit in the spec.
  Result, 2026-12-05, #410 merged locally onto #411 (608bcdf0): the lab copy stayed 8.3.4191.52 and
  `SULastCheckTime` stayed `2026-12-05 10:57:13 +0000` before and after each of 5 runs; `ps` showed the
  lab process with the flag at the end of its arguments (cut at `-S`). Only "no change" is proven.

## Amendment: stopping a Vivaldi that already ended (2026-12-05)

Approved, Tore, 2026-12-05. AC-18
([design.md](design.md#amendment-stopping-a-vivaldi-that-already-ended-2026-12-05)). T24 is one
`vivarcdi-implementer` task and runs alone; T25 is the lead's, last. There is no `manual` criterion
and no lab run.

- [x] **T24. Return at once for an ended Vivaldi (AC-18, FR-14).** Files
  `scripts/live/VivaldiProcess.ts` (`ChildHandle` gains `signalCode`, which it lacks today; `stop()`
  returns when `exitCode` or `signalCode` is not null), `tests/live/fakes.ts` (`FakeChild`, which
  lacks it too, gains `signalCode`, null by default) and `tests/live/LiveRun.test.ts`. Test first,
  verbatim: `harness does not wait to stop a Vivaldi that already ended`. Runs alone. Done when
  `tests/live/LiveRun.test.ts`, `tests/live/VivaldiProcess.test.ts` and `npm run typecheck` are
  green.
- [x] **T25. Ship (lead).** Merge T24 and tick both tasks. No version change (tooling, spec 006) and
  no docs change: the `VivaldiProcess` row of `docs/architecture.md` stays true. Done when
  `make check` is green in CI.

## Amendment of 2026-12-11: skipped dependents and shorter waits

Approved, Tore, 2026-12-11. FR-15 to FR-22, NFR-7 and AC-19 to AC-33
([design.md](design.md#amendment-of-2026-12-11-skipped-dependents-and-shorter-waits)). One
`vivarcdi-chain-implementer` runs T26 to T34 in order; T35 is the lead's and needs the lab and Tore.

- [x] **T26. The outcome `skipped` (AC-19, AC-20).** `scripts/live/Report.ts`, `tests/live/Report.test.ts`.
- [x] **T27. Wait helpers (AC-25, AC-28, AC-29).** The popup wait and the settled rect wait as helpers
  with an injectable clock; `openExtensionWindow` loses its pause and second click. Files
  `tests/live/scenarios/popupWait.ts`, `popupWindows.ts`, `addressPopups.ts`,
  `extension-shortcut-opens-the-extension-action.live.ts`, `tests/live/PopupWait.test.ts`.
- [x] **T28. Settle on a stable rect (FR-21) and no long fixed pause (AC-26).**
  `tests/live/scenarios/addressPopups.ts`, `tests/live/ScenarioPauses.test.ts`.
- [ ] **T29. The shared list of 40 tabs (AC-24, AC-32, FR-19).** `tests/live/fixtures/40-tabs.ts`, the spec
  105 scenarios, `tests/live/LongList.test.ts`.
- [ ] **T30. The dependents and the root check (AC-21, AC-22, AC-23, AC-30, AC-31, FR-15 to FR-18).**
  `tests/live/EXTENSION_POPUP_DEPENDENTS.ts`, `scripts/live/checks/RootCheck.ts`,
  `scripts/live/checks/SkippingChecks.ts`, `scripts/live/cli.ts`, `tests/live/selector-states.json`,
  `tests/live/RootCheck.test.ts`, the scenario `extension popup opens`.
- [ ] **T31. Spec 106: `skipped` in the table, the class and the gate (AC-26 to AC-28 of 106).**
  `scripts/lab/LabTable.ts`, `scripts/lab/LabGate.ts` and their tests.
- [ ] **T32. The watch report (FR-22, AC-27).** `scripts/watch/IssueText.ts` and its test.
- [ ] **T33. Docs and version.** Minor bump 0.95.0, `CHANGELOG.md`, `docs/architecture.md` if the live
  rows name outcomes.
- [ ] **T34. Self-review and checks.** `npm test`, lint, typecheck, build, `make test-py`, release check.
- [ ] **T35. Lab runs (lead, with Tore).** `npm run live` on snapshot 8.4 and stable for AC-23 and the
  skip; two runs before and after for AC-33. Remove "not yet implemented" from the headers after it.
