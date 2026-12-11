# 047 Snapshot watch: design

| | |
|---|---|
| Status | Approved, Tore, 2026-11-18; fixture extension amendment approved by Tore, 2026-12-05; amendment Q-5 design approved by Tore, 2026-12-05; amendment Q-6 design approved by Tore, 2026-12-05 |
| Spec | [spec.md](spec.md) |

## Approach

The watch is development tooling next to the live harness: TypeScript under `scripts/watch/`, run by
`tsx` as `npm run watch -- --channel <snapshot|stable>`, and one workflow,
`.github/workflows/snapshot-watch.yml`. It reuses `npm run live` (spec 046) as it is and adds only
what a runner without Vivaldi needs: finding a build, unpacking it, and turning the result into an
issue.

One channel, one job of the workflow matrix:

1. `AptIndex` downloads `dists/stable/main/binary-amd64/Packages` and picks the newest
   `vivaldi-<channel>` entry by Debian version order, with its `Filename`, `SHA256` and `Depends`.
2. The workflow installs the libraries of `Depends` from Ubuntu with `apt-get satisfy
   --no-install-recommends`, which resolves alternatives, version constraints and virtual packages
   (`libasound2` is provided by `libasound2t64` on Ubuntu 24.04) as installing the package would,
   and `xvfb`. Vivaldi itself is not installed.
3. `PackageFetcher` downloads the `.deb`, checks its SHA256 and unpacks it with `dpkg-deb -x` into
   `build/watch/<channel>/root/`.
4. `WatchRun` starts `npm run live -- --channel <channel> --vivaldi <root> --vivaldi-version
   <version> --no-sandbox --extension tests/live/fixtures/extension` under `xvfb-run -a` and reads `build/live/report.json`.
5. `IssueTracker` opens, comments on or closes the issue of the channel through the GitHub REST API
   with the workflow's `GITHUB_TOKEN`, and `WatchRun` writes the job summary.
6. The workflow uploads `build/live/` (report, screenshots, DOM dump) as the artifact
   `live-<channel>-<version>`, always.

The job ends green whenever the issue was handled, so GitHub sends one mail (the issue), not two
(the issue and a failed workflow). It ends red only when it could not report, for example a GitHub
API error.

### Changes to the live harness

- `lab.py prepare --version <v>`: with an unpacked build there is no dpkg record, so the version comes
  from the index. Both the source and the lab installation take that version.
- `cli.ts`: `--vivaldi-version <v>` passed on to `lab.py`, and `--no-sandbox` to start the lab with it
  right away instead of after the 30 second fallback.
- `VivaldiProcess.flags` adds `--password-store=basic`, so Chromium on Linux never asks for a keyring
  password under a virtual display. The lab profile stores no passwords.
- `LiveRun` saves `document.documentElement.outerHTML` to `build/live/window.html` when the run has a
  failed check, once, after the checks.

### Rejected alternatives

- **`apt-get install ./vivaldi.deb`.** Simpler, but it runs the package scripts as root, adds the
  Vivaldi apt source to the runner, and the watch would not test the `--vivaldi <root>` path the
  snapshot spec was meant to use.
- **The `gh` CLI for issues.** Present on runners, but harder to fake in tests than an injected
  `fetch`.
- **A red job on every failure.** GitHub would mail twice for the same break.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `scripts/watch/cli.ts` | Parses `--channel`, reads `GITHUB_*` variables, composes and runs `WatchRun`, sets the exit code | Composition root |
| `scripts/watch/DebianVersion.ts` | Compares Debian versions (epoch, upstream, revision; digits and non-digits as dpkg does) | |
| `scripts/watch/AptIndex.ts` | Parses a `Packages` file into entries and returns the newest entry of a package | |
| `scripts/watch/PackageFetcher.ts` | Downloads a `.deb`, verifies SHA256 with `node:crypto`, unpacks it with `dpkg-deb -x` | |
| `scripts/watch/WatchRun.ts` | Runs the steps of one channel and returns `{ channel, version, outcome: pass \| fail \| infrastructure, failures, runUrl }` | Template method |
| `scripts/watch/IssueTracker.ts` | Finds the open issues labelled `snapshot-watch` for a channel; opens, comments or closes as the outcome requires | |
| `scripts/watch/IssueText.ts` | Title `Vivaldi <channel> <version> breaks VivArcDi`, body and comments from a run result | |
| `.github/workflows/snapshot-watch.yml` | `schedule: 30 4 * * *` and `workflow_dispatch` with a `channel` input; matrix `snapshot`, `stable`; `permissions: contents: read, issues: write`; installs `Depends` and `xvfb`; runs `npm run watch`; uploads `build/live/` | |
| `tests/watch/*.test.ts` | Unit tests with a fake `fetch`, a fake command runner and fixture `Packages` text | |

### Issue rules

| Outcome | Open issue of the channel for the same version | Open issue of the channel for another version | None |
|---|---|---|---|
| `fail` | comment | open a new one, keep the old one | open |
| `infrastructure` | comment, labelled `infrastructure` | comment on the newest one, labelled | open, labelled |
| `pass` | close with a comment | close with a comment | nothing |

Issues carry the labels `snapshot-watch` and `channel:<channel>`; the watch creates missing labels.

## Vivaldi interface

None new. The watch relies on the apt index format (`Package`, `Version`, `Filename`, `SHA256`,
`Depends`) and on the `opt/vivaldi` and `opt/vivaldi-snapshot` layout that `DebianPlatform` already
knows.

## Configuration

| Place | Change |
|---|---|
| `package.json` | Script `"watch": "tsx scripts/watch/cli.ts"` |
| Workflow input | `channel`: `both` (default), `snapshot` or `stable` |
| Secrets | None; `GITHUB_TOKEN` only |

## Risks

| Risk | Mitigation |
|---|---|
| The unpacked Vivaldi misses a system library | The workflow installs the `Depends` of the index entry; a start failure is labelled `infrastructure`, not a broken selector |
| Ubuntu package names differ from Debian's in `Depends` (`libasound2` vs `libasound2t64`) | `apt-get satisfy` resolves the raw field like a package install would; the first T7 run showed that `apt-get install` of the first alternatives fails on `libasound2` |
| A snapshot opens a first-run dialog that hides the interface | The fixture preferences and `--no-first-run`; the screenshot in the artifact shows it, and the issue is opened anyway |
| Flapping infrastructure floods the issue with comments | One comment per run, and at most one run per night per channel |
| The apt index moves or changes format | `AptIndex` fails with a clear message, labelled `infrastructure` |
| The CSP bypass or the CDP injection behaves differently on Linux | The first dispatched run (AC-9) proves it; the spec 046 run on Debian (046/AC-11) covers the same path |

## Amendment Q-5: pin the loaded extensions

Spec: [Amendment Q-5](spec.md#amendment-q-5-the-loaded-extensions-are-pinned-to-the-toolbar). The
requirements are approved; this design is not.

`vivaldi.extensionActionUtils.setOnToolbar(id, bool)` and `isOnToolbar` were read statically in the
8.4 package and never run: the name, the arguments and the effect are **unverified** until AC-15.

### Which extensions are the loaded ones

`LiveOptions.parse` keeps each `--extension` directory as an absolute path (`options.extensions`) and
`launchFlags` hands them to Vivaldi with `--load-extension`. Chromium returns no id to the harness.

`getToolbarExtensions` entries carry `id` and `name` (`ToolbarExtension`,
`src/core/browser/BrowserExtensions.ts`), and the live scenario `extension shortcut opens the
extension action` already finds the fixture there by the `name` of its `manifest.json`. The harness
does the same: it reads `name` from `<directory>/manifest.json` and pins the entries with exactly
that name. The lab profile is new on every run, so only `--load-extension` and Vivaldi add
extensions to it.

Limits: a localized name (`__MSG_...__`) matches no entry and ends in the warning below. The fixture
has a plain name.

### `scripts/live/ExtensionPinner.ts` (new)

```ts
export interface PageEvaluator {
  evaluate<T>(expression: string): Promise<T>;
}

export interface PinWait {
  now(): number;
  sleep(ms: number): Promise<void>;
  limitMs?: number;
}

export class ExtensionPinner {
  constructor(names: string[], wait?: PinWait, log?: (message: string) => void);
  public static namesOf(directories: string[]): string[];
  public pin(page: PageEvaluator): Promise<void>;
}
```

`namesOf` throws when a `manifest.json` cannot be read or has no `name`. `log` defaults to
`console.warn`, so the standard output of `--probe` stays JSON only. `Driver` is a `PageEvaluator`.

`pin` returns at once, evaluating nothing, when `names` is empty. Otherwise it evaluates one
expression in `window.html`, with the names quoted by `quoteForJavaScriptSource`, every 100 ms for at
most 10 seconds (`limitMs`):

| In `window.html` | State | The harness |
|---|---|---|
| no `vivaldi.extensionActionUtils` | waiting | retries |
| `setOnToolbar` is not a function | unsupported | stops, pins nothing |
| a loaded name is not in `getToolbarExtensions` | waiting | retries, pins nothing yet |
| every loaded name is listed | pinned | calls `setOnToolbar(id, true)` per match, stops |
| the evaluation throws | waiting | retries |

The order matters: `unsupported` is decided before looking for the names, so a Vivaldi without
`setOnToolbar` costs no wait. The retries cover the reload that `PayloadInjector` has just asked for
and the late registration of an unpacked extension.

`pin` never throws. When the time is over it logs and the checks run; the extension scenarios then
fail with their own message. `isOnToolbar` is not read back: AC-15 confirms the effect.

### Log lines

| When | Text |
|---|---|
| pinned | `Pinned to the toolbar: <names>` |
| unsupported | `Vivaldi has no setOnToolbar: the extensions are not pinned` |
| time over | `Could not pin to the toolbar <names>: <reason>; the checks run anyway` |

`<names>` is joined by `, `. `<reason>` is `not listed by Vivaldi`, `no extensionActionUtils` or the
message of the last error; in the first case `<names>` holds only the missing ones.

### Call sites

- `LiveRunParts` gains `pinExtensions(driver: Driver): Promise<void>`.
- `LiveRun.#open` builds the `Driver`, awaits `parts.pinExtensions(driver)` after `parts.catalog`,
  then returns the session. So the pin comes before the first check, and also before a `--probe`.
- `cli.ts` `parts()` creates `new ExtensionPinner(ExtensionPinner.namesOf(opts.extensions))` and
  passes `pinExtensions: (driver) => pinner.pin(driver)`.
- `LiveOptions`, `WatchRun` and the workflow do not change.

The address actions redraw on changes below `#browser` (`AddressActions`, `watchSubtree`), so a
button that Vivaldi adds after the payload booted should be picked up; unverified until AC-15.

### Tests

| AC | Test | File |
|---|---|---|
| AC-13 | `pins the loaded extensions to the toolbar` | `tests/live/ExtensionPinner.test.ts` (new) |
| AC-14 | `runs the checks when extensions cannot be pinned` | `tests/live/LiveRun.test.ts` |
| AC-15 | manual: dispatch of the watch | |

Both automated tests run the page expression with `node:vm` against a fake `vivaldi`. AC-13 reads the
fixture name with `namesOf`, lists the fixture and one other extension, and expects the single call
`setOnToolbar(<fixture id>, true)`; with no names it expects no evaluation. AC-14 runs `LiveRun` with
a fake `vivaldi` without `setOnToolbar`, and expects the checks to run after the pin step, exit code
0 and no wait.

### Alternatives

- Compute the id of an unpacked extension from its path: depends on Chromium internals and on how
  the path is resolved on each platform.
- Pin every entry of `getToolbarExtensions`: against FR-9.

### Risks

| Risk | Mitigation |
|---|---|
| 8.4 differs from the static reading (signature, or unpinned extensions not listed) | The log line says what happened; AC-15 shows it; the run is never aborted |

## Amendment Q-6: a run that does not finish

Spec: [Amendment Q-6](spec.md#amendment-q-6-a-run-that-does-not-finish-is-reported). The
requirements and this design are approved.

The watch gets one time limit for the apt index, the download and the live checks, and runs the
harness in its own process group, so that it can stop all of it. The harness, the workflow and the
issue rules do not change.

### The time limit (`scripts/watch/WatchRun.ts`)

```ts
export const TIME_LIMIT_MINUTES = 30;

export interface WatchParts {
  index(signal: AbortSignal): Promise<AptIndex>;
  fetchPackage(entry: PackageEntry, folder: string, signal: AbortSignal): Promise<string>;
  runLive(args: string[], signal: AbortSignal): Promise<void>;
}
```

The other members of `WatchParts` do not change. `#check` creates an `AbortController`, aborts it
with a `setTimeout` of `TIME_LIMIT_MINUTES`, and clears the timer when the check ends, so the watch
process can exit. It does not use `AbortSignal.timeout`, whose timer does not keep Node running.
It calls `signal.throwIfAborted()` before `runLive`, and tracks the current stage: `apt index`,
`download` or `live checks`.

If the signal is aborted when the check ends, by an error or not, the result is `infrastructure`
with this single failure, and `report.json` is ignored. The version is the one already read, or
`unknown`.

| Failure | Text |
|---|---|
| name | `time limit` |
| detail | `stopped at the time limit of 30 min, during <stage>` |

`30` is `TIME_LIMIT_MINUTES`, below the job timeout of 40 minutes (raised from 13 and 20 on
2026-12-11). `IssueText` and `IssueTracker` take this result as any other
infrastructure failure (FR-5, FR-6, FR-7), and `$GITHUB_OUTPUT` still gets `version`, which names
the artifact.

### Stopping the download

A pending `fetch` or child would keep the watch process alive after its report, up to the job
timeout. So `parts()` in `scripts/watch/cli.ts` hands the signal to each of them:

- `AptIndex.download` and `PackageFetcher` get `(url) => fetch(url, { signal })`, which also aborts
  the reading of the body.
- `PackageFetcher.ts` replaces `unpackWithDpkg` with an exported
  `dpkgUnpacker(signal?: AbortSignal): Unpacker`, which passes the signal to `execFile`. It stays
  the default of the constructor.

### `scripts/watch/LiveHarness.ts` (new)

```ts
export interface HarnessCommand {
  command: string;
  args: string[];
  cwd: string;
  reportDir: string;
  graceMs?: number;
}

export class LiveHarness {
  constructor(command: HarnessCommand);
  public run(args: string[], signal: AbortSignal): Promise<void>;
}
```

`cli.ts` builds it with `npm`, `['run', '-s', 'live', '--']`, the repository root and
`build/live`; it replaces the functions `runLive` and the `rm` in `parts()`. `graceMs` defaults to
10 000.

`run` deletes `reportDir`, as today before the start and never after, then spawns the command with
`stdio: 'inherit'` and `detached: true`, which makes it the leader of a new process group. npm,
`tsx`, the build, `lab.py`, Vivaldi and its children inherit the group. It resolves when the
command exits.

When the signal aborts:

1. `process.kill(-pid, 'SIGTERM')` to the group. The harness then runs its own cleanup
   (`Cleanup.onSignals`), which can add crash reports to `build/live/crashes/`.
2. Every 100 ms `process.kill(-pid, 0)`, until it throws (the group is empty) or `graceMs` passed.
   The exit of npm alone is not enough: the others may outlive it.
3. If the group is not empty, `process.kill(-pid, 'SIGKILL')`.
4. `run` resolves after the group is empty or killed, and after npm exited.

A detached group does not get the Ctrl-C of the terminal. So while `run` waits, a `SIGINT` or
`SIGTERM` of the watch stops the group the same way, and the watch then sends itself that signal.

### Files in `build/live/` (FR-12)

| File | Written | At the limit |
|---|---|---|
| `vivaldi.log` | from the start of Vivaldi | kept |
| `screenshots/` | after each failed check | kept |
| `crashes/` | during the cleanup of the harness | kept if written |
| `report.json`, `report.md`, `window.html` | at the end of a run | may be missing; kept, and ignored by the watch |

Nothing deletes `build/live/` after the harness starts. The harness removes only its temporary
profile, outside that folder. The upload step has `if: always()` and runs because the check step
now ends by itself. If the limit comes before Vivaldi starts, the folder does not exist and the
upload only warns.

### The one minute limit of AC-19

A throwaway branch changes `TIME_LIMIT_MINUTES` to `1` and the watch is dispatched with
`--ref <branch>`, as AC-10 does with a renamed selector (D-1). Nothing configurable is added. The
tests use the constant, not the number 13.

### Tests

| AC | Test | File |
|---|---|---|
| AC-16 | `a check past the time limit is reported as infrastructure` | `tests/watch/WatchRun.test.ts` |
| AC-17 | `stops the harness and its processes at the time limit` | `tests/watch/LiveHarness.test.ts` (new) |
| AC-18 | `keeps the saved files at the time limit` | `tests/watch/LiveHarness.test.ts` |
| AC-19 | manual: dispatch of the watch with a one minute limit | |

- AC-16 enables `mock.timers` for `setTimeout`, gives fake parts that settle only when the signal
  aborts, and ticks `TIME_LIMIT_MINUTES`. It covers a hang in the apt index, in the download and in
  the live checks, the last with a passing report already written: always `infrastructure`, with
  the limit and the stage in the detail, and reported.
- AC-17 runs `LiveHarness` on a `node` command that starts a grandchild ignoring `SIGTERM`, both
  hanging, with a short `graceMs`; it aborts and expects both process ids gone.
- AC-18 runs it on a command that writes a screenshot and `vivaldi.log` into `reportDir` and hangs;
  it aborts and expects both files with their content.

AC-17 and AC-18 start real processes, only `node`, offline (NFR-3). The wiring of the signal in
`cli.ts` has no unit test; AC-19 covers the one of the harness.

### Open questions of this design

- [x] **D-1.** Decided by Tore, 2026-12-05: the recommendation. How is the one minute limit of AC-19 set? Recommendation: edit the constant on a
  throwaway branch. Alternative: an environment variable or a `workflow_dispatch` input, which can
  be used from `main` but adds a setting only the test needs.
- [x] **D-2.** Decided by Tore, 2026-12-05: the recommendation. `SIGTERM` and then `SIGKILL`, or `SIGKILL` at once? Recommendation: `SIGTERM` with
  10 s of grace, which lets the harness save crash reports of a hung run. `SIGKILL` at once is
  shorter code and loses them.
- [x] **D-3.** Decided by Tore, 2026-12-05: the recommendation. A process that leaves the group is not stopped. Chromium's crash handler is expected
  to do so (not verified) and to exit once Vivaldi is gone. Recommendation: stop the group only and
  check the job log at AC-19, where the runner lists the orphan processes it ends. Alternative:
  also search `/proc` for processes started from the lab folder and kill them; more code, Linux
  only.

### Rejected alternatives

- `timeout 30m` around the step in the workflow: it would stop the watch too, before it reports.
- A limit inside the harness: a hung harness is what must be stopped, and the download is outside it.

### Risks

| Risk | Mitigation |
|---|---|
| The cleanup of a hung harness hangs too | `SIGKILL` after the grace. `VivaldiProcess.stop` can wait forever when Vivaldi already died from a signal (read from the code, not run in the harness) |
| One minute passes before `build/live/` exists, so AC-19 has no artifact | The detail names the stage; the checklist expects `live checks` |
| The hang is before `watch run`, or in the GitHub calls after it | Not covered, as Q-7 accepts for the steps before |
