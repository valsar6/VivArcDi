# 046 Live verification

| | |
|---|---|
| Status | Implemented |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-11-17; amendment (payload injected, lab copy untouched) approved by Tore, 2026-11-18; amendment (payload deployed at the extension origin) approved by Tore, 2026-12-04; amendment (browser diagnostics and fail-fast on a dead lab browser) approved by Tore, 2026-12-04; amendment (the lab Vivaldi never updates itself) approved by Tore, 2026-12-04; amendment ([stop a Vivaldi that already ended](#amendment-stopping-a-vivaldi-that-already-ended)) approved by Tore, 2026-12-05 |
| Amendment | 2026-12-11: the root check `extension popup opens` and the outcome `skipped` (FR-15 to FR-18, AC-19 to AC-23), and shorter waits in the lab (FR-19 to FR-22, NFR-7, AC-24 to AC-33); NFR-4 restated. See [the amendment](#amendment-of-2026-12-11-skipped-dependents-and-shorter-waits). Approved by Tore, 2026-12-11; not yet implemented. |
| Amended by | [114](../114-first-launch-no-reload/spec.md) (2026-12-19): FR-3a and AC-4a are superseded; the lab no longer serves `dist/` over http and starts the deployed payload in `window.html` without a reload. |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Every feature ends with a checklist that Tore runs by hand on a real Vivaldi, and every unknown
Vivaldi internal needs a probe script that Tore pastes into the DevTools of `window.html`. Vivaldi is
built on Chromium, so a script can start it with remote debugging and drive `window.html` through the
Chrome DevTools Protocol (CDP). This spec adds a live verification harness: one command starts a
throwaway Vivaldi with the payload of the working tree, checks that the selectors of the running
Vivaldi version resolve, runs scripted scenarios that replace part of the `manual` criteria, and
writes a report. Tore stays the judge of what only a person can see; he stops being the test runner.

This is the first step of a roadmap: a scheduled run against Vivaldi snapshots builds on it (a later
spec), then running several specs in parallel and measuring where the maintainer's time goes.

## User stories

- **US-1.** As Tore, I want the checks that only need a real Vivaldi to run without me, so that I
  verify by hand only what needs human eyes.
- **US-2.** As Tore, I want to know which selectors of the catalog a given Vivaldi build breaks,
  so that a Vivaldi update never reaches me as a broken sidebar.
- **US-3.** As an agent working on a feature, I want to run the probe I would have asked Tore to
  paste, so that I get the answer in the same session.
- **US-4.** As Tore, I want the harness to never touch my profile, my tabs or my installed Vivaldi,
  so that I can run it while I browse.

## Expected behavior

`npm run live` builds the payload, prepares a lab copy of Vivaldi that stays as Vivaldi shipped it
except for the deployed `vivarcdi/` folder of [083](../083-lab-extension-origin/spec.md), starts it
on a fresh profile with remote debugging bound to `127.0.0.1`, attaches to
`window.html`, injects the payload of the working tree into it and runs, in order:

1. **Boot check.** The payload loaded, every enabled module started, no `VivArcDi` error appeared in
   the console.
2. **Selector check.** Every selector of the catalog for the running Vivaldi version is resolved in
   `window.html`. Selectors that exist only in a given state (an open popup, a pinned tab) are
   resolved after the harness brings Vivaldi into that state, or reported as `not checked` with the
   reason.
3. **Scenarios.** Scripted user flows, one file each, that act on the interface (clicks, keys,
   drags, tab and workspace changes through CDP) and assert on the DOM, on `chrome.tabs` data and on
   storage. A scenario has the name of the acceptance criterion it proves.

The run ends by closing the lab Vivaldi and deleting its profile. It writes a report with one line
per check (`pass`, `fail`, `not checked`), the Vivaldi version, the payload version, the
`VivArcDi` console lines and a screenshot of `window.html` for every failure. The exit code is
non-zero when a check fails.

A run also survives the lab browser dying, which it does on the pinned-group scenario of
[058](../058-pinned-tabs-83/spec.md) on macOS (issue #339). The harness writes the browser's standard
output and standard error to a file in the run folder, so a crashed run keeps them, and the report
names the file. When the browser exits or its CDP connection closes, the harness stops waiting at
once instead of waiting for the 30-second command timeout, reports that the browser exited in place
of a command timeout, still runs its cleanup, and exits non-zero. A crash report the browser produced
(a Crashpad dump and, on macOS, the `.ips` diagnostic report) is kept in the run folder and named in
the report, so it can be attached to an upstream issue. Vivaldi ships stripped binaries and its
symbols are not available here, so the harness never symbolises a dump.

On macOS the lab Vivaldi never updates itself. Vivaldi's Sparkle updater otherwise replaces the lab
copy with the newest build when the lab starts it, so `--vivaldi-version` would select a folder and
pin no version, and the lab could not test an older build. Every run would also write
`SULastCheckTime` into the `com.vivaldi.Vivaldi` defaults domain that the installed Vivaldi shares.
The harness therefore starts the lab Vivaldi with its automatic update check off, so the copy keeps
its version and the run writes nothing into those defaults. Debian needs nothing: Sparkle is macOS
only.

`npm run live -- --probe <file>` runs a read-only probe script in `window.html` and prints its
result, the automated twin of the probe scripts Tore pastes today.

Acceptance criteria gain a third kind of check, `live: <scenario name>`, next to `auto` and `manual`.
A `live` criterion is proven by the harness on a real Vivaldi; `manual` stays for what needs a
person: visual judgement, macOS permission dialogs, behavior across a restart of the user's own
profile, and anything the harness cannot reach.

## Requirements

### Functional

- **FR-1.** `npm run live` runs the boot check, the selector check and all scenarios; options select
  a subset by scenario name or spec number.
- **FR-2.** The harness never uses the user's Vivaldi profile: it creates a temporary
  `--user-data-dir`, refuses any directory that holds an existing Vivaldi profile, and deletes the
  temporary one at the end, also after a failure or an interruption.
- **FR-3.** The harness never modifies a Vivaldi build, with one exception added by
  [083](../083-lab-extension-origin/spec.md). It uses a lab copy of Vivaldi in a cache directory,
  made identical to the build Vivaldi shipped: when the installed Vivaldi carries VivArcDi, the copy
  loses the patch and the payload through the installer's own code. On macOS the harness refuses a
  copy whose code signature does not verify. The exception: after `prepare` has removed any previous
  payload and verified the copy, the harness deploys the built payload into
  `<resources_dir>/vivarcdi/` for the extension-origin page; no other file of the copy changes, and
  the installed Vivaldi is never changed.
- **FR-3a.** The harness serves the `dist/` of the working tree on a free port of `127.0.0.1` and
  injects it into `window.html` through CDP before the window loads: Content Security Policy is
  bypassed for the lab window only, and `build.json` is generated with the lab's Vivaldi version.
- **FR-4.** The remote debugging port is a free port bound to `127.0.0.1` and lives only as long as
  the run.
- **FR-5.** The harness stops only the processes it started.
- **FR-6.** The selector check reads the same `src/selectors/` files and the same version matching as
  `SelectorCatalog`, so the harness and the payload never disagree on which selectors apply.
- **FR-7.** A scenario is a TypeScript file under `tests/live/` named after the `live:` check it
  proves, built on a small driver API (find, click, press, drag, wait for, evaluate, read storage)
  that hides CDP.
- **FR-8.** The report is written as JSON and as a short Markdown summary under `build/live/`.
- **FR-9.** `--probe <file>` evaluates the file in `window.html` and prints the value it returns;
  the harness rejects a probe that calls storage or bookmark write APIs.
- **FR-10.** `specs/README.md`, `CONTRIBUTING.md`, `AGENTS.md` and the verification skill describe
  the `live` check and when to prefer it over `manual`.
- **FR-11.** THE harness SHALL write the standard output and standard error of the lab Vivaldi to a
  file in the run folder and name that file in the report; the file survives a crash of the browser.
- **FR-12.** WHEN the lab browser exits or its CDP connection closes, THE harness SHALL reject the
  commands still waiting at once, without waiting for the 30-second command timeout, report that the
  browser exited instead of a command timeout, run its cleanup, and exit non-zero.
- **FR-13.** WHEN the lab browser crashes, THE harness SHALL keep the crash report it produced (a
  Crashpad dump and, on macOS, the `.ips` diagnostic report) in the run folder, name it in the
  report and never symbolise it.

### Non-functional

- **NFR-1.** `make check` stays offline and needs no Vivaldi: the harness logic is unit tested
  against a fake CDP endpoint, and `npm run live` is a separate command.
- **NFR-2.** The harness runs on macOS and Debian, the two platforms Tore verifies on.
- **NFR-3.** No new runtime dependency in the payload or the installer; the harness talks CDP over
  the WebSocket built into Node 24.
- **NFR-4.** A full run on the current scenarios finishes within the limits of the snapshot watch: 30 minutes inside the run and 40 minutes for the job ([047](../047-snapshot-watch/spec.md)). (Amended 2026-12-11; it was five minutes.)
- **NFR-5.** The harness works whether or not the user's own Vivaldi is running.
- **NFR-6.** The harness never symbolises a crash report: Vivaldi ships stripped binaries and its
  symbols are not available here, so a preserved dump is evidence for an upstream issue, not a stack
  trace of its own.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `manual` is a step Tore performs on a real Vivaldi.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the harness starts Vivaldi, THE harness SHALL pass a new temporary user data directory and a port bound to 127.0.0.1 | auto: `harness starts Vivaldi on a temporary profile and a local port` |
| AC-2 | IF the user data directory holds an existing Vivaldi profile, THEN THE harness SHALL refuse to start | auto: `harness refuses a directory that holds a profile` |
| AC-3 | WHEN a run ends, fails or is interrupted, THE harness SHALL stop the Vivaldi it started and delete the temporary profile | auto: `harness cleans up after a failed run` |
| AC-4 | WHEN `prepare` runs, THE harness SHALL leave the lab copy identical to the shipped Vivaldi, with no `vivarcdi/` folder and `window.html` as shipped, and SHALL never change the installed build | auto: `test_lab_copy_stays_as_vivaldi_shipped_it` |
| AC-4a | WHEN the lab window loads, THE harness SHALL inject the payload served from 127.0.0.1 before the page scripts run | auto: `harness injects the served payload before window.html loads` |
| AC-5 | WHEN attached to window.html, THE selector check SHALL report every catalog selector of the running version as pass, fail or not checked | auto: `selector check reports every selector of the version` |
| AC-6 | THE selector check SHALL pick the selector file with the same version matching as SelectorCatalog | auto: `selector check matches versions like the catalog` |
| AC-7 | IF a check fails, THEN THE harness SHALL save a screenshot of window.html and exit with a non-zero code | auto: `harness saves a screenshot and fails on a failed check` |
| AC-8 | THE report SHALL list the Vivaldi version, the payload version, every check result and the VivArcDi console lines | auto: `report lists versions, results and console lines` |
| AC-9 | IF a probe calls a storage or bookmark write API, THEN THE harness SHALL reject it without running it | auto: `probe with a write call is rejected` |
| AC-10 | WHEN Tore runs npm run live on macOS with his own Vivaldi open, THE run SHALL pass and leave his windows, tabs and profile unchanged | manual |
| AC-11 | WHEN Tore runs npm run live on Debian, THE run SHALL pass | manual |
| AC-12 | WHEN a selector of the catalog is renamed in a local copy, THE run SHALL report that selector as failed | manual |
| AC-13 | WHEN the harness starts the lab Vivaldi, THE harness SHALL write its standard output and standard error to a file in the run folder and name that file in the report | auto: `harness keeps the browser output in the run folder` |
| AC-14 | IF the lab browser exits or its CDP connection closes, THEN THE harness SHALL reject the waiting commands at once, report that the browser exited, run its cleanup and exit non-zero | auto: `harness stops at once when the lab browser exits` |
| AC-15 | WHEN the lab browser crashes, THE harness SHALL keep the crash report it produced in the run folder | auto: `harness keeps the crash report of a crashed browser` |
| AC-16 | WHEN the harness starts the lab Vivaldi on macOS, THE harness SHALL disable its automatic update check, so that the copy keeps its version and the run writes nothing into the shared defaults of the installed Vivaldi | auto: `harness starts the lab Vivaldi with automatic updates off` |
| AC-17 | WHEN Tore runs npm run live on macOS, THE run SHALL leave the lab copy at its version and `SULastCheckTime` of `com.vivaldi.Vivaldi` unchanged | manual |

The deploy added by [083](../083-lab-extension-origin/spec.md) writes the `vivarcdi/` folder into the
lab copy after `prepare` has verified it; its own criteria live in 083, and AC-4 stays the criterion
of what `prepare` leaves behind.

## Amendment: stopping a Vivaldi that already ended

Amendment of 2026-12-05, approved by Tore, 2026-12-05.

### The problem

A lab Vivaldi killed by a signal leaves the harness waiting for ever when it stops it.

- Read in the code, not reproduced in a lab: `stop()` in
  [VivaldiProcess.ts](../../scripts/live/VivaldiProcess.ts) returns early only when
  `exitCode` is not null. A child ended by a signal keeps `exitCode` null and has `signalCode` set.
  If its `exit` event has already fired, `stop()` waits for a second one, also after its `SIGKILL`.
- Checked on Node 24.13 with a stand-in `sleep` process, not Vivaldi: after a `SIGKILL`, `stop()` was
  still waiting after 8 s, past its 5 s grace.
- Read in [LiveRun.ts](../../scripts/live/LiveRun.ts), not run: `stop()` is a cleanup step, so the
  steps after it (crash reports, profile removal, closing the payload server) and the report are not
  reached.
- It is a possible, unproven cause of the snapshot-watch runs that were cancelled at the job time
  limit ([047](../047-snapshot-watch/spec.md#amendment-q-6-a-run-that-does-not-finish-is-reported)).

### Requirement

- **FR-14.** WHEN the harness stops a lab Vivaldi that has already ended, by an exit code or by a
  signal, THE harness SHALL return without waiting and the run SHALL go on to its report.

What the report says about a Vivaldi that exited stays as in FR-12 and FR-13.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-18 | WHEN the harness stops a lab Vivaldi that has already ended, by an exit code or by a signal, THE harness SHALL return without waiting and the run SHALL go on to its report | auto: `harness does not wait to stop a Vivaldi that already ended` |

### Open questions of this amendment

- [x] **Q-1.** Approve the amendment? Answered (Tore, 2026-12-05): yes. The defect is in the code
  whether or not it caused the cancelled runs.
- [x] **Q-2.** Cover the start too? The wait for the debugging port also checks only `exitCode`, so a
  Vivaldi killed by a signal before opening the port is noticed only at the 30-second limit and
  reported as not opening the port. Answered (Tore, 2026-12-05): no, the start is not covered by this
  amendment: that wait ends and the run reports a failure.

## Out of scope

- The scheduled run against Vivaldi snapshots and nightly builds, and the draft fix of broken
  selectors: the next spec, built on this harness.
- Running the harness in CI: GitHub runners would need a Vivaldi with a display; decided with the
  scheduled run.
- Converting the `manual` criteria of existing specs into `live` scenarios: done spec by spec in
  later pull requests; this spec ships the harness, the selector check and one scenario per check
  kind as examples.
- Pixel comparison of screenshots.
- Running several specs in parallel and measuring the maintainer's time (later steps of the roadmap).
- Symbolising a crash report: Vivaldi ships stripped binaries and its symbols are not available here;
  the harness keeps the report as evidence for an upstream issue.
- The product fix of the crash of issue #339: the defect is not identified yet; this amendment adds
  only the diagnostics and the fail-fast that make the diagnosis possible.

## Risks and notes

Measured on 2026-12-04, macOS 27, Vivaldi 8.3.4191.52:

- The lab copies under `~/.cache/vivarcdi/lab/stable-<version>/` updated themselves to the newest
  build when the lab started them: the `.44`, `.45` and `.47` folders all ended up holding
  8.3.4191.52, and Sparkle's cache folders under
  `~/Library/Caches/com.vivaldi.Vivaldi/org.sparkle-project.Sparkle/` changed when the `.44` copy
  flipped.
- Every lab run wrote `SULastCheckTime` into the shared `com.vivaldi.Vivaldi` defaults domain, which
  goes against AC-10.
- Passing `-SUEnableAutomaticChecks NO` on the command line stops the startup check (2 of 2 runs:
  `SULastCheckTime` unchanged). It writes nothing, because it goes through NSArgumentDomain, and
  Chromium ignores the argument. Without it the check ran 8 s after launch, 2 of 2 runs.
- Rejected, both measured: the profile pref `vivaldi.autoupdate.enabled=false` (the check still ran)
  and `-SUFeedURL` pointing to a dead port (the check still ran). Editing `Info.plist` breaks the
  `codesign --verify --deep --strict` check of the lab copy.

Known limit: the existing lab copies already hold the newest build. A lab copy of an older build has
to be recreated, as a new copy from an older install, after this amendment ships.

AC-16 is `auto` because the flag is visible in the arguments handed to the spawner, as in AC-1.
AC-17 stays `manual`, like AC-10: it needs the installed Vivaldi's defaults and a real Sparkle, which
the fake spawner cannot show, and the harness does not read the user's defaults.

## Open questions

- [x] **Lab copy of Vivaldi.** Decided: the harness copies the installed Vivaldi into
  `~/.cache/vivarcdi/lab/<version>/` (macOS: the `.app` bundle; Debian: `/opt/vivaldi`). Amended on
  2026-11-18: the copy is no longer patched, because a patched copy breaks the macOS code signature
  and Gatekeeper refuses it ("damaged", then "rejected" after an ad hoc signature); the payload is
  injected through CDP instead, which the first run on Tore's Mac proved to work; a `--vivaldi <path>` option points to another build, which the snapshot spec will use.
  Amended on 2026-12-04: after `prepare` removes any previous payload and verifies the copy, the
  harness deploys the built payload into `<resources_dir>/vivarcdi/` for the extension-origin page
  ([083](../083-lab-extension-origin/spec.md)); `window.html` stays unpatched.
  Alternative: patch the installed Vivaldi and restore it after the run, which is simpler but touches
  the user's browser.
- [x] **Raw CDP or Playwright.** Decided: raw CDP over Node's WebSocket (NFR-3), with a small driver
  of our own. Playwright's `connectOverCDP` gives richer waiting and input but adds a large dev
  dependency and is built for page targets, not for an extension window like `window.html`.
- [x] **A third check kind.** Decided: `live: <scenario name>` in the `Check` column, with test-name
  rules identical to `auto`. Alternative: keep `manual` and add a "covered by" note, which changes no
  format but hides what is automated.
- [x] **State-only selectors.** Decided: the selector check opens the workspace popup and pins a tab
  itself, and lists any other state-only selector in a small map in `tests/live/` so it is reported
  as `not checked` with a reason instead of failing.
- [x] **Vivaldi on Debian without a display.** Decided: run under the user's desktop session; a
  headless or `xvfb` run is decided with CI in the snapshot spec.

## References

- [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/)
- [Chrome 136: remote debugging needs a non-default user data directory](https://developer.chrome.com/blog/remote-debugging-port)
- [Crashpad](https://chromium.googlesource.com/crashpad/crashpad/+/master/README.md): the crash
  reporter whose dumps the lab profile keeps.
- [Issue #339: the lab Vivaldi crashes on the pinned-group scenario](https://github.com/valsar6/VivArcDi/issues/339)
- [Spec 006, versioning and releases](../006-versioning-and-releases/spec.md): a `docs/` branch, no
  version change.
- The `vivarcdi-verifica-vivaldi` skill: the manual checklist and the probe scripts this spec
  automates.

## Amendment of 2026-12-11: skipped dependents and shorter waits

Approved by Tore, 2026-12-11; not yet implemented. Decisions of Tore of 2026-12-11, taken from a review of the CI runs. Spec
[106](../106-live-lab-on-demand/spec.md) is amended in step (its `skipped` row, class and gate).

### What was measured

- On CI with Vivaldi snapshot 8.4 an extension case whose popup cannot be opened pays fixed waits of about
  12.5 s: the first `appears` wait (3 s), `pause(POPUP_WAIT_MS + SETTLE_MS)` (5 s + 1.5 s) and the second
  `appears` wait (3 s)
  ([popupWindows.ts:72-95](../../tests/live/scenarios/popupWindows.ts)). About 11 to 12 checks pay it, about
  2.5 min per run.
- Spec 105 scenarios each create 40 tabs; four of them repeat it in all four waves through
  `inEachWave` ([fixedEnds.ts:259-272](../../tests/live/scenarios/fixedEnds.ts)): about +90 s.
- A full run took 7 to 8 min until 2026-12-10 and 11 to 13 min or more on 2026-12-11. NFR-4 says five
  minutes; the limits of the snapshot watch are 30 min inside the run and 40 min for the job
  ([047](../047-snapshot-watch/spec.md)).
- A blanket "skip after the first failure" is not specified: on stable, one flaky miss would skip about 11
  checks that could have found a real defect.

### What changes

| | Today | After |
|---|---|---|
| `Outcome` | `pass`, `fail`, `not checked` ([Report.ts:5](../../scripts/live/Report.ts)) | Also `skipped` |
| Extension popup | Each dependent check tries to open it and waits | One root check opens it; the dependents are skipped when it fails for a recognised cause |
| Fixed pauses | `pause(POPUP_WAIT_MS + SETTLE_MS)`; `settle` sleeps `SETTLE_MS / 5` | Waits on a condition |
| 40-tab list | Built by each spec 105 scenario, again in each wave | One shared frozen list of URLs; the tabs are created per scenario |

### Requirements

- **FR-15.** THE harness SHALL run, as the first check of the live run, a check named
  `extension popup opens`. It opens the extension popup as a person does (a real click on the shortcut of
  ours) and tests the `extensionPopup` selector of the running version. Its row is in the report, as
  `pass` or `fail`.
- **FR-16.** THE checks that depend on the extension popup SHALL be listed by name in one list in the code
  (`EXTENSION_POPUP_DEPENDENTS`, the 12 scenarios of Q-A1), not inferred from the order of execution. The
  list is a `readonly string[]` in `tests/live/EXTENSION_POPUP_DEPENDENTS.ts`. A check that is not in the list
  SHALL run whatever the root check did, and wherever it comes in the order.
- **FR-17.** THE root check SHALL tell three cases apart, read from the page DOM that the Driver already
  reads (no CDP attachment code). (i) Selector matched nothing: `webview[src^="chrome-extension://"]` under
  `#browser` exists and `extensionPopup` does not match it (the 8.3-to-8.4 case): recognised. (ii) Popup did
  not attach: `extensionPopup` matches the native popup, but the close button
  `button[data-vivarcdi-popup-close]` was removed by the give-up without the popup appearing under it:
  recognised. (iii) No native popup at all, or neither condition within the limit of FR-20: unrecognised.
  WHEN the case is (i) or (ii), THE harness SHALL not run the dependents. IF it is (iii), or any other cause
  (a crash, the exit of the browser, a missing fixture), THEN the root check SHALL fail loudly and the
  harness SHALL skip nothing. The cases are distinct: "no native popup" is never read as "did not attach".
- **FR-18.** A dependent that was not run SHALL get the outcome `skipped`, with a detail that names the root
  check and the cause, e.g. `skipped: extensionPopup unmatched`. `skipped` SHALL never be reported as `pass`
  and never count as one; it is not a failure of its own, because the root row already fails the run.
  The Markdown summary SHALL count `skipped` apart from `pass`, `fail` and `not checked`.
- **FR-19.** THE list of 40 tabs of the spec 105 scenarios SHALL be defined once, as one frozen module-level
  list shared by those scenarios, in `tests/live/fixtures/40-tabs.ts` (a `readonly string[]` of 40 URLs). The
  tabs themselves are created per scenario, because `driver.reset()` closes them between scenarios. A
  scenario that changes the list SHALL leave it as it found it. What each check asserts does not change.
  (Amended 2026-12-11: it said the tabs were built once per run. Approved by Tore, 2026-12-11; not yet
  implemented.)
- **FR-20.** THE scenarios SHALL replace the fixed `pause(POPUP_WAIT_MS + SETTLE_MS)` and the second `appears`
  call of `openExtensionWindow` with one wait with two conditions and one timeout: the popup window appears
  (success, return at once); the close button `button[data-vivarcdi-popup-close]` is removed by the give-up
  (the recognised give-up of Q-A3, return with the cause); neither within the give-up time plus a margin
  (failure). The limit is read from the same constant as `POPUP_WAIT_MS` (5000 in `PopupGiveUp.ts`) plus the
  margin, about 6 s, so that the give-up, 5 s after the click, can be seen. The same limit also covers the
  unrecognised timeout: a run where no native popup exists fails at about 6 s instead of 3 s, a deliberate
  and negligible cost. The second click is removed from the shared helper `openExtensionWindow`
  (`tests/live/scenarios/popupWindows.ts`); no scenario outside `EXTENSION_POPUP_DEPENDENTS` calls it (its
  only caller is `openWindow`, which they call with `'site'`). The scenario
  `extension shortcut opens the extension action` keeps its second click as its own step, unchanged. The
  payload gets no new attribute.
- **FR-21.** THE `settle` helper of `addressPopups.ts` SHALL wait until the rect it reads is the same in two
  consecutive frames, instead of sleeping `SETTLE_MS / 5` (300 ms).
- **FR-22.** THE report of the snapshot watch ([047](../047-snapshot-watch/spec.md)) SHALL show a `skipped`
  check as its own row with its cause, and its counts line SHALL include `skipped`, ordered before `pass`
  (the order of spec 106: `broken, intermittent, skipped, pass`). Spec 047 itself needs no edit (it does not fix that format): the change
  is made in the code that builds the report and in the issue text, which 047 already describes as the
  summary of the report.

### Non-functional

- **NFR-7.** A scenario SHALL hold no fixed pause above 500 ms except where the check measures a time (the
  sustained-hover and debounce checks), listed by name. A skipped dependent SHALL cost no wait of the popup.
  FR-19 to FR-21 are meant to cut a full run by about 90 s; the figure is measured by AC-33 on the same
  Vivaldi build before and after, not assumed. If the 40-tab part does not contribute (the tabs are still
  created per scenario), the other optimizations have to cover the rest, or the figure becomes what the two
  runs show. (Amended 2026-12-11. Approved by Tore, 2026-12-11; not yet implemented.)

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-19 | THE report outcomes SHALL be `pass`, `fail`, `not checked` and `skipped`, and `skipped` SHALL not set `failed` | auto: `the report has a skipped outcome that is not a pass or a failure` |
| AC-20 | THE Markdown summary SHALL count the skipped checks apart from the passes | auto: `the summary counts skipped apart from pass` |
| AC-21 | WHEN the root check fails because the selector matched nothing, THE harness SHALL give each check of `EXTENSION_POPUP_DEPENDENTS` the outcome `skipped` with a detail that names the root check, and run every other check | auto: `a root cause skips only the listed dependents` |
| AC-22 | IF the root check fails by a timeout, a crash or the exit of the browser, THEN THE harness SHALL skip no check | auto: `an unrecognised cause of the root check skips nothing` |
| AC-23 | WHEN a Vivaldi shows the extension popup, THE check `extension popup opens` SHALL pass and its row SHALL be in the report | live: `extension popup opens` |
| AC-24 | THE spec 105 scenarios SHALL take the list of 40 tabs from the one frozen list of `tests/live/fixtures/40-tabs.ts`, the same list (identity) for every scenario and wave | auto: `the long list is shared by the spec 105 scenarios` |
| AC-25 | THE helpers that wait for the popup window (failure timeout: the give-up time plus a margin) and for a settled rect SHALL return when their condition holds and fail at their limit | auto: `a wait helper returns on its condition and fails at its limit` |
| AC-26 | THE scenario sources SHALL hold no fixed pause above 500 ms outside the named list | auto: `scenarios hold no long fixed pause` |
| AC-27 | WHEN a run has a skipped check, THE report of the snapshot watch SHALL list it as its own row with its cause and count `skipped` before `pass` | auto: `the watch report lists skipped checks with their cause` |
| AC-28 | WHEN the popup window appears, THE popup wait SHALL return at once, before its limit (the give-up time plus a margin): the test measures the elapsed time on a fake clock, fails if the helper waits for the limit (elapsed time not below that limit, or its timeout timer still pending), and checks the helper does not return before the popup appears | auto: `the popup wait returns as soon as the popup appears` |
| AC-29 | WHEN the popup wait sees the popup window close, THE popup wait SHALL return the give-up cause, when the close button is removed, and not wait for the limit | auto: `the popup wait returns the give-up cause when the popup closes` |
| AC-30 | WHEN the root check fails because the `extensionPopup` matches the native popup but its close button was removed by the give-up without the popup appearing under it, THE harness SHALL skip exactly the checks of `EXTENSION_POPUP_DEPENDENTS` and run every other check | auto: `a popup that does not attach skips only the listed dependents` |
| AC-31 | EVERY name of `EXTENSION_POPUP_DEPENDENTS` SHALL be the name of a scenario of `tests/live/scenarios/` | auto: `every dependent name is a scenario` |
| AC-32 | THE shared list of 40 tabs SHALL be frozen and the same after a scenario that changes it (`withLongList`) as before | auto: `a scenario leaves the long list as it found it` |
| AC-33 | THE full run time SHALL be measured on the same Vivaldi build before and after FR-19 to FR-21, and the gain recorded (target about 90 s, NFR-7) | manual |

AC-23 is `live`: it needs a real Vivaldi. AC-24 to AC-33 keep every existing `live:` check as it is; the
change is proven by their unchanged result, and the time gain (NFR-7) by two runs recorded in the pull
request.

AC-33 is `manual`: record two runs on the same Vivaldi build, one before and one after FR-19 to FR-21, with
their durations, in the pull request.

Spec [047](../047-snapshot-watch/spec.md) fixes neither the set of outcomes of the report nor the format of
its counts line (it speaks only of "the summary of `build/live/report.md`"), so it needs no edit; FR-22 and
AC-27 are met in the code that builds the report.

- [x] **Q-A1. The list of dependents.** Answer (Tore, 2026-12-11): the verified list below. Verified in the
  code on 2026-12-11 by searching `tests/live/scenarios/` for every scenario that opens the extension popup
  (`div.extension-popup`, the `extensionPopup` selector, `openWindow(driver, 'extension')`, `KINDS`). It holds
  12 scenarios, more than the 10 first recommended; no scenario that uses the extension popup may be missing
  (a missing one hides a real defect, an extra one only loses coverage). `EXTENSION_POPUP_DEPENDENTS`:
  1. `address buttons open their popup in a top and bottom bar`
  2. `address buttons open their popup with a narrow bar`
  3. `both popup windows close by outside click and by the close button`
  4. `extension popup follows its shortcut and leaves no style`
  5. `extension popup opens under its shortcut`
  6. `extension shortcut opens the extension action`
  7. `large extension popup stays inside the window`
  8. `popup follows its button while the list scrolls`
  9. `popup window follows a resized browser window`
  10. `popup window is placed for the right, compact and bottom bars`
  11. `popup window keeps the sidebar still`
  12. `the strip returns to its size after each popup closes`

  Not in the list: the scenarios that open only the site window or the controls panel
  (`site controls ...`, `site settings window ...`, `popup window closes and leaves the browser as it was`).
  The implementer repeats the search before the pull request; AC-31 fails when a name is not a scenario.
  `tests/live/selector-states.json` keeps `extensionPopup` as `notChecked` for the selector check and points
  its reason at the root check.
- [x] **Q-A2. Where the root check runs.** Answer (Tore, 2026-12-11): in the live run itself, as the first
  check, named `extension popup opens`, shown as a row of the report; its recognised failure marks the
  dependents `skipped`, not `fail`.
- [x] **Q-A3. The give-up signal.** Answer (Tore, 2026-12-11): the popup window closing is the give-up
  signal, waited for together with the popup appearing in one wait (FR-20), with a failure timeout of the give-up time plus a margin
  (about 6 s, from the constant of `POPUP_WAIT_MS`). The payload gets no new attribute.
- [x] **Q-A4. Shared list.** Answer (Tore, 2026-12-11): `tests/live/fixtures/40-tabs.ts`, a `readonly string[]`
  of 40 URLs (FR-19).
- [x] **Q-A5. NFR-4.** Answer (Tore, 2026-12-11): NFR-4 is updated to the limits of spec 047, 30 minutes inside
  the run and 40 minutes for the job.
- [x] **Q-A6. The snapshot watch.** Answer (Tore, 2026-12-11): in the report of 047 `skipped` gets its own
  row with the cause, and the counts line includes `skipped` (FR-22, AC-27).
