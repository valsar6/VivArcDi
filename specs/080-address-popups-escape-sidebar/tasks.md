# 080 Address field popups float above the sidebar: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Two branches, both `fix/` with a patch version change in `package.json`, `package-lock.json` and
`installer/vivarcdi/__init__.py`: `fix/site-info-popup` for T1 alone, so it can be released first (Q-3),
and `fix/address-popups` for T2 to T8 from the commit that has T1 merged. Tore asked for test-first work
(NFR-3): the red tests and scenarios come first, each later task ends green on its own tests and on
`make check`.

Order and parallel work: T1 runs first and alone (it is the quick fix and shares
`address-actions.scss` and `AddressActions.test.ts` with T4 and T5). T2 and T3 touch other files (`design.md`
and `tests/live/`) and may run in parallel with T1, each in its own `vivarcdi-implementer` worktree from the
same base commit. T4 needs T1. T5 needs T1, T3 and T4. T6 runs alone after T5, only if the lab asks for it.
T7 needs T2, T5 and, if built, T6; T3 to T7 run one at a time on the branch `fix/address-popups`, except
that T3 and T4 can run in parallel. T10 and T11 (Q-7, amendment of 2026-11-29) are two parallel tasks, each in its own `vivarcdi-implementer` worktree from the commit of that amendment: T10 touches `address-actions.scss`, its test and `addressPopups.ts`; T11 touches `column-scroll.scss`, its test and the scenarios; they run before T8 and T9 and merge on `fix/address-popups` one after the other. T8 is owned by the lead. T9 is last.

- [x] **T1. Quick fix: the collapse keeps the popup (FR-1, AC-1).** Branch `fix/site-info-popup`. Rewrite the
  test `address actions collapse the native icon without display none`
  (`tests/styles/AddressActions.test.ts:27-33`) as `address actions collapse the native icon and keep its
  popup visible`, see it fail on `opacity: 0` and `overflow: hidden`, then change the rule of
  `src/styles/address-actions.scss:55-63` and add the `.button-popup` rule as in
  [design.md](design.md#step-1-the-collapse-hides-the-icon-not-the-popup-fr-1). On the lab (ask Tore first),
  click the site-controls button and look at the popup: if it is narrower than 330 px add the `width` of the
  design to rule 2 and say so in the commit. Done when `make check` passes and the existing scenario `site
  controls opens the site info popup` still passes. Releasable alone. Done.
- [x] **T2. Lab measure: right sidebar and compact (Q-2).** On the lab, with Tore's agreement, find the
  preference value of `vivaldi.tabs.bar.position` that puts the bar on the right, the marker and bar
  width of compact mode (`CompactBar.run`), and the x ranges of the sidebar and of the bookmark popup in
  each, with `npm run live -- --probe <file>` (a file under the scratchpad, not pasted into DevTools). Fill the
  two tables of [design.md](design.md#placements-left-right-compact-q-2-ac-9) and nothing else; no
  code. Done when no "to measure" is left.
- [x] **T3. Live scenarios (red) (AC-4 to AC-8).** `tests/live/scenarios/addressPopups.ts` with the helper of
  the design (the `Placement` loop for right and compact is a stub that runs `left` until T7) and the five
  scenarios, named exactly as the criteria, each a default-exported `Scenario` with `spec: '080'`. The
  helper opens the site-info popup through our button and the bookmark popup through the pointer
  sequence on the native button, as in the design; it exports `HAS_BOOKMARK_POPUP` (compact false) and
  the scenario `bookmark popup floats above the page` loops only over the placements where it is true. They fail on current main (no popup visible, sidebar
  moves). Does not need a lab to be written; `make check` (type and lint) passes. Parallel with T4. Done: includes the retry fix and the `HAS_BOOKMARK_POPUP` flag, commit on `fix/site-info-popup`. The AC-8 scenario scrolls the list by 60 px, not 200: above about 84 px the site-controls button leaves the view (Tore accepted this for now, 2026-11-29); the AC-4 scenario checks visible, inside the window and not clipped (spec Q-6).
- [x] **T4. Unit tests (red) (AC-2, AC-3).** In `tests/styles/AddressActions.test.ts`: `popup open releases the
  sidebar overflow only with has button-popup` and `no popup keeps the tab list scroll rule`, as the design
  describes. After T1. Done when each fails for the right reason (AC-3 may already pass: it guards the
  column-scroll rule, then its red proof is a temporary unconditional release in the tokens; say so in the
  commit).
- [x] **T5. Release the overflow while a popup is open (FR-2 to FR-4).** Tokens `$address-popup` and
  `$popup-clippers` in `src/styles/_tokens.scss`, the `:has` rule in `src/styles/address-actions.scss`, then
  the lab: run the five scenarios (ask Tore first). Add an ancestor to `$popup-clippers` only if the lab
  shows a clip, and record which. Done when T4 passes, AC-4 to AC-7 pass on the lab, and AC-8 is either
  green (record "scroll offset kept, T6 not needed" in the commit) or red (T6 is needed). Result: scroll offset kept, T6 not needed. The bookmark button the scenarios click is the inner `button` of `.BookmarkButton .BookmarkButton-Button`.
- [x] **T6. Not needed. Conditional: scroll keeper (FR-5, AC-8, AC-10, Q-4).** Only if AC-8 is red after T5. First
  `tests/modules/addressactions/PopupScrollKeeper.test.ts` with `popup scroll keeper restores the tab list
  scroll after the popup closes` (red), then `src/modules/addressactions/PopupScrollKeeper.ts`, the
  `addressPopup` key in `src/selectors/8.1.json` (and `tests/live/selector-states.json`), and its start
  and stop in `AddressActions`. Done when the unit test and the scenario `tab list keeps its scroll after
  a popup closes` pass. If T5 left AC-8 green, mark this task "not needed" and tell the lead to mark AC-10
  `n/a`. Result: not needed, AC-10 is `n/a` in the spec.
- [ ] **T7. Right sidebar and compact mode (Q-2, AC-9).** With the values of T2, make `inPlacement` of the
  helper real for `right` and `compact`, and let the five scenarios run the loop. Fix a failure only if it
  is a style of step 1 or 2; if A cannot work on a placement, stop and report: that is the follow-up spec
  for option B (Q-1), not part of this one. Done when the five scenarios pass in all three placements
  on the lab, except `bookmark popup floats above the page`, which runs in left and right only
  (`HAS_BOOKMARK_POPUP`, AC-6 is `n/a` in compact).
- [ ] **T10. Defect 1: the narrow bar (FR-7, AC-11, F1).** Parallel with T11. First the red `auto:` tests
  `narrow address field shows only the site controls button inside the field` and `address actions narrow
  rules start from the narrow tab bar` in `tests/styles/AddressActions.test.ts` (seen to fail), then the
  SCSS in `src/styles/address-actions.scss` scoped by `$narrow-tab-bar` (copy-link hidden, group centred in
  the field), then the scenario `site controls button is reachable in the narrow bar` (`spec: '080'`) and
  the removal of the native-click fallback of `openSiteInfo` in `tests/live/scenarios/addressPopups.ts`, so
  AC-4 uses a real click in compact. Done when the unit tests and the scenario pass (ask Tore before running
  the lab) and `make check` passes. Names unique in `tests/` (checked).
- [ ] **T11. Defect 2: the hover-expand clip (FR-8, AC-12, S1).** Parallel with T10. First the red `auto:`
  tests `column scroll beats the hover expand clip with no popup open` and `column scroll hover rule yields
  to the popup release` (with the specificity fixture string of Vivaldi's selector, see the design) in
  `tests/styles/`, seen to fail, then the rule in `src/styles/column-scroll.scss`, then the scenario `tab
  list scrolls in the compact bar` (and AC-7 and AC-8 looping over left, right and compact, with the early
  return that skips AC-8 silently removed) in `tests/live/scenarios/`. Done when the unit tests and the
  scenarios pass on the lab (ask Tore first) and `make check` passes.
- [ ] **T8. Docs and version.** Owned by the lead; now only a re-read of the version on main right before the merge (T10 and T11 add no bump of their own): patch version bump on both branches, checked with
  `npm run release -- check --base origin/main --branch fix/site-info-popup` and the same for
  `fix/address-popups`; `docs/architecture.md` only if T6 built the keeper; Status of the spec to
  `Implemented` and the README row when T9 is green.
- [ ] **T9. Manual check.** Italian checklist for AC-9 under
  `~/Desktop/sonde-vivarci/080-address-popups-escape-sidebar/`: con la barra a sinistra, poi a destra, poi
  nella Breaking wave compatta, aprire con il campo indirizzo nella barra delle schede il popup delle
  informazioni del sito (pulsante dei controlli) e il popup dei segnalibri (nella Breaking wave compatta solo quello delle informazioni del sito: il
  pulsante dei segnalibri li' e' nascosto); verificare che si aprano sotto
  il pulsante, sopra la pagina, piu larghi della barra se serve, che la barra e le schede non si muovano e
  che la lista non scorra; chiuderli con clic fuori e con Escape e vedere che la lista torni dov'era;
  con molte schede aprire un popup e guardare che la lista non sbordi in modo brutto sotto la finestra;
  nella Breaking wave compatta passare il mouse sulla barra, cliccare il pulsante dei controlli del sito (deve aprire il popup, e il pulsante copia link non c'e') e scorrere la lista delle schede con molte schede; controllare che con la barra in alto o in basso e con il campo nella barra principale nulla cambi. When
  Tore reports it green, the spec becomes `Implemented`.
