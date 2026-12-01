# 083 The lab serves the extension origin

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | 2026-12-01 |
| Related | [046 Live verification](../046-live-verification/spec.md) (the harness this spec extends); [075 VivArcDi Settings](../075-settings-page/spec.md) (the page whose two live scenarios it unblocks); [issue #338](https://github.com/valsar6/VivArcDi/issues/338) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The settings page of [075](../075-settings-page/spec.md) opens at
`chrome-extension://<id>/vivarcdi/settings/settings.html`, under Vivaldi's own extension origin. The
live harness of [046](../046-live-verification/spec.md) copies Vivaldi exactly as it shipped and
serves the payload of the working tree from `http://127.0.0.1:<port>/`, so in the lab that path
does not exist: the tab shows an error page, its title is the URL and the page shows no card. The
two `live:` scenarios of 075 therefore fail on `main`
([issue #338](https://github.com/valsar6/VivArcDi/issues/338)).

This spec makes the lab answer the requests under the running Vivaldi's extension origin that start
with `vivarcdi/` from the built `dist/`, through CDP `Fetch` interception, without changing the
Vivaldi copy and without changing the http server the injected payload uses. It is the follow-up
that 075's design names as the condition for its two live scenarios (design, Risks, "The page file in
the lab").

## User stories

- **US-1.** As Tore, I want the two settings scenarios of 075 to pass on a lab Vivaldi, so that the
  page is verified without my own install.
- **US-2.** As Tore, I want the lab copy to stay exactly as Vivaldi shipped it, so that macOS keeps
  accepting it and no scenario proves a patched browser.
- **US-3.** As an agent working on the settings page, I want its live scenarios to run in the lab, so
  that I see a broken page before the pull request.
- **US-4.** As Tore, I want a missing or malformed file in the lab to fail one scenario with a clear
  reason and never hang the run.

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

While a run is active, the harness answers every request to `<origin>/vivarcdi/<path>` from
`dist/<path>`, for the navigation of the settings page and every file it loads at runtime:
`settings/main.js` and the modules it imports, `styles/settings-page.css`, `config.json` and
`settings/icons/*.svg`. The answer is a `200` with the file's bytes and a `Content-Type` taken from
its extension. The requests are fulfilled inside the browser through CDP `Fetch`; nothing is added
to, or read from, the Vivaldi copy, so the macOS code signature is untouched. The payload of
`window.html` keeps loading from `http://127.0.0.1:<port>/`, and every request outside
`<origin>/vivarcdi/` is continued unchanged.

A path that is not in `dist/`, or that resolves outside it, answers `404` at once. A malformed
request is answered or released at once. Neither leaves a request pending and neither stops the run.

If the interception cannot be enabled on the running Vivaldi, the harness logs one line and reports
the checks that need the settings page as failed with that reason; every other check still runs. The
interception lives for the run and ends with its CDP connection.

The two settings scenarios keep their exact names and `spec: '075'`, and they pass on a lab Vivaldi.
Every existing scenario keeps passing, and the full catalog still finishes within the five minutes of
046.

**No amendment to 075.** 075's spec already marks AC-1 and AC-9 as `live:`; its design says they
stay `manual` on Tore's install until 046 serves the file. After this spec both remain `live:` and
pass, so 075 is not changed. 075/AC-21 stays `manual`: it proves the page on Tore's install, another
behavior from the one this spec unblocks.

## Requirements

### Functional

- **FR-1.** At the start of a run the harness reads the extension origin from the running Vivaldi
  (`window.html`) and enables CDP `Fetch` interception for the requests of the settings page; no
  Vivaldi id is hard-coded, so any build and channel works.
- **FR-2.** The harness maps `<origin>/vivarcdi/<path>` to `dist/<path>` and answers `200` with the
  bytes of that file and the `Content-Type` of its extension: `.html` `text/html`, `.js`
  `text/javascript`, `.css` `text/css`, `.json` `application/json`, `.svg` `image/svg+xml`, `.png`
  `image/png`, anything else `application/octet-stream` (the table of `PayloadServer`).
- **FR-3.** The interception covers the navigation request of the settings page and every request
  the page makes at runtime under `vivarcdi/`, so the page loads at least the shell
  `vivarcdi/settings/settings.html`, its scripts (the compiled `settings/main.js` and the modules it
  imports), its stylesheet `styles/settings-page.css`, `config.json` and the icon images it shows.
- **FR-4.** IF a requested path is not in `dist/`, or resolves outside it, THEN THE harness SHALL
  answer `404` promptly and SHALL NOT leave the request pending.
- **FR-5.** IF a paused request is malformed (undecodable percent-encoding, a URL that is not on the
  extension origin, an unusable method), THEN THE harness SHALL answer or release it, log at most
  one line, and let the run go on; one such request never fails a check other than the one that made
  it.
- **FR-6.** THE harness SHALL continue every request outside `<origin>/vivarcdi/` unchanged, and in
  particular SHALL NOT serve or intercept the `window.html` payload that comes from the http server
  on `127.0.0.1`.
- **FR-7.** THE harness SHALL add and change no file of the lab copy; the interception is the only
  source of the page.
- **FR-8.** IF `Fetch` interception cannot be enabled, or no request of the page is ever paused, THEN
  THE harness SHALL log one line naming the reason, report every check that needs the settings page
  as failed with that reason, and run the other checks.
- **FR-9.** The two scenarios of 075 (`opens the VivArcDi Settings page`, `applies a wave layout
  from the settings page`) SHALL keep their names and `spec: '075'`; this spec adds no scenario,
  changes neither scenario file, and both scenarios pass on a lab Vivaldi.
- **FR-10.** Every other scenario of the catalog SHALL keep passing, unchanged; the interception
  changes neither the boot check nor the selector check.
- **FR-11.** THE interception SHALL be enabled for the run only and SHALL end with the run's CDP
  connection.
- **FR-12.** The harness documentation (`docs/architecture.md`, `CONTRIBUTING.md`) SHALL describe the
  extension-origin interception next to the served payload of 046.

### Non-functional

- **NFR-1.** `make check` stays offline and needs no Vivaldi: the URL mapping, the answers and the
  failure case are unit tested against a fake CDP connection and a temporary `dist/`.
- **NFR-2.** The interception works on macOS and Debian, the two platforms Tore verifies on.
- **NFR-3.** No new runtime dependency in the payload, the installer or the harness; the harness uses
  the CDP connection it already has.
- **NFR-4.** The full run stays within the five minutes of 046; the interception adds no wait of its
  own.
- **NFR-5.** The interception makes no network request and reads only `dist/`; the lab copy is
  never written.
- **NFR-6.** Ships on a `docs/` branch with no version change ([006](../006-versioning-and-releases/spec.md)).

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `live` names the scenario that proves it on a lab Vivaldi,
`manual` is a step Tore performs on a real Vivaldi.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the lab page requests `<extension origin>/vivarcdi/<path>`, THE harness SHALL answer `200` with the bytes of `dist/<path>` and the `Content-Type` of its extension | auto: `serves a file under the extension origin from dist` |
| AC-2 | THE harness SHALL take the extension origin from the running Vivaldi and SHALL hard-code no Vivaldi id | auto: `serves the extension origin of the running Vivaldi` |
| AC-3 | IF a requested path is missing from `dist/` or resolves outside it, THEN THE harness SHALL answer `404` at once and SHALL NOT leave the request pending | auto: `answers 404 for a missing file at once` |
| AC-4 | IF a paused request is malformed, THEN THE harness SHALL answer or release it and the run SHALL go on | auto: `a malformed request does not stop the run` |
| AC-5 | WHEN a request is outside the extension origin's `vivarcdi/` folder, THE harness SHALL continue it unchanged | auto: `leaves every other request alone` |
| AC-6 | THE payload of `window.html` SHALL keep loading from the http server on `127.0.0.1` and SHALL NOT be served by the interception | auto: `keeps the window payload on the http server` |
| AC-7 | WHEN the interception runs, THE harness SHALL add and change no file of the lab copy | auto: `leaves the lab copy untouched` |
| AC-8 | IF the interception cannot be enabled, THEN THE harness SHALL log one line, report the checks that need the page as failed with that reason and run the others | auto: `reports a settings page the lab cannot serve` |
| AC-9 | WHEN the user uses the entry point, THE window SHALL open the page "VivArcDi Settings" | live: `opens the VivArcDi Settings page` |
| AC-10 | WHEN the user chooses a card of the Tab bar section, THE window SHALL store the choice and set `data-vivarcdi-wave` on the window's body to the chosen id (the card Swell, `swell`, in the lab) without a restart | live: `applies a wave layout from the settings page` |
| AC-11 | THE two settings scenarios SHALL keep the names and `spec: '075'` of the criteria they prove | auto: `the settings scenarios keep the name and spec of 075` |
| AC-12 | WHEN Tore runs `npm run live` with the full catalog on macOS and on Debian, every scenario, the two settings ones included, SHALL pass and his own Vivaldi windows, tabs and profile SHALL stay unchanged | manual |

AC-9 and AC-10 are [075/AC-1](../075-settings-page/spec.md) and [075/AC-9](../075-settings-page/spec.md):
same scenario names, same `spec: '075'`, the files of 075 unchanged. AC-12 is the full run of the
catalog, so it covers "every existing scenario keeps passing" and the two settings scenarios on both
platforms in one step.

## Out of scope

- Changing `SettingsOpener`, `SETTINGS_PATH` or the payload to open, or serve, the page from
  `127.0.0.1`: the page must keep Vivaldi's extension origin, where `chrome.storage`, `chrome.runtime`
  and `vivaldi.prefs` live, in an install and in the lab.
- Any other path under the extension origin (Vivaldi's own resources, `window.html`, the injected
  loader): only `vivarcdi/` is served.
- Changing the lab copy, its code signature, the installer, or the payload `dist/`.
- Any change to the files or criteria of 075; no amendment is needed (see After).
- A `live:` check of 075/AC-21 (`vivaldi.prefs` on Tore's install): it stays `manual`.
- Network access from the settings page: it loads no file outside `vivarcdi/`.
- The other failures that the lab may show for reasons different from this one.
- Running the live harness in CI ([046](../046-live-verification/spec.md) keeps it out), and the
  later roadmap steps.

## Open questions

- [ ] **Q-1. Does CDP `Fetch` intercept requests to `chrome-extension://`?** Unverified on macOS and
  on Debian. Everything else in this spec assumes it does. *Recommendation:* the first task of the
  design is a spike, run with Tore's agreement as [046](../046-live-verification/spec.md) asks: the
  smallest interceptor, then
  `npm run live -- --only 'opens the VivArcDi Settings page' --only 'applies a wave layout from the settings page'`
  on macOS and on Debian, recording which events arrive (`Fetch.requestPaused`,
  `Target.attachedToTarget`). The design is not approved until the spike passes; if the scheme is
  not intercepted, this spec returns to Tore with the alternatives evaluated, since a route that
  changes the payload is not in scope here.
- [ ] **Q-2. Where the interception attaches.** Options: (a) connect to the settings tab target from
  `/json/list` once it appears and reload it once `Fetch.enable` is on, which costs one reload of the
  page; (b) `Target.setAutoAttach` with `waitForDebuggerOnStart` from the `window.html` target, which
  catches the navigation before its first request if tab webviews are child targets; (c) a
  browser-level connection from `/json/version` with `Target.setAutoAttach` and `flatten`, then
  `Fetch.enable` on the settings target's session. *Recommendation:* (c) if the spike shows the
  browser endpoint allows it, else (a); the spike records which one Vivaldi answers, and the design
  keeps the choice behind one class.
- [ ] **Q-3. Which requests to watch.** *Recommendation:* the URL pattern `<origin>/vivarcdi/*`,
  read from the running `window.html`, on the target that serves the page; the navigation and the
  many module and asset loads are all answered by the same mapping, and the pattern keeps
  everything else out of the interception.
- [ ] **Q-4. Does the page get its APIs once its files are served?** The diagnosis of issue #338 is
  that the file is missing; whether the served page also has `chrome.storage`, `chrome.runtime` and
  `vivaldi.prefs` is 075's own risk (AC-21). *Recommendation:* the spike records the three APIs
  from the served page; if one is missing, the two scenarios fail for a reason this spec cannot fix
  and the issue returns to analysis before the design is approved.
- [ ] **Q-5. What a missing file should look like in the report.** *Recommendation:* no new report
  field: a `404` fails the page that asked for it, the scenario names what it waited for, and the
  screenshot and the `window.html` dump of 046 stay as they are. A `warn` line names the path.

## References

- [Issue #338: live scenarios for the VivArcDi Settings page fail on main](https://github.com/valsar6/VivArcDi/issues/338)
- [046 Live verification](../046-live-verification/spec.md): the harness this spec extends
  (`scripts/live/`, unit tests in `tests/live/`).
- [075 VivArcDi Settings](../075-settings-page/spec.md), and its design, Risks, "The page file in the
  lab": the follow-up this spec implements.
- [Chrome DevTools Protocol: Fetch domain](https://chromedevtools.github.io/devtools-protocol/tot/Fetch/)
  (`Fetch.enable`, `Fetch.requestPaused`, `Fetch.fulfillRequest`, `Fetch.continueRequest`) and
  [Target domain](https://chromedevtools.github.io/devtools-protocol/tot/Target/)
  (`setAutoAttach`, `attachedToTarget`).
- Code: `scripts/live/PayloadServer.ts`, `scripts/live/PayloadInjector.ts`, `scripts/live/cli.ts`,
  `scripts/live/cdp/PageTabs.ts`, `scripts/live/cdp/WindowTarget.ts`,
  `src/modules/settingspage/SettingsPage.ts`, `src/modules/settingspage/SettingsOpener.ts`,
  `src/settings/settings.html`, `src/settings/PageStarter.ts`, `installer/vivarcdi/payload.py`.
- [006 Versioning and releases](../006-versioning-and-releases/spec.md): a `docs/` branch, no
  version change.
