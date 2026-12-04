# 083 The lab deploys the payload at the extension origin: tasks

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-04 |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `docs/083-lab-extension-origin` from `origin/main`; no version change (NFR-6, spec 006).
Strictly test first: every `auto:` test is written and seen red before the code that makes it pass,
and its name is the criterion's text, verbatim. Each task ends green on its own tests; `make check`
runs before the pull request. T1, T2 and T4 start from the same base commit (`origin/main`) in
separate worktrees. T3 starts from the feature branch after T1 and T2 are integrated with
`git cherry-pick`, because it edits `LiveRun.ts` and `cli.ts` against their changes. Each task is one
`vivarcdi-implementer` and one commit.

## Order and parallel work

```text
T1 lab.py deploy (AC-1, AC-4..AC-7) --+
T2 LabVivaldi.deploy (supporting) ----+--> T3 LiveRun wiring (AC-2, AC-3, AC-8, AC-9) --> T5 lab run --> T8 scenario wait --> T6 docs --> T7 manual checklist
T4 LiveChecks test (AC-10) ----------+ (parallel with T1, T2, T3)
```

- **In parallel, own files, same base:** T1, T2 and T4. T1 owns `scripts/live/lab.py` and
  `tests/live/test_lab.py`; T2 owns `scripts/live/LabVivaldi.ts` and its new test; T4 owns only
  `tests/live/LiveChecks.test.ts`. The command line between T1 and T2 is fixed by the design, so the
  two can be written independently.
- **Alone, one after the other:** T3 after T1 and T2 (it consumes the adapter and edits
  `LiveRun.ts`, `cli.ts` and `LiveRun.test.ts`), then T5 after T1 to T4, then T8 after T5.
- **Lead only:** T5 (the lab run, with Tore's agreement), T8 (the scenario readiness wait found by
  T5), T6 (docs), T7 (the Italian checklist of AC-11, with the spec status and the README row). T7 is
  last. The live run needs a machine with Vivaldi and a desktop session (spec 046); ask Tore before
  `npm run live`.

## Tasks

- [x] **T1. `lab.py deploy` and `LabBuilder.deploy` (AC-1, AC-4, AC-5, AC-6, AC-7).** Files
  `scripts/live/lab.py` (the `deploy` method, the `deploy` command with `--lab-dir`, `--dist`,
  `--payload-version`, the required-option check before any write, the module docstring) and
  `tests/live/test_lab.py`. Test first, verbatim:
  - `deploys the built payload under the vivarcdi folder of the lab copy` (the `dist/` tree copied
    under `vivarcdi/`; `build.json` with `vivarcdiVersion` the payload version, `vivaldiVersion` the
    copy's and the deployer's fingerprint);
  - `signs nothing again after the deploy` (the fake verifier counted once by `prepare`; `deploy`
    adds no call);
  - `changes no other file of the lab copy` (every file outside `vivarcdi/` has the same bytes;
    `window.html` included);
  - `deploys only inside the lab copy` (a target that resolves to the real build raises `LabError`;
    the real build keeps no `vivarcdi/` and the same `window.html`);
  - `the settings page loads from the deployed files` (`settings/settings.html`, `settings/main.js`,
    an imported `core/...` module, `styles/settings-page.css`, `config.json` and a
    `settings/icons/*.png` are present with the source bytes; add a small helper that writes that
    tree into a temporary `dist/`).
  Then the method through `_lab_installation` and `PayloadDeployer` as in the design. Runs in
  parallel with T2 and T4. Done when `python3 -m unittest discover -s tests/live` is green.

- [x] **T2. `LabVivaldi.deploy` (no criterion of its own; the adapter for AC-1 at the TS/Python
  boundary).** Files `scripts/live/LabVivaldi.ts` (`LabDeploy`, `deploy()`) and the new
  `tests/live/LabVivaldi.test.ts`. Test first, supporting names (not criteria):
  - `deploy asks lab.py for the prepared copy with dist and the payload version` (a fake
    `CommandRunner` records `python3 <script> deploy --channel <c> --lab-dir <build.labDir>
    --version <build.vivaldiVersion> --dist <dist> --payload-version <v>`);
  - `deploy reports the message of a failed lab.py` (stderr becomes the `Error` message, with the
    original as `cause`).
  Then the method, with `prepare`'s error handling. Needs only the command line fixed in the design,
  so it runs in parallel with T1 and T4. Done when
  `node --import tsx --test tests/live/LabVivaldi.test.ts` and `npm run typecheck` are green.

- [x] **T3. `LiveRun` step and `cli.ts` wiring (AC-2, AC-3, AC-8, AC-9).** Files
  `scripts/live/LiveRun.ts` (`deployPayload` in `LiveRunParts`, the call in `#open` right after
  `prepareLab`), `scripts/live/cli.ts` (one `LabVivaldi`; pass `join(ROOT, 'dist')` and the
  `package.json` version), `tests/live/LiveRun.test.ts` (the harness factory gains a default
  `deployPayload: async () => undefined` so the seven existing tests keep their expectations). Needs
  T1 and T2. Test first, verbatim:
  - `deploys nothing when the copy fails its signature` (`prepareLab` throws the signature message;
    the deploy spy is not called; exit code 1; the report holds the reason);
  - `deploys only after removing the previous payload and verifying the copy` (the recorded events
    are `prepare` then `deploy`; the deploy receives the build `prepare` returned);
  - `serves the page without intercepting or reading the origin` (a run sends no `Fetch.*` method on
    the fake CDP; no `chrome-extension://` literal in any `.ts` or `.py` file under `scripts/live/`);
  - `keeps the window payload on the http server` (a run that deployed still injects
    `PayloadInjector.bootstrap(PAYLOAD_URL)`, and the source holds no path of the deployed copy).
  Then the wiring; no report field is added. Runs alone, after T1 and T2. Done when
  `node --import tsx --test tests/live/LiveRun.test.ts` and `npm run typecheck` are green.

- [x] **T4. The two 075 scenarios keep their name and spec (AC-10).** Files
  `tests/live/LiveChecks.test.ts`. Test first, verbatim:
  `the settings scenarios keep the name and spec of 075` (load the scenarios; `opens the VivArcDi
  Settings page` and `applies a wave layout from the settings page` both have `spec: '075'`). T4
  changes no scenario file; T8 later adds the shared wait, keeping both names and `spec: '075'`.
  Runs in parallel with T1, T2 and T3 (its file is disjoint). Done when
  `node --import tsx --test tests/live/LiveChecks.test.ts` is green.

- [ ] **T5. Lab run (lead, with Tore's agreement).** After T1 to T4: `npm run live` with the full
  catalog on macOS, timed, on a fresh lab Vivaldi (delete the lab folder or let `prepare` remove the
  deployed payload). Record in this file the commit, the wall-clock time against the five minutes of
  AC-11, the result of every scenario, and classify each failure (product, scenario, lab). The two
  075 settings scenarios must pass, and the run measures the three APIs of Q-4; a missing API is
  recorded as a finding for analysis. Debian is T7. If the run finds a defect, it is fixed in the
  owning task (T1 to T4, or T8 for the scenario timing) with a new commit, then the run repeats.

  **Partial, 2026-12-04, macOS.** The boot check and every checked selector pass on the lab copy with
  the deployed folder present, and `npm run live -- --only 075` is green in 6 s: `opens the VivArcDi
  Settings page`, `applies a wave layout from the settings page` and `the workspace button shows only
  its icon` all pass after the T8 wait. The full catalog does not complete on this machine: the lab
  Vivaldi crashes (`EXC_BREAKPOINT`/`SIGTRAP`, `CrBrowserMain`) in the spec 058 scenario `the
  separator and the minus work on the pinned group`, with and without the 083 deploy, and the harness
  then waits on the dead CDP connection instead of failing. That is a pre-existing Vivaldi/harness
  defect, outside this spec and tracked separately; the five-minute budget of AC-11 stays unmeasured
  until it is fixed. Measured on the settings page: `chrome.storage.local` round-trips and
  `chrome.runtime.id`/`sendMessage` work; `vivaldi.prefs` is undefined in the `webview.executeScript`
  world, while the page's own world renders through the bridge, so the bridge reads it (inferred).

- [x] **T6. Docs (lead).** Files `docs/architecture.md:246-247` (the `lab.py` row gains the deploy
  after the signature check; the `PayloadServer`, `PayloadInjector` row says the served payload is
  for `window.html` and the settings page loads from the deployed copy) and `CONTRIBUTING.md:86` (the
  `npm run live` row: build, deploy, then run). No version change (NFR-6). The spec's Status and the
  `specs/README.md` row change in T7, when the manual check passes. Done when the rows are updated
  and `make check` is green.

- [ ] **T7. Manual check (AC-11, lead, last).** Write the Italian checklist under
  `~/Desktop/sonde-vivarci/083-lab-extension-origin/verifica.md`: Tore runs `npm run live` with the
  full catalog on macOS and on Debian, the two settings scenarios of 075 included, checks that every
  scenario passes within five minutes, and that his own Vivaldi windows, tabs and profile are
  unchanged. When he reports AC-11 passed, the lead sets the spec's Status to `Implemented` and the
  `specs/README.md` row, in the pull request or in a follow-up one, and the work closes.

- [x] **T8. The settings page wait, shared by both 075 scenarios (FR-10, D-9; lead).** Files
  `tests/live/scenarios/settingsPage.ts` (`waitForSettingsContent(driver, tab)`: poll the tab's
  `webview.executeScript` until `document.readyState === 'complete'` and the content has rendered, a
  button inside `#settings-main` or a child of `#settings-nav`, with the existing `TAB_WAIT_MS`; throw
  naming the wait),
  `tests/live/scenarios/applies-a-wave-layout-from-the-settings-page.live.ts` (call it before the
  Swell click) and `tests/live/scenarios/opens-the-vivarcdi-settings-page.live.ts` (keep
  `waitForTitle`, then call it). Names and `spec: '075'` unchanged (AC-10). Test first where
  testable: no unit test covers the helper today, because the readiness runs inside the settings tab;
  what proves it is the `npm run live -- --only 075` lab run on a lab Vivaldi. Runs alone, after T5
  found the timing flaw and T1 to T4 deployed the page. Done when
  `npm run live -- --only 075` is green on a lab Vivaldi with both scenarios passing.
