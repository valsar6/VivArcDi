# 080 Address field popups float above the sidebar: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

**Amendment of 2026-11-29 (Q-9), approved by Tore 2026-11-29.** T15 to T20 below replace the step 2 work: they
remove the overflow release and add the `FloatingPopup` component. T4 and T5 are done but the release they
built is removed by T19 (their test `popup open releases...` and the rule go); T6 stays "not needed" and
its keeper is struck from the spec; T7, T10 and T11 keep their text and their branches, and their live runs
are folded into T20. T12 to T14 are taken by the lead's work branches, so the new tasks start at T15.

**Amendment of 2026-11-30 (Q-15), approved by Tore 2026-11-30.** Issue #343: the narrow bar still drew the
extension shortcut of 078 part C, so the site-controls button overflowed the 30 px field with the fixture
extension loaded. T21 fixes it and T22 runs the scenario on the lab.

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
that T3 and T4 can run in parallel. T10 and T11 (Q-7, amendment of 2026-11-29) are two parallel tasks, each in its own `vivarcdi-implementer` worktree from the commit of that amendment: T10 touches `address-actions.scss`, its test and `addressPopups.ts`; T11 touches `column-scroll.scss`, its test and the scenarios; they run before T8 and T9 and merge on `fix/address-popups` one after the other. T8 is owned by the lead. T9 is last. Q-9 order: T15 and T16 run in parallel (each in its own `vivarcdi-implementer` worktree from the same base commit; disjoint files); T17, T18 and T19 run alone, one after the other, on `fix/address-popups` (all three touch the same styles or module files); T20 is the lead with Tore; then T8 and T9.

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
- [x] **T10. Defect 1: the narrow bar (FR-7, AC-11, F1).** Parallel with T11. First the red `auto:` tests
  `narrow address field shows only the site controls button inside the field` and `address actions narrow
  rules start from the narrow tab bar` in `tests/styles/AddressActions.test.ts` (seen to fail), then the
  SCSS in `src/styles/address-actions.scss` scoped by `$narrow-tab-bar` (copy-link hidden, group centred in
  the field), then the scenario `site controls button is reachable in the narrow bar` (`spec: '080'`) and
  the removal of the native-click fallback of `openSiteInfo` in `tests/live/scenarios/addressPopups.ts`, so
  AC-4 uses a real click in compact. Done when the unit tests and the scenario pass (ask Tore before running
  the lab) and `make check` passes. Names unique in `tests/` (checked).
- [x] **T11. Defect 2: the hover-expand clip (FR-8, AC-12, S1).** Parallel with T10. First the red `auto:`
  tests `column scroll beats the hover expand clip with no popup open` and `column scroll hover rule yields
  to the popup release` (with the specificity fixture string of Vivaldi's selector, see the design) in
  `tests/styles/`, seen to fail, then the rule in `src/styles/column-scroll.scss`, then the scenario `tab
  list scrolls in the compact bar` (and AC-7 and AC-8 looping over left, right and compact, with the early
  return that skips AC-8 silently removed) in `tests/live/scenarios/`. Done when the unit tests and the
  scenarios pass on the lab (ask Tore first) and `make check` passes.
- [x] **T15. Unit tests (red) for Q-9.** Parallel with T16 (own worktree, same base commit). In
  `tests/modules/addressactions/FloatingPopup.test.ts` the nine tests AC-13 to AC-21, named exactly as the
  spec, with the fakes of the design added to `tests/modules/addressactions/fakes.ts`; in
  `AddressActions.test.ts` `address actions start and stop the floating popup`; in
  `tests/styles/AddressActions.test.ts` `floating popup rule fixes the popup and clears its margin` and
  `no popup rule changes the overflow of the sidebar ancestors` (replaces `no popup keeps the tab list scroll
  rule`); in `tests/styles/ColumnScroll.test.ts` `column scroll hover rule does not mention the popup`
  (replaces `column scroll hover rule yields to the popup release`). Add a stub `FloatingPopup.ts` with the
  signatures and no behavior so the tests fail on assertions, not on imports. Delete the AC-2 test. Seen to
  fail for the right reason; `make check` runs but the new tests are red (say so in the commit).
- [x] **T16. Live scenarios (red) for Q-9.** Parallel with T15 (files in `tests/live/` only). Add to
  `addressPopups.ts` `scrollState`, `popupGrid` and `floatingMarks`; extend `site info popup floats above the
  page` and `bookmark popup floats above the page` (grid 25 of 25, `position: fixed`), `site info popup keeps
  the sidebar still` and the bookmark case (long list, `scrollState` equal), `tab list keeps its scroll after a
  popup closes` (three readings, scrollbar included); new `popup follows its button while the list scrolls`
  and `nothing is left over after a popup closes`, all `spec: '080'`, looping over the placements as the
  others do. Add the `addressPopup` key to `tests/live/selector-states.json`. Does not need a lab to be
  written; `make check` (type and lint) passes.
- [x] **T17. The component (AC-13 to AC-21).** Alone, after T15. `src/modules/addressactions/FloatingPopup.ts`
  as in [design.md](design.md#floatingpopup-q-9), until the nine unit tests pass. No wiring yet. One class,
  small private methods (`engage`, `measure`, `align`, `remeasure`, `release`), no timer, no comment lines.
- [x] **T18. Wiring, selector key and style (AC-22, AC-23).** Alone, after T17. `addressPopup` in
  `src/selectors/8.1.json`; `$floating-popup` in `src/styles/_tokens.scss`; the floating rule in
  `src/styles/address-actions.scss`; start and stop of the component in `AddressActions`. Done when AC-22 and
  AC-23 pass. If the lab shows a Vivaldi rule beating the SCSS rule, move to `setProperty(..., 'important')`
  and say so in the commit (needs a design note from the lead).
- [x] **T19. Remove step 2 and what it left (AC-2, AC-3, AC-12).** Alone, after T18, never before it (without
  the floating popup the popup would be clipped again). Delete the release rule in `address-actions.scss` and
  `$popup-clippers` in `_tokens.scss`; in `column-scroll.scss` drop `:not(:has(#{$address-popup}))` and write
  the attribute twice (`#{$column-scroll}#{$column-scroll}`: without the `:not` the specificity ties with
  Vivaldi's, see the design); reword the comment-free code and every test or helper that mentions the release.
  `grep` for `popup-clippers`, `PopupScrollKeeper` and `releases` leaves only the spec history. Done when the
  tests of T15 for AC-3 and AC-12 pass and `make check` passes.
- [x] **T20. Lab run (ask Tore first).** The lead with Tore, after T19: `npm run live` on all the scenarios of
  spec 080 in left, right and compact; read the compression of the compact bar after the popup closes; try the
  click on the web page with a popup open and note what happens (unverified, Q-13); check the order of the
  native `scrollIntoView` (design edge case 9). Failures go back as tasks; if `fixed` cannot work on a
  placement, stop and report (option B is a separate spec). This run also closes T7, T10 and T11.
  Done on e563d766 (2026-11-30), in groups of scenarios with a fresh Vivaldi each: the 9 scenarios of spec 080
  pass in every run where they ran, compact bar included. The other scenarios of the suite give 6 fail and 1
  not measured; the failures also happen on `main` (issues 337, 338, 339 and 340), so none comes from this branch. The click on the
  web page with a popup open stays a manual note of T9.
- [x] **T21. The extension shortcut is hidden in the narrow bar (FR-7, AC-11, Q-15).** First the red
  assertion in `narrow address field shows only the site controls button inside the field` (no narrow rule
  hides the extension shortcut), then `$address-extension` in `src/styles/_tokens.scss` and the rule in
  `src/styles/address-actions.scss` next to the copy-link one, then the extension box in the live scenario
  `site controls button is reachable in the narrow bar`. Done when `make check` passes.
- [x] **T22. Lab run, with Tore's agreement.** `npm run live -- --extension
  tests/live/fixtures/extension --only "site controls button is reachable in the narrow bar"`: the scenario
  is green in compact. Done on 2026-11-30 (Vivaldi 8.3.4191.47, VivArcDi 0.78.4).
- [ ] **T8. Docs and version.** Owned by the lead; now only a re-read of the version on main right before the merge (T10 and T11 add no bump of their own): patch version bump on both branches, checked with
  `npm run release -- check --base origin/main --branch fix/site-info-popup` and the same for
  `fix/address-popups`; `docs/architecture.md` only if it lists the classes of the address actions module (then add `FloatingPopup`); Status of the spec to
  `Implemented` and the README row when T9 is green.
- [ ] **T9. Replaced by the live checks (amendment of 2026-12-14).** No manual checklist: AC-9 is covered by
  `site info popup floats above the page`, `bookmark popup floats above the page`, `site controls button is
  reachable in the narrow bar` and `tab list scrolls in the compact bar`, and the click on the web page with a
  popup open is the measurement of Q-13 (the bookmark popup stays open, 3 of 3 on 8.3 and 8.4). The spec
  becomes `Implemented` when Tore approves this amendment.

## Amendment of 2026-12-11: the narrow rule is for vertical bars (issue #468)

Approved by Tore on 2026-12-11 (spec and [design](design.md#amendment-of-2026-12-11-the-narrow-rule-is-for-vertical-bars-issue-468)).
Branch `fix/address-buttons-horizontal-bar` from `origin/main`, patch version bump (T27). The step of T9
"con la barra in alto o in basso ... nulla cambi" is superseded for the address field of the tab bar: with
the bar at the top or at the bottom it now shows all three buttons (T28).

Order and parallel work: T23 runs first and alone, on the lab with Tore's agreement, and may stop the
work (Q-17). After it, T24 and T25 run in parallel, each in its own `vivarcdi-implementer` worktree from the
same base commit: T24 touches only `src/styles/` and `tests/styles/AddressActions.test.ts`, T25 only
`tests/live/scenarios/`. T26 runs alone on the integrated branch. T27 is owned by the lead. T28 is last.

- [x] **T23. Measure the field at the top and at the bottom (Q-17).** With Tore's agreement, the probe of
  [Measurement before the change](design.md#measurement-before-the-change-q-17) on `origin/main`, macOS lab
  and Debian container, fixture extension loaded and pinned: bar at the top and at the bottom, window
  1440 px and the narrowest Vivaldi accepts, 1 and 40 tabs; field, group and button rects, the bar
  classes, `elementFromPoint` at each centre. Write the table under "Measured (T23)" in the design and
  nothing else; no code. Done when the table is in; if the field is narrower than the group or a button
  lies outside it, stop and report to Tore (no T24 to T28).
- [x] **T24. The rule keys on a vertical bar (FR-7, FR-14, AC-26).** Parallel with T25. First the test
  `address actions narrow rules apply only to a vertical bar` in `tests/styles/AddressActions.test.ts`, seen
  to fail on the field rule; then `$narrow-vertical-tab-bar` in `src/styles/_vivaldi.scss` and the four
  rules of `src/styles/address-actions.scss:88-105` scoped by it, as in the design. Done when it passes
  together with `narrow address field shows only the site controls button inside the field`, `address
  actions narrow rules start from the narrow tab bar` and `address actions rules all start from the root`,
  unchanged.
- [x] **T25. Live scenarios (AC-27, AC-28).** Parallel with T24. `tests/live/scenarios/horizontalAddress.ts`
  and the two scenarios of the design, `spec: '080'`, names verbatim: `address buttons show in a top and
  bottom bar` and `address buttons open their popup in a top and bottom bar`. Does not need a lab to be
  written; done when `tests/live/LiveChecks.test.ts` (the catalog loads them) and the type check pass.
- [ ] **T26. Lab run (AC-27, AC-28, AC-11, 081 AC-18).** On the integrated branch, with Tore's agreement,
  macOS lab and Debian container: `npm run live -- --extension tests/live/fixtures/extension --only 080`,
  then `--only "popup window is placed for the right, compact and bottom bars"` and `--only "address buttons
  open their popup with a narrow bar"`. Classify each failure as product, scenario or lab; a misplaced
  extension window at `[bottom]` is 081's (Q-19) and is reported, not fixed. Done when the results are in
  the pull request.
- [ ] **T27. Docs, changelog and version (lead).** A `CHANGELOG.md` entry under Fixed (issue #468: the
  address field in a top or bottom tab bar shows copy link, the extension shortcut and site controls again);
  tick T23 to T26; once T28 is green, in [spec.md](spec.md) the Amendment row from "not yet implemented"
  to implemented and the stale "pending" words of the Summary, FR-7 and AC-11 removed. Patch bump in `package.json`,
  `package-lock.json` and `installer/vivarcdi/__init__.py`, read from `origin/main` right before the bump
  (0.93.2 at the time of the design, so 0.93.3);
  `npm run release -- check --base origin/main --branch fix/address-buttons-horizontal-bar`.
- [ ] **T28. Replaced by the live checks (amendment of 2026-12-14).** No manual checklist: AC-29 is covered by
  `address buttons show in a top and bottom bar` and `address buttons open their popup in a top and bottom
  bar`, with the copy action of `copy button puts the address in the clipboard` of 078. The 500 px limit of
  the top bar stays a known limit of Vivaldi's layout (Measured T23), recorded and not a check.

## Amendment of 2026-12-11: popups on Vivaldi 8.4 (issue #502)

Spec edits of the amendment (AC-31, AC-34, AC-36, Q-25) are approved by Tore, 2026-12-11, not yet implemented; T29 to T38 wait for it
where they depend on them (T33 on AC-36, T34 and T35 on AC-31 and AC-34). Design:
[the amendment](design.md#amendment-of-2026-12-11-popups-on-vivaldi-84-issue-502), approved by Tore
2026-12-11. Branch `fix/popups-vivaldi-8-4` from `origin/main`, patch version bump (T37).

Order and parallel work: T29 runs first and alone, on the lab with Tore's agreement, and may stop the work.
After it, T30, T32, T33 and T34 run in parallel, each in its own `vivarcdi-implementer` worktree from the
same base commit: T30 touches `src/modules/addressactions/PopupLeaving.ts`, `NativePopupEscape.ts` and its
test; T32 `src/styles/address-actions.scss` and `tests/styles/AddressActions.test.ts` (its reread part, in `FloatingPopup.ts`, waits for T31); T33 only
`tests/live/selector-states.json` and `tests/live/SelectorCheck.test.ts`; T34 only `tests/live/scenarios/`.
T31 runs after T30 is merged (it imports `PopupLeaving.ts`). T35 runs alone on the integrated branch, on the
lab with Tore's agreement. T36 runs after T35 (channel and first version known). T37 is owned by the lead.
T38 is last.

- [x] **T29. Measure the gap and confirm the size (AC-31, Q-25).** With Tore's agreement, on 8.3.4191.57 and
  8.4.4254.33, read-only: `getComputedStyle` of the bookmark and the site-info popup (`width`, `height`,
  `top`, `left`, `position-try-fallbacks`, border and padding) with and without the neutralised rule
  (probe in the scratchpad). Report the ~12 px placement gap (147 against 159; 157 against 162) and its
  cause, and whether `width: var(--vivarcdi-popup-width)` and `height: max-content` give the 8.3 size within
  1 px; if `sized-to-content` still wins, name the property. No code. Done when the table is in the design
  under "Measured (T29)"; if the size differs by more than 1 px, stop and report before T32.
  Result (2026-12-11, probes `t29`, `t29b`, `t29c` in the scratchpad): the site-info popup is 330 x 312.78 px on
  both versions, so no width or height rule is needed; the gap comes from the 3 px popup margin of 8.4 (site
  info 11 px against 8 px) and, for the bookmark popup, a read during Vivaldi's enter translate (2 px against
  6 px); the bookmark popup is 575.5 px high on 8.4.4254.33 against 565.47 px on 8.3.4191.57, from Vivaldi's
  font size and line height, accepted as a known difference (AC-31, Q-25). Approved by Tore, 2026-12-11.
- [ ] **T30. The press rule (FR-16, FR-17, AC-33).** Parallel with T32, T33, T34. First the test `native popup
  escape does not press the button while the popup is leaving` in
  `tests/modules/addressactions/NativePopupEscape.test.ts`, seen to fail; then `PopupLeaving.ts`
  (`LEAVING_CLASSES`, `isLeaving`) and the guard in `NativePopupEscape.#press`. Done when it passes with
  `native popup escape presses its button again when the popup is still open` unchanged.
- [ ] **T31. The guard of `FloatingPopup` (FR-17, AC-32).** After T30. First the test `floating popup ignores a
  popup that is leaving` in `tests/modules/addressactions/FloatingPopup.test.ts`, seen to fail; then the
  early return of `#align` on `isLeaving`. Done when it passes and the other `FloatingPopup` tests stay green.
- [ ] **T32. The neutralisation rule, the margin try and the reread (FR-15, AC-30).** Parallel with T30,
  T33, T34, after T29. First the test `floating popup rule does not depend on the anchor positioning of
  Vivaldi` in `tests/styles/AddressActions.test.ts`, seen to fail; then `position-anchor: none` and
  `position-area: none` in both floating rules of `src/styles/address-actions.scss`, `!important` in the
  site-popup rule; no `width` or `height` rule (T29). Then two tries, each kept only when the lab shows the
  gap gone (or smaller) and no other placement moved: `margin: 0 !important` on `[data-vivarcdi-floating]`,
  and the reread of the bookmark popup position by `FloatingPopup` at the end of Vivaldi's enter transition
  (`transitionend` or `animationend`, no version check, still ignoring a leaving popup), with its own test
  written first. A try that fails is reverted and the gap stays a known difference with the two causes. No
  fixed offset. The reread touches `FloatingPopup.ts` and its test like T31: that part runs after T31 is
  merged. Done when the tests pass and the lab measure of T35 is
  recorded for each try.
- [x] **T33. The 070 coupling check (AC-36).** Parallel with T30, T32, T34. First the test `selector check
  checks extensionPopup against every version catalog` in `tests/live/SelectorCheck.test.ts`, seen to fail;
  then `extensionPopup` in `tests/live/selector-states.json` changes from "notChecked" to a state. No
  change to `src/selectors/`. Done when it passes and the other `SelectorCheck` tests stay green.
- [ ] **T34. Live scenarios (AC-31, AC-34, AC-35).** Parallel with T30, T32, T33. In `tests/live/scenarios/`,
  `spec: '080'`, names verbatim, no version branch: `popup is placed the same with and without anchor
  positioning` (width and height within 1 px, inside the window; the placement gap is not asserted, Q-25)
  and `a native popup closed by Escape or outside click is gone within a second` (bookmark and site info,
  Escape and outside click, bars left, right, compact, top, bottom; waits on the removal, 1 s is the failure
  timeout). The six scenarios of AC-35 keep their names. Done
  when `tests/live/LiveChecks.test.ts` and the type check pass; no lab needed.
- [ ] **T35. Lab run on every bar (AC-31, AC-34, AC-35).** On the integrated branch, with Tore's agreement,
  macOS lab and Debian container, 8.3 and 8.4: `npm run live -- --extension tests/live/fixtures/extension
  --only 080`, then the six names of AC-35. Measure the left, right, compact, top and bottom bars each by
  itself, none inferred from the left bar; on every bar also
  measure the gap of each popup from its button, with and without the margin try and the reread of T32, to
  decide whether each stays. Classify each failure
  as product, scenario or lab. Done when the results are in the pull request.
- [ ] **T36. Known problems row (FR-18, Q-24).** After T35. Write by hand in `docs/compatibility.md`
  "Known problems" the row of the placement gap and of any red channel, with the channel and the first
  Vivaldi version (for example "snapshot, from 8.4.4250.3", [#502](https://github.com/valsar6/VivArcDi/issues/502)),
  and the row of the bookmark popup height (575.5 px on 8.4.4254.33 against 565.47 px on 8.3.4191.57, Vivaldi's
  font size and line height; a known difference), and update the row "With the bar on the left, the bookmark popup can open with no size and ignore Escape"
  to name the version and #502; remove the rows that T35 shows fixed. Done when the page matches T35.
- [ ] **T37. Docs, changelog and version (lead).** A `CHANGELOG.md` entry under Fixed (issue #502: popups
  placed and closed on Vivaldi 8.4); tick T29 to T36; once T38 is green, in [spec.md](spec.md) the Amendment
  rows to implemented. Patch bump in `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`,
  read from `origin/main` right before the bump (0.94.1 at the time of this task list, so 0.94.2);
  `npm run release -- check --base origin/main --branch fix/popups-vivaldi-8-4`.
- [ ] **T38. Replaced by the live checks (amendment of 2026-12-14).** No manual checklist: the closing is
  AC-34 on the left, right, compact, top and bottom bars, the placement is AC-31 (the ~12 px difference is
  recorded there as a known difference), and the module-off case is dropped by the amendment of 2026-12-14 (in #592).
  When Tore approves this amendment, the 8.4 amendment is implemented.

## Amendment of 2026-12-15: one press of the native button per closing

Branch `fix/080-one-press-per-close`, one commit per task, patch bump (FR-19, FR-20, AC-43 to AC-46).

- [x] **T39. Tests first (AC-43, AC-44, AC-45).** In `tests/modules/addressactions/NativePopupEscape.test.ts`,
  the three cases of [design.md](design.md#tests-1) with the exact names of the criteria, written against the
  `owned` option; see AC-43 and AC-44 fail on the code of `main`. Done when they fail for that reason and the
  other cases of the file pass.
- [x] **T40. `NativePopupEscape` asks the owner (FR-19, FR-20).** Needs T39. `owned` option, read at the
  keydown, `close()` in the task, `windowOwning` in `AddressActionSet.ts`, the wiring in `AddressActions.ts`
  for the site-info popup only. Done when the three cases and the rest of `tests/modules/addressactions/`
  pass, with `npm run typecheck` and `npm run lint`.
- [x] **T41. Docs, changelog and version (lead).** A `CHANGELOG.md` entry under Fixed (the Escape on a
  site-info popup presses the native button once); tick T39 and T40; patch bump in `package.json`,
  `package-lock.json` and `installer/vivarcdi/__init__.py`, read from `origin/main` right before the bump;
  `npm run release -- check --base origin/main --branch fix/080-one-press-per-close`. Done when `make check`
  passes.
- [x] **T42. Full Windows lab run (AC-46).** Replaced by T46, closed (replaced by T46; amendment of 2026-12-16); the one-press fix alone does not pass it. With Tore's agreement, on the branch, `live-lab.yml` with
  `runner=windows-latest` and `full=true`: the scenario `a native popup closed by Escape or outside click is
  gone within a second` passes in the full run. Done when the result is in the pull request; the scenario's
  trace of draft #615 is not part of this branch.

## Amendment of 2026-12-16: a closing asked during the opening animation waits for its end

Branch `fix/080-closing-waits-for-appear`, one commit per task, patch bump (FR-21, FR-22, AC-47 to AC-49,
AC-46 rewritten as AC-48). Q-29 to Q-31 answered by Tore on 2026-12-16 (limit 750 ms).

- [x] **T43. Tests first (AC-47, AC-49).** The three cases of [design.md](design.md) with the exact names of
  the criteria, with fake timers and a fake popup; see them fail on the code of `main`. Done when they fail
  for that reason and the other cases of the file pass.
- [x] **T44. `AppearGate` and the held closing (FR-21, FR-22).** Needs T43. The class, its use in
  `PopupWindow.close()` and its release. Done when the three cases and the rest of
  `tests/modules/addressactions/` pass, with `npm run typecheck` and `npm run lint`.
- [x] **T45. Docs, changelog and version (lead).** A `CHANGELOG.md` entry under Fixed (a closing asked while
  the native popup appears is sent when the appearing ends); tick T43 and T44; patch bump in `package.json`,
  `package-lock.json` and `installer/vivarcdi/__init__.py`, read from `origin/main` right before the bump;
  `npm run release -- check --base origin/main --branch fix/080-closing-waits-for-appear`. Done when
  `make check` passes.
- [x] **T46. Full Windows lab run (AC-48).** Replaces T42. With Tore's agreement, on the branch,
  `live-lab.yml` with `runner=windows-latest` and `full=true`: the scenario `a native popup closed by Escape
  or outside click is gone within a second` passes in the full run. Done when the result is in the pull
  request. Done: the scenario passes in five full runs, 49791880893, 49798608382, 49801576977, 49812255686
  and 49828085952.

## Amendment of 2026-12-16: a page focus before the native popup appears

Branch `fix/622-info-icon-trace`, patch bump (FR-23, AC-50).

- [x] **T47. Test first and the guard (AC-50).** The case in `tests/modules/addressactions/popups/PopupWindow.test.ts`
  fails on `main` (the window closes at the blur); `PopupWindow.#closeOnPageFocus` makes it pass. Done when the
  tests of `tests/modules/addressactions` and `tests/shared` pass, with `npm run typecheck` and `npm run lint`.
- [x] **T48. Lab (AC-25 of 082): not met, closed by Tore, 2026-12-16.** Runs 49790199285 to 49801298530 with
  `full=true`: the second press is gone, but the scenario `address edit popup info icon takes the press` still
  fails in the full run (Vivaldi gets the press and mounts no popup; the cause is not measured). Issue #622
  stays open; the guard ships alone.

## Amendment of 2026-12-26: a closing asked while the popup is leaving

Branch `fix/080-close-while-leaving`, patch bump (FR-24, AC-51).

- [x] **T49. Test first and the check (AC-51).** The case in
  `tests/modules/addressactions/popups/PopupWindowAppear.test.ts` fails on `main` (one press); `PopupClosing.now`
  makes it pass. Done when the tests of `tests/modules/addressactions` and `tests/shared` pass, with
  `npm run typecheck` and `npm run lint`.
- [ ] **T50. Lab (AC-34).** On the branch, `live-lab.yml` on the snapshot of #684: the scenario `a native popup
  closed by Escape or outside click is gone within a second` passes in every repetition and in a full run. Done
  when the result is in the pull request.
