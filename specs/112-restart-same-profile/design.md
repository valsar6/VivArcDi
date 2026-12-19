# 112 Restart Vivaldi on the same lab profile: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-18; Q-1 to Q-5 answered "as recommended"; amendment of 2026-12-19 approved, Q-6 to Q-8 "as recommended") |

It says **how**; the spec says **what**. File references are those of `origin/main` `a6445bca`. The product
code does not change: the work is the lab harness (`scripts/live/`), the structure tests, and nine
conversions of the `Planned` rows of the annex.

## Approach

The harness owns the restart (Q-2). `LiveRun` already holds everything a relaunch needs: the executable,
the flags, the profile, the payload server, the report and the cleanup. A new class, `LabRestart`, takes
those and does one restart; `LiveRun` hands each scenario a small `LabControl` with `restart()`. The
session's driver and console are replaced after a restart, so the failure screenshot, the `reset()` before
the next scenario and the final console read the new process.

Rejected: `Driver.restart()` (puts process and profile handling inside the page wrapper, Q-2); a second
`LiveRun` per restart (would create a second profile and server, against FR-2); a restart done by the
scenario with `child_process` (no cleanup, no report).

## The restart (FR-1 to FR-8)

`LabRestart.restart()` runs these stages, each named for the failure message (FR-7):

1. `quit`: ask the running Vivaldi to close with `Browser.close` on the browser CDP connection; wait for
   the process exit up to `QUIT_GRACE_MS` (15 s). If it has not exited, fall back to `VivaldiProcess.stop()`
   (SIGTERM, 5 s, SIGKILL) and add the note `restart: quit did not end within 15 s, used the signal stop`
   (FR-6, AC-4). The old CDP connection is closed first, without `die`.
2. `launch`: `VivaldiProcess.start(executable, profile.path, spawner, {flags, timeoutMs})` with the
   executable, the flags and the profile of the first launch. It already deletes `DevToolsActivePort` and
   `Singleton*` (line 110) and appends to the same log (`spawnVivaldi`, mode `a`): FR-2, FR-4.
3. `attach`: connect to the new `window.html` page as `#open()` does, with a new `ConsoleLog`.
4. `inject`: `PayloadInjector.inject(payload.url)` on the new connection, the same served payload.
5. `active`: `waitForActiveLine(console)`; no boot check and no selector check again (FR-3).
6. `pin`: `labWindow(driver).pin()` and `parts.pinExtensions(driver)` as in `#open()`.

The Vivaldi started by `#open()` and the one started by `restart()` come out of one private method, so the
first launch and a relaunch cannot drift (NFR-4). `#open()` keeps its order; the code from `launch` to
`pin` moves into `#attachNew(profile)`, which both call. The first call has no `quit` stage.

On any stage failing, `restart()` throws `RestartError(stage, cause, platform)`; its message reads
`restart failed at <stage> on <platform>: <cause>`. The platform is `process.platform` (injected for the
test). `ScenarioCheck` does not catch it: `#runCheck` already turns a throw into a failed result with the
screenshot attempt, and `run()` still reaches cleanup and the report (AC-6). The screenshot of the failure
may fail on a dead window; that is already tolerated (`#runCheck` lines 199-218).

### The lab control (FR-3, Q-2)

```ts
export interface LabControl {
  restart(): Promise<Driver>;
}
```

`Scenario.run(driver: Driver, lab: LabControl)`: existing scenarios declare one parameter and keep
compiling. `ScenarioCheck.run(session)` builds the control with `restart: () => labRestart.restart(session)`;
`restart(session)` swaps `session.driver` and `session.console` (the `Session` fields become assignable, a
`Session` is a plain object today) and returns the new driver. A scenario that held the old driver must use
the returned one. `LiveRun` passes `LabRestart` through `Session`-independent wiring: `LiveChecks` receives a
`lab` in `check.run(session, lab)`. The `Check` interface gains that second optional parameter, so checks
that ignore it (`BootCheck`, `SelectorCheck`) stay unchanged.

### Processes of the run (FR-8, Q-4)

`LiveRun` keeps `#processes: {pid, startedAt, exitedAt?}[]`; `LabRestart` appends one on each launch and
sets `exitedAt` when the quit ends. `#collectCrashReports` takes the list and calls
`CrashReports.collect` once per process with its own `pid`, `windowStart` and `windowEnd`, all into the
same `destination`. The files are named as today (pid is part of the macOS name; on Linux and Windows the
dump names are unique per dump). The report note that names a crash names the process too (`process 1 of 2,
pid 123`). With one process the output is byte-identical to today (NFR-4).

### The report (FR-2)

`Report`, the folder and the browser log are created once and passed in; `RunFacts` is unchanged. `restart`
adds notes only: `restart 1: Vivaldi relaunched on the same profile` (one per restart, so `addNote` dedupe
does not hide the second one: the note carries its number). The platform of a failure is in the failure
detail, not a new field, so `report.json` keeps its keys.

### The cleanup (FR-5)

`Cleanup` is LIFO and runs once. `LabRestart` does not add disposers for the old process: it replaces the
one `#open()` registered by keeping a mutable holder, `current: RunningVivaldi`, and registering
`() => holder.current.stop()` and `() => holder.cdp.close()` once. The profile and server disposers stay as
they are, so the profile is removed once and the server closed once (AC-5).

## The structure tests (FR-12, Q-5; AC-10 to AC-12)

Parametrize, do not copy.

- `ConversionAnnex.ts`: the reader takes the heading (`## Annex: wave 2`) as an argument; the default stays
  wave 1 so the callers of wave 1 do not change. The row regex gains the state `Deferred`.
- `ConversionAudit.ts`: the constants become a `AuditProfile` object (`states`, `rows`, `rowsPerSpec`,
  `splitCriteria`): `WAVE_1` is today's values; `WAVE_2` is 17 rows, per-spec counts of the annex, split
  criterion 020/AC-12, states `Planned, Deferred, Converted, Converted, part manual, Kept manual`. New rule
  in the audit: a `Deferred` row's source check column must still say `manual`.
- `SpecConversions.test.ts`: the three wave-1 tests keep their names and read spec 110. A second `describe`
  runs the same logic for spec 112 with names `the annex lists the criteria of wave 2`, `every converted
  criterion of wave 2 names a test or scenario that exists`, `a deferred row of wave 2 stays manual until its
  capability exists`. The synthetic tests (lines 42-160) run on the parametrized helpers and gain one case
  for `Deferred` with a non-`manual` check (red).

## The nine conversions (FR-9, FR-10)

Each follows [the rule of one conversion of spec 110](../110-automate-manual/design.md#the-rule-of-one-conversion):
open the closest existing check, red first, name in the check column, annex state. A conversion of wave 2
that needs a restart is a `live:` scenario that calls `lab.restart()`; the part that needs none stays in
the `auto:` test. The restart makes a scenario longer (about one launch, 10 to 20 s), so a scenario
restarts once and checks every thing of its criterion after it.

| Row | Plan |
|---|---|
| 003/AC-18 | seed Favorites and pinned tabs with their pages (`seededWorkspace`), restart, read the same tiles and rows |
| 004/AC-8 | archive a closed tab, restart, the archive lists it among earlier entries |
| 007/AC-11 | open a pinned tab, restart, the last-opened date is still shown |
| 010/AC-12 | open folders in two workspaces, restart, each workspace shows its folders as left |
| 011/AC-15 | collapse one workspace, leave one open, restart, each as left |
| 020/AC-12 | split: gap while dragging and the tile in every workspace converted by scenarios; the tile after a restart through `lab.restart()`; none stays manual |
| 027/AC-1 | rename a pinned row through its menu (`savedTab` helpers, `contextmenu`), restart, the row shows the new name |
| 056/AC-13 | edit the title and URL of a saved tab through the row menu dialog, restart, the row shows both |
| 059/AC-21 | each pinned tab and Favorite keeps its page, each workspace its pinned tabs after a restart; reuse the workspace-switch scenarios' helpers |

The closest existing checks of the annex are unverified: a conversion that finds one asserting nothing
about a restart adds its own and says so in the annex notes.

## Acceptance criteria to checks

| AC | Where |
|---|---|
| AC-1 to AC-8 | `tests/live/LabRestart.test.ts` (new) with `tests/live/fakes.ts`; AC-8 also in `tests/live/LiveRun.test.ts` |
| AC-9 | `tests/live/scenarios/the-lab-restarts-vivaldi-on-the-same-profile.live.ts`, `spec: '112'` |
| AC-10 to AC-12 | `tests/structure/SpecConversions.test.ts` |
| AC-13 | `tests/structure/SpecIndex.test.ts` (exists) |

The test of each criterion carries the name of its check column. AC-1 to AC-8 use a fake spawner that
records its calls (executable, flags, profile), a fake CDP that answers `Browser.close` or stays silent for
AC-4, and a fake clock for the grace.

## Risks

- `Browser.close` may not flush preferences, bookmarks or extension storage on one platform (Q-3, never
  measured). T3's live scenario writes a bookmark-independent marker (a pinned tab) and reads it after the
  restart; if a platform loses it, the fix is a longer grace or the signal stop, decided with Tore.
- The lab window size or pins may not survive a relaunch: the `pin` stage sets both again; the scenario
  AC-9 asserts them.
- Re-injection: `Page.addScriptToEvaluateOnNewDocument` belongs to the old connection; the new one needs
  its own, hence the `inject` stage. The payload must not boot twice: the active line is awaited once per
  process.
- A scenario that keeps the old driver after `restart()` acts on a dead page. `LabControl.restart()`
  closes the old driver's CDP, so such a scenario fails with the connection error instead of hanging.
- Windows: no graceful signal, so `Browser.close` is the only clean path; the fallback kills the process
  tree as `stop()` does today (108).
- Time: each restart costs about one launch of the lab. Nine scenarios with one restart each add roughly
  3 minutes to a full run; 106 NFR-3 limits are checked by the lead on the first full run.

## Amendment of 2026-12-19: no reload after a restart (FR-13 to FR-16, AC-14 to AC-16)

Approved by Tore, 2026-12-19 (Q-6 to Q-8 as recommended). File references are those of `origin/main`
`693d0931`. Only the relaunch changes; the first launch of `#bring` keeps `PayloadInjector.inject` (FR-16).

### The stages of a relaunch

`#bring` keeps `quit`, `launch`, `attach`, `active` and `pin`. For a relaunch (`first === false`) the stage
`inject` (lines 195-198) becomes two stages:

1. `interface`: poll `window.html` with `Runtime.evaluate` of
   `document.querySelector(<browser selector>) !== null` every 250 ms, up to `INTERFACE_WAIT_MS` (30 s, Q-7),
   on the new connection. The selector is `browser` of the catalog already read at the first launch
   (`this.#selectors`); the catalog is not read again (FR-3). On timeout the stage throws
   `the restored window showed no #browser within 30 s` (FR-15, AC-16). `RestartStage` gains `'interface'`.
2. `inject`: `PayloadInjector.start()`, a new method next to `inject`: `Page.setBypassCSP {enabled: true}`,
   then `Runtime.evaluate` with `awaitPromise: true` of `import(<loader>).then(() => 'loaded', (error) =>
   'refused: ' + String(error))`, where `<loader>` is `new URL('vivarcdi/loader.js', location.href).href`, the
   copy of Q-6 (b) below. No `Page.addScriptToEvaluateOnNewDocument` and no `Page.reload` (FR-13, AC-14).
   A result other than `loaded` throws `the payload import was refused: <reason>` (FR-15).

The `active` stage then waits for the active line as today: the payload logs it once it has booted on the
restored `#browser`.

`RestartParts` gains `interfaceWaitMs?: number` with the same pattern as `activeWaitMs`, so the test of
AC-16 runs with a short wait and the fake clock.

### Q-6 (b), built

Built by T16: the 8 Windows and 1 Debian runs of `test/112-restart-no-reload` (b8759b7b, runs 50431660214 to
50431688946) had already evaluated the served loader with the bypass, and all 9 were refused at `inject`
(`Failed to fetch dynamically imported module`). So `start` imports `new URL('vivarcdi/loader.js',
location.href)`, the copy deployed by 083 at the extension origin, instead of the served loader. Nothing else
changes. The narrowing of 083 FR-9 for the restart is in 083's header.

### Tests (AC-14 to AC-16)

In `tests/live/LabRestart.test.ts`, with the fake CDP of `tests/live/fakes.ts`, which records every method
it receives:

| AC | Test | Fake |
|---|---|---|
| AC-14 | `a restart starts the payload in the restored window without a reload` | `#browser` present; asserts that the relaunch sends `Runtime.evaluate` with the loader URL and no `Page.reload` or `Page.addScriptToEvaluateOnNewDocument`, while the first launch still sends both |
| AC-15 | `a restart waits for the restored interface before it starts the payload` | `#browser` absent for the first two polls; asserts that the import comes after the third poll |
| AC-16 | `a restart fails at the stage interface when the window shows no interface` | `#browser` never present, `interfaceWaitMs` short; asserts `RestartError` with stage `interface` |

The tests of AC-2 and AC-6 keep their names; their fakes answer the new `interface` poll.

### NFR-7 and T3

The scenario of T3 (PR #648) is the proof: 8 Windows and 2 Debian dispatches of the lab workflow, each with
`only` set to `the lab restarts Vivaldi on the same profile` and a distinct `ref` spelling, so that the
concurrency group of 106 cancels none of them. T3's pull request names the runs.

### Risks of the amendment

- The CSP bypass does not apply to a document that has already loaded (Q-6, measured in 9 runs): Q-6 (b) is
  built. If the deployed copy were refused too, the stage `inject` says so with the reason.
- A payload that starts on a built interface (Q-8) may miss a first render it would have watched. The
  payload already waits for `#browser` at boot, so no module is known to need the early start; a wave-2
  conversion that does says so.
- Two payloads in one document: one `start` per process, and the `active` wait is once per process, as
  in the Risks above.
