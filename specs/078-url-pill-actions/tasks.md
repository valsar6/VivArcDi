# 078 Address field actions: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |
| Amendment Q-9 | T24 to T27, waiting for approval with their design |

Branch `features/address-actions`, with a minor version change. Parts A and B first; part C (T13 to T19) follows the spike of Q-2, which proved it feasible. Tore asked for test-first work: the red tests and scenarios come first,
each later task ends green on its own tests. Priority of Tore (Q-1): site controls first, then the
extension shortcut, then copy link; so T5 builds the site controls, part C (T13 to T19) comes next and
T6 the copy link can run after T5 in parallel with it.

Order and parallel work: T1 and T2 touch different files and run in parallel, each in its own
`vivarcdi-implementer` worktree from the same base commit. T3 and T4 run in parallel after T2 (own
worktrees, same base commit). T5 needs T3 and T4; T6 needs T5; T7 needs T5 and T6; T8, T9 and T10 run
one at a time. T11 and T12 are owned by the lead.

- [ ] **T1. Live scenarios (red).** In `tests/live/scenarios/`, the four scenarios of
  [design.md](design.md#tests), named exactly as the criteria, each a default-exported `Scenario` with
  `spec: '078'`: `copy button puts the address in the clipboard`, `site controls opens the site info
  popup`, `address buttons survive a toolbar rebuild`, `address buttons keep the field size`. They fail
  (no buttons yet). Does not need a lab to be written; `make check` (their type and lint) passes.
- [ ] **T2. Unit tests (red).** In `tests/modules/addressactions/`, with their fakes, every `auto:`
  test of parts A and B: `address buttons are drawn at the right of the field`, `copy button copies
  the active address and confirms`, `copy button reports a failure`, `site controls forwards the click
  to the native button`, `site controls is not drawn without the native button`, `address buttons come
  back after a re-render`, `address buttons are disabled without an address`, `address buttons are
  labelled and keyboard reachable`, `a disabled address button is not drawn`, `address buttons write
  nothing to storage`. Move `UrlCopier.test.ts` to `tests/shared/clipboard/` with the import changed
  (red until T3). Done when each fails for the right reason.
- [ ] **T3. Move `UrlCopier`.** Also `src/modules/addressactions/NativeClick.ts` (the pointer sequence of the design,
  used by T5 and T17). In every red test it touches, replace the `loadSource()` dynamic imports and the
  local `*Source` / `*Shape` interfaces of `tests/modules/addressactions/fakes.ts` by static imports of
  the real classes; T5 and T6 do the same on their files, and the last of the three deletes `loadSource`
  and the unused interfaces from `fakes.ts`. `src/shared/clipboard/UrlCopier.ts` and `CopyTexts.ts`;
  `CopyUrl.ts` imports from there and still exports `COPIED_TEXT` and `FAILED_TEXT`. Done when the
  tests of `copy-url` and `UrlCopier.test.ts` pass with unchanged names.
- [ ] **T4. Selectors, options, config.** `addressFieldBox` and `siteInfoButton` in
  `src/selectors/8.1.json` with the tab-bar scoped selectors of the design (`:is(.toolbar-tabbar-before,
  .toolbar-tabbar-after) ...`) and the `selector-states.json` entry that puts the field in the tab bar; `AddressActionsOptions.ts`; the `address-actions` entry in
  `src/config.json` (`enabled: true`, `copyLink: true`, `siteControls: true`, `extensionShortcut:
  true`, `extensionId: ''`, `toastMs: 2000`). With Tore's agreement, the selector check of the live run on the lab proves the
  two selectors each resolve to one visible element in the tab bar field and none in the main bar field;
  if the lab says otherwise, replace the candidate with the measured selector. Done when the selector check and the options tests of
  the repo pass.
- [ ] **T5. Site controls and the bar.** `AddressAction`, `AddressButton`, `AddressIcons`,
  `AddressState`, `AddressActionBar`, `SiteControlsAction` (through `nativeClick`) and the module `AddressActions`, registered
  in `src/modules/index.ts`, with `src/styles/address-actions.scss` listed in `src/config.json`
  `styles` and the tokens in `_tokens.scss`. Green: `address buttons are drawn at the right of the
  field`, `site controls forwards the click to the native button`, `site controls is not drawn without
  the native button`, `address buttons come back after a re-render`, `address buttons are disabled
  without an address`, `address buttons are labelled and keyboard reachable`, `a disabled address
  button is not drawn`, `address buttons write nothing to storage`. Its tests use static imports (see T3).
- [ ] **T6. Copy link.** `CopyLinkAction` and its wiring in `AddressActions.start`; its tests use static imports (see T3). Green: `copy button
  copies the active address and confirms`, `copy button reports a failure`.
- [ ] **T7. Style tests.** A test in `tests/styles/` that the stylesheet has no literal color, starts
  every rule from `#{$root}`, collapses the native icon without `display: none`, and gives
  `:focus-visible` an outline. Green with T5.
- [ ] **T8. Run the scenarios.** With Tore's agreement, `npm run live -- --only 078` on a lab profile: the
  four scenarios turn green, or the design returns to its Risks (popup anchor, container cleared).
  The popup is expected at the native button, at the left of the field.
  `address buttons survive a toolbar rebuild` needs 074 on the base.
- [ ] **T9. Tore looks at the icons.** A screenshot of the three icons (the extension one drawn as a
  placeholder bolt) in the light and the dark theme goes to Tore for the approval of Q-3; his remarks go
  back into `AddressIcons.ts` and `address-actions.scss`.
- [ ] **T10. Part C.** Moved to T13 to T19 below.
- [ ] **T11. Docs, version, check.** Lead only. `docs/architecture.md`: the module, the selectors and
  the move of `UrlCopier`; the README row to `Implemented` after T12 (part C aside). Read
  `package.json` and `installer/vivarcdi/__init__.py` on `origin/main` right before, bump the minor
  version in both and in `package-lock.json`, run `npm run release -- check --base origin/main --branch
  features/address-actions` and `make check`.
- [ ] **T12. Manual check.** Italian checklist for AC-18 under
  `~/Desktop/sonde-vivarci/078-url-pill-actions/verifica.md`: su macOS e Debian, nei temi chiaro e scuro,
  vedere le tre icone (o le due, senza estensione) a destra del campo indirizzo, dopo il pulsante dei segnalibri, giudicare che
  assomiglino a quelle di Arc e stiano bene nel campo; cliccare "copia link" e incollare altrove;
  aprire i controlli del sito e vedere dove cade il popup (atteso a sinistra del campo, dove sta il pulsante nativo: giudicare se va bene o se l'icona dei cursori deve diventare la prima del gruppo); scrivere un indirizzo lungo e controllare che
  il campo non cambi misura; Tab e Invio sui pulsanti. When Tore reports it green, the spec becomes
  `Implemented`.

## Part C: extension shortcut

Order: T13 (harness option, with its tests) runs alone and first, from the base commit. T14 and T15 run
in parallel after T13 (own worktrees, same base commit). T16 needs T14; T17 needs T15 and T16; T18 and
T19 run one at a time. Part C starts after T5 is merged (it needs the bar). T11 and T12 stay with the
lead and cover part C as well.

- [ ] **T13. Harness option `--extension <dir>` (test-first).** A small permanent option of
  `npm run live`: `--extension <dir>` (repeatable) adds `--load-extension=<dir>` to the flags of the lab
  Vivaldi (`VivaldiProcess.flags(profile, extra)` already takes extra flags; `cli.ts` `options` and
  `launch` pass them, in the sandbox retry too). Tests first, in `tests/live/VivaldiProcess.test.ts` and
  a new `tests/live/LiveOptions.test.ts` (the option is parsed out of `cli.ts` into a small
  `scripts/live/LiveOptions.ts` so it can be tested): one `--load-extension` flag per directory, joined
  with a comma as Chromium expects; no flag without the option; the retry with `--no-sandbox` keeps it;
  a missing directory is a clear error before Vivaldi starts. Update `specs/046-live-verification`
  with one line only if the lead agrees. Done when these tests pass and `make check` is green.
- [ ] **T14. Fixture extension and live scenario (red).** `tests/live/fixtures/extension/` (an MV3
  `manifest.json` with an action without a popup, `background.js` whose `chrome.action.onClicked`
  sets the badge text to the click count and calls `chrome.action.setPopup` to `popup.html`, and
  `popup.html` that shows a marker) and `tests/live/scenarios/extension-shortcut-opens-the-extension-action.live.ts`,
  `spec: '078'`, named exactly as AC-17. Fails (no shortcut yet). Done when `make check` passes.
- [ ] **T15. Unit tests (red).** In `tests/modules/addressactions/` and `tests/core/browser/`: `extension
  shortcut runs the chosen action`, `extension shortcut is not drawn without the extension API`,
  `extension shortcut shows the first visible extension`, `extension shortcut falls back to the
  extension action only without a popup`, `extension shortcut is not drawn in a private window`, plus the
  `BrowserExtensions` tests, with the fakes of the design. Done when each fails for the right reason.
- [ ] **T16. `BrowserExtensions` and the selector.** `src/core/browser/BrowserExtensions.ts`, its place in
  `ModuleContext` and in the boot code that builds it, and `extensionButtons` in
  `src/selectors/8.1.json`. Green: the `BrowserExtensions` tests.
- [ ] **T17. The shortcut.** Clicks through `nativeClick` of T3. `ExtensionChoice`, `ExtensionShortcutAction`, `AddressActionBar.replaceActions`,
  the options `extensionShortcut` and `extensionId` in `AddressActionsOptions.ts` and `src/config.json`,
  the wiring in `AddressActions.start` (private window, API, native button, redraw on `onActivated`),
  and the `img` rule in `address-actions.scss`. Green: the five tests of T15 and the style tests.
- [ ] **T18. Run the scenario.** With Tore's agreement, `npm run live -- --extension
  tests/live/fixtures/extension --only 078` on a lab profile: `extension shortcut opens the extension
  action` turns green, or the design returns to its Risks (Vivaldi listens to other events).
- [ ] **T19. Note for another spec.** Not built here: one line in the PR description that
  `vivaldi.address_bar.show_qr_generator` true shows `div.button-toolbar.create-qr-code` on an `http`
  page, so the QR button is for a spec of its own (Q-4).

## Amendment Q-7: click in a narrow bar (approved by Tore, 2026-11-30)

Amendment of 2026-11-30 (issue #334). Tore approved
[Q-7](spec.md#amendment-q-7-the-buttons-take-a-mouse-press-without-focus) on 2026-11-30; the tasks are approved, none is done. The keyboard is not covered (Q-8). Branch `fix/address-narrow-click`, patch
version change. T20 and T21 run in parallel (own worktrees, same base commit, disjoint files); T22 needs T20; T23 is
the lead with Tore.

- [x] **T20. Unit tests (red), then the fix.** Test-first: `address buttons do not take focus on a mouse press` and
  `address buttons still run their action after a mouse press and from the keyboard` in
  `tests/modules/addressactions/AddressActionBar.test.ts`, then the `mousedown` listener of `AddressButton`. Done
  when both pass and `make check` is green.
- [x] **T21. Live scenario (red).** `address buttons open their popup with a narrow bar` as in the design, at 243 and
  330 px, site controls and extension shortcut. It fails before T20. Done when `make check` passes.
- [x] **T22. Run the scenario.** With Tore's agreement, `npm run live -- --extension tests/live/fixtures/extension
  --only 078` on a lab profile: the scenario turns green, or the design returns to its Risks.
  Done 2026-11-30 (Vivaldi 8.3.4191.47): red on 7bd20bc3 at 243 and 330 px for site controls and the extension
  shortcut (mouseup and click land elsewhere because the field widens between mousedown and mouseup), green on
  ddbf129d. Not caused by this change: 080 `site controls button is reachable in the narrow bar` fails the same way on
  `main` 99dd1d7e (compact, button 63..85 outside the field 47..77).
- [ ] **T23. Docs, version, manual check.** Lead only. Version bump (read `origin/main` right before) and
  `make check`. Italian checklist for AC-25 under `~/Desktop/sonde-vivarci/078-url-pill-actions/verifica.md`: con la
  barra laterale stretta (circa 243 px) cliccare con il mouse i controlli del sito e il collegamento
  all'estensione, vedere che i popup si aprano; provare anche con Tab e Invio e dire se il campo si allarga (Q-8).

## Amendment Q-9: only a pinned extension (tasks waiting for approval)

Design: [Amendment Q-9](design.md#amendment-q-9-only-a-pinned-extension-design-waiting-for-approval). **Waiting for
approval: no task starts before it.** Branch `fix/pinned-extension-shortcut`, patch version change. T24, T25, T26 and
T27 each run alone, in this order: T24 and T25 are one chain on the same feature, so nothing runs in parallel.

- [ ] **T24. Unit tests (red).** `isOnToolbar?: boolean` in `ToolbarExtensionShape` of `fakes.ts`, then, as in the
  design: `extension shortcut skips an extension not pinned to the toolbar` and `extension shortcut is not drawn
  without a pinned extension` in `AddressActions.test.ts`, and `extension shortcut keeps its choice when pinning is
  not reported` in `ExtensionChoice.test.ts`. Done when the first two fail for the right reason, the third passes (it
  guards today's choice) and the type check is green.
- [ ] **T25. Choice and redraw.** From the commit of T24: `isOnToolbar` in `ToolbarExtension`, the filter and JSDoc of
  `ExtensionChoice.pick`, `AddressActionBar.shows` in place of `actionIds`, and `AddressActions.#redraw`. Done when
  the three tests and every existing one pass and `make check` is green.
- [ ] **T26. Docs, version, check.** Lead only. Read the version on `origin/main` right before, bump the patch in
  `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`; update `docs/` where the choice of the
  shortcut is described, if anywhere; run `npm run release -- check --base origin/main --branch
  fix/pinned-extension-shortcut` and `make check`. The PR says that `isOnToolbar` was read, not run.
- [ ] **T27. Manual check.** Lead with Tore. Italian checklist for AC-29, added as a section of
  `~/Desktop/sonde-vivarci/078-url-pill-actions/verifica.md`: su Vivaldi 8.4, con almeno due estensioni fissate nella
  barra degli strumenti e `extensionId` vuoto, vedere che il campo indirizzo mostra la prima; toglierla dalla barra
  (senza disattivarla) e vedere che il collegamento passa alla successiva fissata, senza riavviare Vivaldi, e che il
  click apre quella; se cambia solo dopo un cambio di scheda o un riavvio, annotarlo; togliere tutte le estensioni
  dalla barra e vedere che il collegamento sparisce; rimetterne una e vedere che torna; controllare che VivArcDi non
  abbia fissato o tolto estensioni da solo. Annotare anche se, dopo l'aggiornamento a 8.4, le estensioni che erano
  nella barra risultano ancora fissate.
