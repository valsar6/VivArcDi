# 081 PopupWindow: tasks

| | |
|---|---|
| Status | Approved by Tore, 2026-11-30 (design, D-6 = yes). Start from the HEAD of `features/popup-window` |
| Amendment | 2026-12-07 (T21 to T26, issue #453): approved by Tore, 2026-12-07 (design and tasks) |
| Revision | 2026-12-07 (T27 to T32, issue #453 reopened): approved by Tore, 2026-12-07 (design and tasks) |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/popup-window` from `origin/main` (minor version bump, T12). Test-first (NFR-3): each
`auto:` test is written and seen to fail before the code, each `live:` scenario is written before the
feature it proves (T11 runs before T6 and T7). Every task ends green on its own tests and on `make check`.
Each task is one `vivarcdi-implementer` in its own worktree from the same base commit and one commit,
integrated into the feature branch with `git cherry-pick`.

## Order and parallel work

```text
T1 PopupPlacement ----+--> T4 ExtensionPopupTransform ----+
                      +--> T5 PopupWindows + PopupWindow -+--> T6 Site window ----+
T2 selectors (lab) ---+--> T8 styles                      +--> T7 Extension window +--> T9 wiring + lab
T3 spike S-4: NOT NEEDED           T11 live scenarios (red) before T6, T7        |
                                                                   T10 PopupHost: NOT NEEDED; T15 PopupCloseButton (v1, after T5 and T7)
T12 docs + version (lead) -> T13 lab run (lead + Tore) -> T14 manual checklist (lead)
```

- **In parallel, own files, same base:** T1 and T2. Then T4, T5 and T8
  together (T4 needs T1; T5 needs T1; T8 needs T2; disjoint files).
- **Alone, one after the other:** T6, then T7 (both edit `AddressActionSet.ts` and the action files), then
  T9 (wiring in `AddressActions.ts`).
- T11 is written against the helpers of `addressPopups.ts` and may run in parallel with T4 and T5.
- T3 and T10 are cancelled (D-1, D-2). T15 is mandatory (D-6 = yes) and runs after T5 and T7 (the base class creates the button, the windows give it the corner), before T9.
- T16 runs alone after T9 (AC-9 and AC-35 amended on 2026-11-30).
- T17 and T18 run in parallel (own worktree, same base, disjoint files); T19 runs alone after T17. T12 and T13 follow them, T13 re-runs the corrected and extended scenarios.
- T20 runs alone after T19 (same `PopupWindow.ts`; T19 is already on the branch). T12 and T13 follow it; T13 re-runs `both popup windows close by outside click and by the close button` and `popup window closes and leaves #browser as it was` with a real click on the page.
- T12, T13 and T14 are owned by the lead. T2, T9 (lab part) and T13 need the lab and Tore's agreement
  before `npm run live` runs.

## Tasks

- [x] **T1. `PopupPlacement` (AC-2, AC-3, AC-4).** Done in `6ac95041`. Files `src/modules/addressactions/popups/PopupPlacement.ts`
  and `tests/modules/addressactions/popups/PopupPlacement.test.ts`. Write the three tests of the design
  (`popup placement puts the window below the anchor`, `popup placement flips above and clamps in the
  window`, `popup placement aligns to the end for a sidebar on the right`) with plain numbers, see them
  fail, then implement `PopupPlacement.compute` with the gap 4, the margin 8 and `maxHeight`. No DOM.
- [x] **T2. Selectors measured on the lab.** Done in `0feb3029`. With Tore's agreement, in a throwaway worktree on the lab
  (Vivaldi 8.3.4191.47) read `div.extension-popup`, the real site-info popup and the bookmark popup (done once on 2026-11-30, see
  the spec, "Lab findings of T2"). Add `siteInfoPopup`, `bookmarkPopup`, `extensionPopup` and `tabStrip` to
  `src/selectors/8.1.json`, extend `tests/live/selector-states.json` and
  `SelectorCheck.test.ts`; leave `addressPopup` in place (it goes in step 2 of Q-1). The values are those measured on 2026-11-30 (design, "Selectors"); T2 adds them, plus `tabStrip`, and re-checks them
  on the lab. The arrow is not an element: it is the pseudo-elements `::before` and `::after` hidden by CSS.
- [x] **T3. Spike S-4: the real site popup under `#app`.** Not needed (D-1, D-2): Tore decided on 2026-11-30 that
  the popup stays in place; nothing is moved. Cancelled, id kept.
- [x] **T4. `ExtensionPopupTransform` (AC-23 to AC-28).** Done in `af5b0728`. Needs T1. Files
  `src/modules/addressactions/popups/ExtensionPopupTransform.ts` and
  `tests/modules/addressactions/popups/ExtensionPopupTransform.test.ts`, with a fake node that records every
  style write. The six tests, named verbatim, first: `places by translate and never writes left top or
  anchor position`; `places again after a Vivaldi rewrite within 1 px` (the numbers of S-3: left 1134 to 934,
  window 1440 to 1240, anchor unchanged, then back); `clamps inside the window`; `release leaves the node
  style as found` (also with a `translate` that was there before); `second open leaves nothing from the first`;
  `without a node does nothing and throws nothing` (null and disconnected). Then implement the class of FR-10.
- [x] **T5. `PopupWindows` and `PopupWindow` (AC-1, AC-5, AC-6, AC-7, AC-10; no Escape listener in v1).** Done in `47c31d9a`. Needs T1. Files
  `PopupWindows.ts`, `PopupWindow.ts`, `tests/.../popups/PopupWindows.test.ts`, `PopupWindow.test.ts`, and the
  fake concrete window in `tests/.../popups/fakes.ts`. Tests first, verbatim (no Escape test in v1: AC-30 and AC-31 are the second iteration), `popup window is abstract and both
  concrete windows extend it` (the second half is finished in T6 and T7: the test lists the classes and is
  completed there), `popup window places again on resize in one frame`, `popup window close leaves nothing
  behind` (no element, listener, observer, style or attribute), `popup window closes on outside press,
  second click and a second window`, `popup window failure logs and
  falls back to the native popup`. Implement the template method of the design, `FrameTask` for one placement
  per frame, `MutationObserver` that ignores its own write.
- [x] **T6. `SiteSettingsPopupWindow` and the command contract (AC-8, first half of AC-1).** Done in `ab092d95`. Needs T2, T5, T11.
  Files `SiteSettingsPopupWindow.ts`, `AddressAction.ts` (`run(anchor)`), `AddressButton.ts`,
  `SiteControlsAction.ts`, `FloatingPopup.ts` (selector `bookmarkPopup`, step 1 of Q-1) and their tests,
  including `address actions open their popup window with the button as anchor` in
  `SiteControlsAction.test.ts` and the existing `FloatingPopup.test.ts` for the bookmark popup. The window
  places the popup in place (D-1) with the 080 custom properties and the rule `#{$floating-popup}`.
- [x] **T7. `ExtensionSettingsPopupWindow` (AC-9, AC-22, second half of AC-1, AC-8 for the extension).** Done in `edce1c8d`. Needs
  T2, T4, T5, T6 and T11. Files `ExtensionSettingsPopupWindow.ts`, `ExtensionShortcutAction.ts` and tests,
  including `extension shortcut without a popup shows no popup window`, `address actions open their popup
  window with the button as anchor` in `ExtensionShortcutAction.test.ts` and `extension popup window writes
  only translate and not left or top` and `extension popup window closes by a synthetic outside press on
  request` (AC-32: the five events `pointerdown`, `mousedown`, `pointerup`, `mouseup`, `click` on the tab strip). It composes `ExtensionPopupTransform` and sets the attribute that
  hides the arrow.
- [x] **T8. Styles (AC-17).** Done in `81c5b273`. Needs T2. Files `src/styles/address-actions.scss`, `src/styles/_tokens.scss`,
  `tests/styles/AddressActions.test.ts`. Test first: `popup window animates opacity and transform only and
  honors reduced motion`. Then the tokens (120 ms, 80 ms, 4 px), the state rules, the flip and right-bar
  variants of the slide (C-5, C-6, C-8), the arrow rule of the extension popup, and the reduced-motion media
  query.
- [x] **T9. Wiring and the lab check of D-3.** Needs T6, T7, T8. `AddressActionSet.ts` builds the two windows
  with the shared `PopupWindows`, `AddressActions.ts` creates and stops it. On the lab, with Tore's
  agreement, check whether a synthetic outside press closes the extension popup (D-3) and whether the exit
  animation shows (D-4); write the result in the commit message of the task and report it. Adjust `dismiss`
  of the extension window if needed, with its test. Measure risk R-3 of the design (the site popup does not close on a press over the page webview) and choose how the outside click closes it; report measured against inferred.
  T9 lab fixes (AC-36, AC-37): `#onPress` ignores untrusted presses (the native click of `reveal` closed the window); the site popup gets `--vivarcdi-popup-max-height` (room below or above the button, floor 120 px) and `max-height: min(...)`; the side comes from the selector `sidebarEnd`, not from a half-window guess.
- [x] **T10. `PopupHost`.** Not needed (D-1, D-2): no host and no `app` selector in v1. Cancelled, id kept.
- [x] **T11. Live scenarios, red first (AC-11 to AC-16, AC-18, AC-19, AC-21, AC-33).** Done in `c4c1af4e`. Needs T2 (for the selectors).
  The ten scenarios of the design table (AC-11 is `site settings window opens under its button and clear of the tab strip`, renamed on 2026-11-30) (the amendment adds `both popup windows close by outside click and by the close button`, AC-33) in `tests/live/scenarios/`, `spec: '081'`, names verbatim, reusing
  `addressPopups.ts` (placements left, right, compact; narrow bar 360, 480 and 680 px; bottom bar; resized
  window; a long list that scrolls). They fail before T6 and T7 and pass after T9. AC-33 clicks outside (on the tab strip and over the page webview, risk R-3) and presses the close button.
- [x] **T12. Docs and version.** Owned by the lead. Read the version on `main` right before the merge; minor
  bump on `features/popup-window` in `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`;
  check with `npm run release -- check --base origin/main --branch features/popup-window`; `docs/architecture.md`
  only if it lists the module's classes; Status of the spec to `Implemented` and the README row when T14 is
  done.
- [ ] **T13. Lab run.** Lead with Tore's agreement: `npm run live` in groups with a fresh Vivaldi, the ten scenarios of 081 and those of 080 as regression; record the result in this file as 080's T7 did, and name
  any failure that also happens on `main`.
  Partial (not ticked). Vivaldi 8.3.4191.47, lab runs of 2026-11-30, `--only` groups, fixture extension.
  On eae98320 and 3aa174ef the popup-window, extension-follow, sidebar-still (right), scroll-follow and
  resize scenarios passed. Still red: the two page-click scenarios (the lab's CDP click on the page sends no
  `blur` while the extension popup is open; real Vivaldi to be measured by Tore), the bottom placement of
  `popup window is placed for the right, compact and bottom bars` (the `siteInfoPopup` selector misses the
  popup with the bar at the bottom), and the two failures that also happen on `main`: #343 and the
  755/754 px rounding. e4c7a1d7 (waits for the 5 s give-up and the permanent `narrow` bottom bar) was not re-run.
  The full battery was not run locally, by Tore's choice: the pipeline and the PR check it.
  2026-12-07: the two page-click scenarios now click inside the page (`clickInPage`, e7fd846c on
  `test/423-live-scenarios`); Tore confirmed that a real click closes the extension popup. The bottom placement is
  T21 to T25.
- [ ] **T14. Manual check (AC-20).** Lead only. The Italian checklist under
  `~/Desktop/sonde-vivarci/081-popup-window/verifica.md`: AC-20, the site-controls and the extension buttons
  with the sidebar left, right and compact: open under the button, above the page, sidebar still, closing by a
  click outside and by the close button, with the animation of the cases. Escape (AC-29) is Tore's own probe,
  second iteration, not in this checklist. The 480 px popup is issue #346, not here.
- [x] **T15. `PopupCloseButton` (AC-34), mandatory (D-6 = yes).** Done in `1028ec97`. Needs T5 and T7. Files `PopupCloseButton.ts`,
  `tests/modules/addressactions/popups/PopupCloseButton.test.ts` and a few lines in `address-actions.scss`. Test
  first, verbatim: `popup close button closes its window and is reachable by keyboard` (click and keyboard
  close the window, `aria-label` present, a sibling overlay and not a child of the native node, removed on
  close). The base class creates it in `open()` and removes it in `release()`; it sits at the top right corner
  of the placed popup and uses the animation rule of T8.
- [x] **T16. Timeout and notice for an extension without a popup (AC-9, AC-35).** Needs T5, T7 and T9 (the
  wiring that gives the windows their dependencies). Files `PopupWindow.ts`, `ExtensionSettingsPopupWindow.ts`,
  `AddressActionSet.ts` and their tests. Test first, verbatim: `popup window closes and notifies when no popup
  appears within 5 seconds` in `PopupWindow.test.ts` (fake `wait`, fake notice board; also the case where the
  popup appears in time: timer cleared, no notice), and the AC-9 test `extension shortcut without a popup
  shows no popup window` kept as it is. Then the named constant `POPUP_WAIT_MS = 5000`, the `missingNotice`
  getter (extension: `This extension has no popup`; site: `null`), the optional `notices` and `wait`
  dependencies, and `context.notices` passed from `AddressActions`; the notice is `show(text, 'neutral')`.
  Runs alone, after T9 (it edits `PopupWindow.ts` and `AddressActionSet.ts`).
- [x] **T17. Close button in `#browser` (AC-38, AC-39).** Needs T15. Files `PopupCloseButton.ts`,
  `PopupWindow.ts` (passes `#browser` as the parent), `address-actions.scss`, `tests/styles/AddressActions.test.ts`,
  the tests of `PopupCloseButton` and the scenario `popup-window-keeps-the-sidebar-still.live.ts`. Test first,
  verbatim: `popup close button style rule matches where the button is inserted` (the rule
  `#browser[data-vivarcdi-active] [data-vivarcdi-popup-close]` matches the parent used, with `position: fixed`).
  Then the parent, and the scenario extended with the width of `#app` and of the webview before and while open
  (AC-39, red first on the body parent). Runs alone, before T19 (both edit `PopupWindow.ts`).
- [x] **T18. Release on a detached node and the corrected scenario (AC-28, AC-40, AC-21).** Needs T4. Files
  `ExtensionPopupTransform.ts`, its test and `tests/live/scenarios/extension-popup-follows-its-shortcut-and-leaves-no-style.live.ts`.
  Test first, verbatim: `extension popup transform releases a detached node and reopens clean`; the AC-28 test
  `extension popup transform without a node does nothing and throws nothing` keeps its name and covers null and
  `place` on a detached node. Then `release()` without the `isConnected` guard. The scenario: resize to 900 by 780,
  `transform` compared with the value at the start, a check that the reopen starts clean. Parallel with T17
  (disjoint files).
- [x] **T19. Follow a scroll of any container (AC-41, AC-42).** Needs T5 and T17 (same `PopupWindow.ts`). Files
  `PopupWindow.ts`, `PopupWindow.test.ts` and `tests/live/scenarios/popup-follows-its-button-while-the-list-scrolls.live.ts`.
  Test first, verbatim: `popup window places again when any container scrolls` (a `scroll` event gives one new
  placement per frame; capture and passive; gone after close). Then the listener in `open()` and its removal in
  `release()`. The scenario changes `spec: '080'` to `spec: '081'`. Runs alone, after T17.
- [x] **T20. Close when the page takes the focus (AC-43, AC-44, AC-45; FR-13).** Needs T19 (same `PopupWindow.ts`;
  T19 is on the branch, start from its commit). Files `PopupWindow.ts` and `PopupWindow.test.ts`; the two scenarios
  of AC-33 and AC-14 are not renamed and change only if the lab shows the page click does not close (they already
  click the page with `Driver.click`, CDP `Input.dispatchMouseEvent`). Test first, verbatim: `popup window closes
  when the page takes the focus` and `popup window stays open on a blur that does not give the focus to the page`
  (a `blur` on the fake window; `activeElement` a `WEBVIEW` outside the node closes after the deferred check; a
  `WEBVIEW` inside the node, the close button, the anchor or no webview keeps it open; the listener and the
  deferred handle are gone after close; none while closed). Then the `blur` listener on `document.defaultView`,
  the deferred check with the `wait` dependency, `close()` as the only way out, and its stop in `release()`;
  no `FrameTask`. Report, measured against inferred, whether one deferred task is enough on the lab. Runs alone,
  after T19.

## Amendment of 2026-12-07: the site popup at the bottom bar

Branch `fix/bottom-bar-popup` from `origin/main`. Test first (NFR-3), one commit each, integrated with
`git cherry-pick`. T21, T22 and T23 run in parallel (own worktree, same base, disjoint files). T24, T25 and T26 run
alone, in that order, and are the lead's. The base of T23 must hold `clickInPage` (e7fd846c), so
`test/423-live-scenarios` merges first.

- [x] **T21. Selector and lookup (AC-46, AC-48).** Files `src/selectors/8.1.json`, `tests/live/SelectorCheck.test.ts`,
  `AddressActionSet.ts`, `SiteSettingsPopupWindow.ts`, `SiteSettingsPopupWindow.test.ts`, and the fakes of
  `AddressActions.test.ts` if they need `querySelectorAll`. Tests first, verbatim: `site info popup selector matches
  the address field and the browser root`, `site popup window leaves a popup that was open before it`.
- [x] **T22. Style rule (AC-47).** Files `src/styles/_tokens.scss`, `src/styles/address-actions.scss`,
  `tests/styles/AddressActions.test.ts`. Test first, verbatim: `floating popup rule reaches a site popup on the
  browser root`.
- [x] **T23. Live scenario (AC-49).** One new file in `tests/live/scenarios/`, name verbatim: `site window at the
  bottom bar stays on a click inside and closes in each way`. It is expected to fail without T21 and T22.
- [x] **T24. Docs and version.** Lead. Patch bump read from `main` in `package.json`, `package-lock.json` and
  `installer/vivarcdi/__init__.py`; `npm run release -- check --base origin/main --branch fix/bottom-bar-popup`.
- [ ] **T25. Lab run.** Lead, with Tore's agreement: AC-49, AC-18 and the regression checks named in the spec
  amendment, with `--extension tests/live/fixtures/extension`; look at the risks of the design. Then Q-11: classify
  the extension case at `[bottom]`. A popup that opens and is misplaced comes back here; a hidden shortcut gets an
  issue against 078. Close #453 only when the site case passes.
  Run on 2026-12-07 (Vivaldi 8.3.4191.52): the site case failed and #453 was reopened. Continued by T31.
- [ ] **T26. Manual check (AC-20, bottom bar).** Replaced by T32. Lead. Add to
  `~/Desktop/sonde-vivarci/081-popup-window/verifica.md`, on macOS and on Debian, this step in Italian: "Barra delle
  schede in basso: fai clic sul pulsante dei controlli del sito. La finestra si apre sopra il pulsante e sopra la
  pagina; un clic al suo interno la lascia aperta; si chiude con un clic fuori, con il pulsante di chiusura e con un
  secondo clic sul pulsante."

## Revision of 2026-12-07: second click and inline position

Approved by Tore on 2026-12-07. Branch `fix/453-second-click-and-placement`. Test first (NFR-3), one commit each,
integrated with `git cherry-pick`. T27, T28 and T29 run in parallel (own worktree, same base, disjoint files). T30,
T31 and T32 run alone, in that order, and are the lead's.

- [x] **T27. Press on the button (AC-51, AC-52).** Files `popups/PopupAnchorPress.ts`, `PopupWindow.ts`,
  `PopupWindowParts.ts` (`followPlacement`), `tests/modules/addressactions/popups/fakes.ts` and
  `PopupWindow.test.ts`. Tests first, verbatim: `popup window stays closed on the click of the press that closed it`,
  `popup window opens on a later activation after a press with no click`.
- [x] **T28. Inline position (AC-50).** Files `src/styles/address-actions.scss`, `tests/styles/AddressActions.test.ts`.
  Test first, verbatim: `root site popup rule overrides the inline position of Vivaldi`. Adjust the existing
  one-rule test as the design says.
- [x] **T29. Live scenarios (AC-49, AC-53).** Files
  `site-window-at-the-bottom-bar-stays-on-a-click-inside-and-closes-in-each-way.live.ts` and
  `both-popup-windows-close-by-outside-click-and-by-the-close-button.live.ts`. Names unchanged. The second click is
  expected to fail without T27.
- [x] **T30. Docs and version.** Lead. Patch bump read from `main` (0.82.2 at the time of writing) in `package.json`,
  `package-lock.json` and `installer/vivarcdi/__init__.py`;
  `npm run release -- check --base origin/main --branch fix/453-second-click-and-placement`.
- [ ] **T31. Lab run.** Lead, with Tore's agreement, with `--extension tests/live/fixtures/extension`: AC-49, AC-53,
  AC-18 and the regression checks named in the first amendment of 2026-12-07. By hand or probe: the second click with
  the bar at the top, and a press on the button released elsewhere followed by Enter on it. Expected red: AC-18 at
  `[bottom]`, extension step only (Q-14). Close #453 only when the site case passes.
  Run of 2026-12-07 on 2624256f (macOS, Vivaldi 8.3.4191.52, `--only 081`): AC-49 passed; AC-18 red only at the
  expected extension step; the second click closed the site window at left, top and bottom and the extension window
  at left. AC-53 stopped at the extension window staying open after the page click, which also happens without this
  change. Open: the press released elsewhere followed by Enter was not probed.
- [x] **T32. Manual check (AC-20).** Lead. Add to `~/Desktop/sonde-vivarci/081-popup-window/verifica.md`, on macOS and
  on Debian, these steps in Italian:
  - "Barra delle schede in basso e poi in alto: fai clic sul pulsante dei controlli del sito. La finestra si apre
    attaccata al pulsante (sopra se la barra è in basso, sotto se è in alto) e sopra la pagina; un clic al suo interno
    la lascia aperta; si chiude con un clic fuori e con il pulsante di chiusura."
  - "Barra a sinistra, a destra, in alto e in basso: un secondo clic sul pulsante chiude la finestra, che non si
    riapre."
  - "Premi sul pulsante, trascina il puntatore fuori e rilascia; poi fai di nuovo clic: la finestra si apre al primo
    clic."

## Amendment of 2026-12-07 (issue #424): the click on the page with the extension window

- [x] **T33. Live scenarios (AC-14, AC-33, AC-45).** Files
  `both-popup-windows-close-by-outside-click-and-by-the-close-button.live.ts` and
  `popup-window-closes-and-leaves-browser-as-it-was.live.ts`. Names unchanged. The click on the page is given to the
  site window only.
- [x] **T34. Manual check (AC-54).** Lead. Add the step to `~/Desktop/sonde-vivarci/081-popup-window/verifica.md`.
  Confirmed by Tore on macOS on 2026-12-07; Debian is open.
