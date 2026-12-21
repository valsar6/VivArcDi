# 115 Restart the lab Vivaldi on Windows after a full run: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-20; Q-1 to Q-4 as recommended; amendment of 2026-12-20, Q-5 to Q-7, approved the same day) |

It says **how**; the spec says **what**. File references are those of `origin/main` `06d59da6`. The product
code does not change: the work is the lab harness (`scripts/live/`), its tests and the header of 112.

## Approach

One new class reads the operating system's process table and keeps the processes whose command line names
the lab profile: `ProfileProcesses`. The rest of the lab uses it in three places:

| Where | Today | With this spec |
|---|---|---|
| `VivaldiProcess.stop()` (fallback of a restart, end of the run) | `SIGTERM` to the main process, `SIGKILL` after 5 s | Windows: `taskkill /T /F /PID <main>` while the tree is intact; macOS and Debian: `SIGTERM` to the main process, then `SIGTERM` and after 5 s `SIGKILL` to every process still on the lab profile. Returns how many processes it stopped (FR-1, FR-6) |
| `LabRestart.#quit` | Notes the fallback, closes the CDP connection | Notes the fallback with the count, then waits until the lab profile is free, 10 s at most, polled every 250 ms; fails at `quit` with the list when it is not (FR-2, FR-3) |
| `VivaldiProcess.start()` | `Vivaldi exited with code <n> before opening the debugging port` | The same message, then `; processes on the lab profile: <list>` (FR-4) |

The order of the Windows stop matters: `taskkill /T` finds the children through their parent id, so it runs
before anything ends the main process. The probe run ended the main process first and left two children.

A relaunch that hands over is not followed (Q-2 (a)): the message of FR-4 shows the new browser, as the probe
did, and FR-2 removes the processes that the probe saw before the hand-over.

Rejected: following the hand-over (Q-2 (b)); a longer quit grace (Q-4); stopping by profile alone on Windows
(Q-1 alternative), because `taskkill /T` is one call and needs no listing on the common path.

## Components

| Class or file | Change |
|---|---|
| `scripts/live/ProfileProcesses.ts` (new) | `new ProfileProcesses(profile, platform, run)`, where `run(command, args)` returns the standard output (a fake in tests, `execFile` in `cli.ts`). `list()` returns `ProfileProcess { pid, type, started }` for every process whose command line contains the profile path (case-insensitive on Windows): Windows `powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='vivaldi.exe'\" ..."` printing `pid|created|command line`; macOS and Debian `ps -axww -o pid=,lstart=,command=`. `type` is the value of `--type=` or `browser`. `stopTree(pid)` runs `taskkill /T /F /PID <pid>`; `kill(processes, signal)` sends a signal to each pid (POSIX). `waitUntilFree(waitMs, pollMs)` lists until the list is empty or the wait ends and returns what is left. `describe(processes)` gives `<pid> <type> started <time>` joined by `; `, or `none` (FR-5, AC-5). |
| `scripts/live/VivaldiProcess.ts` | `StartOptions.processes?: ProfileProcesses`. `stop()` returns `Promise<number>`: with `processes` it stops as the table of the approach, without it as today and returns 1. `start()` adds the listing of FR-4 to the early-exit error when `processes` is given. `onExit` stays silent for an exit that `stop()` caused. |
| `scripts/live/LabRestart.ts` | `RunningVivaldi.stop()` returns `Promise<number>`. `RestartParts.profileProcesses?: { waitUntilFree(waitMs: number, pollMs: number): Promise<ProfileProcess[]>; describe(processes: ProfileProcess[]): string }` and `profileWaitMs?` (default 10 000). `#quit`: the note becomes `restart <n>: quit did not end within 15 s, used the signal stop on <k> processes`; then, for every restart, `waitUntilFree`; a non-empty result throws `processes still on the lab profile after 10 s: <describe>`, which `stage('quit')` names as 112 FR-7 does. |
| `scripts/live/LiveRun.ts` | `RunningVivaldi.stop()` in its interface returns `Promise<unknown>`; the cleanup is unchanged (FR-6 comes through `VivaldiProcess.stop()`). |
| `scripts/live/cli.ts` | Builds one `ProfileProcesses` per run, after the profile is created, with an `execFile` runner, and passes it to `VivaldiProcess.start` and to `LiveRun` for `LabRestart`. |
| `docs/architecture.md` | The `VivaldiProcess` row: "stops that process and, on Windows, its tree; on macOS and Debian every process left on the lab profile". A new `ProfileProcesses` row: "lists the processes on the lab profile from the system's process table, for the stop, the wait before a relaunch and the failure messages". |

The lists run only on a stop, before a relaunch and on a failed start: a run without a restart pays one
listing at its end on macOS and Debian, none on Windows.

## Tests

`tests/live/fakes.ts` gains `fakeProcessTable(rows)`: a `run` that answers the PowerShell and `ps` commands
from a mutable list of rows and records every command, and removes the rows of a `taskkill` or a killed pid.

| AC | Test (file) | Fake |
|---|---|---|
| AC-1 | `a quit past the grace stops every process of the lab Vivaldi and notes it` (`LabRestart.test.ts`) | `quitEnds: false`, the fake child's `stop()` returns 3; asserts the note `used the signal stop on 3 processes` and the relaunch. `VivaldiProcess.test.ts` covers the commands: Windows one `taskkill /T /F /PID <pid>` before any signal; Linux `SIGTERM` to the child, then the profile rows signalled |
| AC-2 | `a restart waits until no process runs on the lab profile` (`LabRestart.test.ts`) | `waitUntilFree` that answers a list for two polls, then none; asserts the launch comes after the third poll |
| AC-3 | `a restart fails at quit and lists the processes left on the profile` (`LabRestart.test.ts`) | `waitUntilFree` that always returns `1356 renderer started 22:50:22`; asserts `restart failed at quit on win32: processes still on the lab profile after 10 s: 1356 renderer started 22:50:22` and no second launch |
| AC-4 | `a relaunch that exits early lists the processes on the profile` (`VivaldiProcess.test.ts`) | A child that exits with 0 and a table with a `browser` row on the profile; asserts the message ends with that row |
| AC-5 | `the process listing keeps only the lab profile` (`ProfileProcesses.test.ts`) | PowerShell and `ps` outputs with rows of the lab profile, of another profile and with no profile; asserts only the lab rows, with their type and start time |
| AC-6 | `the end of a run stops every process of the lab Vivaldi` (`VivaldiProcess.test.ts`) | `stop()` with the fake table on Windows and on Linux; asserts the table is empty afterwards and the count returned |
| AC-7 | `the lab restarts Vivaldi on the same profile` (live, unchanged scenario) | The lab runs of NFR-4 |

Changed tests: `a quit that does not end within the grace falls back and adds a note` (112 AC-4) matches the
note with `on \d+ processes`. `stops only the process it started, politely first` (046) stays as it is: it
runs without `processes`, and NFR-3 keeps the stop to the lab profile.

## Header of 112

`| Amended by | [115](../115-windows-restart-quit/spec.md) (2026-12-20): FR-6 and AC-4: the fallback stops every process of the lab Vivaldi, and a relaunch waits until the lab profile is free. |`
If the `Amended by` row of 114 is already there, the two amendments share the row, 114 first.

## Lab runs (NFR-4)

Dispatches of the lab workflow of 106 with `only` empty and `repeat` 1, one per run, each with its own `ref`
spelling: 8 on `windows-latest`, 2 on `ubuntu-latest`. A check other than the restart that fails is compared
with the `main` runs of 2026-12-19 (50523816148, 50523822385, 50523829223) and dispatched again on `main`
only when those do not show it. No run on Tore's Mac. The pull request names every run.

## Risks

| Risk | Mitigation |
|---|---|
| The children leave the profile but the relaunch still hands over | FR-4 names the new process; the runs of NFR-4 show it, and Q-2 (b) becomes a new decision |
| The 2 `inject` refusals of #658 have another cause | They show in the runs of NFR-4 with the listing; a new spec if they stay |
| PowerShell is slow to start (about 1 s) on the runner | Only on a stop, before a relaunch and on a failed start; the 10 s wait counts in polls, not in calls |
| A profile path in short form (`RUNNER~1`) does not match the command line | The command line holds the path the lab passed, the same string; AC-5 tests it |
| A shutdown that is slow for a reason that matters elsewhere | Out of scope; the fallback note with the count stays in every report |

## Amendment of 2026-12-20: no update of the lab copy

FR-7 to FR-11. The approach above stays: it did not cause the failures, but it stops the tree and names the
processes. The amendment changes `lab.py prepare` (Python), adds one end-of-run check (TypeScript), and starts
with a probe that decides FR-11.

### Probe first (FR-11, Q-5)

A throwaway branch `test/115-updater-probe` from the head of #660, never merged, measures two things on
`windows-latest`, one full-catalog run each:

| Run | Change on the branch | Measured |
|---|---|---|
| A, updater deleted | `prepare` deletes `update_notifier.exe` from the copy | Lines of `vivaldi.log` that name `update` or `notifier`; the text of every notice, toast or dialog in `window.html` (`[role=alert]`, `.toast`, `.notification`, `.dialog`, and any text with `update` or `aggiorn`) after the first launch and before the quit; the `Application` folder at the end (no staging) |
| B, updater kept | The `Application` processes of the copy are listed as the old probe did; any `update_notifier.exe` is ended with `taskkill /F /PID <pid>` | Whether the process exists, whether it ends, whether Vivaldi starts it again within 30 s, and whether anything is staged by the end |

If run A shows no warning, FR-11 is not needed: the spec records run A and strikes AC-12, and T9 is skipped.
If it shows one, run B says whether the kill by pid works, and T9 implements it instead of the deletion.

Outcome, 2026-12-20 (runs 50613473426 and 50615122158): run A passed the restart with error lines about the
missing updater in `vivaldi.log` only; in run B the update was staged 6 s after the launch, before the kill
could reach it. FR-11 and AC-12 are struck out, T9 is skipped, and the deletion stays (spec, [Probe of the
updater](spec.md#probe-of-the-updater)).

### `scripts/live/lab.py` (FR-7 to FR-9)

| Part | Change |
|---|---|
| `file_version(exe)` (new) | The file version of a Windows executable, `a.b.c.d`, from its version resource through `ctypes` (`version.dll`: `GetFileVersionInfoSizeW`, `GetFileVersionInfoW`, `VerQueryValueW` of the root `\`). Raises `LabError` when the resource cannot be read. |
| `LabBuilder(..., version_reader=file_version)` | Used only when the source platform is Windows; tests pass a fake. |
| `prepare` on Windows | 1. Reads the version of the installed `Application/vivaldi.exe`. 2. Fails at once, before any copy, when the installed `Application` folder has no folder of that version with `resources/vivaldi/window.html`: `LabError("The Vivaldi at <exe> runs <v>, but <Application> holds no <v> folder (found: <folders>)")` (FR-9, Q-6). 3. Names the lab folder `<channel>-<v>`; a `--version` that differs adds the note `the lab plan named <plan>; the copy runs <v> as the package manager installed it` (Q-7). 4. Copies or reuses the copy. 5. `strip_updates(application, v)` deletes `update_notifier.exe`, `new_vivaldi.exe`, `new_vivaldi_proxy.exe`, `old_vivaldi.exe`, `old_vivaldi_proxy.exe` and every version folder but `v`, and returns their names; when it removed more than the updater, the note `removed a staged update from the lab copy: <names>` (FR-7, FR-8). |
| `prepare` elsewhere | Unchanged; `--version` keeps its meaning for an unpacked Debian build. |
| Result of `prepare` | Gains `"notes": [...]`, empty on macOS and Debian. |

If `lab.py` grows past the size the style allows, the Windows parts (`file_version`, `strip_updates`) move to
`scripts/live/lab_windows.py`.

### End-of-run check (FR-10)

| Class or file | Change |
|---|---|
| `scripts/live/LabVivaldi.ts` | `LabBuild.notes?: string[]`. |
| `scripts/live/StagedUpdate.ts` (new) | `stagedUpdate(applicationDir, version, readDir)` returns the names in the `Application` folder that an update stages: a version folder other than `version`, `new_vivaldi.exe`, `new_vivaldi_proxy.exe`. `readDir` is `fs.readdir` in the lab, a fake in tests. |
| `scripts/live/LiveRun.ts` | After `prepareLab`, every note of the build goes to `report.addNote`. `LiveRunParts.stagedUpdate?: (build: LabBuild) => Promise<string[]>`: called once before the report is written, on a passed run and a failed one; a non-empty list adds the result `{ name: 'the lab copy staged no update', outcome: 'fail', detail: 'staged during the run: <names>' }`, so the report fails and the run exits non-zero. Nothing is added when the list is empty, so the check counts of a clean run do not change. |
| `scripts/live/cli.ts` | Passes `stagedUpdate` only on `win32`, with the folder of `build.executable`. |

### Kill by pid (FR-11, struck out: not built)

`lab.py` keeps `update_notifier.exe`. A new `UpdaterStop` lists the processes named `update_notifier.exe`
whose executable path is under the lab copy (the PowerShell of `ProfileProcesses` with that filter), and
ends each with `taskkill /F /PID <pid>`; `LabRestart` and `LiveRun` call it after every launch and then every
second until the run ends. Test of AC-12 with `fakeProcessTable`.

### Tests

| AC | Test (file) | Fake |
|---|---|---|
| AC-8 | `test_windows_lab_copy_holds_no_updater` (`tests/live/test_lab.py`) | `make_windows_vivaldi` with an `update_notifier.exe`, a fake `version_reader`; asserts the copy has no updater and the installed tree still has it (NFR-5) |
| AC-9 | `test_prepare_removes_a_staged_update_from_the_windows_copy` (`tests/live/test_lab.py`) | The installed tree with `new_vivaldi.exe` and a second version folder; asserts both are gone from the copy and the note names them |
| AC-10 | `test_prepare_refuses_a_copy_that_runs_another_version` (`tests/live/test_lab.py`) | `version_reader` answering a version with no folder; asserts the `LabError` names both versions and the copier was never called |
| AC-11 | `a run fails when the lab copy staged an update` (`tests/live/LiveRun.test.ts`) | `stagedUpdate` answering `['8.3.4191.64', 'new_vivaldi.exe']`; asserts the failed result with both names and a non-zero code; a second case answering `[]` adds no result |
| ~~AC-12~~ | Struck out with FR-11: no test | |

Also: the plan's version note (`test_windows_copy_takes_the_version_its_executable_runs`), and a
`stagedUpdate` unit test in `tests/live/StagedUpdate.test.ts`.

### Risks of the amendment

| Risk | Mitigation |
|---|---|
| Vivaldi warns, or retries, without its updater | Measured by the probe: error lines in `vivaldi.log` only, no notice, the run passes |
| `vivaldi.exe` reports a file version that differs from its folder name | Prepare fails fast with both values (Q-6); the probe run shows the real values |
| The restart still fails with no update in the copy | FR-4 lists the processes; T4 runs show it, and it becomes a new analysis |
| The Debian feed's version and Chocolatey's drift further | Only a note on Windows (Q-7); a move of the pinned version is a change of 108 |
