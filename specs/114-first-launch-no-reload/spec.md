# 114 Start the lab payload on the first launch without a reload

| | |
|---|---|
| Status | Implemented |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-19 (in chat): Q-1 and Q-2 accepted, Q-3 (a) |
| Builds on | [112 Restart Vivaldi on the same lab profile](../112-restart-same-profile/spec.md) (the start without a reload, Q-6 (b)), [083 The lab deploys the payload at the extension origin](../083-lab-extension-origin/spec.md), [046 Live verification](../046-live-verification/spec.md) |
| Changes | 046 FR-3a and AC-4a (the served payload and the reload of the first launch); 083 FR-9 and AC-9 (the `window.html` payload from the http server); 112 FR-16 (the first launch keeps the reload) and AC-3 (the payload server of the run) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

On the first launch the live lab registers the payload served on `127.0.0.1` for new documents and reloads
`window.html` (046 FR-3a). That reload is the cause [112](../112-restart-same-profile/spec.md) measured for
the restart: a CDP reload of a `window.html` that Vivaldi has already built sometimes leaves it empty, with no
`#browser`, and the payload logs `Startup failed: Timed out waiting for #browser`. After a restart it broke
almost every time, so 112 replaced it with a start without a reload. On the first launch it breaks less often,
in about 1 Windows run in 17 and in no Debian run measured ([Measured](#measured)), but it does break, and then the whole
run fails: the boot check, every selector and every scenario. This spec makes the first launch start the
payload as the restart already does: wait for the interface, then import the copy that 083 deploys at the
extension origin, with no reload. The lab then has one way to start the payload, and the http server of the
payload has no user left. It changes how the lab starts the payload, not what the product does.

## User stories

- As Tore, I want a lab run to fail only for a reason in the code under test, so that I do not rerun the
  lab because the window it started was empty.
- As the agent that dispatches the NFR runs of a spec, I want every dispatch to reach its scenarios, so
  that a spec needs no replacement runs (112 needed one, run 50505297325).
- As a maintainer of the lab, I want one way to start the payload for the first launch and the restart, so
  that a fix or a measurement of one holds for the other.

## Expected behavior

### Today

1. The lab launches the lab copy, attaches to `window.html` and sends `Page.setBypassCSP`,
   `Page.addScriptToEvaluateOnNewDocument` with an `import()` of the served loader, and `Page.reload`
   (`scripts/live/PayloadInjector.ts`, `inject`).
2. It then reads the selector catalog, waits for the active line in the boot check and runs the checks.
3. In 8 of the 134 Windows lab results measured below, and in none of the 60 on Debian, the reloaded window
   stayed empty: `body` with no `#browser`, the payload's `Startup failed`, the boot check failed after 30 s
   and every check after it failed. The workflow of 106 still reported the run as a success.

### After

1. The lab launches the lab copy and attaches to `window.html`, as today.
2. It reads the selector catalog, waits until `window.html` shows the `browser` selector of the catalog
   (stage `interface`, 30 s), then imports the deployed `vivarcdi/loader.js` with `Runtime.evaluate`, as
   112 FR-13 does after a restart. No script is registered for new documents and `window.html` is never
   reloaded.
3. The payload boots on the interface Vivaldi built and logs the active line; the boot check and the
   checks run as today.
4. The http server of the payload is removed: `window.html` no longer loads from it, and nothing else does.

## Requirements

### Functional

- **FR-1.** WHEN the lab has launched Vivaldi and attached to `window.html` for the first time in a run,
  THE lab SHALL NOT reload `window.html` and SHALL NOT register a script for new documents.
- **FR-2.** Before it starts the payload on the first launch, THE lab SHALL read the selector catalog and
  wait until `window.html` shows the `browser` selector of the catalog within the wait of 112 FR-14 (30 s).
- **FR-3.** THE lab SHALL start the payload on the first launch as it does after a restart (112 FR-13 and
  Q-6 (b)): one `Runtime.evaluate` of an `import()` of `vivarcdi/loader.js` resolved against the address of
  `window.html`, the copy deployed by 083.
- **FR-4.** IF the interface does not appear within the wait, THEN the first launch SHALL fail with the
  stage `interface` and the cause; IF the import is refused, THEN it SHALL fail with the stage `inject` and
  the refusal. Both reach the report as a run failure, as a failed first launch does today.
- **FR-5.** THE first launch and the restart SHALL use the same code to wait for the interface and to start
  the payload; they differ only in what they read once (the catalog) and in the steps 112 adds after a
  restart (the active line, the pins).
- **FR-6.** THE lab SHALL no longer serve `dist/` over http (Q-2): `PayloadServer`, its tests and the
  `servePayload` part of the run are removed, and the report keeps every other field.
- **FR-7.** THE checks and the scenarios SHALL keep their names and what they prove; a scenario that needs
  the payload to start before Vivaldi builds its interface is named in the pull request (Q-1).
- **FR-8.** THE criteria that name the served payload SHALL follow this spec: 046 FR-3a and AC-4a and 083
  FR-9 and AC-9 are superseded by FR-1 to FR-3 and AC-1; 112 FR-16 is superseded; 112 AC-3 names the
  deployed payload, deployed once per run, in place of the payload server, and its test is renamed to match.

### Non-functional

- **NFR-1.** `make check` SHALL stay offline and need no Vivaldi: the first-launch path is unit tested with
  the fake spawner and fake CDP of 112.
- **NFR-2.** No new runtime dependency.
- **NFR-3.** THE first launch SHALL wait on conditions with stated timeouts and no fixed pause (046 NFR-7).
- **NFR-4.** Before this spec is marked implemented, the full catalog SHALL run with no broken first launch
  in 8 Windows and 2 Debian dispatches of the lab workflow of 106, each its own dispatch (the local macOS run
  is struck out, Tore, 2026-12-21: lab runs go to GitHub only); a check that fails in those runs and passes
  on `main` with the same Vivaldi build is a regression of this spec. The pull request names the runs. The
  runs look for regressions of the later start (Q-1); they cannot prove the rate of a failure seen in 1
  Windows run in 17, which AC-1 removes by construction: with no reload left, the measured cause cannot
  occur.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the lab starts Vivaldi for the first time in a run, THE lab SHALL start the payload without a reload and without a script for new documents. | auto: `the first launch starts the payload without a reload` |
| AC-2 | WHEN the lab starts Vivaldi for the first time in a run, THE lab SHALL wait for the interface before it starts the payload. | auto: `the first launch waits for the interface before it starts the payload` |
| AC-3 | IF the first window shows no interface within the wait, THEN THE run SHALL fail with the stage `interface`. | auto: `the first launch fails at the stage interface when the window shows no interface` |
| AC-4 | WHEN a run starts, THE lab SHALL start no http server for the payload. | auto: `a run serves no payload over http` |
| AC-5 | WHEN the full catalog runs on a lab Vivaldi, THE boot check SHALL find the active line. | live: `boot check finds the active line` |

AC-1 to AC-4 are tests of the lab code with fakes, in `tests/live/LabRestart.test.ts` and
`tests/live/LiveRun.test.ts`. AC-5 is the existing boot check; NFR-4 states the runs that prove it.

## Out of scope

- The workflow of 106 reporting a run as a success when its checks fail: a separate question for 106.
- Patching `window.html` in the lab copy (rejected in 112 Q-6 (c): a patched copy breaks the macOS code
  signature, 046, 2026-11-18).
- Any change to the payload, the installer or what a scenario proves.

## Open questions

- [x] **Q-1. The payload starts later than an installed one.** An installed payload is a module script in
  `window.html`: it runs while Vivaldi builds its interface and waits for `#browser` itself
  (`UiReadiness`, `src/core/boot/VivArcDi.ts` line 206). After this spec the lab payload starts once
  `#browser` exists. **Recommendation:** accept it, as 112 Q-8 did for the restart: the payload already
  waits for `#browser` at boot, so no module is known to need the early start, and the runs of NFR-4 show
  any check that does. A check that does is named in the pull request and gets its own decision.
  Alternative: keep the early start with the reload and relaunch Vivaldi once when the window comes back
  empty (Q-3 (b)). Answered (Tore, 2026-12-19): accepted.
- [x] **Q-2. The http server of the payload.** After FR-3 nothing loads from it: the settings page already
  comes from the deployed copy (083 FR-7). **Recommendation:** remove it in this spec (FR-6), with
  `PayloadServer.ts`, its tests and `servePayload`; the deployed copy is what an install writes, so the lab
  gets closer to an install. Alternative: keep it unused for one release and remove it later. Answered
  (Tore, 2026-12-19): accepted, removed in this spec.
- [x] **Q-3. The fix.** **Recommendation:** (a) the start of 112 for the first launch too (this spec): one
  way to start the payload, measured in the 10 counted runs of 112 NFR-7, and no reload left in the lab.
  Alternative: (b) keep the reload and, when the window shows no `#browser` within the wait, relaunch Vivaldi
  once on the same profile with 112's restart and note it in the report: it keeps the early start, but it
  keeps the cause, costs a relaunch in about 1 Windows run in 17 and gives a scenario two first launches to
  reason about. Rejected: (c) patch `window.html` (Out of scope); (d) send the reload before Vivaldi builds
  the window (112 Q-6 (d): a race against Vivaldi that failed on Debian too).
  Answered (Tore, 2026-12-19): (a), without reservations.

## Measured

Every lab run of the workflow of 106 from 2026-12-08 to 2026-12-19 (162 runs, 194 results; macOS runs
only locally and is not in it). A first launch is broken when the boot check fails and the browser log holds
`[VivArcDi] Startup failed Error: Timed out waiting for #browser`; all 8 broken first launches have that line.

| Runs | Windows | Debian |
|---|---|---|
| Commits whose lab code is the one of `main` | 1 broken of 56 (run 50502503818) | 0 of 43 |
| Diagnostic branches of 112, which kept the reload of the first launch | 7 broken of 78 | 0 of 17 |
| All | 8 broken of 134, about 1 in 17 | 0 of 60 |

The 7 broken runs of the diagnostic branches: 50488835212, 50488745989, 50477252433, 50432828004,
50425763879, 50414023687, 50409070373. The 3 other run failures on commits with the lab code of `main` have
other causes and are out of this spec: Vivaldi exited before it opened the debugging port (49914846961), the
lab window was 8 pixels too short (50021672525), a restart before 112's T16 (50394883211).

## References

- [112 amendment of
  2026-12-19](../112-restart-same-profile/spec.md#amendment-of-2026-12-19-no-reload-after-a-restart): the
  cause, the 30 diagnostic runs and the start without a reload.
- `scripts/live/PayloadInjector.ts` (`inject`, `start`), `scripts/live/LabRestart.ts` (`#bring`),
  `scripts/live/PayloadServer.ts`, `scripts/live/LiveRun.ts` line 127.
- Lab runs: 50502503818 (first launch broken, 112 NFR-7), 50488835212 and 50488745989 (first launch
  broken, 112 diagnostic variants).
