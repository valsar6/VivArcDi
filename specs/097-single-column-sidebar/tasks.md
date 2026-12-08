# 097 Single-column sidebar: tasks

| | |
|---|---|
| Status | Draft, awaiting Tore's approval with the design |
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

- [ ] **T1. Probe on the lab.** Read-only probes with `npm run live -- --probe <file>` in a throwaway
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
- [ ] **T2. Live scenario (red), AC-11.**
  `tests/live/scenarios/library-opens-a-panel-with-the-panel-bar-hidden.live.ts`, `spec: '097'`, from
  [Live scenario hooks](design.md#live-scenario-hooks): open Library, choose Bookmarks, choose it again,
  then a web panel and again; read the container's width closed and open. It is added in the design pull
  request, since `every live check has a scenario` needs it for an Approved spec, and fails on the lab
  until T8.
- [ ] **T3. LIVE label (AC-9).** `tests/modules/livefolders/LiveFolderRow.test.ts`, then
  `FolderRowElement.ts` and `live-folders.scss` with its tokens.
- [ ] **T4. Library button and menu (AC-2, AC-3, AC-4, AC-6, AC-10).** Move `PanelBar` to
  `shared/panels/` with its new methods and `composed: true`, and update the imports of `favorites` and its
  tests; move `PopupPageFocus` to `shared/popups/`; add `LibraryEntries`; `ArchiveLibraryItem` and the
  `onHosted` follow in `today-archive`; `SingleColumn`, `LibraryButton`, `LibraryIcon`, `BottomMenu`,
  `PanelItems` under `src/modules/singlecolumn/` (not registered yet); the selectors `panelSwitchButton`,
  `panelsContainer`, `activePanelButton`. The tests of 055 keep their names.
- [ ] **T5. Styles (AC-1).** `tests/styles/SingleColumn.test.ts`, then `single-column.scss`,
  `_bottom-button.scss`, the tokens (`$bottom-start`, menu sizes and layer), `$icons` and `$expanded` with
  their mapping in `VivaldiNames.test.ts`, `compact-breaking-wave.scss`, `column-scroll.scss`,
  `today.scss`, `settings-button.scss`. The tests of 076, 077 and 085 keep their names; the assertions that
  name `$archive-footer` or `#panels` follow the new selectors.
- [ ] **T6. Settings item (AC-5, AC-7).** `SettingsButton` as a `LibraryEntry`, `WavePicker.contains`,
  `SettingsPage` registers it, `panelBar` leaves the catalog.
  `tests/modules/singlecolumn/LibraryEntries.test.ts` and the new test of `SettingsButton.test.ts`; remove
  the tests of 085 AC-1, AC-2 and AC-16, keep the others with their names. After T4.
- [ ] **T7. Plus menu (AC-8, and the "+" part of AC-10).** `PlusButton`, the rows,
  `WorkspaceCreator.openForm` with `keepOpen` in `MenuCommand`, `FolderCommands.listening`, the selector
  `bottomNewTabButton`. After T4.
- [ ] **T8. Wiring.** `src/modules/index.ts`, `src/config.json` (module and style), `FeatureTexts.ts`,
  `FeatureGroups.ts`, `tests/live/selector-states.json`. Done when `make check` is green but for the live
  checks that T9 changes.
- [ ] **T9. Existing live scenarios.** Retire the four scenarios of 085 and their helper code; retarget the
  compact bar scenarios and `favorites and footer stay fixed while the column scrolls` to either footer;
  apply Tore's answers on the checks of 076 and 077 that no longer hold. In the same commit as the spec
  rows of T10.
- [ ] **T10. Other specs (lead, with Tore).** Amendment notes in 021 (the option goes), 055 (removing a
  web panel), 076, 077, 085 and 026, as in the design's table; rows and index kept consistent.
- [ ] **T11. Lab, with Tore.** `npm run live -- --only 097`, then the scenarios of 053, 055, 076 and 077.
  Classify each failure as product, scenario or lab.
- [ ] **T12. Docs, status and version (lead).** `docs/architecture.md` (module row, the `settings-page`
  row), `docs/manual/settings.md` and `tab-bar.md`, README. Read the version on `main`, bump the minor in
  `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`; set 097 to `Implemented` when
  its last task is merged. `make check`.
- [ ] **T13. Manual checklist in Italian (lead), last.** From AC-12, AC-13 and AC-14, on macOS and Debian:
  una sola colonna al lato della finestra, anche con un pannello aperto; da Libreria si aprono Archivio,
  Segnalibri, Download, Cronologia, Note, Elenco di lettura, Finestra, ogni pannello web e VivArcDi
  Settings; un pannello aperto è segnato e scegliendolo di nuovo si chiude; il menu "+" crea una scheda,
  una cartella con il nome pronto da scrivere e uno spazio; temi chiaro e scuro.
