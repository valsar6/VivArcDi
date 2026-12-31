# 046 Live verification: design

| | |
|---|---|
| Status | Approved, Tore, 2026-11-17; amendment approved 2026-11-18; amendment (browser diagnostics and fail-fast) approved 2026-12-04; amendment (stop a Vivaldi that already ended) approved 2026-12-05 |
| Spec | [spec.md](spec.md) |

## Approach

The harness is development tooling, like the release CLI: TypeScript under `scripts/live/`, run by
`tsx`, never shipped in `dist/` and never imported by the payload or the installer. One Python
helper prepares the lab Vivaldi, because finding and copying Vivaldi on disk, and removing a
VivArcDi patch, is the installer's knowledge and must not be written twice.

A run goes through fixed steps, each owned by one class and composed in `LiveRun`:

1. `npm run live` builds `dist/`, then `scripts/live/cli.ts` parses the options.
2. `LabVivaldi` runs `scripts/live/lab.py prepare`, which copies the installed Vivaldi into the lab
   folder (once per Vivaldi version), removes the VivArcDi block and payload the copy inherited
   with the installer's `WindowHtmlPatcher.revert` and the installation's `payload_dir`, and on macOS checks
   `codesign --verify --deep --strict`. It prints the executable, the Vivaldi version and the
   resources folder as JSON.
2a. `PayloadServer` serves `dist/` on a free port of `127.0.0.1`, with a generated `build.json`
   (`vivarcdiVersion`, `vivaldiVersion`, `payloadFingerprint: "live"`) and CORS open to the lab.
3. `ProfileDirectory` creates a temporary user data directory and seeds it with the fixture
   preferences of `tests/live/profile/`.
4. `VivaldiProcess` starts the lab executable on that profile with `--remote-debugging-port=0`,
   reads the port Chromium writes to `DevToolsActivePort`, and connects to the `window.html` target
   listed on `http://127.0.0.1:<port>/json/list`. Its standard output and standard error are
   redirected to `build/live/vivaldi.log` from the moment it starts, so a build that crashes before
   or during a check still leaves them on disk.
4a. `PayloadInjector` sends `Page.setBypassCSP`, adds `import('<server>/loader.js')` with
   `Page.addScriptToEvaluateOnNewDocument` and reloads `window.html`, so the payload boots as early
   as the installed one would. Everything the payload loads goes through its `ResourceLoader` base
   URL, page scripts included, so serving from `127.0.0.1` changes only the origin of the files.
5. `BootCheck`, `SelectorCheck` and the selected scenarios run against a `Driver` that wraps the
   CDP connection. The connection dies at once, instead of waiting out a 30-second command timeout,
   when the lab Vivaldi exits or its CDP socket closes unexpectedly; see
   [Browser diagnostics and fail-fast](#browser-diagnostics-and-fail-fast).
6. `Report` writes `build/live/report.json`, `build/live/report.md`, the failure screenshots, the
   path of `vivaldi.log` and, when the browser crashed, the crash report kept under
   `build/live/crashes/`.
7. `Cleanup` stops the process, copies any crash report out of the profile and deletes the profile,
   on success, on failure and on `SIGINT` or `SIGTERM`.

`--remote-debugging-port=0` lets Chromium pick a free port and bind it to `127.0.0.1`; together
with a non-default user data directory it is also what Chromium 136 and later require for remote
debugging to be enabled at all.

### Rejected alternatives

- **Patch the installed Vivaldi and restore it afterwards.** Simpler, but the user's browser would
  run a branch payload during the run and stay patched with it if the run crashed.
- **Patch the lab copy, as approved first.** The patch breaks the sealed resources of the macOS
  framework: Gatekeeper calls the copy damaged, and after an ad hoc signature it still rejects it
  and asks for approval on every run. Found on the first run, 2026-11-18.
- **Playwright `connectOverCDP`.** It expects page targets with a browser context; `window.html` is
  an extension page that Vivaldi owns. Raw CDP needs a few dozen lines and no dependency.
- **Scenarios as `*.test.ts` files.** `npm test` would pick them up and `make check` would need a
  Vivaldi. Scenarios use the `.live.ts` suffix instead.
- **A `VIVARCDI_*` environment variable for the browser log path.** Rejected: every other run
  artifact (`report.json`, `screenshots/`, `window.html`) already has a fixed name under
  `build/live/`; a variable would need plumbing through `cli.ts`, the `npm run live` script and the
  Makefile for no benefit over reading the fixed path.
- **Symbolising the crash report before keeping it.** Rejected by NFR-6: Vivaldi ships stripped
  binaries with no matching symbols here, so running `atos` or `minidump_stackwalk` would produce
  misleading addresses, not a trustworthy stack trace; the dump stays raw, as evidence for an
  upstream issue.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `scripts/live/cli.ts` | Parses `--only <name or spec number>`, `--probe <file>`, `--vivaldi <path>`, `--channel stable\|snapshot`, builds `LiveRun` and sets the exit code | Composition root |
| `scripts/live/LiveRun.ts` | Runs the steps of a run in order, hands every result to `Report`, wires `vivaldi.onExit` into `cdp.die` and adds the crash-report copy to `Cleanup` between `vivaldi.stop` and `profile.remove` | Template method |
| `scripts/live/PayloadServer.ts` | Serves `dist/` and the generated `build.json` on `127.0.0.1` only; refuses paths outside `dist/` | |
| `scripts/live/PayloadInjector.ts` | Bypasses CSP for the lab window, injects the loader before the page loads, reloads | |
| `scripts/live/lab.py` | `prepare`: finds the installation through the installer's `PlatformFactory`, copies it into the lab folder, removes any VivArcDi patch from the copy, verifies the macOS signature; refuses any target inside a real installation | Facade over the installer |
| `scripts/live/LabVivaldi.ts` | Runs `lab.py` and parses its JSON into a `LabBuild` (executable, Vivaldi version, resources folder) | Adapter |
| `scripts/live/ProfileDirectory.ts` | Creates, seeds and deletes the temporary user data directory; refuses a directory that holds `Local State` or a `Default/Preferences`, or that is one of the platform's profile roots | Guard |
| `scripts/live/VivaldiProcess.ts` | Spawns the executable with the lab flags and its stdout/stderr redirected to a log file, waits for `DevToolsActivePort`, exposes `pid` and `onExit`, stops only its own child (`SIGTERM`, then `SIGKILL` after 5 s) | |
| `scripts/live/Cleanup.ts` | Last-in first-out list of async disposers, run exactly once on end, error or signal | |
| `scripts/live/cdp/CdpConnection.ts` | JSON-RPC over the WebSocket of Node 24: `send(method, params)`, `on(event, listener)`, timeouts, `die(reason)` for an unexpected end; takes a socket factory so tests pass a fake | |
| `scripts/live/CrashReports.ts` | Copies the Crashpad dump of the lab profile and, on macOS, the matching `.ips` diagnostic report into `build/live/crashes/` before the profile is deleted; returns an empty list, never an error, when none matches | |
| `scripts/live/cdp/WindowTarget.ts` | Lists the targets and picks the one whose URL ends with `/window.html` | |
| `scripts/live/Driver.ts` | The scenario API: `find`, `click`, `press`, `drag`, `waitFor`, `evaluate`, `storage`, `selector(name)`, `screenshot`; clicks and drags use the element's centre from `getBoundingClientRect` and `Input.dispatchMouseEvent` | Facade |
| `scripts/live/ConsoleLog.ts` | Keeps the `Runtime.consoleAPICalled` entries whose first argument starts with `[VivArcDi` | |
| `scripts/live/checks/BootCheck.ts` | Waits up to 30 s for the `active on Vivaldi` line, compares its module list with the modules enabled in `dist/config.json`, fails on any `VivArcDi` error | |
| `scripts/live/checks/SelectorCheck.ts` | Picks the selector file with `SelectorCatalog.bestMatch`, groups selectors by state, enters each state and checks `document.querySelector` for every selector | |
| `scripts/live/checks/SelectorStates.ts` | Enters the states named in `tests/live/selector-states.json`: `default`, `workspace-popup` (click `workspaceButton`), `workspace-editor` (click `workspaceCreate`), `pinned-tab` (`chrome.tabs.update` with `pinned: true`), `extension-popup` (the fixture extension pinned to the address field and its shortcut clicked; `not checked` in a lab without the fixture); a selector listed with `notChecked` and a reason is reported as such | Strategy |
| `scripts/live/scenarios/ScenarioCatalog.ts` | Loads `tests/live/scenarios/*.live.ts`; each default-exports `{ name, spec, run(driver) }`; filters by `--only` | |
| `scripts/live/probe/ProbeGuard.ts` | Rejects a probe whose source calls `chrome.storage.*.set/remove/clear`, `chrome.bookmarks.create/update/move/remove/removeTree`, `vivaldi.prefs.set` or `localStorage.setItem/removeItem/clear` | Guard |
| `scripts/live/probe/ProbeRunner.ts` | Wraps the probe in an async function, evaluates it with `awaitPromise` and `returnByValue`, prints the value as JSON | |
| `scripts/live/Report.ts` | Collects `CheckResult` (`pass`, `fail`, `not checked`, detail, screenshot path), the browser log path and any crash report path, and writes the JSON and Markdown files | |
| `tests/live/profile/Preferences.json` | Fixture preferences of the lab profile: tab bar on the left, no welcome page | |
| `tests/live/selector-states.json` | Selector name to state, or to `notChecked` with a reason | |
| `tests/live/scenarios/space-header-shows-each-workspace-name.live.ts` | First scenario: creates a second workspace, switches between the two and reads the header; proves 011/AC-13 | |
| `tests/live/*.test.ts` | Unit tests of the harness with `FakeCdp`, `FakeSpawner` and a temporary folder | |
| `tests/live/test_lab.py` | Unit tests of `lab.py` on fake installations, in the style of `tests/installer/support.py` | |

`scripts/` may import from `src/` for pure logic, as the selector check does with
`SelectorCatalog.bestMatch`; `src/` and `installer/` never import `scripts/`.

### The `live` check

`specs/README.md` gains the third kind next to `auto` and `manual`:

- `live: <scenario name>`: a scenario under `tests/live/scenarios/` whose `name` is that exact text
  proves the criterion on a lab Vivaldi with `npm run live`.

A unit test, `every live check has a scenario`, reads all `spec.md` files and fails when a `live:`
name has no scenario or a scenario names no criterion. 000/AC-17 becomes
`live: boot check finds the active line` and 011/AC-13 becomes
`live: space header shows each workspace name`; both stay in their specs' `manual` checklists
until a first green run on macOS and Debian.

### Browser diagnostics and fail-fast

Added by the amendment of 2026-12-04, after the lab Vivaldi crashed on the pinned-group scenario of
[058](../058-pinned-tabs-83/spec.md) (issue #339) and the harness hung on the dead CDP connection
instead of failing. Only the harness changes; the crash itself stays open, out of scope here.

**Browser output (AC-13, FR-11).** `VivaldiProcess.start` no longer uses the `stdio: 'ignore'`
constant. `spawnVivaldi(logPath: string): Spawner` opens `logPath` once for append and passes its
file descriptor as both `stdout` and `stderr` of the spawned process. The path is the fixed
`build/live/vivaldi.log`, next to `report.json` and outside the profile `ProfileDirectory` deletes,
so a crash that kills the browser leaves the file where cleanup cannot touch it. `LiveRunParts`
gains `browserLog: string`, read into `RunFacts` at construction, so `report.json` and `report.md`
name the file even when the run fails before a single check starts. No `VIVARCDI_*` variable is
added (see Rejected alternatives).

**Fail-fast (AC-14, FR-12).** Two independent signals end a run at once instead of after the
30-second command timeout of `CdpConnection.send`:

- `CdpConnection` adds a `close` listener on the socket, next to the `message` one (`CdpSocket`
  gains that event). Calling its own `close()` keeps today's behavior: it rejects what is pending
  with `Error('The connection was closed')`, marks the connection as closed by the harness, then
  closes the socket; the trailing `close` event that follows is recognized as self-inflicted and
  ignored, so the normal successful and the normal failed paths are unchanged. A `close` event that
  was not requested calls the new `die(reason)` method instead.
- `VivaldiProcess` exposes `pid` and `onExit(listener)`. `onExit` is wired once in `start()` to the
  child's `exit` event and tells the listener the exit code and signal, but only when `stop()` is
  not the one that caused the exit (a `#stopping` flag set at the top of `stop()`). `RunningVivaldi`
  carries both; the fake in tests sets them directly.

`CdpConnection.die(reason: string)` is the one place both signals call: it rejects every pending
command at once with `new Error(reason)`, remembers that error, and makes every later `send()`
reject with it immediately instead of registering a new 30-second timer. `LiveRun.#open` wires
`vivaldi.onExit((code, signal) => cdp.die(explainExit(code, signal)))` right after `attach`, where
`explainExit` renders `the lab browser exited (code <code, or "null">, signal <signal, or "none">)`;
the socket's own unexpected `close` calls `cdp.die('the lab browser exited')` with no code, because
Chromium's debugging socket can drop before or after the child's `exit` event fires, and the report
must name the browser, not a timeout, whichever arrives first.

A `die()` while a check's `driver.evaluate` or similar is awaiting a command makes that `send()`
reject; the check does not catch it, so it propagates out of `LiveRun.run`'s loop into the existing
`catch` block, which already records it under `RUN_FAILURE` and runs the `finally` block's cleanup
and `report.write`, the same path a check's own exception takes today. Nothing about the cleanup
order or the non-zero exit code changes, only how fast the rejection arrives and what it says.

**Crash report (AC-15, FR-13, NFR-6).** `CrashReports.collect` runs as a `Cleanup` step added right
after `profile.remove()` but before `vivaldi.stop()` in `LiveRun.#open` (`Cleanup` runs disposers
last-added-first, so this ordering makes it execute after Vivaldi has stopped and before the profile
folder is deleted). It reads the Crashpad database Chromium keeps inside the profile: on macOS
`<profile>/Crashpad/{pending,completed}/*.dmp` (measured on 2026-12-04: Vivaldi's own
`chrome_crashpad_handler` runs with `--database=<user-data-dir>/Crashpad`, whose folder holds
`completed`, `new` and `pending`), on Debian `<profile>/Crash Reports/{pending,completed}/*.dmp`
(Chromium's Linux layout, inferred), and, only when
`process.platform === 'darwin'`, also `~/Library/Logs/DiagnosticReports` and
`/Library/Logs/DiagnosticReports` for `*.ips` files whose name starts with the lab executable's
process name (`Vivaldi` or `Vivaldi Snapshot`). Debian has no `.ips`, so that second scan is skipped
outright on that platform, not filtered down to nothing. A file is kept only when its modification
time falls inside the run's time window, from just before `launch()` to a few seconds after the
`Cleanup` step runs, which is the only match a Crashpad dump allows, since its file name is a UUID
with no PID in it. Matches are copied, not moved, into `build/live/crashes/`, named in
`RunFacts.crashReports`, and listed in `report.md` under a `Crash reports` heading that appears only
when the list is not empty.

**Waiting for a late crash report (approved by Tore, 2026-12-04).** The first lab run of T18
measured that the reports arrive after the harness looks for them: macOS wrote the `.ips` of a
crashed lab Vivaldi about one second after the harness had exited, and no `.dmp` was in the
profile's `Crashpad/` when `collect` ran, while Crashpad does keep dumps there (Tore's own profile
holds them in `Crashpad/completed/`). So, only when the browser exited on its own (the `onExit`
listener fired), `collect` polls every 500 ms for at most 15 seconds and stops as soon as one
report of the run's time window appears, measured from when the browser exited; the window's end
moves with the wait. A run whose browser was stopped by the harness waits for nothing. The poll
interval, the limit and the clock are injected, so tests use a fake clock and a report that
appears late. Back-to-back crashes may get no `.ips` at all (two of three attempts in T18; macOS
inferred to skip repeated reports), which is why the wait also covers the `.dmp`.

**Matching a macOS report by its pid (T18 correction, 2026-12-04).** The second lab run measured that
macOS can rewrite an older report of the same app instead of writing a new one: the `.ips` of a crash
five hours earlier (pid 58219) had its modification time moved to the end of each run and was
copied as if it were the run's own. A file's time therefore does not identify the run. A `.ips` is
kept only when the `pid` in its JSON body is the lab Vivaldi's pid, which `VivaldiProcess.pid`
gives; with no known pid no `.ips` is kept. The Crashpad dumps keep the time-window rule.

Finding nothing is not an error: AC-15 only says what the harness keeps "when it crashes", so an
empty list is a normal result of `collect`, written as "none found" in `report.md`, never thrown as
an exception that would turn a passing run, or a crash whose dump Crashpad has not flushed yet, into
a harness defect. `CrashReports.collect` only copies bytes; it never calls `atos`,
`minidump_stackwalk` or any other symbolizer.

The macOS database folder and the `.ips` location are measured on Tore's Mac (2026-12-04: the lab
crashes of issue #339 wrote `~/Library/Logs/DiagnosticReports/Vivaldi-<date>-<time>.ips`); whether a
lab crash also leaves a `.dmp` in the profile's `Crashpad/` before cleanup, and the Debian layout, are
not yet measured. The lab run of tasks.md T18, against the known crash of issue #339, is the first
measurement, and the paths are corrected there if they differ before the task is called done.

**Tests of this amendment.**

| ID | Test | File |
|---|---|---|
| AC-13 | `harness keeps the browser output in the run folder` | `tests/live/LiveRun.test.ts` |
| AC-14 | `harness stops at once when the lab browser exits` | `tests/live/LiveRun.test.ts` |
| AC-15 | `harness keeps the crash report of a crashed browser` | `tests/live/CrashReports.test.ts` |

Each file also gains supporting tests under free names, not an acceptance criterion's text:
`CdpConnection.test.ts` for `die()` and the unsolicited `close` event, `VivaldiProcess.test.ts` for
the redirected stdio, `pid` and `onExit`.

## Amendment: no automatic update of the lab copy (2026-12-05)

Spec AC-16 and AC-17, from the measurements of 2026-12-04 in the spec's "Risks and notes". The launch
flags are built in one place, `LiveOptions.launchFlags` in `scripts/live/LiveOptions.ts`; the three
call sites in `scripts/live/cli.ts` (lines 40, 43 and 49) pass its result to `VivaldiProcess.start`.

**Signature.** `LiveOptions.launchFlags(options: Options, noSandbox: boolean, platform: NodeJS.Platform
= process.platform): string[]`. When `platform === 'darwin'` it appends the two arguments
`-SUEnableAutomaticChecks` and `NO` after the Chromium flags (and after `--load-extension` when
present). On any other platform the list is unchanged. The `cli.ts` call sites do not change: the
default is the running platform, and the decision stays in this one function.

The arguments are one dash and two separate words because macOS reads them as an `NSArgumentDomain`
default: Sparkle's startup check does not run, nothing is written to the shared `com.vivaldi.Vivaldi`
defaults, and Chromium ignores them. Not used, as measured: the profile pref
`vivaldi.autoupdate.enabled`, `-SUFeedURL`, and editing `Info.plist`.

**Existing tests.** `tests/live/LiveOptions.test.ts` compares `launchFlags` with `LAB_FLAGS` exactly, so
a run on a Mac would now fail. The three existing calls pass `'linux'` as third argument.

**Tests of this amendment.**

| ID | Test | File |
|---|---|---|
| AC-16 | `harness starts the lab Vivaldi with automatic updates off` | `tests/live/LiveOptions.test.ts` |
| AC-17 | manual, see tasks.md T23 | |

The AC-16 test asserts that the flags for `'darwin'` end with `-SUEnableAutomaticChecks`, `NO` (also
with `noSandbox` and an extension), and that the flags for `'linux'` contain neither word. No fake
spawner is needed: `launchFlags` is what `cli.ts` hands to the spawner.

## Amendment: stopping a Vivaldi that already ended (2026-12-05)

Approved, Tore, 2026-12-05. Spec FR-14 and AC-18. Only the harness changes, in
`scripts/live/VivaldiProcess.ts`.

**Change.** `ChildHandle` gains `readonly signalCode: NodeJS.Signals | null`, which it lacks today;
Node's `ChildProcess` already has it, so `spawnVivaldi` does not change. `VivaldiProcess.stop` keeps
setting `#stopping` first, then returns at once when the child has ended either way:

```ts
if (this.#child.exitCode !== null || this.#child.signalCode !== null) {
  return;
}
```

Node sets these fields before it fires `exit` (checked on Node 24.13 with a `sleep` stand-in), so
when both are null the event is still to come and the wait that follows receives it. `stop()` is
otherwise unchanged, `LiveRun` and `Cleanup` do not change, and the report keeps FR-12 and FR-13.
The wait for the debugging port in `start` is not covered (spec, Q-2).

**Fake.** `FakeChild` in `tests/live/fakes.ts` also lacks the field and gains
`signalCode: NodeJS.Signals | null = null`. Its `kill` does not change.

**Test of this amendment.**

| ID | Test | File |
|---|---|---|
| AC-18 | `harness does not wait to stop a Vivaldi that already ended` | `tests/live/LiveRun.test.ts` |

The test runs the harness twice with a `launch` that returns a real `VivaldiProcess` on a
`FakeChild`, its `DevToolsActivePort` written in a temporary folder. After `start` has returned, the
child is marked as ended: first with `exitCode = 1`, then with `signalCode = 'SIGKILL'` and a null
`exitCode`. Each run must resolve, write `report.md`, record `profile removed` and `payload closed`,
and leave `child.signals` empty. The empty list is what fails on today's code in the signal case,
because `FakeChild.kill` fires `exit` and so would not hang the test.

## Vivaldi interface

No selector is added. The harness reads `src/selectors/` as it is. It relies on:

- the `window.html` target in `/json/list` and its URL suffix;
- `chrome.tabs`, `chrome.storage.local` and `vivaldi.prefs.get` in `window.html`, read-only except
  for what a scenario does in the lab profile;
- the boot line written by `VivArcDi.boot`: `<version> active on Vivaldi <version> (selectors
  <version>, modules: <ids>)`.

## Configuration

| Place | Change |
|---|---|
| `package.json` | Script `"live": "npm run build && tsx scripts/live/cli.ts"` |
| `Makefile` | Target `live`; `test-py` also discovers `tests/live` |
| Lab folder | `~/.cache/vivarcdi/lab/<channel>-<version>/` on both platforms, as the spec decided |
| Reports | `build/live/`, already ignored by `.gitignore` |
| Browser log | `build/live/vivaldi.log`, written for every run |
| Crash reports | `build/live/crashes/`, written only when a Crashpad or `.ips` report matched the run |

`src/config.json` does not change.

## Risks

| Risk | Mitigation |
|---|---|
| Copying Vivaldi.app takes 1 GB and time | `cp -c` makes an APFS clone on macOS; the copy is made once per Vivaldi version and reused; the payload is never copied, it is served |
| The unpatched copy differs from the shipped build, so its signature fails | `WindowHtmlPatcher.revert` gives back the original bytes (checked against the installer backup on Tore's Mac: identical, `codesign` ok, `spctl` accepted as Notarized Developer ID); `lab.py` verifies the signature and refuses the copy otherwise |
| The payload behaves differently when served from `127.0.0.1` | The payload builds every URL from its `ResourceLoader` base, page scripts included; the first injected run started all 14 enabled modules and 15 stylesheets with no VivArcDi error |
| CSP bypass hides a CSP problem of the real install | The installed payload is same-origin with `window.html` and never hit CSP; the bypass applies only to the lab window |
| On Debian the copied `chrome-sandbox` loses its setuid bit | Chromium uses the user namespace sandbox when the kernel allows it, as Debian 13 does; if Vivaldi refuses to start, `lab.py` reports it and the harness adds `--no-sandbox` for the lab only, printing a warning; scenarios load only local pages |
| A fresh profile shows a welcome page or a dialog | `--no-first-run`, `--no-default-browser-check` and the fixture preferences; the boot check does not depend on the active tab |
| The preference key of the tab bar position is unknown | T2 reads it from Tore's profile with a probe before writing the fixture |
| Node's WebSocket sends an `Origin` header that Chromium rejects | Start with `--remote-allow-origins=http://127.0.0.1`; the fake CDP test checks that the flag is passed |
| A probe bypasses `ProbeGuard` with an indirect call | The guard catches mistakes, not intent; probes are ours and still run only in the lab profile |
| A scenario leaves Vivaldi in a state the next one does not expect | Scenarios do not share state assumptions: each but the root check, which runs first on the tab Vivaldi started with, starts with `driver.reset()`, which returns to the first workspace, loads a new tab there in the background, activates it and closes all the others. No tab is kept, because a move of the tab bar from the right to the left leaves the open tabs without webview events (issue #742) |
| A lab crash may leave no `.dmp` in the profile's `Crashpad/`, and the Debian layout is inferred | T18 (tasks.md) runs `npm run live` on Tore's Mac against the known crash of issue #339 and corrects the path if it differs |
| A crash report of an unrelated process on the same machine falls inside the run's time window on macOS, or macOS rewrites an older report during the run | The `.ips` file name must start with the lab executable's process name and the `pid` in its body must be the lab Vivaldi's pid |
| The socket `close` event of a graceful shutdown races the harness's own `close()` call | `close()` sets a flag before closing the socket, so the trailing event is recognized as self-inflicted and never calls `die()` |

## Amendment of 2026-12-11: skipped dependents and shorter waits

- `Outcome` gains `skipped`; the Markdown gets a line `Checks: N pass, N fail, N not checked, N skipped.`
- `popupWait.ts` holds `waitForPopupWindow(read, clock)`: it polls the page for the native popup
  (`appeared`), the close button (seen, then removed: `gave-up`) and the webview of an extension; it
  returns at once on a condition and fails at `POPUP_WAIT_MS + POPUP_WAIT_MARGIN_MS` (the constant of
  `PopupGiveUp.ts` plus 1000). The clock is injected (`now`, `sleep`) so the test measures elapsed time.
  A stable rect wait follows the same shape with two equal readings in consecutive frames.
- The root check classifies the wait result: `unmatched` (webview of an extension under `#browser`, no
  `extensionPopup` match) and `unattached` (`extensionPopup` matches, close button gone by the give-up)
  are recognised; `none`, a timeout or any thrown error is unrecognised. `RootCheck` carries the cause; a
  `SkippingChecks` wrapper turns each check of `EXTENSION_POPUP_DEPENDENTS` into `skipped` after a
  recognised failure and leaves every other check alone.
- The 40 URLs live in `tests/live/fixtures/40-tabs.ts` as a frozen `readonly string[]`.
- Spec 106: `Tally` keeps a count of skipped; `classify` gets the class `skipped`; `LabGate` treats a skipped
  result of `ref` as not green. Watch: `IssueText` lists skipped checks with their cause.
- `settle` (addressPopups.ts) and the other settle sleeps of 1500 ms now call `settleLayout` of `waits.ts`:
  the tab strip and the page area read the same in two consecutive frames. `settleLayout` takes optional
  extra selectors; with them the reading must also stay the same for `QUIET_MS` (200 ms), because a popup that has
  not started to move reads as still; 200 ms is many frames at 60 Hz (about 16.7 ms each) and shorter than the
  300 ms opening animation of the popups. `afterOpen` watches both popups and both buttons this way, with a
  quiet period on popups and buttons; the pre-existing `pause(ANIMATION_MS)` after the settle is unchanged; no
  second click is added. The poll intervals that used
  `SETTLE_MS` became short steps. The named exceptions of AC-26 are `seededWorkspace.ts: STEADY_MS` (the
  bookmark sync check waits a steady time) and `sidebarTransitions.ts: SAMPLE_MS * SAMPLES` (the check
  samples a window of time).
- The long list is `LONG_LIST` of `tests/live/fixtures/40-tabs.ts`, a frozen `readonly string[]` created
  once when the module loads; `openTabs` and `openLongFolder` read it. The tabs themselves are still
  created in each scenario that needs them, because `driver.reset()` closes them between scenarios;
  `withLongList` already wraps `inEachWave`, so the waves do not rebuild them.
- The root check is the scenario `extension popup opens` (spec 046). It arms the fixture first (`armFixture`, message `arm`: the action gets `popup.html`), so the first click opens the native popup. `RootCheck` runs it first and tells a
  `RootGate` why it failed; `GatedCheck` wraps each scenario of `EXTENSION_POPUP_DEPENDENTS` and returns
  `skipped: extension popup opens failed, extensionPopup <cause>` while the gate holds a cause. Only
  `PopupGaveUp` with reason `unmatched` or `unattached` sets a cause; any other error, and reason `none`,
  clears it. `scenarioChecks` orders the checks; `cli.ts` puts the root before the boot check.
- Watch report: `WatchResult` gains `skipped` (name and cause) and `passes`; `IssueText.report` prints a line
  `Checks: fail N, skipped N, pass N.` (a count only when above zero) and one table row per failed and per
  skipped check. Test `the watch report lists skipped checks with their cause` in `tests/watch/IssueText.test.ts`.
