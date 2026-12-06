# 093 Site controls open the site info, not the address panel

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

In the compact bar with the narrow tab bar expanded by the hover, a click on our site controls button
([078](../078-url-pill-actions/spec.md), [080](../080-address-popups-escape-sidebar/spec.md)) opens the
address edit panel ([082](../082-address-edit-popup/spec.md)) instead of Vivaldi's site info, and our button
group disappears from the DOM. Two small faults chain: the trigger of 082 clears its "ignored press" mark
too early, and the panel's info button breaks the selector that finds the group's parent. This spec fixes
both and gives the symptom its own checks. Cause measured on Vivaldi 8.3.4191.52 with VivArcDi 0.81.4
(issue [#424](https://github.com/valsar6/VivArcDi/issues/424)).

## User stories

- **US-1.** As a user of the compact bar, I want a click on the site controls button to show the site info,
  so that the button does what its icon says.
- **US-2.** As the same user, I want the hover buttons to stay in the address field after any popup closes,
  so that I do not lose them until the next reload.
- **US-3.** As an owner of the live checks, I want the four failing popup scenarios to fail only for real
  defects, so that a red lab run means something.

## Expected behavior

Measured chain (the raw probes are in the analysis of #424), narrow bar expanded by the hover, in compact:

1. A click on `[data-vivarcdi-address-action="siteControls"]` presses the native site info button; the native
   site info opens (`pointerdown` at 2761 ms).
2. About 37 ms later (`focusin` at 2798 ms) Vivaldi focuses `INPUT.UrlBar-UrlField`, a trusted `focusin`.
3. `AddressEditTrigger.#onFocus` opens the address panel, because the "ignored" flag set by the press on our
   button was cleared by a `setTimeout(0)` before the `focusin` arrived
   (`src/modules/addressactions/popups/AddressEditTrigger.ts:73-85`, `#markIgnored` at `:101-107`).
4. `AddressEditPopupWindow.#addInfo` appends `button[data-vivarcdi-address-edit-info]` as the last child of
   `.UrlBar-AddressField` (`src/modules/addressactions/popups/AddressEditPopupWindow.ts:117-121`,
   `AddressEditInfoButton.start` at `AddressEditInfoButton.ts:36`).
5. The selector `addressFieldBox` ends with `.toolbar-insideinput:last-child`
   (`src/selectors/8.1.json:46`); the right box of the field is no longer the last child, the selector no
   longer matches, the `KeptElement` of 078 loses its parent and removes our group.

With the bar not narrow-expanded (case D of the probes) the `focusin` does not follow, and the click works.
The wave is not involved. Spec 082 (design lines 315 and 337) says the group is hidden with
`visibility: hidden` while the panel is open and keeps its box (082/AC-11); here it leaves the DOM, which that
rule does not intend.

| | Today | After |
|---|---|---|
| Click on the site controls button in the narrow expanded compact bar | address panel opens, site info does not | site info opens, no address panel |
| Our group after the address panel opens | removed from the DOM | stays, hidden with `visibility: hidden` (082/AC-11) |
| `focusin` of the URL field a few ms after a press on our own control | opens the panel (the mark is gone after one task) | does not open it |
| `focusin` of the URL field from Vivaldi's focus shortcut (no press before) | opens the panel (082/AC-2) | unchanged |
| Selector `addressFieldBox` | needs the right box to be the last child | finds the right box whatever follows it |

## Requirements

### Functional

- **FR-1.** WHEN a trusted press on one of our controls or on a native control that the trigger ignores
  (`ignore()` of 082) is followed by a `focusin` of the address field within a short interval, the trigger
  SHALL NOT open the address panel for that `focusin`. The interval is a constant of the trigger (Q-1).
- **FR-2.** A `focusin` with no ignored press before it within that interval SHALL still open the panel, so
  that the focus shortcut of Vivaldi keeps working (082/FR on the fallback).
- **FR-3.** The ignored mark SHALL be cleared on its own after the interval, on `stop()`, and when the panel
  opens or closes, so that a mark never outlives its press by more than the interval.
- **FR-4.** The selector `addressFieldBox` SHALL keep matching the right box of the field while our info
  button is a child of the field (Q-2).
- **FR-5.** WHEN the address panel is open, the group of 078 SHALL stay in the DOM with its box (082/AC-11); it
  SHALL NOT be removed by `KeptElement`.

### Non-functional

- **NFR-1.** No new listener, observer or timer outside the trigger. The one timer exists only while a mark
  is set, as today, and is cleared by `stop()`.
- **NFR-2.** Pointer, keyboard and the `ignore()` rule of 082 do not change. The panel opens for a press on the
  resting pill exactly as before.
- **NFR-3.** The fix reads only the selectors the module already reads (070: no new coupling to Vivaldi's
  interface beyond a change of the existing `addressFieldBox`).

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN an ignored press is followed by a `focusin` of the field after the first task but within the interval, THE trigger SHALL NOT open the panel. | auto: `address edit trigger ignores a focusin that follows an ignored press within the interval` |
| AC-2 | WHEN a `focusin` of the field comes with no ignored press, or after the interval, THE trigger SHALL open the panel. | auto: `address edit trigger opens on a focusin with no recent ignored press` |
| AC-3 | WHEN the interval elapses, on `stop()` and when the panel opens, THE ignored mark SHALL be cleared and its timer cancelled. | auto: `address edit trigger clears the ignored mark and its timer` |
| AC-4 | WHEN a second ignored press comes before the interval ends, THE interval SHALL restart from the second press. | auto: `address edit trigger restarts the interval on a second ignored press` |
| AC-5 | THE selector `addressFieldBox` SHALL NOT depend on the box being the last child of the field. | auto: `address field box selector does not use last-child` |
| AC-6 | WHILE the panel's info button is the last child of the field, THE parent of the group SHALL still resolve to the right box. | auto: `address actions keep their parent while the panel info button is in the field` |
| AC-7 | WHEN the address panel opens, THE group of 078 SHALL stay in the DOM and keep its rect. | auto: `address actions group stays in the dom while the address panel is open` |
| AC-8 | WITH the narrow bar expanded by the hover in compact, WHEN the site controls button is clicked, THE native site info SHALL be open, THE address panel SHALL NOT, and our group SHALL be in the DOM; after Escape the group SHALL still be in the DOM. | live: `site controls open the site info in the expanded compact bar` |
| AC-9 | WHEN the checks `popup follows its button while the list scrolls`, `popup window is placed for the right, compact and bottom bars`, `site info popup floats above the page` and `site settings window is visible with a narrow bar` run in compact, THEY SHALL NOT fail because our group left the DOM. | live: the four scenarios keep their names and their specs (078, 080, 081) |

AC-9 does not add a scenario: it records that those four scenarios are the proof that the symptom of #424 is
gone, and they stay under their own specs (LiveChecks maps a name to one spec).

## Out of scope

- The strip shifted by -80 px on the left after earlier scenarios. It is order-dependent and was not
  isolated (#424); it needs its own measurement.
- The 0x0 popup seen only in CI (not reproduced locally); [092](https://github.com/valsar6/VivArcDi/pull/446), not here.
- Changing how the native site info opens, or the 082 panel itself.
- Moving our info button elsewhere in the field (see Q-2, option 3).

## Open questions

- [ ] **Q-1. How the trigger recognises the follow-up `focusin`.** The `focusin` came 37 ms after the press
  and the mark lasts one task. Recommendation: keep the mark for a fixed interval of 300 ms from the press
  (restarting on a new ignored press), a constant `IGNORE_FOCUS_MS` in `AddressEditTrigger`. It is the
  smallest change, it leaves the keyboard shortcut alone (it has no press before it), and 300 ms is eight
  times the measured gap. Options: (a) another interval (150 ms is still four times the gap, 500 ms is
  safer on a slow machine and still below a human's reach for the shortcut after a click); (b) ignore every
  `focusin` while Vivaldi's native site info popup is open (`.SiteInfoButton > .button-popup`, selector
  `siteInfoPopup`), which has no timing but also swallows a real press on the pill with the site info open
  (that press is a `pointerdown`, handled apart, so only the focus shortcut is lost), and depends on the
  popup being in the DOM at that moment (not measured); (c) both.
- [ ] **Q-2. How `addressFieldBox` survives our info button.** The field holds the left box, the input
  wrapper, and the right box (078 design, lines 59-66). Recommendation: replace `:last-child` with
  `:not(:first-child)`, i.e. `... .UrlBar-AddressField > .toolbar-insideinput:not(:first-child)`: the left
  box is the first child, the right box is the other one, and our appended button is a `button`, not a
  `.toolbar-insideinput`. Options: (2) `:last-of-type`, which fails if a later `div` appears after the
  right box (not measured); (3) insert our info button before the right box and keep the selector, which
  needs a change in `AddressEditInfoButton` and must not move the layout; (4) the module picks the last
  match of `> .toolbar-insideinput` in code, which needs a second selector read. To be confirmed on the lab
  with `SelectorCheck` and the `address-in-tab-bar` state (`tests/live/selector-states.json:34`).
- [ ] **Q-3. Fix both, or only P2.** With only the trigger fix, the panel stops opening on this click, so the
  group no longer leaves in this case, but any later panel opening (a click on the pill) would still remove
  the group through the selector, unless 082's `visibility: hidden` rule is what keeps it. Recommendation:
  fix both: FR-1 to FR-3 stop the wrong panel, FR-4 and FR-5 stop the group from leaving whenever the panel
  opens for a right reason. Option: only FR-1 to FR-3, and treat FR-4 as a follow-up if a run shows it.
- [ ] **Q-4. The live scenario.** AC-8 adds a scenario in compact with the narrow bar expanded, the case that
  failed. Recommendation: keep it, since AC-9 only reuses scenarios that fail for several reasons. Option:
  drop AC-8 and rely on the four existing scenarios. Its name was checked not to exist in `tests/live/` or
  in another spec.

## Contradictions with existing specs

- [082](../082-address-edit-popup/design.md) (lines 142-150): the ignored press is marked "for the next
  task". AC-1 to AC-4 here replace "next task" with the interval; 082's text would be updated when this spec
  is approved, with no change to its AC IDs or test names.
- [078](../078-url-pill-actions/design.md) (line 200): the selector table records `:last-child` as the
  first guess. FR-4 changes it; the table changes with it.
- `tests/modules/addressactions/AddressActions.test.ts:55` fakes `addressFieldBox` as `#address-box`, so no
  unit test reads the real selector; AC-5 and AC-6 therefore add one on `src/selectors/8.1.json` and one with
  a fake field that has our info button as last child.
- [080](../080-address-popups-escape-sidebar/spec.md) AC-4, AC-24 and [081](../081-popup-window/spec.md) are
  not contradicted: their live scenarios (AC-9 here) fail today for this cause in compact and are expected to
  pass after it. [070](../070-vivaldi-coupling-guards/spec.md) is unaffected (NFR-3).

## References

- Issue [#424](https://github.com/valsar6/VivArcDi/issues/424) and its status comment.
- [078 Address field actions](../078-url-pill-actions/spec.md), [080](../080-address-popups-escape-sidebar/spec.md),
  [081](../081-popup-window/spec.md), [082 Address edit popup](../082-address-edit-popup/spec.md).
- [092 Deterministic live lab checks](https://github.com/valsar6/VivArcDi/pull/446): makes the failures
  diagnosable and does not close #424.
