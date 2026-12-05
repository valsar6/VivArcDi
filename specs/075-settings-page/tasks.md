# 075 VivArcDi Settings: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |
| Amended | 2026-11-29, confirmed by Tore; T20b added 2026-11-29: T20 to T22 added after T19 |
| Amendment Q-13 | T24 to T29, approved by Tore, 2026-12-05 with its [design](design.md#amendment-q-13-the-shortcut-in-web-pages) |

Branch `features/settings-page`, with a minor version change (NFR-6). Strictly test first: in every
task the named tests or scenarios are written and seen red before the code that makes them pass.
Each task ends green on `make check` and every existing test keeps its name. The test and scenario
names below are identical to the criteria.

Order and parallel work: T1 runs alone and first. T2 follows T1. T3 and T4 are independent of each
other and can run in parallel from the commit that has T2, each in its own `vivarcdi-implementer`
worktree from the same base commit. T5 needs T2, T3 and T4 and runs alone. T6 is Tore's. T7, T8 and
T9 are independent and can run in parallel after T5. T8 is blocked by spec 074 (its wave service and
preview data). T11 to T14 (the workspace icon option, added later) follow the same rules: T11 first and alone, T12 and T13 in parallel, T14 after both; T13 does not wait for 074. T15 to T19 (added after the spike of 2026-11-28 and Q-9) follow below: T15 and T16 are harness fixes, independent of everything else and of each other (parallel, own worktree, same base commit); T17 and T18 are independent (parallel); T19 needs T17 and T18 and runs alone because it touches `index.ts` and `config.json`. T20 to T22 (the amendment of 2026-11-29) follow T19: T20 first and alone, then T20b alone (the commands refactor, [design](design.md#amendment-commands)), then T21 and T22 in parallel (own worktree, same base commit; both need T20b, so they start from the commit that has it); T23 is the lead's. T10 is owned by the lead and closes the work after T14, T19 and T23.

- [x] **T1. Live scenarios first.** Write `tests/live/scenarios/opens-the-vivarcdi-settings-page.live.ts`
  (name `opens the VivArcDi Settings page`, AC-1) and
  `tests/live/scenarios/applies-a-wave-layout-from-the-settings-page.live.ts` (name
  `applies a wave layout from the settings page`, AC-9), both `spec: '075'`, so that
  `every live check has a scenario` in `tests/live/LiveChecks.test.ts` stops failing. They are real
  code: AC-1 triggers the shortcut, waits for a tab at `/vivarcdi/settings/settings.html`, and fails with a
  clear message when the page does not load; AC-9 clicks the card in that page and reads
  `data-vivarcdi-wave` on the window's `body` (074 design) and compares it with the chosen id. In the lab they
  fail for now, because 046 cannot serve the file; that is the expected red. They pass once the
  follow-up spec for 046 (serve `vivarcdi/*.html` through CDP `Fetch`) exists; until then the proof
  is AC-21 by hand. Done when `LiveChecks.test.ts` is green; the scenarios are not run in CI.
- [x] **T2. Build and install the page file (AC-19).** Red first: `builds and installs the settings page file` in
  `tests/release/BuildAssets.test.ts` (a `src/settings/settings.html` fixture ends in `dist/settings/`)
  and the same name in `tests/installer/test_payload.py` (the deployer copies a `dist/settings/` file
  into `vivarcdi/`). Then `scripts/build.mjs`: `AssetCopier` keeps `.html` as well as `.json`;
  `src/settings/settings.html` (the shell). Done when both tests are green and `make check` builds.
- [x] **T3. Shell and registry (AC-2 to AC-4).** Red first in `tests/settings/SettingsApp.test.ts`:
  `lists the registered sections in order`, `shows a section registered by a module`,
  `keeps the other sections when one fails`. Then `src/settings/SettingsSection.ts`,
  `SettingsRegistry.ts`, `SettingsApp.ts`, `SettingsServices.ts`. Parallel with T4.
- [x] **T4. Choices and storage (AC-14, AC-15, AC-17).** Red first in
  `tests/settings/SettingsChoices.test.ts`: `reads a saved choice back and falls back on a bad one`,
  `writes nothing in a private window`, `shows the save notice and keeps the old choice`. Then
  `src/settings/SettingsChoices.ts` over a `StoredFormat` for `vivarcdi.settings`. Parallel with T3.
- [x] **T5. Widgets, main and the opener (AC-5, AC-6, AC-16).** Red first: `marks only the chosen card`
  and `draws a checkbox with its explanation` in `tests/settings/widgets.test.ts`;
  `starts normally when the settings page is missing` in `tests/modules/settingspage/SettingsPage.test.ts`.
  Then `src/settings/widgets/CardGroup.ts`, `CheckboxRow.ts`, `src/settings/main.ts` (with the
  `chrome.storage` and `vivaldi.prefs` test and its message), and
  `src/modules/settingspage/` (`SettingsPage`, `SettingsOpener`), registered in
  `src/modules/index.ts` and enabled in `src/config.json` with the `shortcut` option and its schema;
  `Notices.show` gains the optional `onClick`. Runs alone: it touches the registry and the config.
- [x] **T6. Stylesheet and Tore looks (AC-7).** Red first: `takes its colors from Vivaldi's variables`
  in `tests/styles/settings-page.test.ts`. Then `src/styles/settings-page.scss` as in the design.
  **Tore looks:** the lead builds, Tore opens the page by eye in this prototype phase, in light and
  dark, and names what to change; the task ends only when Tore says the CSS is right. No other task
  waits for this one except T10's manual look.
- [x] **T7. Features, Themes and Troubleshooting (AC-10 to AC-13).** Red first: `marks the current theme
  among the five` in `tests/settings/ThemesSection.test.ts`; `writes only the enabled option of a
  module` and `lists every module with a switch` in `tests/settings/FeaturesSection.test.ts`;
  `copies the boot diagnostic` in `tests/settings/TroubleshootingSection.test.ts`. Then the three
  sections, `SettingsOverrides.ts` wired into `VivArcDi.start`, and the `vivarcdi.diagnostic` write
  in the boot (not in private windows). Parallel with T8 and T9.
- [x] **T8. Waves section (AC-8, AC-20). Blocked by spec 074.** Red first in
  `tests/settings/WavesSection.test.ts`: `shows the four wave layouts as cards in order` and
  `draws the previews with the measured structure` (a fake `WavesClient` gives `preview: { before, after }`; the test checks that the `before` rows are drawn above the page-area block and the `after` rows below it), Then
  `sections/WavesSection.ts`, `PreviewDrawing.ts`, `WavesClient.ts` and, in the window,
  `WavesBridge.ts` over `globalThis[Symbol.for('vivarcdi.waves')]` (tests of the bridge with a fake
  service in `tests/modules/settingspage/WavesBridge.test.ts`, named after the behavior they prove);
  after 074's service and its `Wave.preview` exist, `main.ts` registers the section. Done when AC-9's
  scenario can run against the real service. It also needs 074 to add `preview` to `Wave`.
- [x] **T9. Docs.** `docs/architecture.md` gains the page, the registry and the storage key; the
  manual in `docs/manual/` a section on the settings page and its shortcut. Parallel with T7 and T8.
- [x] **T10. Manual checklist and version (lead).** Italian checklist under
  `~/Desktop/sonde-vivarci/075-settings-page/`, built from the `manual` criteria: AC-18 (apri la
  pagina in tema chiaro e scuro su macOS e Debian e confrontala con le impostazioni di Vivaldi) and
  Q-7 (apri Impostazioni di Vivaldi > Tastiera, cerca `Cmd/Ctrl+Alt+,`, conferma che non è usata; se lo è, scegli un'altra combinazione e aggiorna il valore predefinito di `shortcut`) e AC-21 (usa la scorciatoia, la pagina si apre in una scheda, ha `vivaldi.prefs`, cambia una scelta e
  la rilegge dopo il riavvio). Then read the versions on `main` right before, bump the minor version
  in `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`, and run
  `npm run release -- check --base origin/main --branch features/settings-page` and `make check`.
  When Tore reports AC-18 and AC-21 green, and the 046 follow-up has made AC-1 and AC-9 pass, the
  spec becomes `Implemented`.
- [x] **T11. Live scenario for the workspace icon, first (AC-28).** Write
  `tests/live/scenarios/the-workspace-button-shows-only-its-icon.live.ts` (name
  `the workspace button shows only its icon`, `spec: '075'`, name unchanged), real code as described in the
  design; the selectors `workspaceButton`, `workspaceButtonName`, `workspaceButtonIcon` are in
  `src/selectors/8.1.json`. Amended by Q-9: the scenario runs on the fixture's left tab bar, first reads
  `vivaldi.tabs.bar.position` and fails with a clear message when it is not `left` or `right`, then
  asserts name shown with `true`, hidden with `false` (our CSS) with the icon shown, and shown again with
  `true`; it does not set the position. Red first: it fails on the lab until T19 (the name never hides
  there today, spike point A), which is the expected red; `every live check has a scenario` stays
  green. Done when `LiveChecks.test.ts` is green and, after T19, the scenario passes on the lab
  (`npm run live`, ask Tore first); it needs no page file and no 074. Runs alone, before T12 to T14.
- [x] **T12. Window preferences bridge (AC-24, AC-26).** Red first in
  `tests/modules/settingspage/WindowPrefsBridge.test.ts`: `allows only listed window preferences`,
  `writes no window preference in a private window`, with a fake `BrowserPrefs`. Then
  `WindowPrefsBridge.ts` and `WINDOW_PREF_KEYS`, and one shared listener for it and `WavesBridge`.
  Needs T5 (the opener module) and 074 T4 (`BrowserPrefs.set`). Parallel with T13.
- [x] **T13. The checkbox (AC-22, AC-23, AC-25, AC-27).** Red first in
  `tests/settings/WorkspaceIconOption.test.ts`: `shows the workspace icon option from the current preference`,
  `writes show_name from the workspace icon checkbox`,
  `leaves the waves alone when the workspace icon changes`,
  `disables the workspace icon option when preferences cannot be set`, with a fake
  `WindowPrefsClient`. Then `WindowPrefsClient.ts` and `sections/WorkspaceIconOption.ts`. Needs
  T3 and T5 (widgets); independent of T8, so it does not wait for 074's waves. Parallel with T12.
- [x] **T14. Wire the option into the Tab bar section.** `main.ts` draws `WorkspaceIconOption` in the Tab
  bar section above the wave cards (or alone when 074's service is absent). No new test name:
  covered by T13; checked by eye in T6 (Tore looks) and by AC-21 in T10. Docs: `docs/architecture.md`
  and the manual get one line for the option and the allow-list (T9 owner). The bridge between page and
  window is `chrome.runtime` only (messages and one port), never `postMessage`.
- [x] **T15. Harness: the key code of punctuation (AC-1, AC-9).** `Driver.press(',')` sends the code
  `Key,`, which no keyboard has, so the shortcut `Mod+Alt+,` never fires in the lab. Red first: a test of
  `Driver.press` (in `tests/live/`, with the fake CDP the other driver tests use; name it after the
  behavior, for example `press sends the code Comma for a comma`) that expects `code: 'Comma'`. Then a
  small table in `scripts/live/Driver.ts` from the characters `, . ; / [ ]` and similar to their `code`
  (`Comma`, `Period`, ...), used before the `Key${...}` rule. If this is judged too large a change,
  the fallback is that `pressSettingsShortcut` in `tests/live/scenarios/settingsPage.ts` dispatches
  `Comma` itself with `Input.dispatchKeyEvent`; record which was chosen in the commit. Parallel with T16.
- [x] **T16. Harness: a click in the settings tab (AC-9).** AC-9 clicks a card in the page through
  `webview.executeScript`, which may be refused (spike: it worked only for some tab forms). First try it
  on the lab with a Vivaldi page tab; if it is refused, the fallback is a CDP target for that tab:
  `Target.getTargets`, attach to the page whose URL ends in `/vivarcdi/settings/settings.html`, and
  `Runtime.evaluate` and `Input.dispatchMouseEvent` there, as a method of `Driver` (`evaluateInTab(url, expression)`).
  Red first: a test of that method with the fake CDP. The page file itself still cannot be served in the
  lab (046 follow-up), so the result is checked on a stand-in page of the same origin. Parallel with T15.
- [x] **T17. The marker module (AC-29, AC-30).** Red first in `tests/modules/workspacelabel/WorkspaceLabel.test.ts`:
  `marks the body while the workspace name is off`, `follows show_name when it changes`, with a fake
  `BrowserPrefs` that holds a value and fires `onChanged`. Then
  `src/modules/workspacelabel/WorkspaceLabel.ts` as in the design (marker
  `data-vivarcdi-workspace-name="hidden"` on `body`, one `FrameTask`, removed on `stop`, one `warn` and
  nothing else when `prefs` is unavailable). Parallel with T18.
- [x] **T18. The stylesheet (AC-31).** Red first in `tests/styles/workspace-label.test.ts`:
  `hides the workspace label only under its marker` (every selector of the compiled CSS starts with
  `body[data-vivarcdi-workspace-name="hidden"]`, targets the label of `button[data-name="WorkspaceButton"]`
  and never the icon). Then `src/styles/workspace-label.scss` and the token in `_tokens.scss`. Parallel
  with T17.
- [x] **T19. Register and prove (AC-28).** After T17 and T18, alone: register `WorkspaceLabel` in
  `src/modules/index.ts`, enable `workspace-label` in `src/config.json` and add
  `styles/workspace-label.css` to its `styles`. Then run the scenario of T11 on the lab (ask Tore first):
  it must pass with the tab bar on the left. Check by eye with Tore that, with Breaking wave on, nothing
  changes with the option `true` or `false` beyond what 076 already does. Docs line for
  `docs/architecture.md` and the manual: the `workspace-label` module and why it exists (T9 owner).
- [x] **T20. SwitchRow widget and CSS (AC-32, AC-33, AC-38; amends AC-6, AC-7, AC-22 to AC-27).**
  Amendment of 2026-11-29; runs alone, after T5 and T13 and before T21. Red first in
  `tests/settings/widgets.test.ts`: `draws an on/off choice as a switch`, `a disabled switch keeps its
  state and shows its reason`; in `tests/styles/settings-page.test.ts`: `styles the switch and the group
  card from Vivaldi's variables`. Then `widgets/SwitchRow.ts` (replacing `CheckboxRow.ts`, which is
  deleted), `WorkspaceIconOption` and `FeaturesSection` moved to it, and the switch rules in
  `settings-page.scss`. The existing tests `draws a checkbox with its explanation`,
  `shows the workspace icon option from the current preference` and the others of T13 keep their names
  and are changed only to read `aria-checked`; `takes its colors from Vivaldi's variables` is extended
  to the switch. Done when `make check` is green.
- [x] **T20b. Commands and the runner (structure only, no new criterion).** Added 2026-11-29; after
  T20 and before T21, alone (it touches the five sections that T21 and T22 also touch). Design: section
  [Amendment: commands](design.md#amendment-commands). Red first, in `tests/settings/commands/*.test.ts`,
  named after behavior and with no DOM for the commands themselves (fakes for the services, a fake
  `CommandView` for the runner): `CommandRunner.test.ts` with `runs a command only when it is available`,
  `puts the switch back when the command fails`, `shows the outcome message once`,
  `calls undo only after a failure`, `turns a rejected execute into a failed outcome`;
  `ToggleModuleCommand.test.ts`, `WriteWindowPrefCommand.test.ts`, `ChooseWaveCommand.test.ts`,
  `ApplyThemeCommand.test.ts` and `CopyTextCommand.test.ts` with one test per outcome of each command
  (`done`, `failed`, `refused` or `private`). Then `src/settings/commands/` (`SettingsCommand.ts`,
  `CommandOutcome.ts`, `CommandRunner.ts` and the five commands), and the five sections moved to them:
  `FeaturesSection.#save`, `WorkspaceIconOption.#write`, `WavesSection.#choose` and `#apply`,
  `ThemesSection.#choose`, `TroubleshootingSection.#copy` lose their own save, revert and message code
  and call `runner.run`. `SwitchRow` and `CardGroup` are not changed. No change of visible behavior:
  every existing 075 test keeps its name, and its body changes only where it reads an old handler
  (none is expected, the tests act on the DOM). It adds no acceptance criterion. Done when
  `make check` is green and every existing 075 test passes with its name unchanged.
- [x] **T21. Grouped cards and feature icons (AC-34, AC-35).** After T20b, alone. Red first:
  `draws the rows of a group in one card with separators` in `tests/settings/widgets.test.ts` and
  `colors the feature icon by the group of its module` in `tests/settings/FeaturesSection.test.ts`.
  Then `widgets/SettingsCard.ts`, `widgets/FeatureIcon.ts`, `FeatureGroups.ts`, the sections drawn in
  cards, and the card and icon rules of the stylesheet. **Tore looks** (like T6): the lead builds,
  Tore checks cards, separators and group colors by eye in light and dark; the task ends when he says
  it is right (Q-11). Also here (design, T20 corrections): merge the status paragraph of
  `WorkspaceIconOption` and the switch's own `reason` field into one line, now that the runner's view has
  one `show`; and settle Q-12 (marks as attributes) before the new rules are written.
- [x] **T22. Icon section, display only (AC-36, AC-37).** After T20b; independent of T21, so it can run
  in parallel with it (own worktree, same base commit) as long as `main.ts` is touched by one of the
  two only: T22 owns the line that registers `IconSection`. Red first in
  `tests/settings/IconSection.test.ts`: `lists the application icons as radio cards`,
  `shows the command for the chosen application icon and applies nothing`. Then `AppIcons.ts`,
  `sections/IconSection.ts` (its **Copy** button runs `CopyTextCommand` through the runner of T20b),
  the icon images under `src/settings/icons/` and the asset copier keeping
  image files (extend the test of AC-19 only if it asserts the extension list). Applying the icon is
  spec 079, not here.
- [x] **T23. Docs and checklist update (lead).** `docs/architecture.md` and the manual get the switch,
  the grouped cards and the Icon section (with the pointer to 079); the Italian checklist of T10 gains,
  under AC-18, the look of the switches, the grouped cards, the feature icons and the Icon section.
  No new `manual` criterion.

## Amendment Q-13: the shortcut in web pages

Status: approved by Tore, 2026-12-05. Design:
[Amendment Q-13](design.md#amendment-q-13-the-shortcut-in-web-pages). Branch
`fix/settings-shortcut-in-pages`, patch version change (not the `features/` branch above). Test
first: every named test or scenario is written and seen red before the code.

Order: T24 and T25 are independent and run in parallel (own worktree, same base commit). T26 needs
T25, then T27 needs T26; each runs alone. T28 and T29 are the lead's.

Until T24 lands, `every live check has a scenario` (`tests/live/LiveChecks.test.ts`) is red: the
spec names the scenario of AC-45 and no file provides it. Each task ends with its own tests, lint and
typecheck green; `make check` is green from the merge of T24.

- [x] **T24. Scenarios and harness first (AC-45; AC-1, AC-9).** Red first:
  `pressInTab sends the key to the tab and not to the window` in `tests/live/Driver.test.ts`, and
  `presses the settings shortcut with the focus on the interface` in
  `tests/live/SettingsShortcut.test.ts` (fake driver: the address field gets the focus before the
  press, nothing is blurred). Then `Driver.pressInTab`, the change of `pressSettingsShortcut`, and
  `tests/live/scenarios/opens-the-settings-page-from-a-focused-web-page.live.ts` (name
  `opens the settings page from a focused web page`, `spec: '075'`). On the lab it fails until T27,
  which is the expected red. Done when `LiveChecks.test.ts` is green. Do not run the lab.
- [x] **T25. Shared forwarding (no new criterion).** Red first:
  `forwarded keys inject nothing after stop` in `tests/core/browser/ForwardedKeys.test.ts`. Then
  `src/core/browser/ForwardedKeys.ts` and `src/page/lib/ForwardKeys.ts`, export `InterfaceMessage`,
  and move `ArchiveKeys` and `src/page/archive-keys.ts` onto them. The tests of the archive and of
  the page scripts pass unchanged.
- [ ] **T26. Message and page script (AC-42).** Red first: `forwards only the configured settings
  shortcut` in `tests/page/PageScripts.test.ts`, with `settings-keys` added to `CASES` and its key to
  `KEYS`. Then `SettingsKeyMessage.ts`, its type in `InterfaceMessage`, and
  `src/page/settings-keys.ts`. Done when `npm run build` writes `dist/page/settings-keys.js`.
- [ ] **T27. The window side (AC-40, AC-41, AC-43, AC-44, AC-47).** Red first in
  `tests/modules/settingspage/SettingsKeys.test.ts`:
  `opens the settings page on a shortcut forwarded by a page`,
  `ignores a settings shortcut with a foreign token`,
  `keeps the settings shortcut when page scripts are missing`,
  `removes the settings page script on stop`,
  `does not forward a shortcut without Mod or Alt`,
  `opens once when the interface and a page report the same press`. Then `SettingsKeys.ts` and its
  use in `SettingsPage`; update only the fake context of `SettingsPage.test.ts`.
- [ ] **T28. Docs, version, lab (lead).** `docs/architecture.md` (row of `settings-page`: the page
  script and the token; `ForwardedKeys` where page scripts are described) and
  `docs/manual/settings.md` (Open it: the shortcut works inside web pages too, not on the Start Page
  or other pages that refuse scripts). Bump the patch version in `package.json`, `package-lock.json`
  and `installer/vivarcdi/__init__.py`; run `npm run release -- check --base origin/main --branch
  fix/settings-shortcut-in-pages` and `make check`. With Tore's agreement, run on the lab only the
  scenarios of AC-45, AC-1 and AC-9, the website appearance ones (089) and
  `the Clear shortcut archives the active Today tab` (T25 touches its module).
- [ ] **T29. Manual checklist (lead, last).** Italian checklist under
  `~/Desktop/sonde-vivarci/075-settings-page/`, for AC-46, on macOS and on Debian: apri un sito, fai
  clic nella pagina, premi la scorciatoia (`Cmd+Alt+,` su macOS, `Ctrl+Alt+,` su Debian) e verifica
  che si apra una sola scheda "VivArcDi Settings" e che il sito non riceva il tasto.
