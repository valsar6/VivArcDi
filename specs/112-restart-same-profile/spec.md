# 112 Restart Vivaldi on the same lab profile

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | 2026-12-18 |
| Builds on | [110 Automate the manual acceptance criteria](../110-automate-manual/spec.md), [106 Live lab on demand in GitHub Actions](../106-live-lab-on-demand/spec.md), [046 Live verification](../046-live-verification/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

After wave 1 of [110](../110-automate-manual/spec.md), the `manual` criteria that remain include ones whose
proof is a restart of Vivaldi on the same profile. The live lab of [046](../046-live-verification/spec.md)
starts one Vivaldi per run and closes it at the end, so it cannot prove them. This spec adds a restart to the
lab: quit the running Vivaldi, launch it again on the same lab profile with the same flags, inject the served
payload and wait for it to boot, and hand the scenario a working driver in the same report. It also lists the
restart wave of the conversion of [110](../110-automate-manual/spec.md#annex-wave-1) (17 rows a first reading of
the `manual` rows put under the restart capability) and names the rows this wave converts and the rows it
defers. It changes how criteria are checked, not what the product does.

## User stories

- **US-1.** As Tore, I want the criteria that only a restart can prove to be proven by the lab, so that I do
  not repeat them by hand at each release.
- **US-2.** As a developer, I want one lab scenario to restart Vivaldi on the same profile and keep acting on
  it, so that persistence across a restart is checked like any other behavior.
- **US-3.** As Tore, I want the restart wave to stay separate from the second-window and installer waves, so
  that each capability is built and reviewed on its own.

## Expected behavior

### Today

| Topic | What happens | Where |
|---|---|---|
| One Vivaldi | `#open()` launches one lab Vivaldi per run; every check runs on that session | `scripts/live/LiveRun.ts` lines 103-124, 140-178 |
| Profile | One temporary profile is created before the launch and deleted at the end | `scripts/live/ProfileDirectory.ts` lines 56-58; `LiveRun.ts` lines 147-148 |
| Stop | `stop()` sends `SIGTERM`, waits 5 s, then sends `SIGKILL`; only an exit that `stop()` did not cause reaches the exit listeners | `scripts/live/VivaldiProcess.ts` lines 153-168; `LiveRun.ts` lines 155-158 |
| Payload | Served once per run; injected into `window.html` with `Page.addScriptToEvaluateOnNewDocument` and a reload | `scripts/live/PayloadServer.ts` lines 42-48; `scripts/live/PayloadInjector.ts` lines 32-37; `LiveRun.ts` lines 145-146, 163 |
| Window and pins | The window is pinned to the lab size and the extensions are pinned to the toolbar once, after the launch | `scripts/live/LabWindow.ts` lines 95-104; `scripts/live/ExtensionPinner.ts` lines 93-107; `LiveRun.ts` lines 167-176 |
| No restart | A scenario cannot ask for a restart; `reset()` only closes extra tabs and activates the oldest | `scripts/live/Driver.ts` lines 298-305; `tests/live/scenarios/ScenarioCatalog.ts` lines 37-46 |
| Port and lock | Each start deletes `DevToolsActivePort` and every `Singleton*` of the profile, then reads the new port | `scripts/live/VivaldiProcess.ts` lines 103-125, 177-191 |
| Log and crashes | One log file, opened in append mode; crash reports collected once for one pid and one exit time | `VivaldiProcess.ts` lines 43-53; `LiveRun.ts` lines 180-197; `scripts/live/CrashReports.ts` lines 4-14 |
| Report | One `Report` per run, with one browser log and the crash reports at its end | `scripts/live/Report.ts` lines 130-174; `LiveRun.ts` lines 116-123 |
| Annex tests | Structure tests read only `## Annex: wave 1` of spec 110, its 64 rows and per-spec counts | `tests/structure/support/ConversionAnnex.ts` lines 1-35; `tests/structure/SpecConversions.test.ts` lines 14, 28-40; `tests/structure/support/ConversionAudit.ts` lines 4-15 |
| Restart criteria | 17 criteria of 16 specs wait `manual` for a restart | [Annex: wave 2](#annex-wave-2) |

### After

| Topic | What happens |
|---|---|
| Restart | A scenario can ask the live lab to restart Vivaldi on the same lab profile (FR-1 to FR-3) |
| Same run | The same profile, payload server, report folder, browser log, report and notes; the log appends every launch (FR-2, FR-4) |
| Repeatable | More than one restart in a run; cleanup stops the last process and removes the profile once (FR-5) |
| Failures | A quit, launch, attach, injection, active line or pinning failure fails the current check with the stage, the cause and the platform; cleanup and report still run; exit non-zero (FR-7) |
| Crash reports | Every Vivaldi process of the run is considered; its reports go into the same `crashes/` folder (FR-8) |
| Wave 2 | The rows marked `Planned` are converted one by one by the rule of spec 110; the rows marked `Deferred` stay `manual` (FR-9 to FR-12) |
| A run with no restart | Behaves as today (NFR-4) |

## Requirements

### Functional

- **FR-1.** WHEN a scenario asks the live lab to restart Vivaldi, THE lab SHALL quit the running lab Vivaldi,
  wait until that process has exited, and launch the same executable with the same flags on the same lab
  profile directory (Q-2, Q-3).
- **FR-2.** THE profile directory, the payload server, the report, its folder and the browser log of the run
  SHALL stay the same across every restart. The lab SHALL NOT create a second profile or server, and SHALL
  NOT remove the profile before the end of the run. The stale port and singleton files of the stopped process
  SHALL be removed before the next launch.
- **FR-3.** WHEN the lab Vivaldi has relaunched, THE lab SHALL attach to the new `window.html`, inject the
  payload served for the run again, wait for the active line of the new process, pin the window to the lab
  size and the extensions to the toolbar again, and then hand the scenario a driver and console that act on
  the new window. The selector catalog SHALL stay the one read for the Vivaldi version; the restart SHALL NOT
  run the boot check or the selector check again.
- **FR-4.** THE browser log SHALL remain one file in the run folder that holds the standard output and
  standard error of every launch in order.
- **FR-5.** A run SHALL allow a restart more than once; each restart SHALL follow FR-1 to FR-4. At the end
  THE cleanup SHALL stop the Vivaldi that is running, close its CDP connection, remove the profile once and
  close the payload server once.
- **FR-6.** Before the relaunch the lab SHALL wait for the running Vivaldi's process to exit. A quit that does
  not end within the stated grace SHALL fall back to the current signal stop, and the fallback SHALL be noted
  in the report (Q-3).
- **FR-7.** IF the quit, relaunch, attach, payload injection, wait for the active line or pinning fails, THEN
  the current check SHALL fail with the stage, the cause and the platform of the run; the harness SHALL still
  stop any process it started, remove the profile and write the report with the results so far, and the run
  SHALL exit with a non-zero code.
- **FR-8.** THE crash reports of every Vivaldi process the run launched SHALL be collected into the same
  `crashes/` folder of the report, and a crash of any of them SHALL be named in the report (Q-4).
- **FR-9.** THE conversion rule of [110](../110-automate-manual/spec.md) FR-1 to FR-8 SHALL apply unchanged
  to wave 2: the same name in the same pull request, only the check column of the source spec changes, a
  split names its manual part, a converted check is seen red first, the checklist rule and the platform
  stated.
- **FR-10.** Wave 2 SHALL be the criteria of the [annex](#annex-wave-2) whose state is `Planned`: Implemented
  rows whose check needs the restart capability alone. Each conversion SHALL be one small pull request that
  depends on no other conversion (Q-1). A row in another state SHALL NOT be converted by this wave.
- **FR-11.** THE annex SHALL list the 17 restart rows with the closest existing check of the first reading
  (unverified), what each row needs, its notes and a state: `Planned` for the rows of wave 2, `Deferred` for
  the rows that need another capability (second window, installer in the lab) or an implemented spec (Draft,
  Approved).
- **FR-12.** WHEN this spec is implemented, THE structure tests SHALL read the wave-2 annex of this spec
  (rows, per-spec counts, criteria that exist, closest column, states, converted names that exist, manual
  parts, deferred rows still `manual`), and the wave-1 tests SHALL keep passing unchanged (Q-5).

### Non-functional

- **NFR-1.** `make check` SHALL stay offline and need no Vivaldi: the restart logic is unit tested against a
  fake spawner and a fake CDP endpoint, as in [046](../046-live-verification/spec.md) NFR-1.
- **NFR-2.** No new runtime dependency: CDP over the WebSocket of Node 24 and the standard library
  ([046](../046-live-verification/spec.md) NFR-3).
- **NFR-3.** A restart SHALL wait on conditions (the exit of the old process, the debugging port, `window.html`,
  the active line, the window size, the extensions listed) with stated timeouts and no long fixed pause. A
  full run with the restart scenario SHALL stay within the limits of [106](../106-live-lab-on-demand/spec.md)
  NFR-3.
- **NFR-4.** A run that asks for no restart SHALL behave as today: one launch, the same report rows, notes
  and fields.
- **NFR-5.** Only the temporary lab profile is used; a restart SHALL never touch a profile of the user
  ([046](../046-live-verification/spec.md) FR-2).
- **NFR-6.** The lab runs on macOS, Debian and Windows: a relaunch uses `LiveOptions.launchFlags` (macOS
  update check off, Windows native occlusion off, `--no-sandbox` where needed), and the quit works on all
  three (Q-3).

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a scenario asks the live lab to restart Vivaldi, THE lab SHALL quit the lab Vivaldi, wait for its exit and launch the same executable with the same flags on the same profile directory. | auto: `a restart launches Vivaldi on the same profile with the same flags` |
| AC-2 | WHEN the lab Vivaldi has relaunched, THE lab SHALL inject the served payload again, wait for the active line of the new process, pin the window and the extensions again and return a driver for the new window. | auto: `a restart injects the payload, waits for the new active line and returns a driver` |
| AC-3 | WHEN the lab restarts Vivaldi, THE profile, the payload server, the report folder and the browser log SHALL stay the same of the run, and the log SHALL hold the output of every launch in order. | auto: `a restart keeps the profile, the server, the report and one browser log` |
| AC-4 | WHEN the quit does not end within the grace, THE lab SHALL fall back to the current stop and note it in the report. | auto: `a quit that does not end within the grace falls back and adds a note` |
| AC-5 | WHEN a run restarts Vivaldi more than once, THE lab SHALL follow the same steps each time and at the end stop the last process and remove the profile once. | auto: `a run restarts Vivaldi more than once and cleans up once` |
| AC-6 | IF the quit, launch, attach, injection, active line or pinning fails, THEN the current check SHALL fail with the stage, the cause and the platform, the report SHALL be written with the results so far and the run SHALL exit non-zero. | auto: `a failed restart fails its check names the stage and the platform and writes the report` |
| AC-7 | THE crash reports of every Vivaldi process of the run SHALL be kept in the same `crashes/` folder and named in the report. | auto: `the crash reports of both processes are kept in one report` |
| AC-8 | WHILE a run asks for no restart, THE lab SHALL launch one Vivaldi and write the report as before. | auto: `a run without a restart launches one Vivaldi as before` |
| AC-9 | WHEN the restart scenario runs on a lab Vivaldi, THE lab SHALL restart Vivaldi on the same profile and the payload SHALL boot again. | live: `the lab restarts Vivaldi on the same profile` |
| AC-10 | THE annex SHALL list the 17 restart criteria with their closest existing check, needs, notes and state. | auto: `the annex lists the criteria of wave 2` |
| AC-11 | WHEN a wave-2 row is marked `Converted`, THE source spec SHALL name a test or scenario that exists with the same name and SHALL NOT say `manual` except the part the annex names. | auto: `every converted criterion of wave 2 names a test or scenario that exists` |
| AC-12 | WHEN a wave-2 row is marked `Deferred`, THE source spec SHALL keep the criterion `manual`. | auto: `a deferred row of wave 2 stays manual until its capability exists` |
| AC-13 | THE spec index SHALL hold the row of this spec, and the folders and the index SHALL agree. | auto: `the spec folders and the index agree` |

AC-13 is a test that exists today. AC-10 to AC-12 are the wave-2 structure tests, written in the first
implementation pull request of this spec (Q-5). AC-1 to AC-8 are tests of the lab code with fakes. AC-9 is
a scenario in `tests/live/scenarios/` named after its check, with `spec: '112'`; it runs on a lab Vivaldi
with `npm run live` and costs one extra launch in a full run.

## Annex: wave 2

17 criteria of 16 specs: all group A, size L in the first reading of the `manual` rows. That reading put
them under the restart capability; the labels it gave were a first reading, not verified row by row. The
column "Closest existing" comes from it and is **unverified**: it may not assert what the criterion says.
The new name of a converted criterion is chosen by the pull request that converts it and becomes the text
of its check column. The state of a row is `Planned` when wave 2 converts it once this spec is implemented
(its check needs the restart alone), and `Deferred` when it stays `manual` in this wave until its other
capability or the implementation of its spec exists; the notes say which. `H` marks a criterion whose
wording hides several checks, listed after `split:` as in [110](../110-automate-manual/spec.md#annex-wave-1).

| Criterion | Group, size | Closest existing (unverified) | Notes | State |
|---|---|---|---|---|
| [003/AC-18](../003-pinned-tabs-and-folders/spec.md) | A L | tests/modules/favorites/PinnedFavorites.test.ts (auto) | Favorites keep their tabs and pinned tabs their own pages after a restart | Planned |
| [004/AC-8](../004-today-tabs-and-keyboard/spec.md) | A L | tests/modules/today/ArchiveStore.test.ts (auto) | the archive lists earlier entries after a restart | Planned |
| [007/AC-11](../007-reopen-pinned-tabs/spec.md) | A L | tests/modules/reopen/LastOpened.test.ts (auto) | the last-opened dates are kept after a restart | Planned |
| [010/AC-12](../010-folders-per-workspace/spec.md) | A L | none found | the open folders of each workspace as left, after a restart | Planned |
| [011/AC-15](../011-space-header/spec.md) | A L | tests/modules/spaceheader/CollapsedSpaces.test.ts (auto) | each workspace collapsed or open as left, after a restart | Planned |
| [014/AC-13](../014-arc-shortcuts/spec.md) | A L | tests/installer/test_shortcuts.py (file level) | needs R and INST (`shortcuts apply` on the lab profile); H: split: the keyboard follows the table; Settings > Keyboard shows it (a look); kept manual: the look | Deferred |
| [014/AC-15](../014-arc-shortcuts/spec.md) | A L | tests/installer/test_shortcuts.py (file level) | needs R and INST (`shortcuts apply` on the lab profile); after a restart Quick Commands opens links in a new tab | Deferred |
| [019/AC-5](../019-space-theme-color/spec.md) | A L | none (spec Draft) | spec 019 is Draft; waits until it is implemented | Deferred |
| [020/AC-12](../020-drag-tab-to-favorites/spec.md) | A L | tests/modules/favorites/FavoriteReorder.test.ts (auto) | H: split: a gap opens where the tile will go; the tile stays there in every workspace; the tile stays after a restart | Planned |
| [027/AC-1](../027-rename-pinned-tabs/spec.md) | A L | tests/modules/favorites/PinnedTileLabels.test.ts (auto) | a renamed pinned row shows the new name after a restart | Planned |
| [029/AC-6](../029-arc-light-theme/spec.md) | A L | tests/installer/test_theme.py (file level) | needs R and INST (`theme apply` on the lab profile); H: split: the colors of `window.html` after a restart; kept manual: native menus | Deferred |
| [040/AC-9](../040-live-folders-writes/spec.md) | A L | none found | needs R and W (a second window); the name stays in both windows and after a restart | Deferred |
| [042/AC-14](../042-vivextdata-owner/spec.md) | A L | none found | needs R and W (two windows); H: split: pin keeps own page; tiling stays; the link to a folder stays; the workspace stays; all after a restart | Deferred |
| [051/AC-11](../051-more-themes/spec.md) | A L | tests/modules/sidebarlook/ThemePalettes.test.ts (auto) | needs R and INST (`theme apply` for each theme on the lab profile); H: split: the computed colors of `window.html` after a restart; kept manual: native menus | Deferred |
| [056/AC-13](../056-saved-tab-menu/spec.md) | A L | tests/modules/pinned/PinnedPage.test.ts (auto) | the reading flagged CTX; the row menu and the edit dialog are VivArcDi's DOM (`ContextMenu`, `PromptDialog`), opened by a dispatched `contextmenu` as `tests/live/scenarios/savedTab.ts` does; no Vivaldi menu; R alone | Planned |
| [059/AC-21](../059-pinned-tabs-arc/spec.md) | A L | tests/modules/pinned/PinnedTabs.test.ts (auto) | each pinned tab and Favorite keeps its page and each workspace its pinned tabs after a restart; the workspace switch part has scenarios today | Planned |
| [074/AC-21](../074-toolbar-waves/spec.md) | A L | live applies-a-wave-layout-from-the-settings-page (075) | spec 074 is Approved, not implemented; its wording "his own profile" is the lab profile in the lab; waits until 074 is implemented | Deferred |

## Out of scope

- The second-window wave: the rows that need a second window (040/AC-9, 042/AC-14), a target of a second
  window, and a spec of its own.
- The installer in the lab and a Debian container: `shortcuts apply` and `theme apply` on the lab profile
  (014/AC-13, 014/AC-15, 029/AC-6, 051/AC-11), in their own spec or amendment (Q-1).
- Native Vivaldi context menus: the Planned rows do not need one (056/AC-13 reads VivArcDi's own DOM menu);
  other context-menu criteria are not in this wave.
- Criteria of Draft or Approved specs (019/AC-5, 074/AC-21) until those specs are implemented.
- Changing the behavior, wording or status of other specs beyond the check column of a converted criterion
  (110 FR-2); changing the payload, the installer or Vivaldi.
- Restarting Vivaldi on a profile of the user, two Vivaldi processes at once, or a restart on another
  profile.
- Groups C and D of 110 (macOS-only and human judgement): they stay `manual`.

## Open questions

- [x] **Q-1. Scope of the 17 rows.** **Recommendation:** wave 2 converts the 9 Implemented rows that the
  restart capability alone unblocks: 003/AC-18, 004/AC-8, 007/AC-11, 010/AC-12, 011/AC-15, 020/AC-12,
  027/AC-1, 056/AC-13, 059/AC-21. The annex marks them `Planned` and the other 8 `Deferred`: 040/AC-9 and
  042/AC-14 need a second window; 014/AC-13, 014/AC-15, 029/AC-6 and 051/AC-11 need the installer in the
  lab; 019/AC-5 is Draft and 074/AC-21 is Approved but not implemented. Read in the code, 056/AC-13 does not
  need a native Vivaldi menu: the saved-tab row menu and its edit dialog are VivArcDi's own DOM
  (`src/core/dom/ContextMenu.ts`, `src/shared/linkmenu/PromptDialog.ts`, `src/modules/pinned/PinnedRowMenu.ts`),
  and a scenario opens the menu by dispatching `contextmenu` (`tests/live/scenarios/savedTab.ts` lines 36-44).
  Alternative: wait for all 17, or bring the installer and the second window into this spec, which would make
  it three capabilities in one.
  Answered (Tore, 2026-12-18): as recommended; 9 rows `Planned`, 8 `Deferred`.
- [x] **Q-2. Where the restart lives and how a scenario calls it.** **Recommendation:** the harness owns the
  restart, because it has the executable, the flags, the profile, the payload server and the report. The
  scenario receives a small lab control next to the driver, for example `Scenario.run(driver, lab)` with
  `lab.restart(): Promise<Driver>` returning a driver on the new window; the harness updates the session's
  driver and console so the failure screenshot, the `reset()` before the next scenario and the final console
  all see the new process. Alternative: a `Driver.restart()` method, which keeps `run(driver)` but puts
  process and profile handling inside the page wrapper.
  Answered (Tore, 2026-12-18): as recommended; the harness owns the restart and the scenario receives `lab.restart()`.
- [x] **Q-3. How the quit is requested and what "clean" means.** **Recommendation:** ask Vivaldi to close
  itself through CDP (`Browser.close`), wait for the process to exit within a grace longer than today's
  5 s (for example 15 s), and fall back to the current `SIGTERM` then `SIGKILL`, noting the fallback in the
  report. On Windows a signal is not a graceful quit, so the CDP request is the portable way. Verify in the
  first implementation pull request that the restarted process reads what the first one stored
  (preferences, bookmarks, extension storage) on macOS and Debian: today `stop()` sends `SIGTERM` and kills
  after 5 s (`scripts/live/VivaldiProcess.ts` lines 153-168), and no flush has been measured.
  Alternative: keep `SIGTERM` with a longer grace and let the converted scenarios prove persistence.
  Answered (Tore, 2026-12-18): as recommended; `Browser.close` with a 15 s grace, then the signal stop with a note.
- [x] **Q-4. Constraints of the library across two processes.** **Recommendation:** the existing pieces
  need no choice beyond these rules. Each launch keeps `--remote-debugging-port=0` and its own port;
  `VivaldiProcess.start` already deletes `DevToolsActivePort` and `Singleton*` before spawning (lines 110,
  177-181). The browser log stays one file (`spawnVivaldi` opens it in append mode, line 46). The crash
  collector is extended to remember every process of the run (pid, start and end) and collect the reports of
  all of them into the same `crashes/` folder: today `#collectCrashReports` holds one pid and one exit time
  (`LiveRun.ts` lines 180-197), and on macOS `.ips` reports are matched by pid (`CrashReports.ts` lines
  86-105). Alternative: collect only the crash reports of the last process, which loses a crash of a process
  that died before a restart.
  Answered (Tore, 2026-12-18): as recommended; every process of the run is remembered and its reports collected.
- [x] **Q-5. Structure tests for the new annex.** **Recommendation:** extend the annex reader and the audit
  to take the wave heading, the spec path, the expected rows and per-spec counts, and the allowed states, and
  add the wave-2 tests in the first implementation pull request of this spec, before any conversion. The
  wave-2 states are `Planned`, `Deferred`, `Converted`, `Converted, part manual` and `Kept manual`; a
  `Deferred` row must leave its source check `manual`. Today the reader hard-codes `## Annex: wave 1`
  (`tests/structure/support/ConversionAnnex.ts` line 1), the test hard-codes
  `specs/110-automate-manual/spec.md` and the wave-1 counts (`tests/structure/SpecConversions.test.ts`
  lines 14, 108-125), and the audit hard-codes 64 rows, the per-spec counts and four states
  (`tests/structure/support/ConversionAudit.ts` lines 4-15). Alternative: a separate wave-2 audit copy, which
  duplicates the rules, or no structure test for wave 2 until the first conversion.
  Answered (Tore, 2026-12-18): as recommended; the annex reader and the audit are parametrized in the first implementation pull request.

## References

- [046 Live verification](../046-live-verification/spec.md): the lab, the temporary profile, CDP, the boot
  check, the report and crash reports.
- [106 Live lab on demand in GitHub Actions](../106-live-lab-on-demand/spec.md): the workflow that runs the
  lab, and its limits.
- [108 Windows support](../108-windows-support/spec.md): the other platform the lab flags handle.
- [109 Presses on elements Vivaldi is still settling](../109-settled-press/spec.md): the wait before a press
  after a restart.
- [110 Automate the manual acceptance criteria](../110-automate-manual/spec.md): the conversion rule, wave 1
  and the annex format.
- [Specs index](../README.md#acceptance-criteria): `auto:`, `live:`, `manual`.
- `scripts/live/LiveRun.ts`, `scripts/live/VivaldiProcess.ts`, `scripts/live/Driver.ts`,
  `scripts/live/CrashReports.ts`, `scripts/live/scenarios/ScenarioCatalog.ts`,
  `tests/structure/support/ConversionAnnex.ts`.
