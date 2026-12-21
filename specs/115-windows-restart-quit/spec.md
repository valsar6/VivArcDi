# 115 Restart the lab Vivaldi on Windows after a full run

| | |
|---|---|
| Status | Implemented |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-20 (in chat): Q-1 to Q-4 as recommended |
| Builds on | [046 Live verification](../046-live-verification/spec.md), [108 Windows support](../108-windows-support/spec.md), [112 Restart Vivaldi on the same lab profile](../112-restart-same-profile/spec.md) |
| Changes | [112](../112-restart-same-profile/spec.md) FR-6 and AC-4: the fallback stops every process of the lab Vivaldi, and a relaunch waits until the lab profile is free |
| Amendment | 2026-12-20: the Windows lab copy does not update itself during a run ([FR-7 to FR-10, NFR-5, AC-8 to AC-11, Q-5 to Q-7](#amendment-of-2026-12-20-no-update-of-the-lab-copy)). Approved by Tore, 2026-12-20 (in chat): Q-5 to Q-7 as recommended, with the warning check of FR-11 and the fail-fast of Q-6. FR-11 and AC-12 struck out by Tore, 2026-12-20 (in chat), after the probe: ending the updater by its pid comes too late. |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

On Windows the scenario `the lab restarts Vivaldi on the same profile` passes when it runs alone and fails
when it runs after the full catalog. The quit does not end within its grace, the signal stop ends only the
main Vivaldi process and leaves its children on the lab profile, and the relaunch then exits before it opens
the debugging port. The browser is gone for every later check, so one failure turns into about 30. This spec
makes the quit leave no Vivaldi process on the lab profile before the relaunch, and makes a failed relaunch
say which processes were in the way.

## User stories

- **US-1.** As the maintainer, I want a full lab run on Windows to restart Vivaldi as it does on Debian, so
  that the converted manual checks of 112 count on Windows too.
- **US-2.** As the maintainer, I want a failed restart to name the processes that blocked it, so that the
  next failure is diagnosed from the report alone.

## Expected behavior

### Measured (2026-12-19, GitHub `windows-latest`, Vivaldi 8.3.4191.64)

| Runs | Commit | Restart scenario |
|---|---|---|
| 8, full catalog | #658 (b846e376) | failed 8 of 8: 6 at `launch` (`Vivaldi exited with code 0 before opening the debugging port`), 2 at `inject` (`Failed to fetch dynamically imported module`) |
| 2, full catalog | `main` (e1f51315) | failed 2 of 2 at `launch`, same message |
| 4, the scenario alone | #658 (b846e376) | passed 4 of 4 (run 50549639110) |
| 3, full catalog, Debian | #658 and `main` | passed 3 of 3 |

Run 50549839577 (throwaway branch `test/114-windows-restart-probe`) listed every `vivaldi.exe` around the
restart of a full Windows run:

| When | Processes on the lab profile |
|---|---|
| Before the quit | 9: the browser (pid 4548, started with the run) and its crashpad handler, GPU, utility and renderer children |
| After the quit | 2: crashpad handler 6536 and renderer 1356, both children of 4548, started 3 s after it; the report notes `quit did not end within 15 s, used the signal stop` |
| After the failed relaunch | A new browser 2744 on the lab profile, child of pid 4940, which had exited with code 0; the lab had already failed the check |

The Vivaldi log shows the shutdown starting (`The browser is shutting down`) right after `Browser.close`
and nothing more from pid 4548.

### Inferred, not measured

- After the full catalog `Browser.close` starts a shutdown that does not finish within 15 s. The scenario
  that causes the delay is not known.
- `SIGTERM` on Windows ends only the process it is sent to. The children of the old browser outlive it.
- The relaunched process 4940 handed the start over to a new browser process (2744) and exited with code 0.
  The lab treats an exit before the port file as a failure, so it never sees the port that 2744 opens.
  Whether the left children cause the hand-over is not proven.
- The 2 `inject` refusals may come from the same left processes; nothing measured links them.

### Wanted

| Case | Behavior |
|---|---|
| Quit ends within the grace | As today: relaunch on the same profile |
| Quit does not end within the grace | The lab stops the whole lab Vivaldi, the main process and every process it started, and notes it |
| Before the relaunch | The lab waits until no process runs on the lab profile, within a stated wait |
| A process is still on the profile after the wait | The restart fails at `quit`, and the message lists the pids, types and start times |
| The relaunch exits before the port file | The failure lists the processes on the lab profile at that moment; the lab does not follow a hand-over (Q-2) |
| macOS and Debian | Same rules; the listing uses the platform's process table |

## Requirements

### Functional

- **FR-1.** WHEN the quit of a restart does not end within the grace of 15 s (Q-4), THE lab SHALL stop the main
  lab Vivaldi process and every process it started, and SHALL note in the report how many it stopped. On
  Windows the stop is `taskkill /T /F` on the main process; on macOS and Debian, `SIGTERM` then `SIGKILL` to
  every process on the lab profile (Q-1).
- **FR-2.** Before a relaunch, THE lab SHALL wait until no process whose command line names the lab profile is
  running, for at most 10 s, polled every 250 ms (Q-3).
- **FR-3.** IF a process on the lab profile is still running after the wait of FR-2, THEN the restart SHALL fail
  at the stage `quit` with the pid, the process type and the start time of each such process.
- **FR-4.** IF a relaunch exits before the debugging port is known, THEN the error SHALL list the processes on
  the lab profile at that moment, in the same form as FR-3.
- **FR-5.** THE listing of FR-2 to FR-4 SHALL use only the operating system's own process table: PowerShell
  `Get-CimInstance Win32_Process` on Windows, `ps` on macOS and Debian.
- **FR-6.** THE end of a run SHALL stop the lab Vivaldi as FR-1 does, so that no lab process outlives the run.

### Non-functional

- **NFR-1.** `make check` stays offline: the stop and the listing are tested against a fake process table and a
  fake spawner.
- **NFR-2.** No new runtime dependency ([046](../046-live-verification/spec.md) NFR-3).
- **NFR-3.** Only processes on the temporary lab profile are stopped or waited for; a Vivaldi of the user is
  never touched ([112](../112-restart-same-profile/spec.md) NFR-5).
- **NFR-4.** Before this spec is marked implemented, the scenario `the lab restarts Vivaldi on the same profile`
  SHALL pass in 8 independent full-catalog runs on GitHub `windows-latest` and 2 on `ubuntu-latest`. No lab
  runs on Tore's Mac.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the quit does not end within the grace, THE lab SHALL stop the main process and every process it started and note how many. | auto: `a quit past the grace stops every process of the lab Vivaldi and notes it` |
| AC-2 | WHEN a process on the lab profile is still running after the quit, THE lab SHALL wait for it before the relaunch. | auto: `a restart waits until no process runs on the lab profile` |
| AC-3 | IF a process on the lab profile outlives the wait, THEN the restart SHALL fail at quit and list its pid, type and start time. | auto: `a restart fails at quit and lists the processes left on the profile` |
| AC-4 | IF the relaunch exits before the port is known, THEN the error SHALL list the processes on the lab profile. | auto: `a relaunch that exits early lists the processes on the profile` |
| AC-5 | THE listing SHALL keep only processes whose command line names the lab profile. | auto: `the process listing keeps only the lab profile` |
| AC-6 | WHEN a full run ends, THE lab SHALL leave no process on the lab profile. | auto: `the end of a run stops every process of the lab Vivaldi` |
| AC-7 | WHEN the full catalog runs on Windows, THE scenario of the restart SHALL pass. | live: `the lab restarts Vivaldi on the same profile` |

## Out of scope

- Finding which scenario delays the shutdown after the full catalog; FR-1 to FR-3 make the restart work
  whatever the cause. A spec of its own follows if the delay matters elsewhere.
- The checks that fail on `main` on every platform (the active tab pill, the widened bar, dragging a tile,
  the caret wave).
- A macOS runner; the macOS lab stays a manual step.

## Open questions

- [x] **Q-1. How to stop the whole lab Vivaldi.** **Recommendation:** on Windows `taskkill /T /F /PID <pid>`
  (built into Windows, stops the tree); on macOS and Debian, `SIGTERM` then `SIGKILL` to every process on the
  lab profile found by FR-5. Alternative: stop only the processes listed by FR-5 on every platform, no tree.
  Answered (Tore, 2026-12-20): as recommended.
- [x] **Q-2. A relaunch that hands over.** **Recommendation:** (a) fail as today, with the listing of FR-4;
  FR-2 should remove the cause. Alternative (b): when the relaunch exits with code 0, keep reading the port
  file until the start timeout and attach to the browser that wrote it, tracking it by the listing.
  (b) hides the hand-over and makes the exit and crash tracking of 112 FR-8 harder.
  Answered (Tore, 2026-12-20): (a).
- [x] **Q-3. The wait of FR-2.** **Recommendation:** 10 s, polled every 250 ms, as the other lab waits.
  Answered (Tore, 2026-12-20): as recommended.
- [x] **Q-4. The grace of the quit.** **Recommendation:** keep 15 s ([112](../112-restart-same-profile/spec.md)
  Q-3); FR-1 makes the fallback safe. Alternative: 30 s, which would also measure whether the shutdown
  ends on its own after the full catalog.
  Answered (Tore, 2026-12-20): keep 15 s.

## Amendment of 2026-12-20: no update of the lab copy

FR-1 to FR-6 shipped in #660 and did not make the restart pass on Windows: in 8 full-catalog runs
(50553495721 to 50553553009) the quit fallback stopped 6 processes, the profile was free before the relaunch,
and the relaunch still exited with code 0 (7 runs) or failed at `inject` (1 run). A probe run listed the
files of the lab copy's `Application` folder and found the cause.

### What was measured

Run 50557725438 (branch `test/115-windows-update-probe`, full catalog, `windows-latest`). The workflow installs
8.3.4191.57 with Chocolatey; the lab copy is named `stable-8.3.4191.64`.

| When (UTC) | `Application` folder of the lab copy |
|---|---|
| 00:11:53, first launch | `vivaldi.exe` of 8.3.4191.57 and one version folder, `8.3.4191.57` |
| 00:12:00 to 00:12:43 | A folder `8.3.4191.64` with `Installer\setup.exe` and `vivaldi.7z`, `new_vivaldi.exe` and `new_vivaldi_proxy.exe` appear; `update_notifier.exe` is replaced |
| 00:19:27, before the quit | As above: the update is staged, `vivaldi.exe` is still 8.3.4191.57 |
| 00:19:43, after the quit | `old_vivaldi.exe` and `old_vivaldi_proxy.exe` appear; `vivaldi.exe` is now the 8.3.4191.64 build |
| 00:19:47, after the relaunch | The relaunched 8.3.4191.64 refused `vivarcdi/loader.js`: `Failed to fetch dynamically imported module` |

### Inferred, not measured

- The lab Vivaldi starts its own updater (`update_notifier.exe`) at launch. It stages the newer stable build in
  the copy within a minute; the restart of a run of a few minutes comes after that, the scenario alone before.
- When the quit is stopped before the swap, the relaunched `vivaldi.exe` finds `new_vivaldi.exe`, swaps and
  starts itself again, and exits with code 0: the hand-over of the 7 runs.
- When the swap happens at the quit, the relaunch runs the new version, whose `resources` folder never received
  the deployed payload: the `inject` refusals, here and in #658.
- The copy is named after a version (8.3.4191.64) that it does not run at the first launch (8.3.4191.57).
  Measured in the job log: Chocolatey's install holds only `8.3.4191.57`; the lab plan reads the version of
  the stable channel from Vivaldi's Debian feed (`LabPlanner`, `upstreamVersion`) and passes it as `--version`
  to every runner, and `lab.py prepare` names the copy after it.
- Debian has no updater; macOS has one, turned off by `-SUEnableAutomaticChecks NO` (046).

### What changes

| | Today | After |
|---|---|---|
| Updater of the Windows lab copy | Starts with the lab Vivaldi and stages the next build | Cannot run: prepare takes it out of the copy (FR-7) |
| A staged update in the copy | Applied at the next quit or launch | Removed by prepare (FR-8) |
| Version of the copy | Named after a version it may not run | The version `vivaldi.exe` runs; prepare fails on a copy that holds another (FR-9) |
| During a run | Nothing watches the copy | A new version folder or `new_vivaldi.exe` fails the run at its end with the files named (FR-10) |
| Vivaldi warns about the missing updater | Not known | Error lines in `vivaldi.log` only, expected and harmless; the updater stays out of the copy ([probe](#probe-of-the-updater)) |

### Requirements

- **FR-7.** WHEN prepare makes or reuses a Windows lab copy, THE lab SHALL take the updater out of the copy, so
  that the lab Vivaldi cannot stage an update (Q-5).
- **FR-8.** WHEN prepare finds a staged update in a Windows lab copy (`new_vivaldi.exe`, `new_vivaldi_proxy.exe`,
  or a version folder other than the one `vivaldi.exe` runs), THE lab SHALL remove it before the first launch
  and SHALL note it.
- **FR-9.** THE version that prepare reports, and that names the lab folder, SHALL be the version that
  `vivaldi.exe` runs, also when the lab plan names another; the plan's version is then noted (Q-7). IF the
  installed Vivaldi holds no version folder for it, THEN prepare SHALL fail at once, before it copies anything,
  and name both versions (Q-6).
- **FR-10.** IF a Windows lab copy gains a version folder or a `new_vivaldi.exe` during a run, THEN the report
  SHALL say so with the files, and the run SHALL exit non-zero.
- ~~**FR-11.** IF the lab Vivaldi warns that its updater is missing (a line of its log or a notice in the
  window), THEN THE lab SHALL keep `update_notifier.exe` in the copy and SHALL end the updater process of the
  copy by its pid as soon as it appears, before it can stage an update (Q-5).~~ Struck out: see the
  [probe](#probe-of-the-updater).
- **NFR-5.** Only the lab copy changes; the Vivaldi that Chocolatey installed, and any Vivaldi of the user, keep
  their updater (046 NFR-5).

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-8 | WHEN prepare makes a Windows lab copy, THE copy SHALL hold no updater. | auto: `test_windows_lab_copy_holds_no_updater` |
| AC-9 | WHEN a Windows lab copy holds a staged update, THE prepare SHALL remove it and note it. | auto: `test_prepare_removes_a_staged_update_from_the_windows_copy` |
| AC-10 | IF the installed `vivaldi.exe` runs a version that has no version folder, THEN prepare SHALL fail before it copies anything and name both versions. | auto: `test_prepare_refuses_a_copy_that_runs_another_version` |
| AC-11 | IF a Windows lab copy gains a version folder or `new_vivaldi.exe` during a run, THEN the run SHALL fail at its end and name the files. | auto: `a run fails when the lab copy staged an update` |
| ~~AC-12~~ | ~~IF the lab Vivaldi warns about the missing updater, THEN THE lab SHALL end the updater process of the copy by its pid.~~ Struck out: see the [probe](#probe-of-the-updater). | none |

AC-7 and NFR-4 apply to the amendment: the restart scenario passes in 8 Windows and 2 Debian full-catalog runs.
FR-11 and AC-12 applied only if the probe of the design measured a warning and the kill by pid worked. The
probe measured a warning in the log, but the kill came too late, so both are struck out.

### Probe of the updater

Two full-catalog Windows runs of 2026-12-20 on the throwaway branch `test/115-updater-probe`:

| | Run A, 50613473426: updater deleted | Run B, 50615122158: updater kept, ended by its pid every 2 s |
|---|---|---|
| Restart scenario | Passes (21.7 s) | Fails: Vivaldi exits with code 0 before the debugging port |
| Staged update | None: the `Application` folder holds only `8.3.4191.57` | `Installer\setup.exe` and `vivaldi.7z` at 6 s after the launch, then `8.3.4191.64` and `new_vivaldi.exe` |
| Notices in the window | 0 after the first launch, 0 before the quit | 0 |
| `vivaldi.log` | 28 `ERROR` lines: `Failed to launch process ... update_notifier.exe` with `--is-enabled` or `--launch-if-enabled`, and `Failed to query update notifier for enabled status, exit_code=-1` | No updater line |

- The warning is only in the log: nothing shows to the user, and run A passed. These lines are expected
  while the updater is out of the copy.
- In run B the update was staged before the first poll saw an updater. A later `update_notifier.exe
  --from-scheduler` came from the Windows task scheduler, not from the browser: `taskkill` ended it, but the
  copy already held the next build. The kill by pid cannot stop an update that is staged within seconds of
  the launch, so the deletion of FR-7 stays.

### Open questions of this amendment

- [x] **Q-5. How the updater is taken out.** Answered by Tore, 2026-12-20: prepare deletes
  `update_notifier.exe` from the copy's `Application` folder. Watch for warnings about the missing updater; when
  in doubt, check that the updater process can be ended by its pid, as in the Task Manager (FR-11).
- [x] **Q-6. A copy that runs another version than its name.** Answered by Tore, 2026-12-20: the copy takes
  the version that `vivaldi.exe` runs; with no folder of that version prepare fails fast, before the copy, so
  that a run does not spend time on a copy that cannot work.
- [x] **Q-7. The workflow's Vivaldi.** Answered by Tore, 2026-12-20: Chocolatey wins. The preferred path is
  CLI-guided, because the end users get their Vivaldi versions through winget or Chocolatey; the lab tests the
  version that the package manager installed, and the Debian feed's version is only noted on Windows.

## References

- Probe run 50549839577 and restart-only run 50549639110 of 2026-12-19 (GitHub Actions, `live-lab`).
- [112 Restart Vivaldi on the same lab profile](../112-restart-same-profile/spec.md), FR-6, FR-8, Q-3.
- Runs 50553495721 to 50553567211 (T4 of #660) and probe run 50557725438 of 2026-12-20.
- Probe runs 50613473426 (A) and 50615122158 (B) of 2026-12-20, branch `test/115-updater-probe`.
- [114 Start the lab payload on the first launch without a reload](https://github.com/valsar6/VivArcDi/pull/656), T2 runs.
