# 083 The lab deploys the payload at the extension origin

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-04 (first approved 2026-12-01; revised from `Fetch` interception to a deploy) |
| Narrowed | 2026-12-19: FR-9 holds for the first launch; after a restart of [112](../112-restart-same-profile/spec.md), the lab imports the deployed `vivarcdi/loader.js` into the restored `window.html`, because a loaded document refuses the served loader (112, Q-6 (b)). |
| Amended by | [114](../114-first-launch-no-reload/spec.md) (2026-12-19): FR-9 and AC-9 are superseded; `window.html` loads the deployed copy on every launch and the http server is gone. |
| Related | [046 Live verification](../046-live-verification/spec.md) (the harness this spec extends); [075 VivArcDi Settings](../075-settings-page/spec.md) (the page whose two live scenarios it unblocks); [issue #338](https://github.com/valsar6/VivArcDi/issues/338) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

**Amendment of 2026-12-04.** The first version of this spec served the settings page through CDP
`Fetch` interception. A spike on the lab (Vivaldi 8.3.4191.52 stable, macOS) measured that `Fetch`
does not intercept the navigation document of `chrome-extension://<id>/vivarcdi/settings/settings.html`:
zero `Fetch.requestPaused`, and `Page.navigate` returned `net::ERR_FILE_NOT_FOUND`. It intercepts
extension subresources and http only, so the first approach can never load the page. With Tore's
approval the lab now deploys the built payload into the copy's `vivarcdi/` folder, as the installer
does, after the copy has been verified. No interception is used.

**Amendment of 2026-12-04 (FR-10, scenario timing), approved by Tore 2026-12-04.** The settings page
renders its cards after the tab appears: measured on the lab, the cards (Still water, Ripple, Swell,
Breaking wave) show about 805 ms after the shortcut, while the tab URL exists at once and the page is
still `readyState=interactive` with an empty `#settings-main`. The scenario
`applies a wave layout from the settings page` clicked as soon as the tab existed, so it found no
Swell card; that is a scenario timing flaw, not a product defect. The shared helper
`tests/live/scenarios/settingsPage.ts` now waits for the rendered settings content before a scenario
acts; the two scenario names and `spec: '075'` are unchanged.

## Summary

The settings page of [075](../075-settings-page/spec.md) opens at
`chrome-extension://<id>/vivarcdi/settings/settings.html`, under Vivaldi's own extension origin. The
live harness of [046](../046-live-verification/spec.md) copies Vivaldi as it shipped and serves the
payload of the working tree from `http://127.0.0.1:<port>/`, so in the lab that path does not exist:
the tab shows an error page, its title is the URL and the page shows no card. The two `live:` scenarios
of 075 therefore fail on `main` ([issue #338](https://github.com/valsar6/VivArcDi/issues/338)).

This spec makes the lab copy hold the payload at the real extension origin, the way an install does.
After `lab.py prepare` has removed any previous payload and verified the copy, the harness deploys the
working tree's `dist/` into `resources_dir/vivarcdi/` with the installer's own `PayloadDeployer`. The
settings page then loads from real files under the real extension origin, with no CDP `Fetch`
interception. The `window.html` payload keeps loading from the local http server through the existing
injection, the copy stays as Vivaldi shipped it except for that one folder, and the installed Vivaldi,
its signature and the user's profile are never touched. It is the follow-up that 075's design names as
the condition for its two live scenarios (design, Risks, "The page file in the lab").

## User stories

- **US-1.** As Tore, I want the two settings scenarios of 075 to pass on a lab Vivaldi, so that the
  page is verified without my own install.
- **US-2.** As Tore, I want the lab copy to keep everything Vivaldi shipped except the deployed
  `vivarcdi/` folder, so that no scenario proves a patched browser and the installed browser is never
  changed.
- **US-3.** As an agent working on the settings page, I want its live scenarios to run in the lab, so
  that I see a broken page before the pull request.
- **US-4.** As Tore, I want a missing or malformed file in the lab to fail one scenario with a clear
  reason and never hang the run.
- **US-5.** As Tore, I want the signature check to run before anything is deployed, so that a copy
  that no longer matches what Vivaldi shipped fails fast with the signature reason.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| The user presses the settings shortcut | The window opens a tab at `<origin>/vivarcdi/settings/settings.html`, where `<origin>` is the origin of `window.html`, `chrome-extension://<id>` | `src/modules/settingspage/SettingsPage.ts` (`document.location.origin`); `src/modules/settingspage/SettingsOpener.ts` (`SETTINGS_PATH`, `open`) |
| The user opens the page on an installed Vivaldi | The installer copies `dist/` into the `vivarcdi/` folder next to `window.html`, so the page and its files exist under the extension origin | `installer/vivarcdi/payload.py` (`deploy`); `installer/vivarcdi/installation.py` (`payload_dir`) |
| The lab starts | The copy stays as Vivaldi shipped it; `dist/` is served on `127.0.0.1` and injected into `window.html` through CDP; no `vivarcdi/` folder exists under the extension origin | `scripts/live/PayloadServer.ts`; `scripts/live/PayloadInjector.ts`; `scripts/live/lab.py` |
| A live scenario opens the page | The tab shows an error page: its title is the URL and the page shows no card; `opens the VivArcDi Settings page` fails on the title, `applies a wave layout from the settings page` finds no Swell card | `tests/live/scenarios/opens-the-vivarcdi-settings-page.live.ts`; `tests/live/scenarios/applies-a-wave-layout-from-the-settings-page.live.ts`; [issue #338](https://github.com/valsar6/VivArcDi/issues/338) |
| The harness attaches to a target | It attaches to `window.html` only; the served payload reaches that window, not a tab of the extension origin | `scripts/live/cli.ts` (`attach`); `scripts/live/cdp/WindowTarget.ts`; `scripts/live/cdp/PageTabs.ts` |

### After

`lab.py prepare` keeps its steps: it copies the installed Vivaldi into the lab folder once, removes
any VivArcDi patch from `window.html` and any previous `vivarcdi/` folder, and then, on macOS, verifies
the copy's code signature on that cleaned tree. Only if the signature check passes does the harness
deploy the working tree's `dist/` into `<resources_dir>/vivarcdi/` with the installer's
`PayloadDeployer` and the payload version, so the lab copy holds exactly what an install would,
including the `build.json` the installer writes. If the check fails, nothing is deployed and the run
fails with the signature reason. After the deploy the copy is accepted as modified: no code signing
runs again, and the next run's `prepare` removes the folder before verifying once more. Measured on
the lab (Vivaldi 8.3.4191.52, macOS, 2026-12-04): adding a `vivarcdi/` folder under
`Resources/vivaldi` makes `codesign --verify --deep --strict` fail with "a sealed resource is missing
or invalid", and removing the folder makes the same command exit 0 again, so the fail-fast order
holds on the first and on every later run.

The lab page then loads from real files at the real extension origin. Opening
`chrome-extension://<id>/vivarcdi/settings/settings.html` reads the shell
`vivarcdi/settings/settings.html`, its script `settings/main.js` and the modules it imports, its
stylesheet `styles/settings-page.css`, `config.json` and the icon images it shows from the deployed
folder; the browser resolves them itself, with no CDP `Fetch` interception. No Vivaldi id or extension
origin is read or hard-coded: the payload opens the page with its own `document.location.origin`, and
the browser serves the path from the copy.

The payload of `window.html` keeps loading from `http://127.0.0.1:<port>/` through the injection of
046; the deployed copy is never injected into `window.html`, and `window.html` stays as Vivaldi
shipped it. The only difference between the lab copy and the shipped build is the `vivarcdi/` folder;
every other file stays as Vivaldi shipped it, and the installed Vivaldi, its signature and the user's
profile are never read for the deploy or written.

A path that is not in `dist/` is simply absent from the deployed folder: the browser shows its own
error page at once, the scenario names what it waited for, and the run does not hang. A malformed
request is handled by the browser like any other; the harness has no interception to release.

The two settings scenarios keep their exact names and `spec: '075'`, and they pass on a lab Vivaldi:
the shared helper waits for the rendered settings content before a scenario acts.
Every existing scenario keeps passing, and the full catalog still finishes within the five minutes of
046.

**No amendment to 075.** 075's spec already marks AC-1 and AC-9 as `live:`; its design says they stay
`manual` on Tore's install until the harness provides the file. After this spec both remain `live:` and
pass, so 075 is not changed. 075/AC-21 stays `manual`: it proves the page on Tore's install, another
behavior from the one this spec unblocks.

**Relation to 046.** The lab copy now differs from the shipped build by the deployed `vivarcdi/`
folder. That narrows 046/AC-4 ("identical to the shipped Vivaldi") and its test
`test_lab_copy_stays_as_vivaldi_shipped_it`; the exception is the deployed folder, removed again by
`prepare` before every signature check. 046 needs that exception; it is amended separately, and this
spec does not change 046's criteria.

## Requirements

### Functional

- **FR-1.** `lab.py prepare` SHALL keep its steps: copy the installed Vivaldi into the lab folder once,
  remove any VivArcDi patch from `window.html` and any previous `vivarcdi/` folder, and then, on
  macOS, verify the copy's code signature on that cleaned tree.
- **FR-2.** WHEN the signature check passes, THE harness SHALL deploy the working tree's `dist/` into
  `<resources_dir>/vivarcdi/` with the installer's `PayloadDeployer` and the payload version, so the
  folder and its `build.json` are the ones an install writes.
- **FR-3.** IF the signature check fails, THEN THE harness SHALL deploy nothing and fail the run with
  the signature reason.
- **FR-4.** THE deploy SHALL write only `<resources_dir>/vivarcdi/`; after it, `window.html` SHALL stay
  as Vivaldi shipped it and no other file of the lab copy SHALL change.
- **FR-5.** THE harness SHALL deploy only inside the lab root (`~/.cache/vivarcdi/lab/` by default)
  and SHALL never write the installed Vivaldi, its signature or the user's profile.
- **FR-6.** THE harness SHALL run no code signing after the deploy; the copy is accepted as modified by
  the deployed folder, and the next run's `prepare` removes that folder before verifying again.
- **FR-7.** The deploy SHALL place the settings page in the copy at
  `chrome-extension://<id>/vivarcdi/settings/settings.html`: the shell `settings/settings.html`, the
  compiled `settings/main.js` and the modules it imports, `styles/settings-page.css`, `config.json`
  and the icons; the browser serves them, and the harness SHALL use no CDP `Fetch` interception.
- **FR-8.** THE harness SHALL NOT read or hard-code the extension origin or a Vivaldi id: the payload
  opens the page with `document.location.origin`, and the browser resolves the path from the copy.
- **FR-9.** THE `window.html` payload SHALL keep loading from the http server on `127.0.0.1` through
  the CDP injection of 046; the deployed copy SHALL NOT be injected into `window.html`.
- **FR-10.** The two scenarios of 075 (`opens the VivArcDi Settings page`, `applies a wave layout from
  the settings page`) SHALL keep their names and `spec: '075'`; this spec adds no scenario. The shared
  helper `tests/live/scenarios/settingsPage.ts` MAY wait until the settings page has rendered its
  content before a scenario acts, and the scenario bodies MAY use that wait; neither scenario changes
  what it proves, and both scenarios pass on a lab Vivaldi.
- **FR-11.** Every other scenario of the catalog SHALL keep passing, unchanged; the full catalog still
  finishes within the five minutes of 046.
- **FR-12.** The harness documentation (`docs/architecture.md`, `CONTRIBUTING.md`) SHALL describe the
  deployed payload at the extension origin next to the served payload of 046.

### Non-functional

- **NFR-1.** `make check` stays offline and needs no Vivaldi: the deploy order, its target and its
  failure case are unit tested against a fake verifier and a temporary `dist/`.
- **NFR-2.** The deploy works on macOS and Debian, the two platforms Tore verifies on.
- **NFR-3.** No new runtime dependency in the payload, the installer or the harness; the harness uses
  the installer's `PayloadDeployer` and the CDP connection it already has.
- **NFR-4.** The full run stays within the five minutes of 046; the deploy adds no wait of its own.
- **NFR-5.** The deploy reads only `dist/` and writes only the lab copy; it never reads the installed
  Vivaldi and never writes the user's profile.
- **NFR-6.** Ships on a `docs/` branch with no version change ([006](../006-versioning-and-releases/spec.md)).

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `live` names the scenario that proves it on a lab Vivaldi,
`manual` is a step Tore performs on a real Vivaldi.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the lab copy has passed its signature check, THE harness SHALL deploy `dist/` into `<resources_dir>/vivarcdi/` with the installer's `PayloadDeployer` and the `build.json` of an install | auto: `deploys the built payload under the vivarcdi folder of the lab copy` |
| AC-2 | IF the signature check fails, THEN THE harness SHALL deploy nothing and fail the run with the signature reason | auto: `deploys nothing when the copy fails its signature` |
| AC-3 | THE harness SHALL deploy only after `prepare` removed the previous payload and verified the copy | auto: `deploys only after removing the previous payload and verifying the copy` |
| AC-4 | THE harness SHALL run no code signing after the deploy | auto: `signs nothing again after the deploy` |
| AC-5 | WHEN the deploy runs, THE harness SHALL change no other file of the lab copy: `window.html` stays as shipped and only `vivarcdi/` is added | auto: `changes no other file of the lab copy` |
| AC-6 | THE harness SHALL deploy only inside the lab copy and never the installed Vivaldi | auto: `deploys only inside the lab copy` |
| AC-7 | WHEN the deploy runs, THE deployed folder SHALL contain the page shell `settings/settings.html`, the compiled `settings/main.js` and the modules it imports, `styles/settings-page.css`, `config.json` and the icons | auto: `the settings page loads from the deployed files` |
| AC-8 | THE harness SHALL use no CDP `Fetch` interception and SHALL read no Vivaldi id or extension origin | auto: `serves the page without intercepting or reading the origin` |
| AC-9 | THE `window.html` payload SHALL keep loading from the http server on `127.0.0.1` and SHALL NOT be read from the deployed copy | auto: `keeps the window payload on the http server` |
| AC-10 | THE two settings scenarios of 075 SHALL keep their names and `spec: '075'` | auto: `the settings scenarios keep the name and spec of 075` |
| AC-11 | WHEN Tore runs `npm run live` with the full catalog on macOS and on Debian, every scenario, the two settings ones included, SHALL pass within five minutes and his own Vivaldi windows, tabs and profile SHALL stay unchanged | manual |

The end-to-end proof of the page stays [075/AC-1](../075-settings-page/spec.md) and
[075/AC-9](../075-settings-page/spec.md), with their scenario names and `spec: '075'`, unchanged.
This spec declares no `live:` criterion of its own on purpose: `tests/live/LiveChecks.test.ts`
attributes each scenario to the spec of its criterion, so a second `live:` row with the same name
would move the two scenarios to 083 and fail. AC-11 is the full run of the catalog, so it covers
"every existing scenario keeps passing" and the two settings scenarios on both platforms in one step.
The browser load itself is proven by the two 075 scenarios under AC-11, so no criterion is left
without a proof.

## Out of scope

- Changing `SettingsOpener`, `SETTINGS_PATH` or the payload to open, or serve, the page from
  `127.0.0.1`: the page must keep Vivaldi's extension origin, where `chrome.storage`, `chrome.runtime`
  and `vivaldi.prefs` live, in an install and in the lab.
- CDP `Fetch` interception of the extension origin, or of any other request: measured impossible for
  the navigation document of the page and removed from this spec.
- Any other path under the extension origin (Vivaldi's own resources, `window.html`, the injected
  loader): only `vivarcdi/` is deployed.
- Re-signing the lab copy, changing its signature settings, or patching Vivaldi beyond the deployed
  payload folder.
- Changing the installed Vivaldi, the user's profile, the installer, or the payload `dist/`.
- Any change to the criteria of 075; no amendment is needed (see After). The scenario files of its two
  `live:` checks may gain the shared readiness wait, as FR-10 allows.
- A `live:` check of 075/AC-21 (`vivaldi.prefs` on Tore's install): it stays `manual`.
- Network access from the settings page: it loads no file outside `vivarcdi/`.
- The other failures that the lab may show for reasons different from this one.
- Running the live harness in CI ([046](../046-live-verification/spec.md) keeps it out), and the
  later roadmap steps.

## Open questions

- [x] **Q-1. Does CDP `Fetch` intercept requests to `chrome-extension://`?** Answered (Tore,
  2026-12-04): **not the navigation document**. A spike on Vivaldi 8.3.4191.52 stable on macOS
  recorded zero `Fetch.requestPaused` for the navigation of
  `chrome-extension://<id>/vivarcdi/settings/settings.html`, and `Page.navigate` returned
  `net::ERR_FILE_NOT_FOUND`; extension subresources and http are intercepted, the page's navigation
  is not. A `Fetch` route therefore cannot serve the page. Chosen alternative, approved by Tore the
  same day: the lab deploys `dist/` into the copy's `vivarcdi/` folder as the installer does, after
  the signature check and with no re-signing.
- [x] **Q-2. Where the interception attaches.** Moot: there is no interception. The browser loads the
  page from the deployed files, so nothing is attached to the settings tab or to a browser-level
  target.
- [x] **Q-3. Which requests to watch.** Moot: there is no interception. The browser requests
  `<origin>/vivarcdi/...` natively and finds the files in the deployed folder. The extension origin
  is not read either: the payload opens the page with `document.location.origin` and the browser
  resolves the path.
- [x] **Q-4. Does the page get its APIs once its files are served?** Answered with the evidence of 075,
  to be measured on the lab: a page under Vivaldi's extension origin has `chrome.storage` and
  `chrome.runtime` (high confidence) and `vivaldi.prefs` (medium confidence), as Vivaldi's own shipped
  pages do. With the deploy the page is a real file of the extension resources, so the lab measures
  the three APIs when the two scenarios run; if one is missing, the scenarios fail for a reason this
  spec cannot fix and the issue returns to analysis.
- [x] **Q-5. What a missing file should look like in the report.** Answered (Tore, 2026-12-04): no new
  report field. With no interception a missing file is the browser's own error page, the scenario
  names what it waited for, and the screenshot and the `window.html` dump of 046 stay as they are. A
  `dist/` that lacks the settings shell fails the build before the run, not the scenario.

## References

- [Issue #338: live scenarios for the VivArcDi Settings page fail on main](https://github.com/valsar6/VivArcDi/issues/338)
- [046 Live verification](../046-live-verification/spec.md): the harness this spec extends
  (`scripts/live/`, unit tests in `tests/live/`).
- [075 VivArcDi Settings](../075-settings-page/spec.md), and its design, Risks, "The page file in the
  lab": the follow-up this spec implements.
- Spike of 2026-12-04 (Vivaldi 8.3.4191.52 stable, macOS): `Fetch` does not intercept the navigation
  document of an extension page; extension subresources and http are intercepted.
- Code: `scripts/live/lab.py`, `scripts/live/LabVivaldi.ts`, `scripts/live/LiveRun.ts`,
  `scripts/live/cli.ts`, `scripts/live/PayloadServer.ts`, `scripts/live/PayloadInjector.ts`,
  `installer/vivarcdi/payload.py` (`PayloadDeployer`), `installer/vivarcdi/installation.py`,
  `src/modules/settingspage/SettingsPage.ts`, `src/modules/settingspage/SettingsOpener.ts`,
  `src/settings/settings.html`.
- [006 Versioning and releases](../006-versioning-and-releases/spec.md): a `docs/` branch, no
  version change.
