# 078 Address field actions: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/address-actions`, with a minor version change. Parts A and B only; part C has its own
tasks after the spike of Q-2. Tore asked for test-first work: the red tests and scenarios come first,
each later task ends green on its own tests. Priority of Tore (Q-1): site controls first, then the
extension shortcut, then copy link; so T5 builds the site controls and T6 the copy link.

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
- [ ] **T3. Move `UrlCopier`.** `src/shared/clipboard/UrlCopier.ts` and `CopyTexts.ts`;
  `CopyUrl.ts` imports from there and still exports `COPIED_TEXT` and `FAILED_TEXT`. Done when the
  tests of `copy-url` and `UrlCopier.test.ts` pass with unchanged names.
- [ ] **T4. Selectors, options, config.** `addressFieldBox` and `siteInfoButton` in
  `src/selectors/8.1.json`; `AddressActionsOptions.ts`; the `address-actions` entry in
  `src/config.json` (`enabled: true`, `copyLink: true`, `siteControls: true`, `extensionShortcut:
  false`, `toastMs: 2000`). With Tore's agreement, the selector check of the live run on the lab proves the
  two selectors each resolve to one visible element; if the native class is not `SiteInfoButton`,
  replace the guess with the measured selector. Done when the selector check and the options tests of
  the repo pass.
- [ ] **T5. Site controls and the bar.** `AddressAction`, `AddressButton`, `AddressIcons`,
  `AddressState`, `AddressActionBar`, `SiteControlsAction` and the module `AddressActions`, registered
  in `src/modules/index.ts`, with `src/styles/address-actions.scss` listed in `src/config.json`
  `styles` and the tokens in `_tokens.scss`. Green: `address buttons are drawn at the right of the
  field`, `site controls forwards the click to the native button`, `site controls is not drawn without
  the native button`, `address buttons come back after a re-render`, `address buttons are disabled
  without an address`, `address buttons are labelled and keyboard reachable`, `a disabled address
  button is not drawn`, `address buttons write nothing to storage`.
- [ ] **T6. Copy link.** `CopyLinkAction` and its wiring in `AddressActions.start`. Green: `copy button
  copies the active address and confirms`, `copy button reports a failure`.
- [ ] **T7. Style tests.** A test in `tests/styles/` that the stylesheet has no literal color, starts
  every rule from `#{$root}`, collapses the native icon without `display: none`, and gives
  `:focus-visible` an outline. Green with T5.
- [ ] **T8. Run the scenarios.** With Tore's agreement, `npm run live -- 078` on a lab profile: the
  four scenarios turn green, or the design returns to its Risks (popup anchor, container cleared).
  `address buttons survive a toolbar rebuild` needs 074 on the base.
- [ ] **T9. Tore looks at the icons.** A screenshot of the three icons (the extension one drawn as a
  placeholder bolt) in the light and the dark theme goes to Tore for the approval of Q-3; his remarks go
  back into `AddressIcons.ts` and `address-actions.scss`.
- [ ] **T10. Part C.** Not started. After the spike of Q-2 records its result in the spec: write the
  part C design and tasks, then build `ExtensionShortcutAction` (AC-15 to AC-17). If the spike says no,
  AC-15 to AC-17 move to a spec of their own.
- [ ] **T11. Docs, version, check.** Lead only. `docs/architecture.md`: the module, the selectors and
  the move of `UrlCopier`; the README row to `Implemented` after T12 (part C aside). Read
  `package.json` and `installer/vivarcdi/__init__.py` on `origin/main` right before, bump the minor
  version in both and in `package-lock.json`, run `npm run release -- check --base origin/main --branch
  features/address-actions` and `make check`.
- [ ] **T12. Manual check.** Italian checklist for AC-18 under
  `~/Desktop/sonde-vivarci/078-url-pill-actions/verifica.md`: su macOS e Debian, nei temi chiaro e scuro,
  vedere le tre icone (o le due, senza estensione) a destra del campo indirizzo, giudicare che
  assomiglino a quelle di Arc e stiano bene nel campo; cliccare "copia link" e incollare altrove;
  aprire i controlli del sito e vedere dove cade il popup; scrivere un indirizzo lungo e controllare che
  il campo non cambi misura; Tab e Invio sui pulsanti. When Tore reports it green, the spec becomes
  `Implemented`.
