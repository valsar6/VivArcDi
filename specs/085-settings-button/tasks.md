# 085 A VivArcDi Settings button in the panel bar: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |
| Approved | Tore, 2026-12-02 (in chat) |

Branch `features/settings-button`, with a minor version change owned by the orchestrator (NFR-7).
Strictly test first: in every task the named tests or scenarios are written and seen red before the
code that makes them pass. The test and scenario names below are identical to the criteria. Every
task ends with `make check` green; the targeted commands listed in a task are the quick loop while it
is worked on.

Order and parallel work: **T1 runs alone and first**, because `tests/live/LiveChecks.test.ts` fails
while spec 085 is Approved and one of its `live:` names has no scenario. T2 follows T1, alone: it
touches the module, the options, the selector catalog and `src/config.json`. T3 and T4 follow T2 in
parallel, each in its own worktree from the commit that has T2, because they own disjoint files: T3
the picker, the bridge preview, the protocol texts and the page's section; T4 the stylesheet, the
tokens and the `styles` list of `src/config.json`. T5 follows T3 and T4, alone. T7 fixes the panel bar anchor the lab measured, alone. T6 is the
lead's and closes the work. The version bump and the `Implemented` status are the orchestrator's, not a task.

- [x] **T1. Live scenarios, red.** Write `tests/live/scenarios/settingsButton.ts` plus four scenario
  files, each `spec: '085'` and the name exactly as its criterion:
  - `the-panel-bar-shows-the-vivarcdi-settings-button.live.ts` (AC-19)
    `the panel bar shows the VivArcDi settings button`
  - `the-panel-bar-button-opens-the-vivarcdi-settings-page.live.ts` (AC-20)
    `the panel bar button opens the VivArcDi Settings page`
  - `the-caret-applies-a-wave-from-the-panel-bar.live.ts` (AC-21)
    `the caret applies a wave from the panel bar`
  - `the-settings-button-survives-a-panel-bar-rebuild.live.ts` (AC-22)
    `the settings button survives a panel bar rebuild`

  The helper holds the marks of the design (`[data-vivarcdi-settings-button]`, `-open`, `-caret`,
  `[data-vivarcdi-wave-popover]`, `[data-vivarcdi-wave-row="<id>"]`, `[data-vivarcdi-wave-confirm]`,
  `[data-vivarcdi-wave-icon]`) and the steps: wait for the button and assert it is the last child of
  `#panels` and visible; choose Ripple through the service and read the icon attribute; click the
  main button and reuse `waitForSettingsTab`/`waitForTitle` from `settingsPage.ts`; open the caret,
  assert the popover is inside the window and beside the button, click a row, click the confirmation
  when it appears, wait for `body[data-vivarcdi-wave]` and the icon attribute, then restore with
  `Toolbars.restore`; mark the current `#panels` in a window global, change the layout with
  `inPlacement` from `addressPopups.ts`, and fail with "the lab did not rebuild the panel bar" when
  the node is the same. Owns only the five files under `tests/live/scenarios/`. Done when
  `node --import tsx --test tests/live/LiveChecks.test.ts` is green and `npm run live -- 085` runs the
  four scenarios red (ask Tore before the lab run); the red is expected until T2 to T4.
- [x] **T2. Foundation: selector, option, button and opener (AC-1 to AC-6, AC-11, AC-16, AC-17,
  AC-18).** Red first in `tests/modules/settingspage/SettingsButton.test.ts`:
  - `adds one settings button to the panel bar`
  - `puts the settings button back when Vivaldi replaces the panel bar`
  - `opens the page through the settings opener from a click`
  - `opens the page from the keyboard on enter and space`
  - `reports a failed open with the existing notice`
  - `shows the icon of the current wave and the neutral mark without one`
  - `opens the page without the caret when the waves service is absent`
  - `draws no settings button without the panel bar selector`

  In `tests/modules/settingspage/SettingsPage.test.ts`:
  - `draws no settings button when its option is off`

  In `tests/structure/SettingsButtonImports.test.ts`:
  - `reads the waves service without importing its module` (every file of
    `src/modules/settingspage/` avoids `toolbarwaves`, and `SettingsButton.ts` reaches the service
    through `WAVES_SERVICE_KEY`).

  Then: `src/selectors/8.1.json` gains `"panelBar": "#panels"`;
  `src/modules/settingspage/SettingsPageOptions.ts` gains `button: Option.boolean(true)`;
  `src/config.json` gains `"button": true` in `settings-page` (not the style yet);
  `src/modules/settingspage/SettingsPage.ts` creates and stops `SettingsButton`;
  `src/modules/settingspage/SettingsButton.ts` and `SettingsButtonIcons.ts` as in the design; and
  `src/modules/settingspage/WavePicker.ts` with the final contract and a stub body, which T3
  rewrites. Give the existing `tests/modules/settingspage/SettingsPage.test.ts` fixture a
  `SelectorCatalog` with `panelBar` and `browser` and a `MutationObserver` stub for its
  `KeptElement`, as `TodayArchive.test.ts` does; its existing test names stay. Owns those files and
  the three tests. Depends on T1 (the live scenarios must exist for `make check`). Targeted: `node --import tsx --test
  tests/modules/settingspage/SettingsButton.test.ts tests/modules/settingspage/SettingsPage.test.ts
  tests/structure/SettingsButtonImports.test.ts`, `npx tsc --noEmit`, `npx eslint
  src/modules/settingspage tests/modules/settingspage tests/structure`. Done when `make check` is
  green.
- [x] **T3. The wave popover (AC-7 to AC-10, AC-12, AC-13).** Red first in
  `tests/modules/settingspage/WavePicker.test.ts`:
  - `lists the four waves in order with the current one checked`
  - `applies a wave through the service without a confirmation`
  - `asks before replacing custom lists in the popover`
  - `follows the current wave without a reload`
  - `moves with the arrow keys, chooses with enter and closes on escape`
  - `an outside click closes the popover`

  Then the full `src/modules/settingspage/WavePicker.ts` as in the design; move
  `src/settings/sections/PreviewDrawing.ts` to
  `src/modules/settingspage/bridge/PreviewDrawing.ts` and leave the old path a re-export; add
  `CONFIRM_TEXT` and `CONFIRM_BUTTON` to
  `src/modules/settingspage/bridge/WavesProtocol.ts` and make `src/settings/sections/WavesSection.ts`
  import them (its test names stay). Owns those files and the new test. Depends on T2; runs in
  parallel with T4 from T2's commit. Do not change `SettingsButton.ts`; if the picker needs another
  dependency, amend T2's constructor and say so in the pull request. Targeted: `node --import tsx
  --test tests/modules/settingspage/WavePicker.test.ts tests/settings/WavesSection.test.ts
  tests/settings/SettingsApp.test.ts`, `npx tsc --noEmit`, `npx eslint src/modules/settingspage
  src/settings/sections`. Done when `make check` is green and every existing
  settings test keeps its name.
- [x] **T4. Styles (AC-14, AC-15).** Red first in `tests/styles/settings-button.test.ts`:
  - `takes the button colors from Vivaldi's variables`
  - `shows the caret on hover and focus and always to the keyboard`

  Then `src/styles/settings-button.scss` and the tokens of the design in
  `src/styles/_tokens.scss`, and add `styles/settings-button.css` last in the `styles` list of
  `src/config.json`. The stylesheet uses `#{$panels}` and no literal Vivaldi name
  ([070](../070-vivaldi-coupling-guards/spec.md)); every color is a Vivaldi variable with a fallback;
  the caret is `opacity: 0` until `:hover`, `:focus-visible` or `:focus-within` of the container and
  stays in the tab order; the popover is `position: fixed` at `$settings-button-layer`. Owns those
  files and the new test. Depends on T2 for the marks; runs in parallel with T3 from T2's commit.
  Targeted: `node --import tsx --test tests/styles/settings-button.test.ts
  tests/styles/VivaldiNames.test.ts`, `npx stylelint "src/styles/settings-button.scss"
  "src/styles/_tokens.scss"`, `npm run build`. Done when `make check` is green and the build emits
  `dist/styles/settings-button.css`.
- [x] **T5. Documentation (lead).** `docs/architecture.md` names the panel bar button in the
  `settings-page` row and the service it reads; `docs/manual/settings.md` gains the button, the
  `button` option, the caret and the popover, and the state with the toolbar-waves module off or in a
  private window. No new `manual` criterion. Owns those two files. Depends on T3 and T4; runs alone.
  Done when `make check` is green (the docs change nothing else) and the pull request carries the
  paragraph added.
- [x] **T7. Fix the panel bar anchor and the 40 px fit (product failure from T6).** Red first by
  updating `tests/modules/settingspage/SettingsButton.test.ts` so the fixture builds
  `#panels > #switch > .toolbar-panel` and the catalog uses
  `panelBar: '#panels #switch .toolbar-panel'`; the existing test names stay. Then:
  `src/selectors/8.1.json` `"panelBar"` becomes `"#panels #switch .toolbar-panel"`;
  `src/styles/settings-button.scss` fits the row in the toolbar's 40 px (main button 26 px wide, caret
  12 px, gap 2 px, height 30 px); `tests/live/scenarios/settingsButton.ts` asserts the container is the
  last child of that toolbar, not of `#panels`. Owns those files and the existing tests. Depends on
  T5. Targeted: the settingspage tests, `npx tsc --noEmit`, `npx eslint`, `npx stylelint`,
  `npm run build`; then `npm run live -- --only 085` with Tore's agreement, where AC-19 and AC-21 must
  pass and AC-20 records the lab's settings-page title limitation.
- [x] **T6. Live verification and Italian manual checklist (lead), last.** After T7, with Tore's agreement, run
  `npm run live -- --only 085` on the lab and record PASS/FAIL per scenario, classifying each failure as
  product, scenario or lab; a product failure opens a fix task (T7 was the first), AC-20 records the
  lab's settings-page title limitation (the tab loads as its URL, as in 075 today), and AC-22 records
  "the lab did not rebuild the panel bar" when that is what happens. Then write
  `~/Desktop/sonde-vivarci/085-settings-button/verifica-pulsante-panel-bar.md` in Italian from AC-23:
  su macOS e Debian, nei temi chiaro e scuro, il pulsante in fondo alla striscia della panel bar con l'icona dell'onda
  corrente; il caret che compare al passaggio del puntatore e con il focus da tastiera; il popover a
  destra del pulsante, dentro la finestra, con Specchio d'acqua, Increspatura, Flutto e Cavallone
  leggibili con le anteprime e la spunta sull'onda corrente; la voce "Open VivArcDi Settings…" in
  fondo; una scelta che chiude il popover, riporta il focus al pulsante e aggiorna l'icona; il caso
  delle liste personalizzate con il testo di conferma e "Replace my buttons". No code and no version
  bump: the orchestrator bumps the version and sets the spec to `Implemented`.
  Done on 670b8fdd (2026-12-02, Vivaldi 8.3.4191.52, VivArcDi 0.80.0, lab): AC-19 and AC-21 pass;
  AC-20 opens the tab from the click, but the lab serves the settings page as its URL (the title is the
  chrome-extension address, the same limitation as the 075 scenario), classified lab; AC-22 reports
  "the lab did not rebuild the panel bar", classified lab. T7 is closed by this run. Checklist written
  to ~/Desktop/sonde-vivarci/085-settings-button/verifica-pulsante-panel-bar.md.

- [x] **T8. AC-22 records a bar that is not rebuilt (Q-5).** In
  `tests/live/scenarios/settingsButton.ts`, `expectButtonSurvivesRebuild` keeps the layout change and
  the check that the button is in the panel bar afterwards, and stops throwing "the lab did not rebuild
  the panel bar": when the node is the same it returns, and a comment states that the lab does not rebuild the bar. Owns only that file and,
  if the scenario's comment needs it, its scenario file. Done when `node --import tsx --test
  tests/live/LiveChecks.test.ts` is green and `npm run live -- --only "the settings button survives a
  panel bar rebuild"` passes (with Tore's agreement).

- [x] **T9. The confirmation stays inside the window (AC-24, AC-25).** Red first in
  `tests/modules/settingspage/WavePicker.test.ts`, then `WavePicker.ts`: the confirmation and the message of a
  refused choice are written by one method that places the popover again, and the confirmation ignores the second
  click of a double click.
- [x] **T10. Live scenario (AC-26).** `confirmWaveFromCaret` in `tests/live/scenarios/settingsButton.ts` and the
  scenario `the wave popover keeps its confirmation inside the window`, which starts from lists that match no wave.
