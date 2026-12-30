# 082 Address edit popup: tasks

| | |
|---|---|
| Status | Approved by Tore, 2026-11-30 (design, D-1 to D-4 answered); amendment of 2026-12-08 (AC-25, issue #478) approved by Tore, 2026-12-08; amendment of 2026-12-30 (Marea) approved by Tore, 2026-12-30 |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/address-edit-popup` from `origin/main` (minor version bump, T10). Test-first (NFR-3): each
`auto:` test is written and seen to fail before the code, each `live:` scenario is written before the feature it
proves (T8 starts with T5). Every task ends green on its own tests and on `make check`. Each task is one
`vivarcdi-implementer` in its own worktree from the same base commit and one commit, integrated into the feature
branch with `git cherry-pick`.

## Order and parallel work

```text
T1 selectors + option + config ----+
T2 AddressFieldPanel placement ----+--> T3 freeze + restore ----+--> T5 window + info icon ----+
T4 AddressEditTrigger -------------+                             +--> T7 wiring + option off ---+--> T9 lab run --> T10 docs + version --> T11 manual checklist
                                                                 T6 styles (parallel with T5) ---+     T8 live scenarios (after T1, parallel with T5/T6)
```

- **In parallel, own files, same base:** T1, T2 and T4 (disjoint files; the unit tests do not read the selector
  catalog).
- **Alone, one after the other:** T3 after T2 (same `AddressFieldPanel.ts` and its test), then T5 after T2, T3 and
  T4 (it composes the panel and the trigger and edits `PopupWindow.ts`), then T7 after T5 and T1 (wiring), then
  T9. T6 runs in parallel with T5 (styles only, disjoint files). T8 is written after T1 and may run in parallel
  with T5 and T6: it is the red-first live battery.
- **Lead only:** T9 (with Tore's agreement, `npm run live`), T10 (docs and version), T11 (the Italian checklist of
  AC-22). The live scenarios need a machine with Vivaldi and a desktop session (spec 046); ask Tore before
  `npm run live`.
- The option stays `false` in `src/config.json` through every task (T1, T7): the panel is on only when a lab run
  or Tore turns it on (Q-9, AC-22).

## Tasks

- [x] **T1. Selectors, option and config.** Files `src/selectors/8.1.json` (`tabAddressField`, `tabAddressInput`,
  `addressToolbar`, `omniDropdown`, `addressNativeControls`, values in the design),
  `tests/live/selector-states.json` (the five entries), `AddressActionsOptions.ts` (`addressEdit:
  Option.boolean(false)`, Q-9) and `src/config.json:85-92` (`"addressEdit": false`). No `auto:` test of its own:
  it is proven by `shipped config fits every module schema` (`ShippedConfig.test.ts`) and by the selector check
  (`SelectorCheck.test.ts`), which must be green and list the new keys. Runs in parallel with T2 and T4.
- [x] **T2. `PopupPlacement` over mode and `AddressFieldPanel` placement (AC-2 placement, AC-3, AC-4).** Files
  `PopupPlacement.ts` (the `align: 'over'` input, default `'below'` unchanged), `AddressFieldPanel.ts` (the
  constructor's validation and capture, `place()` of the width and the side, the room property), its test, and
  `PopupPlacement.test.ts` for the unchanged `'below'` behavior (the three tests of 081 stay green). Test first,
  verbatim: `address edit popup opens over the pill without moving the layout` (the panel's top-left on the
  pill's); `address edit popup width is the larger of the pill and the minimum` (231 → 240, 348 → 348, capped to
  the window); `address edit popup aligns to the end for a sidebar on the right`. The anchor of every placement
  is the live toolbar rect plus the captured offset (design). Runs in parallel with T1 and T4; T3 follows it.
- [x] **T3. The toolbar freeze and the exact restore (AC-23).** Files `AddressFieldPanel.ts` and its test. Needs
  T2 (same files). Test first, verbatim: `address edit popup freezes the toolbar height and restores it` (the
  measured `min-height` written at open; a Vivaldi rewrite re-applied through one frame and not by a timer; on
  release each written property of the field, the input and the toolbar comes back with its value and priority,
  and a property that was absent is removed). Then the constructor's capture, the write with `!important` where
  measured, the `MutationObserver` on the toolbar through one `FrameTask`, and `release()` that cancels the frame
  and disconnects the observer before restoring. Runs alone, after T2.
- [x] **T4. `AddressEditTrigger` (AC-2 activation).** Files `AddressEditTrigger.ts` and its test. Needs T1 only
  for the selector values (tests use literals). Test first, verbatim: `address edit popup opens over the pill without moving the layout` (a trusted press on the field opens with the field as anchor; a press on our 078
  group, our info icon, `SiteInfoButton` or `BookmarkButton` opens nothing; the `focusin` of the focus shortcut
  opens; nothing while `isOpen()`; `stop()` removes both listeners and leaves none). Then the two document
  listeners, the ignored-press mark cleared on the next task through `Timers`. Runs in parallel with T1 and T2.
- [x] **T5. `AddressEditPopupWindow`, `AddressEditInfoButton` and the base hooks (AC-1, AC-5, AC-6, AC-7, AC-8,
  AC-9, AC-10, AC-12).** Files `AddressEditPopupWindow.ts`, `AddressEditInfoButton.ts`,
  `src/modules/addressactions/popups/PopupWindow.ts` (the `address` kind, `closeControl`, `releaseContent`),
  `PopupWindowParts.ts` (`PopupKind`), the three popup tests and the fakes they need. Needs T2, T3 and T4. Test
  first, verbatim: `address edit popup window extends popup window and implements every hook`;
  `address edit popup selects the whole url on open`; `address edit popup shows the top row and highlights the first suggestion` (the node is the native field, the info button is in it and opens the site window with the
  field as anchor); `address edit popup closes on outside press, escape and a second window`;
  `address edit popup hands the chosen address to vivaldi and closes` (Enter and a dropdown click close and are
  not prevented); `address edit popup close leaves nothing behind` (the info button, the listeners, the
  attributes; a second open clean); `address edit popup keyboard enter arrows and escape` (Enter and the arrows
  not prevented, Escape prevented, closed and `page().focus()`, Tab closed and not prevented);
  `address edit popup failure logs and falls back to the native field` (a missing input; missing elements before
  any write; `logger.error`; the field's style untouched). Then the hooks, the two own listeners, the info
  button's lifecycle in `reveal`/`releaseContent`, `dismiss()` that blurs the input, and the base class's two
  protected members with their defaults (081's two windows unchanged). Runs alone, after T3; T6 and T8 may run in
  parallel.
- [x] **T6. Styles (AC-11, AC-14).** Files `src/styles/address-actions.scss`, `src/styles/_tokens.scss`,
  `tests/styles/AddressActions.test.ts`. Needs T1 (no code of T5 for the selectors: the tokens are names). Test
  first, verbatim: `address edit popup hides the pill buttons while open and restores them` (the rule of the
  address kind hides the 078 group with `visibility: hidden`, not `display: none`);
  `address edit popup animates opacity and transform only and honors reduced motion` (the
  address kind sets `--vivarcdi-popup-from: none`; the shared entering/leaving rule animates only `opacity` and
  `transform`; reduced motion off). Then the panel look (background, border, radius, shadow from the tokens; a
  new `$paper-fallback` in `_tokens.scss` for the light background), the info icon's place, the dropdown cap
  with `--vivarcdi-address-panel-room`, and the fade-only rule. Runs in parallel with T5 (disjoint files).
- [x] **T7. Wiring, the module option and the off switch (AC-13).** Files `AddressActionSet.ts` (builds the
  window and the trigger when `addressEdit` is on, with the parts of the field, input, toolbar, page and the same
  `SiteSettingsPopupWindow`; its new `start()` starts the trigger, `stop()` stops the trigger and both windows),
  `AddressActions.ts` (the early return at lines 43-45 also tests
  `addressEdit`), `AddressActions.test.ts`. Needs T5 and T1. Test first, verbatim: `address edit popup option off leaves the native field` (option `false`, the default: no trigger listener on the document, no window, no info
  icon, the field untouched; with only `addressEdit` on the module still starts; `stop()` removes what it added).
  Then the wiring; the option stays `false` in `src/config.json`. Runs alone, after T5.
- [x] **T8. Live scenarios, red first (AC-15, AC-16, AC-17, AC-18, AC-19, AC-20, AC-21, AC-24).** Files
  `tests/live/scenarios/addressEdit.ts` (the helper of the design) and the eight scenarios of the design,
  `spec: '082'`:
  `address edit popup opens over the pill outside the sidebar`,
  `address edit popup keeps a narrow sidebar still`,
  `address edit popup keeps the sidebar still`,
  `address edit popup closes and the pill returns without a jump`,
  `address edit popup submits an address and the tab navigates`,
  `address edit popup is placed for the right, compact and bottom bars`,
  `address edit popup follows a resized browser window`,
  `address edit popup keeps the native dropdown unclipped and driven by the keyboard`.
  Needs T1 (selectors). Written before T5 is merged and red on it; reuses `addressPopups.ts` and
  `popupWindows.ts`. The scenarios restore the toolbar lists, the bar width, the position and the window size
  in a `finally`; they run with `--only 082` and do not carry the extension fixture (the panel needs no
  extension; the row-group check of AC-16 uses the site controls button only). May run in parallel with T5 and
  T6. Tore's agreement before `npm run live`.
- [x] **T9. Lab run.** Lead with Tore's agreement: `npm run live --only 082` on a fresh lab Vivaldi, then the
  scenarios of 078, 080 and 081 as regression. Record in this file what passed, on which commit, and every
  failure with its class (product, scenario, lab). The panel is observed with the option on by a temporary
  `src/config.json` in the lab worktree only, or by turning the option on in the lab profile; the shipped config
  keeps `false`. Re-measure the points the design leaves open: the dropdown cap in a short window, the Escape
  after which no dropdown remains, the focus shortcut, the compact expand, the right sidebar and the resize.
- [x] **T10. Docs and version.** Owned by the lead. Read the version on `main` right before the merge; minor bump
  on `features/address-edit-popup` in `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`;
  check with `npm run release -- check --base origin/main --branch features/address-edit-popup`;
  `docs/architecture.md:110` gains the address panel; the spec's Status to `Implemented` and the README row when
  T11 is done. The option stays `false` in the shipped config until T11.
- [x] **T11. Manual check (AC-22).** Lead only, after T9 and T10. The Italian checklist under
  `~/Desktop/sonde-vivarci/082-address-edit-popup/verifica.md`: AC-22, with the option on, Tore clicks the address
  in a narrow sidebar (about 190 and 243 px), on the left, on the right and in compact: the panel over the pill,
  the URL selected, Vivaldi's list below and unclipped, the sidebar still, the info icon opening the site
  settings, the close ways (outside press, Escape to the page, Tab, a choice, Enter) with no jump on close; and
  the focus shortcut. When Tore has checked it, the option is turned on with a one-line change (`addressEdit:
  true`) in a small fix branch, not in this one. Tore reports AC-22 passed on 2026-12-01; the option is turned
  on in `fix/enable-address-edit-popup` (0.79.1).

## Manual check and activation of 2026-12-01 (T11)

Tore checked AC-22 on the installed 0.79.0 with `addressEdit: true` and reports it passed. The activation PR
turns the option on in `src/config.json` (the only change to behavior), sets the spec to `Implemented`, and
bumps the version to 0.79.1 on `fix/enable-address-edit-popup`.

## Lab run of 2026-12-01 (T9)

Vivaldi 8.3.4191.47, macOS, a throwaway profile, `npm run live -- --only 082` with `addressEdit: true` in the lab
worktree only (the shipped config stays `false`). The final run passes all eight scenarios, exit code 0:

| Scenario | Result |
|---|---|
| address edit popup closes and the pill returns without a jump | pass |
| address edit popup follows a resized browser window | pass |
| address edit popup is placed for the right, compact and bottom bars | pass |
| address edit popup keeps a narrow sidebar still | pass |
| address edit popup keeps the native dropdown unclipped and driven by the keyboard | pass |
| address edit popup keeps the sidebar still | pass |
| address edit popup opens over the pill outside the sidebar | pass |
| address edit popup submits an address and the tab navigates | pass |

What the runs found, and its class:
- **Lab (tooling).** The runner used to launch Vivaldi with the throttling of occluded and background windows on and
  without bringing it to the front. An unfocused window froze the panel's fade at `opacity: 0` (state `entering`),
  delayed the compact width and made `Runtime.evaluate` time out intermittently ("got no answer"). `LiveOptions`
  now passes `--disable-backgrounding-occluded-windows`, `--disable-renderer-backgrounding`,
  `--disable-background-timer-throttling` and `--lang=en-US`, and `LiveRun` sends `Page.bringToFront` (commit
  2b62a487). The two early runs with "got no answer" are classified lab and did not reproduce afterwards.
- **Product.** Closing on the Enter `keydown`, even in a microtask, blurred the input before Vivaldi acted: the tab
  stayed on `file:///` and AC-19 failed. The window leaves the `keydown` untouched and closes on the captured
  `keyup` in a microtask (commit 72bc06f4); the submit and keyboard scenarios then navigate.
- **Scenarios** (commit 491d96c5): wait for the panel state `open` instead of a fixed 300 ms; grid the
  `.OmniDropdown-Collection` (the `.OmniDropdown` starts on the field row); read the highlight from the listbox's
  `aria-activedescendant`; in the narrow and compact checks wait for the 078 group, not the site-controls button
  that is absent on `file:///`; require the right overhang only when the panel is wider than the pill (at 360 px it
  is not); open the bottom case by focusing the field, which is not clickable at its centre there; wait until the
  field reads the typed address before Enter.

Regression runs of 078, 080 and 081 with `--extension tests/live/fixtures/extension` (a first run without the fixture
is a lab invocation flaw and is discarded). Six failures, none in 082 and none reachable from this branch, whose
`addressEdit` option is off by default and whose shared `PopupWindow` changes keep the 081 unit tests green:
`address buttons open their popup with a narrow bar`, `extension shortcut opens the extension action`,
`both popup windows close by outside click and by the close button` and `popup window closes and leaves #browser as it
was` concern the extension popup and the outside click, the lab limitation already noted in 081 (a click over the page
may not close it); `site info popup floats above the page` fails on `[right]`, the right sidebar of 080 whose T7 is
still open; `popup window is placed for the right, compact and bottom bars` fails on `[bottom]`, the 081 bottom case.
A control run on `origin/main` is the way to attribute them if a change to 078/080/081 is planned.

Measured here and left open by the design: the dropdown cap in a 900x400 and a 760x560 window holds; Escape leaves
no dropdown and gives the page the focus; the right sidebar, compact and the resize behave; the focus shortcut is
proven only programmatically, not through its key binding.

## Amendment of 2026-12-08: the info icon takes the press (AC-25)

Branch `fix/info-icon-press` from `origin/main` (patch version bump, T15). Spec and design amendments approved by
Tore on 2026-12-08. The live scenario of AC-25 is already in the repository (it fails until T12 lands, by
design); the wrapper it replaces is T13.

- [x] **T12. Token and rule.** `src/styles/_tokens.scss` (`$address-panel-info-z-index: 3`) and the info rule in
  `src/styles/address-actions.scss`; the styles test in `tests/styles/AddressActions.test.ts` is written first
  and seen to fail on the rule without `z-index`. Re-measure Vivaldi's `z-index` on the lab before choosing the
  value (Tore's agreement, the unrun probe of the analysis); if it is not 2, the token changes and the test's
  threshold follows the measure.
- [x] **T13. The live helper and its tests.** Remove the "known failure, issue #478" wrapper from `openSiteInfo`
  in `tests/live/scenarios/siteInfo.ts` and the two wrapper tests in `tests/live/SiteControlsScenario.test.ts`.
- [x] **T14. Docs.** A line in the T12 section of `specs/096-site-controls-panel/design.md` recording that #478 is
  fixed by this amendment; tick these tasks.
- [ ] **T15. Version.** Patch bump in `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`,
  read from `origin/main` right before the bump;
  `npm run release -- check --base origin/main --branch fix/info-icon-press`.
- [ ] **T16. Lab.** `npm run live` with Tore's agreement: AC-25 and the 16 scenarios of 081 and 096 that failed on
  #478, on the left, right, compact and bottom bars. Tore clicks the icon himself (AC-22 covers the panel).

## Amendment of 2026-12-16: the page focus during the opening (AC-28)

Branch `fix/082-info-icon-trace` (patch version 0.109.15).

- [x] **T17. Test and fix.** Reached `main` with #625 (080 AC-50); merged here. `tests/modules/addressactions/popups/PopupWindow.test.ts` (written first, seen to fail)
  and `PopupWindow.#onPage`: the page focus closes the window only once the native popup is engaged.
- [x] **T18. Version and changelog.** 0.109.15 in `package.json`, `package-lock.json` and
  `installer/vivarcdi/__init__.py`; entry in `CHANGELOG.md`.
- [x] **T20. Live check of AC-28.** The scenario that closes the popup when the page takes the focus once it is open,
  with `tests/live/scenarios/pageFocus.ts`. A scenario that forced the focus while the popup opened was tried and
  dropped: Vivaldi's own popup then hands the focus back to the page after it is engaged, which closes the window by
  design, so the race of the opening is covered by the unit test only.
- [x] **T21. Second press (AC-29).** `SiteSettingsPopupWindow` presses the native button again after 300 ms when no
  native popup appeared and the window is still open; three unit tests in `SiteSettingsPopupWindow.test.ts`. The
  scenarios that follow the page focus give the focus back to the interface (`releasePage`) and check that the
  popup stays closed.
- [x] **T19. Lab.** Full catalog green on `f70f8293` (run 49831630194: 157 pass, 18 not checked, 0 fail; the three scenarios of the pair repeated 3 times). Full `npm run live` on the branch with Tore's agreement: AC-25 and the scenarios of 081 and 096
  that open the site info.

## Amendment of 2026-12-30: Marea

Approved by Tore, 2026-12-30, in chat. Branch `features/082-marea` from `origin/main` (minor version bump, T29), with T9 and T10 of
[119](../119-address-bar-icons/tasks.md). Test-first: each check is written and seen to fail before the code. The live
lab runs on GitHub only. The tasks run in order, one commit each.

- [x] **T22. The live checks first.** The new scenarios of AC-27, AC-30, AC-31, AC-33, AC-34 and AC-35, and AC-18 with
  text typed and the list open. Done when one lab run shows each of them red for the expected reason.
- [x] **T23. The placement.** `AddressFieldPanel`: 560 px, 62 px row, direction, `bottom`, room, `flags()`, the writes of
  FR-15; `#correct` and its test go. Satisfies AC-3, AC-26, AC-33 and AC-27 (FR-3, FR-15, FR-19).
- [x] **T24. The surface.** Tokens, `address-actions.scss`, `pageLoadTicker` in the selectors and the styles tests: size,
  radius, list, water, upward order, badge, loading counter. Satisfies AC-30, AC-31 and AC-35 (FR-16 to FR-18).
- [x] **T25. The search icon.** `AddressIcons.search`, `AddressEditSearchIcon` and its creation and removal by
  `AddressEditPopupWindow`. Satisfies AC-32 (FR-18).
- [x] **T26. The press that opens.** `AddressEditTrigger` prevents the first `mousedown` after the press that opened the
  panel, and only that one. Satisfies AC-34 (FR-5).
- [x] **T27. Leaving.** Escape not prevented, with the 0 ms timeout; `dismiss()` closes Vivaldi's list, except after a
  choice or a submit. Satisfies AC-10 and AC-18 (FR-7, FR-8).
- [x] **T28. Lab.** The scenarios of 082 and 119, and those of 078, 080, 081 and 096 that open the address, on stable and
  snapshot. Screenshots of both themes, of a bar at the bottom and of a warning page are looked at. Record the runs here.
  - `0c5eb609`, specs 082, 119, 078, 080, 081 and 096: stable 8.3.4191.69 (run 52819324512) and snapshot 8.4.4255.6 (run
    52819330826), 100 checks pass and 1 fails on each. The red one, `popup window closes and leaves #browser as it was`
    (081, "Nothing matches h1 in the tab https://example.com/"), fails on `main` too (runs 52811515742 and 52811522266).
  - Address over the water: 11.31:1 in the light theme, 10.46:1 in the dark one.
  - Pictures looked at (run 52805193292): both themes, with the bar on the left, on the right and at the bottom, closed,
    open and with the list; the warning page in the light theme.
  - The scenario of AC-35 failed at the end of this selection because the first tab of the lab stays on the state
    `secure` for every page, also on `main` (run 52817591892). It now uses a new tab, and a page on an address that is
    not the loopback one, to which Vivaldi gives no warning state. Why that tab stays on `secure` is not known.
- [x] **T29. Docs and version.** `docs/architecture.md`, `CHANGELOG.md`, the manual page of the address and its picture if
  they show the old panel, the status rows of the spec, and the minor bump read from `origin/main` right before it;
  `npm run release -- check --base origin/main --branch features/082-marea`.
