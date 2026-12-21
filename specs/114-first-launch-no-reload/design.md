# 114 Start the lab payload on the first launch without a reload: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-19; Q-1 and Q-2 accepted, Q-3 (a)) |

It says **how**; the spec says **what**. File references are those of `origin/main` `e1f51315`. The product
code does not change: the work is the lab harness (`scripts/live/`), its tests and the headers of the specs
this one amends.

## Approach

The restart of 112 already starts the payload without a reload: `LabRestart.#bring` waits for the interface
with `waitForInterface` (`scripts/live/RestoredInterface.ts`) and calls `PayloadInjector.start()`, which
imports `vivarcdi/loader.js` resolved against the address of `window.html`. This spec sends the first launch
through the same two stages and deletes what only the first launch used: `PayloadInjector.inject` and
`bootstrap`, the served loader, `PayloadServer` and the `servePayload` part of the run.

`#bring` then has one path for the payload (FR-5). The two launches differ only in:

| | First launch | Relaunch |
|---|---|---|
| Selector catalog | Read once, before `interface` | The one read at the first launch |
| Stage errors | `launch` and `attach` unwrapped, as today; `interface` and `inject` as `first launch failed at <stage>: <cause>`, a run failure | `RestartError`, as 112 FR-7 |
| After `inject` | The boot check waits for the active line | The `active` stage of 112 |

Rejected: keeping `PayloadServer` for one release (Q-2); relaunching on an empty window (Q-3 (b)).

## Components

| Class or file | Change |
|---|---|
| `scripts/live/LabRestart.ts` | `#bring`: for both launches, `stage('interface', ...)` then `stage('inject', () => new PayloadInjector(cdp).start())`; the first launch reads `this.#selectors = await catalog()` before them. One private `#startPayload(stage, cdp)` holds the two stages (FR-5). `first()` wraps the errors of `interface` and `inject` as `first launch failed at <stage>: <cause>` (FR-4, AC-3); `launch` and `attach` keep their messages, which tests and the report already name. `RestartParts.payloadUrl` is removed. |
| `scripts/live/RestoredInterface.ts` | The timeout message becomes `the window showed no <selector> within <n> s`, true of both launches. |
| `scripts/live/PayloadInjector.ts` | Keeps only `start()`: `Page.enable`, then the `Runtime.evaluate` of the import. `inject`, `bootstrap`, `LOADER` and `Page.setBypassCSP` go: the bypass applies only to documents loaded later, and the lab no longer loads one (112 Q-6, measured). |
| `scripts/live/LiveRun.ts` | `LiveRunParts.servePayload` and `ServedPayload` are removed; `#open` deploys, creates the profile and starts `LabRestart` with no payload URL. |
| `scripts/live/cli.ts` | Drops `servePayload` and the import of `PayloadServer`. |
| `scripts/live/PayloadServer.ts`, `tests/live/PayloadServer.test.ts` | Deleted (FR-6, Q-2). Their three tests prove no criterion. |
| `docs/architecture.md` | The `PayloadServer`, `PayloadInjector` row becomes one `PayloadInjector` row: waits for the interface of `window.html` and imports the deployed `vivarcdi/loader.js` through CDP, on the first launch and after a restart, with no reload. |

`build.json` keeps the lab's Vivaldi version: `lab.py deploy` writes it with the version `prepare` reported
(083 FR-2), as `PayloadServer` generated it before.

## Tests

`tests/live/fakes.ts` gains `answerLabWindow(params)`, moved from `evaluated` in `tests/live/LabRestart.test.ts`:
it answers a `querySelector` poll with `true` after a given number of misses (or never) and an `import(` with
`loaded`. The rig of `LabRestart.test.ts` and the harness of `LiveRun.test.ts` use it before their other
answers; both lose `servePayload`.

| AC | Test (file) | Fake |
|---|---|---|
| AC-1 | `the first launch starts the payload without a reload` (`LiveRun.test.ts`) | Asserts that the first socket sends one `Runtime.evaluate` of `import(new URL("vivarcdi/loader.js", location.href).href)` and no `Page.reload`, `Page.addScriptToEvaluateOnNewDocument` or `Page.setBypassCSP` |
| AC-2 | `the first launch waits for the interface before it starts the payload` (`LiveRun.test.ts`) | `#browser` absent for two polls; asserts poll, poll, poll, import |
| AC-3 | `the first launch fails at the stage interface when the window shows no interface` (`LiveRun.test.ts`) | `#browser` never present, `interfaceWaitMs` short; asserts the run failure `first launch failed at interface: the window showed no #browser within 0.3 s` and no import |
| AC-4 | `a run serves no payload over http` (`LiveRun.test.ts`) | Asserts that `LiveRunParts` has no `servePayload` and that the run opens no listening socket: `scripts/live/` holds no `createServer` |

Tests that change with the criteria they prove (FR-8):

| Test | Change |
|---|---|
| `harness injects the served payload before window.html loads` (046 AC-4a) | Deleted; AC-1 replaces it |
| `keeps the window payload on the http server` (083 AC-9) | Deleted; AC-1 replaces it |
| `a restart keeps the profile, the server, the report and one browser log` (112 AC-3) | Renamed `a restart keeps the profile, the deployed payload, the report and one browser log`; asserts one `deployPayload` per run in place of one `servePayload` |
| `a restart starts the payload in the restored window without a reload` (112 AC-14) | Same name; the first socket now sends no reload either |
| `a restart fails at the stage interface when the window shows no interface` (112 AC-16) | Same name; the message reads `the window showed no #browser` |
| `serves the page without intercepting or reading the origin` (083 AC-8) | Unchanged: the relative `vivarcdi/loader.js` reads no origin |

## Headers of the amended specs (FR-8)

- 046: `| Amended by | [114](../114-first-launch-no-reload/spec.md) (2026-12-19): FR-3a and AC-4a are superseded; the lab starts the deployed payload without a reload. |`
- 083: `| Amended by | [114](...) (2026-12-19): FR-9 and AC-9 are superseded; window.html loads the deployed copy on every launch. |`
  The `Narrowed` row of 2026-12-19 stays as the history of the restart.
- 112: `| Amended by | [114](...) (2026-12-19): FR-16 is superseded; AC-3 names the deployed payload. |` and the
  AC-3 row: "the profile, the deployed payload, the report folder and the browser log", with the renamed check.

## Lab runs (NFR-4)

Dispatches of the lab workflow of 106 with `full` true, one per run, each with its own `ref` spelling so that
the concurrency group cancels none: 8 on `windows-latest`, 2 on `ubuntu-latest`. A check that fails in one is
dispatched again on `main` with the same runner and `only` set to that check (`compare` true), so that a
failure of `main` as well is told apart from a regression. No local macOS run (Tore, 2026-12-21): lab runs
go to GitHub only; a macOS run, if one is needed, goes to the self-hosted macOS runner as `package-macos`
does. The pull request names every run.

## Risks

| Risk | Mitigation |
|---|---|
| A check needs the payload to start before Vivaldi builds the interface (Q-1) | The full-catalog runs of NFR-4 show it; it is named in the pull request (FR-7) |
| A check relied on the CSP bypass of `window.html` | An installed payload runs without it; the full-catalog runs show such a check, which then gets its own decision |
| The deployed copy is missing or stale | `#open` deploys before the first launch on every run (083 FR-2); a refused import fails at `inject` with the reason (FR-4) |
| `Vivaldi exited before opening the debugging port` and the short lab window (Measured) | Other causes, out of this spec; they stay visible as run failures |
