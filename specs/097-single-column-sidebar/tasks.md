# 097 Single-column sidebar: tasks

| | |
|---|---|
| Status | Implemented |
| Approved | Tore, 2026-12-08 (merge of PR #476); amended the same day (in chat), after T1, and again for Q-8 to Q-10 |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/single-column-sidebar` from `origin/main`, minor version bump (T12). Test-first (NFR-4):
each `auto:` test is written and seen to fail before its code, with the name verbatim; the live scenario is
written before the feature. Every task ends green on its own tests, lint and type check. One implementer
per task, one commit each, integrated with `git cherry-pick`.

## Order and parallel work

```text
T1 probe (alone) -> T3, T4, T5
T4 -> T6 settings item, T7 plus menu
T3, T5, T6, T7 -> T8 wiring -> T9 other scenarios -> T10 other specs -> T11 lab -> T12 docs -> T13 manual
```

- **In parallel (own worktree, same base commit):** T3, T4 and T5; then T6 and T7.
- **Alone:** T1, T8, T9, T11.
- **Lead:** T1 (with Tore), T10, T11 (with Tore), T12, T13.
- `npm run live` runs only with Tore's agreement.

## Tasks

- [x] **T1. Probe on the lab.** Read-only probes with `npm run live -- --probe <file>` in a throwaway
  worktree, with `#switch` hidden by the probe. Measure:
  - the box model of `#panels-container` with a panel open: which element holds the width, where the panel
    sits, left and right, after a resize by hand; the rule that gives the 41 px back;
  - how the button of the open panel is marked, built-in and web (`activePanelButton`);
  - whether a second press closes a web panel;
  - where a web panel button keeps its title and icon;
  - the DOM of the bottom `NewTab`, whether capture listeners on `document` stop Vivaldi from opening a
    tab, with the pointer and with Enter and Space, and whether a script press opens one;
  - the **Add web panel** popup of 055 with the bar hidden;
  - the workspace form: whether the name field has the focus.

  Record the results in `design.md` (replace each "unmeasured"). If a result contradicts an FR, stop for
  Tore.

  Done on 2026-12-08 (macOS lab, Vivaldi 8.3.4191.52); Tore decided the amendments the same day. What
  stayed unmeasured is under [Risks](design.md#risks).
- [x] **T2. Live scenario (red), AC-11.**
  `tests/live/scenarios/library-opens-a-panel-with-the-panel-bar-hidden.live.ts`, `spec: '097'`, from
  [Live scenario hooks](design.md#live-scenario-hooks): open Library, choose Bookmarks, choose it again,
  then a web panel and again; read the container's width closed and open. It is added in the design pull
  request, since `every live check has a scenario` needs it for an Approved spec, and fails on the lab
  until T8. The scenario is in `main` (PR #476); it ran on the lab in T11.
- [x] **T3. LIVE label (AC-9).** `tests/modules/livefolders/LiveFolderRow.test.ts`, then
  `FolderRowElement.ts` and `live-folders.scss` with its tokens.
- [x] **T4. Library button and menu (AC-2, AC-3, AC-4, AC-6, AC-10).** Move `PanelBar` to
  `shared/panels/` with its new methods and `composed: true`, and update the imports of `favorites` and its
  tests; move `PopupPageFocus` to `shared/popups/`; add `LibraryEntries`; `ArchiveLibraryItem` and the
  `onHosted` follow in `today-archive`; `SingleColumn`, `LibraryButton`, `LibraryIcon`, `BottomMenu`,
  `PanelItems` under `src/modules/singlecolumn/` (not registered yet); the selectors `panelSwitchButton`,
  `panelsContainer`, `activePanelButton`. A web panel's name comes from `aria-label`, not `title`. The tests of 055 keep their names.
- [x] **T5. Styles (AC-1).** `tests/styles/SingleColumn.test.ts`, then `single-column.scss`,
  `_bottom-button.scss`, the tokens (`$bottom-start`, `$library-button`, menu sizes and layer), the six new
  names of [Stylesheet](design.md#stylesheet-fr-1) with their mapping in `VivaldiNames.test.ts`, `compact-breaking-wave.scss`, `column-scroll.scss`,
  `today.scss`, `settings-button.scss` (its `#{$panels}` rules stay; the menu ones are added). The tests of
  076, 077 and 085 keep their names; the assertions that name `$archive-footer` follow the new selectors. The test of AC-1 also checks that every hiding
  and width rule starts from the condition with the Library button in a left or right tab bar.
- [x] **T6. Settings item (AC-5, AC-7).** `SettingsControls`, `SettingsLibraryEntry`, `SettingsButton`
  reduced to the panel bar rendering, `WavePicker.contains`, `SettingsPage` registers the entry and draws the
  button only outside private windows. `panelBar` stays in the catalog.
  `tests/modules/singlecolumn/LibraryEntries.test.ts` and the new test of `SettingsPage.test.ts`, with its
  fake runtime as in [Tests](design.md#tests); every test of 085 stays with its name. After T4.
- [x] **T7. Plus menu (AC-8, AC-15, and the "+" part of AC-10).** `PlusButton`, `NewTabFocus`, the rows,
  `WorkspaceCreator.openForm` with `keepOpen` in `MenuCommand`, `FolderCommands.listening`, the selector
  `tabBarNewTabButton`. Its tests also check that modified and non-primary clicks reach Vivaldi, and that a
  redrawn `NewTab` gets `tabindex="0"` again and `stop` gives Vivaldi's value back. After T4.
- [x] **T8. Wiring.** `src/modules/index.ts`, `src/config.json` (module and style), `FeatureTexts.ts`,
  `FeatureGroups.ts`, `tests/live/selector-states.json`. Done when `make check` is green but for the live
  checks that T9 changes.
- [x] **T9. Existing live scenarios.** Retarget the four scenarios of 085, names unchanged, to a state where
  the panel bar shows: `settingsButton.ts` sets `vivaldi.tabs.bar.position` to `top` and restores it, and
  `the settings button survives a panel bar rebuild` moves between `top` and `bottom` (`inPlacement` knows
  only left, right and compact; the two values are inferred, not tried). Retarget the
  compact bar scenarios and `favorites and footer stay fixed while the column scrolls` to either footer;
  retire or rewrite the checks of 076 and 077 that can no longer hold (Tore, 2026-12-08). In the same commit as the spec
  rows of T10.
- [x] **T10. Other specs (lead, with Tore).** Amendment notes in 021 (the option goes), 055 (removing a
  web panel while the bar is hidden), 076 and 077 (the retired or rewritten checks), 085 (the button shows
  where the bar does and is not drawn in private windows: FR-9, FR-15, the wording of AC-19 to AC-22) and
  026 (the LIVE label), as in the design's table; rows and index kept consistent.
- [x] **T11. Lab, with Tore.** `npm run live -- --only 097`, then the scenarios of 053, 055, 076, 077 and 085.
  Classify each failure as product, scenario or lab. In an uncommitted scenario or probe, check what
  [Risks](design.md#risks) leaves open for the lab: the panel bar in each tab bar state and in a private
  window, a floating panel, tab bar and panel both on the right, the "+" menu in Still water and Swell,
  Enter, Space and double click on it, reaching `NewTab` with Tab, the "+" menu from a horizontal tab bar,
  and fullscreen. A result against the design stops for Tore.

  Done on 2026-12-08. 053, 055, 076 and 085 pass; 097 passed five times after its scenario learned to
  tell a click the page never saw from one it ignored. What the lab could not reach is under
  [Risks](design.md#risks).
- [x] **T12. Docs, status and version (lead).** `docs/architecture.md` (module row, the `settings-page`
  row), `docs/manual/settings.md` and `tab-bar.md`, README. Read the version on `main`, bump the minor in
  `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`; set 097 to `Implemented` when
  its last task is merged. `make check`.

  Done on 2026-12-08 at 0.84.0; the status follows the merge, as for 096.
- [x] **T13. Manual checklist in Italian (lead), last.** From AC-12, AC-13 and AC-14, on macOS and Debian:
  con la barra delle schede a sinistra o a destra c'è una sola colonna, anche con un pannello aperto; con
  la barra in alto, in basso o nascosta la barra dei pannelli resta, con il pulsante VivArcDi Settings in
  fondo; in una finestra privata resta senza il pulsante; da
  Libreria si aprono Archivio, Segnalibri, Download, Cronologia, Note, Elenco di lettura, Finestra, ogni
  pannello web e VivArcDi Settings; un pannello aperto è segnato e scegliendolo di nuovo si chiude; con
  un'onda che mostra il "+" (Specchio d'acqua, Flutto, Cavallone) il menu crea una scheda, una cartella
  con il nome pronto da scrivere e uno spazio, anche raggiungendo il "+" con Tab e premendo Invio, e
  Alt-clic fa ancora ciò che faceva Vivaldi; temi chiaro e scuro.
