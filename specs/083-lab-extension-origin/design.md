# 083 The lab deploys the payload at the extension origin: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-04 |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-04) |

Written after the spec was `Approved`. It says **how**; the spec says **what**. Decisions already
taken and not reopened here: no CDP `Fetch` (Q-1 to Q-3), the deploy of `dist/` after the signature
check (Q-1, Q-4), no new report field (Q-5), the two scenarios of 075 keep their names and
`spec: '075'`; their bodies and the shared helper may wait for the rendered page (FR-10, D-9).

## Approach

```text
npm run live
  -> cli.ts parts(): version = package.json; one LabVivaldi over lab.py
  -> LiveRun.#open()
       1. build = await parts.prepareLab()     lab.py prepare    LabVivaldi.prepare
            copy once, unpatch window.html, remove the previous vivarcdi/, verify the signature   AC-2, AC-3
       2. await parts.deployPayload(build)      lab.py deploy     LabVivaldi.deploy
            LabBuilder.deploy -> PayloadDeployer(dist, version).deploy(installation)             AC-1, AC-4..AC-7
       3. servePayload(build.vivaldiVersion)     http server and build.json for window.html only  AC-9
       4. profile, launch, attach, Page.reload with the served loader                              AC-8
       5. boot check, selector check, scenarios, the two of 075 included                           AC-10, AC-11
```

Only `prepare` signs; `deploy` writes one folder and returns. A throw at step 1 skips step 2 by
construction; a throw at step 2 ends the run with that message in the report. Nothing is served or
launched before both steps succeed.

## Files

| File | Change |
|---|---|
| `scripts/live/lab.py` | A `deploy` command, `LabBuilder.deploy`, the module docstring |
| `scripts/live/LabVivaldi.ts` | `LabDeploy` and `deploy()` next to `prepare()` |
| `scripts/live/LiveRun.ts` | `LiveRunParts.deployPayload` and the step in `#open` |
| `scripts/live/cli.ts` | One `LabVivaldi` instance; `deployPayload` gets `dist/` and the package version |
| `tests/live/test_lab.py` | Five tests: AC-1, AC-4 to AC-7 |
| `tests/live/LabVivaldi.test.ts` | New: the adapter's command and its error |
| `tests/live/LiveRun.test.ts` | The new part in the fake harness; AC-2, AC-3, AC-8, AC-9 |
| `tests/live/LiveChecks.test.ts` | AC-10 |
| `tests/live/scenarios/settingsPage.ts` | `waitForSettingsContent`: wait for the rendered page (D-9) |
| `tests/live/scenarios/applies-a-wave-layout-from-the-settings-page.live.ts` | Waits before the Swell click; name and spec unchanged |
| `tests/live/scenarios/opens-the-vivarcdi-settings-page.live.ts` | `waitForTitle`, then the wait; name and spec unchanged |
| `docs/architecture.md` | The `lab.py` and `PayloadServer` rows of the live table |
| `CONTRIBUTING.md` | The `npm run live` row |

## Components

### `LabBuilder.deploy` (FR-2, FR-5; AC-1, AC-4 to AC-7)

`LabBuilder` already owns the lab copy: it copies, unpatches and verifies
(`scripts/live/lab.py:74-136`). It gains one method; no new class, because the guard that keeps a
write inside the lab is `_lab_installation` (`lab.py:121-128`) and the deploy must use the same one.

```python
class LabBuilder:
    def deploy(self, lab_dir: Path, channel: str, version: str, dist: Path, payload_version: str) -> dict:
        """Deploy the built payload into the prepared copy; only inside the lab root."""
```

Rules:

- It looks the installation up with `_lab_installation(lab_dir, channel, version)`: the same call
  `prepare` uses for `_unpatch`, so a `resources_dir` outside `--lab` raises `LabError` before
  anything is written (FR-5, AC-6). `version` is the Vivaldi version `prepare` reported; it replaces
  the one the platform reads, as for an unpacked snapshot build.
- It calls `PayloadDeployer(dist, payload_version).deploy(installation)`
  (`installer/vivarcdi/payload.py:29-44`). The deployer copies `dist/` into
  `installation.payload_dir`, `resources_dir/vivarcdi` (`installer/vivarcdi/installation.py:26-28`),
  ignoring `__pycache__` and `.DS_Store`, and writes `build.json` there. No legacy token service is
  passed: the lab has no data directory (`legacy_token=None`).
- It runs no signature check. `verify_signature` is called by `prepare` only
  (`lab.py:107`), so no `codesign` runs after the deploy (AC-4), and the copy is accepted as modified
  until the next run's `prepare` removes the folder first (FR-6).
- It returns `{"payloadDir": str(installation.payload_dir)}` and the command prints it as JSON; the
  TypeScript adapter ignores it.
- A missing `dist/` makes `require_dist` raise `InstallerError`, which `main` already prints to
  stderr with exit 1 (`lab.py:162-164`); the TypeScript side turns that into the run's failure.

### `lab.py` command line

`main` (`lab.py:149-165`) keeps the positional `command` and gains the `deploy` choice. New
options, all optional for the parser and checked in the `deploy` branch before any write:

| Option | Meaning | `prepare` | `deploy` |
|---|---|---|---|
| `--lab-dir <dir>` | The `labDir` `prepare` reported | ignored | required |
| `--version <v>` | The Vivaldi version to record | optional override | required |
| `--dist <dir>` | The working tree's `dist/` | ignored | required |
| `--payload-version <v>` | The VivArcDi version for `build.json` | ignored | required |
| `--channel`, `--lab`, `--vivaldi` | As today | as today | `--channel` and `--lab`; `--vivaldi` unused |

`--lab-dir` is the folder `prepare` printed, not a second naming rule: the target of the deploy is
exactly the copy that was verified. The default `--lab` root is checked by `_lab_installation`
whatever `--lab-dir` says. A missing required option is `parser.error(...)`, which exits before the
separate `LabBuilder` step runs.

The module docstring (`lab.py:1-5`) stops saying the copy stays exactly as Vivaldi shipped it: after
`prepare` it holds the deployed `vivarcdi/` folder, removed again before the next verification.

### `LabVivaldi.deploy` (TS adapter; AC-1 at the boundary)

```ts
export interface LabDeploy {
  dist: string;
  payloadVersion: string;
}

export class LabVivaldi {
  public async prepare(options: LabOptions): Promise<LabBuild>;
  public async deploy(channel: LabOptions['channel'], build: LabBuild, deploy: LabDeploy): Promise<void>;
}
```

- It runs `python3 <script> deploy --channel <channel> --lab-dir <build.labDir> --version
  <build.vivaldiVersion> --dist <dist> --payload-version <payloadVersion>` through the same
  `CommandRunner` seam as `prepare` (`LabVivaldi.ts:19`).
- It uses `build.labDir` and `build.vivaldiVersion` from the `prepare` result, never a value of its
  own: one source of truth for the copy and the version written into `build.json`.
- It passes no `--lab` or `--vivaldi`: `npm run live` exposes neither for `prepare` either
  (`cli.ts:60`), so both steps use the same default root. A future `--lab` option must pass it to
  both.
- Its error handling is `prepare`'s (`LabVivaldi.ts:49-54`): the stderr line becomes the `Error`
  message, with the original as `cause`.

### `LiveRun` and `cli.ts` (AC-2, AC-3, AC-8, AC-9)

```ts
export interface LiveRunParts {
  prepareLab(): Promise<LabBuild>;
  deployPayload(build: LabBuild): Promise<void>;
  servePayload(vivaldiVersion: string): Promise<ServedPayload>;
  // unchanged
}
```

- `LiveRun.#open` (`LiveRun.ts:102-121`) calls, in order: `prepareLab`, then `deployPayload(build)`,
  then `servePayload`. The Vivaldi version fact is set between the first two as today; the deploy
  adds no report field (Q-5).
- A throw in `prepareLab` or `deployPayload` leaves `#open` before Vivaldi starts; `run()` catches it
  and reports `live run` with the message, then writes the report and cleans up (`LiveRun.ts:78-85`).
  The signature reason is therefore the failure line of AC-2, and nothing is deployed.
- `--probe` also goes through `#open`, so a probe run deploys too. It is the same lab and the same
  page a scenario sees; the folder is a lab artifact, not part of the report.
- `cli.ts` (`cli.ts:57-75`) builds one `LabVivaldi` and wires both steps:
  `prepareLab: () => lab.prepare(opts.lab)` and
  `deployPayload: (build) => lab.deploy(opts.lab.channel, build, { dist: join(ROOT, 'dist'),
  payloadVersion: version })`. It is the same `version` read from `package.json` at `cli.ts:58`
  that `PayloadServer` receives.
- The settings page is never served or intercepted by the harness: the browser resolves
  `chrome-extension://<id>/vivarcdi/...` from the copy, and the only injection stays the existing
  window loader from `PayloadInjector` (AC-8, AC-9). No Vivaldi id or extension origin appears in
  `scripts/live/`.

## Two `build.json` files (FR-2, AC-1)

| Path | Written by | `vivarcdiVersion` | `vivaldiVersion` | `payloadFingerprint` |
|---|---|---|---|---|
| `<resources_dir>/vivarcdi/build.json` | `PayloadDeployer` | `package.json` | `prepare`'s version | SHA256 of `dist/` |
| served `/build.json` | `PayloadServer` | `package.json` | the same | `live` |

They never mix: `window.html` boots from the served payload and reads the served file (AC-9); the
settings page and its imports read the deployed folder (AC-7). The deployed file is the one an
install writes (`payload.py:43-44`, `75-89`).

## Data flow of the settings page (FR-7, FR-8)

`SettingsPage` opens `${document.location.origin}/vivarcdi/settings/settings.html`, and the origin
of `window.html` is Vivaldi's extension origin. With the folder deployed, the browser maps that URL
to `<resources_dir>/vivarcdi/settings/settings.html` and serves, itself:

- the shell `settings/settings.html`, which links `../styles/settings-page.css` and `main.js`;
- `settings/main.js` and the modules it imports (`../core/...`, `../shared/...`, `./...`);
- `config.json` and the icon images under `settings/icons/`.

The harness does not read the origin, navigate the tab, or route any request; it only wrote the
folder at the path `prepare` reported. A file missing from `dist/` is absent from the folder, so the
browser shows its own error page and the scenario names what it waited for (Q-5). The three APIs of
Q-4 (`chrome.storage`, `chrome.runtime`, `vivaldi.prefs`) are measured by the two 075 scenarios in
the lab run; a missing one is a finding for analysis, not something this design fixes.

## Failure handling

| Failure | Where it stops | What the run shows |
|---|---|---|
| No installed Vivaldi, signature mismatch, target outside the lab | `prepare` | `live run` with the reason; nothing deployed (AC-2, AC-3) |
| `dist/` missing or not a folder | `deploy` (`require_dist`) | `live run` with the advice of `require_dist`; nothing served or launched |
| The target resolves outside the lab root | `deploy` (`_lab_installation`) | `live run` with the outside-lab reason; the installed build untouched (AC-6) |
| A deployed file missing | the browser | the browser's error page; the scenario fails naming the wait; no hang (Q-5) |
| A later run | `prepare` | removes `vivarcdi/` first, then verifies again (FR-1) |

## Tests

Every `auto:` name below is the criterion's text, verbatim. NFR-1: no test needs Vivaldi. The
Python tests use the existing `LabBuilderTest` fixtures (`make_macos_vivaldi`,
`make_payload_source`) and a temporary `dist/`; the TypeScript tests use `fakeCdp` and the fake
`LiveRunParts` of `tests/live/LiveRun.test.ts:27-52`.

| AC | Test (verbatim) | File |
|---|---|---|
| AC-1 | `deploys the built payload under the vivarcdi folder of the lab copy` | `tests/live/test_lab.py` (prepare, deploy; `dist/` copied, `build.json` with the three fields and the deployer's fingerprint) |
| AC-2 | `deploys nothing when the copy fails its signature` | `tests/live/LiveRun.test.ts` (`prepareLab` throws the signature message; the deploy spy stays false; exit 1; the report holds the reason) |
| AC-3 | `deploys only after removing the previous payload and verifying the copy` | `tests/live/LiveRun.test.ts` (the events are `prepare` then `deploy`; the build handed to the deploy is the one `prepare` returned) |
| AC-4 | `signs nothing again after the deploy` | `tests/live/test_lab.py` (prepare calls the fake verifier once; deploy adds no call) |
| AC-5 | `changes no other file of the lab copy` | `tests/live/test_lab.py` (every file outside `vivarcdi/` has the same bytes after the deploy; `window.html` included) |
| AC-6 | `deploys only inside the lab copy` | `tests/live/test_lab.py` (a deploy whose installation resolves to the real build raises `LabError`; the real build has no `vivarcdi/` and the same `window.html`) |
| AC-7 | `the settings page loads from the deployed files` | `tests/live/test_lab.py` (`settings/settings.html`, `settings/main.js`, an imported `core/...` module, `styles/settings-page.css`, `config.json`, `settings/icons/*.png` present with the source bytes) |
| AC-8 | `serves the page without intercepting or reading the origin` | `tests/live/LiveRun.test.ts` (a run sends no `Fetch.*` method; no `chrome-extension://` literal in any `.ts` or `.py` of `scripts/live/`) |
| AC-9 | `keeps the window payload on the http server` | `tests/live/LiveRun.test.ts` (a run deploys, and the injected source is still `PayloadInjector.bootstrap(PAYLOAD_URL)`, with no path of the deployed copy) |
| AC-10 | `the settings scenarios keep the name and spec of 075` | `tests/live/LiveChecks.test.ts` (both scenario names load with `spec: '075'`) |
| AC-11 | manual | the checklist of T7; the two 075 scenarios under it prove the page load |

AC-3's named test proves the order in the harness; the steps inside `prepare` that the criterion
names are already covered by 046's `test_lab_copy_stays_as_vivaldi_shipped_it` (the previous payload
is gone) and `test_verifies_the_signature_of_the_copy` (it verifies), which stay green.

Supporting tests, not named after a criterion: `tests/live/LabVivaldi.test.ts` asserts the exact
`deploy` command and that a failed `lab.py` becomes an `Error` with its message. The existing tests
of `tests/live/test_lab.py` and `tests/live/LiveRun.test.ts` stay green. The content wait of D-9 has
no offline test: it runs inside the settings tab, and the `npm run live -- --only 075` lab run (T8)
proves it.

## Docs (FR-12)

- `docs/architecture.md:246` (`lab.py`): the row gains the deploy after the signature check and drops
  "the copy stays as Vivaldi shipped it" as an absolute: only the deployed folder differs, and the
  next run removes it before verifying again.
- `docs/architecture.md:247` (`PayloadServer`, `PayloadInjector`): the row says the served payload is
  for `window.html` only, and the settings page loads from the deployed copy at the extension origin.
- `CONTRIBUTING.md:86` (`npm run live`): "Build, deploy the payload into the lab copy at the
  extension origin, then run the boot check, the selector check and the live scenarios ..."; the
  options stay as they are.
- The spec's Status and the README row become `Implemented` when the manual check (T7) passes; the
  label of the row does not change.

## Versions and branch

NFR-6: a `docs/` branch, `docs/083-lab-extension-origin`, from `origin/main`, with **no** change to
`package.json`, `package-lock.json` or `installer/vivarcdi/__init__.py` (spec 006). The branch check
`npm run release -- check --base origin/main --branch docs/083-lab-extension-origin` expects none.

## Risks

- **The signature after the deploy.** Measured on the lab (Vivaldi 8.3.4191.52, macOS, 2026-12-04):
  adding `vivarcdi/` under `Resources/vivaldi` makes `codesign --verify --deep --strict` fail with
  "a sealed resource is missing or invalid". The order is therefore mandatory: the deploy is after
  the only check, and nothing signs again. The design has no fallback: a future step that signs would
  fail every run.
- **Launching the modified copy.** The spec accepts the copy as modified after the deploy; that macOS
  still starts it with the broken signature is not measured by the spike, only whether `codesign`
  fails. The copy is a clone of an installed build with no quarantine flag, so the lab run (T5) is
  the measurement: if Gatekeeper refuses it, the issue returns to analysis and no behavior changes
  here.
- **The settings APIs (Q-4).** `chrome.storage` and `chrome.runtime` are high confidence,
  `vivaldi.prefs` medium. The lab run measures all three through the two 075 scenarios; if one is
  missing the scenarios fail for a reason outside this spec and the issue returns to analysis.
- **A shared lab root.** Two `npm run live` runs on the same channel and version share
  `~/.cache/vivarcdi/lab/<channel>-<version>/`; the deploy copies into the same `vivarcdi/` folder
  and could race with the other run's `prepare` removal. Concurrent runs were possible before, with
  less to overwrite; not measured and not fixed here (046 has no lock). Run one lab at a time.
- **`--probe` deploys too.** It goes through `#open`, so a probe run writes the folder into the lab
  copy. That is desired (a probe may inspect the settings page) and is not a report change.
- **The whole `dist/` is exposed under the origin.** As in an install, every file of `dist/` is
  reachable at `chrome-extension://<id>/vivarcdi/...`; the copy is throwaway and the installed
  browser is never touched (FR-5).
- **An unpacked snapshot build.** The version in `build.json` comes from the `--version` override
  `prepare` reported; if a caller deployed without it, the platform's value (`unknown` on Debian)
  would be written. `LabVivaldi.deploy` always passes `build.vivaldiVersion`.

## Decisions

- **D-1. The deploy is a `lab.py deploy` command, not a new Python entry point.** Rationale: it
  reuses `LabBuilder`'s copy knowledge, `_lab_installation`'s outside-lab guard and the installer's
  `PayloadDeployer`; one Python facade for everything the lab does to a Vivaldi build.
- **D-2. The TypeScript side calls `lab.py` through `LabVivaldi.deploy`.** Rationale: the adapter is
  the existing boundary (`prepare` already runs `python3`), so no new dependency and one place for
  the command and its error.
- **D-3. `deployPayload` is a separate `LiveRunParts` step between `prepare` and `servePayload`.**
  Rationale: the order is explicit and testable with fakes, and a failed prepare never reaches the
  deploy.
- **D-4. The target is `build.labDir` from `prepare`, not a folder name recomputed from the version.**
  Rationale: one source of truth for "the copy that was verified"; the guard still checks the lab
  root.
- **D-5. The deployed `build.json` uses the package version, `prepare`'s Vivaldi version and the
  real fingerprint.** Rationale: it is byte-for-byte what an install writes, and it matches what
  `PayloadServer` reports for `vivarcdiVersion`; the served file keeps `payloadFingerprint: 'live'`.
- **D-6. Offline tests: a fake verifier and a temporary `dist/` in Python, a fake `CommandRunner`
  and the fake CDP in TypeScript.** Rationale: NFR-1 asks `make check` to need no Vivaldi; the
  existing seams already allow it.
- **D-7. No new report field or check result for the deploy.** Rationale: Q-5; a failed deploy is the
  existing `live run` failure with its message.
- **D-8. No version change, `docs/` branch.** Rationale: NFR-6 and spec 006.
- **D-9. The shared helper waits for the rendered settings page; both scenario bodies use the wait.**
  `tests/live/scenarios/settingsPage.ts` gains
  `waitForSettingsContent(driver: Driver, tab: PageTab): Promise<void>`. It polls the tab's
  `webview.executeScript`, like the scenario's click does, until `document.readyState === 'complete'`
  and the settings content has rendered: a button inside `#settings-main` (the wave cards are
  `CardGroup` buttons) or a child of `#settings-nav`. It uses the existing `TAB_WAIT_MS` (10 s)
  budget and throws naming what it waited for, as `waitForSettingsTab` and `waitForTitle` do.
  `applies-a-wave-layout-from-the-settings-page.live.ts` calls it before the Swell click;
  `opens-the-vivarcdi-settings-page.live.ts` keeps `waitForTitle` and also calls it, so both
  scenarios share one readiness rule. Names and `spec: '075'` are unchanged (FR-10). Rationale:
  measured on the lab, the tab URL exists at once while the cards render about 805 ms later, and
  the early click is the only cause of the failure; no product change. No unit test exists for the
  helper; the `npm run live -- --only 075` lab run proves it (T8).

## Not measured, covered elsewhere

The real browser load of the page and the three APIs (AC-11, the lab run and Tore on macOS and
Debian), the five-minute budget with the full catalog (AC-11), and the Debian deploy path (NFR-2,
the lab run on Debian). None of them is claimed by the design.
