# 092 Deterministic live checks for popups, strip and compact bar

| | |
|---|---|
| Status | Draft |
| Phase | Tooling |
| Owner | Tore |
| Approved | – |
| Source | GitHub issue [#424](https://github.com/valsar6/VivArcDi/issues/424) |
| Related | [046 Live verification](../046-live-verification/spec.md); [047 Snapshot watch](../047-snapshot-watch/spec.md); [081 PopupWindow](../081-popup-window/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The nightly watch of [047](../047-snapshot-watch/spec.md) keeps failing on Vivaldi stable 8.3.4191.52 with the
same group of live checks (issue #424, three runs): popups that look empty or 0x0, a popup that stays open
after a click on the page, the address actions missing in the compact bar, and a sidebar that moves. Two
local lab runs of the full order on the same commit (`9e2f6d2a`, VivArcDi 0.81.4) did not reproduce the CI
symptom but showed a different, related set of failures. This spec makes those checks deterministic and
makes their errors name the cause, and it adds checks that decide whether a product defect hides behind the
compact and strip failures. It changes the lab harness and the scenarios only; it changes no product code.

## User stories

- **US-1.** As Tore, I want a red watch to mean a product problem, so that I do not open the issue to find a
  scenario that left Vivaldi in a bad state.
- **US-2.** As Tore, I want each failure to say why (clipped or outside the window, closed or refused to
  close, missing group or not rebuilt), so that the first look at the report is enough.
- **US-3.** As the maintainer, I want to know whether the lost 80 px of the strip and the missing address
  actions in the compact bar are VivArcDi defects or leftovers of the scenarios.

## Expected behavior

### Measured (two local lab runs, 2026-12-06)

Vivaldi 8.3.4191.52, VivArcDi 0.81.4, selectors 8.1, on macOS. The values below are measured; the causes are
not, unless a row says so.

| Observation | Where |
|---|---|
| The CI symptom (popup 0x0, "shows nothing") did not reproduce: left and right popups are visible and fixed; 081 and 088 pass every time | local runs |
| Left bar: the strip loses 80 px (bottom 882 to 802, `--vivarcdi-strip-overflow` 695 to 775 px) in `bookmark popup floats above the page`, `popup window keeps the sidebar still` and `nothing is left over after a popup closes`. It fails every time in the full order and passes when the scenario runs alone. The starting layout differs between runs (882 against 832) | `StripOverflow.ts:7`, `column-scroll.scss:13` |
| Compact bar: the button `[data-vivarcdi-address-action="siteControls"]` is missing and the site popup is `position: absolute` without `data-vivarcdi-floating`. It is intermittent: in a measuring scenario the first entry into compact works and the later ones time out on `[data-vivarcdi-address-actions]` | `addressPopups.ts:494-514` |
| `popup still open after a click on the page`: the lab's closing click goes through and Vivaldi does not close the popup (extension popup or site popup, alternating between runs). Not tried with a real click | `popupWindows.ts:175-179` |
| `site settings window is visible with a narrow bar` passed in run 1 and failed in run 2 | local runs |
| This Vivaldi has no `setOnToolbar`: `ExtensionPinner` skips the pin and the popups still open, so the pin is not the cause | `ExtensionPinner.ts:32,111` |

### Today

| Case | What happens | Where |
|---|---|---|
| Closing a popup | `closePopup` presses Escape and `closeWindow` sends one synthetic press on the strip; both end in `.catch(() => undefined)`. A popup that stays open is found by the next step, with a message about that step | `addressPopups.ts:440-443`, `popupWindows.ts:175-179` |
| Why a popup is hidden | `hiddenReason` reports "shows nothing, so a clip hides it" when `elementFromPoint` finds nothing. That is also true when the centre is outside the window (a negative or too large coordinate), where the cause is the position, not a clip | `addressPopups.ts:286-306` |
| Entering compact | `inCompact` writes the wave and the toolbar lists and sets the width and the hover preference. Its `finally` restores the two preferences but not the wave or the lists, so each later entry starts from the lists the previous one left. It waits for the group once, before the check | `addressPopups.ts:494-514` |
| Strip measures | The scenarios compare the sidebar with a rectangle measured by the scenario, but some checks read absolute values of the strip or of `--vivarcdi-strip-overflow` | the three scenarios above |
| No `setOnToolbar` | The lab logs one line, `Vivaldi has no setOnToolbar: the extensions are not pinned`, in the console only | `ExtensionPinner.ts:111` |

### After

**A close that says why.** `closePopup` and `closeWindow` still never throw, but they tell the caller what
happened: closed by Escape, closed by the outside press, or still open after both, with the popup kind and
its position. The scenarios that follow with a check on a popup that stayed open report "the popup would not
close" and the close attempts, not a later step's timeout. A failed close is logged in the report, not
swallowed.

**A hidden reason that names the cause.** `hiddenReason` tells apart four cases: the popup is not in the
DOM, it has no size, it is hidden by an ancestor, its centre is outside the window (the coordinates and the
window size in the message), and its centre is covered by another element (that element named). "A clip
hides it" is said only for the last case.

**Scenarios that leave Vivaldi as they found it.** `inCompact` restores the wave and the toolbar lists it
changed, in the `finally`, as `CompactBar.run` already does. Before it measures, it waits for the group
`[data-vivarcdi-address-actions]` and for the layout to settle; when the group never comes, the error says
that the group is missing after the lists were written, with the lists read back.

**A reference taken at the start.** The strip checks of the three scenarios compare the strip, and
`--vivarcdi-strip-overflow`, with the values measured at the start of the same scenario, after the layout
settles, not with absolute values. A change from that reference is reported with both numbers.

**Two checks that isolate the product.** One scenario opens and closes the bookmark popup, the site popup
and the extension popup in the left bar several times and checks that the strip and the overflow return to
their starting values after each close. A second scenario enters the compact bar several times in a row
and checks that the group and the site-controls button are present on every entry. A failure of either, with
the cleanups of the first two paragraphs in place, is a product defect: it is reported as such and gets its
own spec. A pass closes the question as a leftover of the old scenarios.

**The lab reports what it cannot do.** When the lab Vivaldi has no `setOnToolbar`, the report (not only the
console) carries one note, "extensions are not pinned: popups open from the page", and the run does not
fail for it.

## Requirements

### Functional

- **FR-1.** `closePopup` and `closeWindow` return the outcome (closed by which gesture, or still open) and
  never throw.
- **FR-2.** A scenario that expects a closed popup fails with the outcome and the position of the popup that
  stayed open.
- **FR-3.** `hiddenReason` distinguishes a popup outside the window from a popup covered by another element.
- **FR-4.** `inCompact` restores the wave and the toolbar lists, and waits for the address action group
  before the check.
- **FR-5.** The strip checks of the three scenarios use a reference measured at the start of the scenario.
- **FR-6.** One scenario repeats open and close of the popups in the left bar; one repeats the entry into
  compact.
- **FR-7.** A lab Vivaldi without `setOnToolbar` is a note in the report, not a failure.

### Non-functional

- **NFR-1.** No product code, selector or `config.json` entry changes; only `scripts/live/`, `tests/live/`
  and specs.
- **NFR-2.** The run of the full order stays under the time limit of [047](../047-snapshot-watch/spec.md);
  the new scenarios add a bounded number of repetitions (Q-3).
- **NFR-3.** A scenario that fails leaves the profile as it was: the next scenario starts from the same
  layout.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a popup is closed by Escape, THE lab SHALL report it as closed by Escape | auto: `closePopup reports the gesture that closed the popup` |
| AC-2 | IF a popup stays open after Escape and the outside press, THEN THE lab SHALL return "still open" with the popup kind and its rectangle and SHALL NOT throw | auto: `closeWindow reports a popup that stays open` |
| AC-3 | IF a scenario expects a closed popup and it is open, THEN THE error SHALL say the popup would not close and list the close attempts | auto: `a popup that would not close is named in the error` |
| AC-4 | WHEN the centre of a popup lies outside the window, THE `hiddenReason` SHALL say it is outside, with the centre and the window size, and not that a clip hides it | auto: `hiddenReason tells outside the window from a clip` |
| AC-5 | WHEN another element covers the centre of the popup, THE `hiddenReason` SHALL name that element | auto: `hiddenReason names the element that covers the popup` |
| AC-6 | WHEN `inCompact` ends, THE lab SHALL have the wave and the toolbar lists it found, WHETHER OR NOT the check failed | auto: `inCompact restores the wave and the toolbar lists` |
| AC-7 | IF the address action group is missing after the lists were written, THEN THE error SHALL say so and include the lists read back | auto: `inCompact names a missing address action group` |
| AC-8 | WHEN the strip checks of the three scenarios run, THE strip and `--vivarcdi-strip-overflow` SHALL equal the values measured at the start of the same scenario | live: `bookmark popup floats above the page` |
| AC-9 | WHEN the extension, site and bookmark popups are opened and closed in turn in the left bar, THE strip and the overflow SHALL return to their starting values after every close | live: `the strip returns to its size after each popup closes` |
| AC-10 | WHEN the compact bar is entered three times in a row, THE bar SHALL show the address action group and the site-controls button on every entry | live: `the compact bar shows the address actions on every entry` |
| AC-11 | WHEN the Vivaldi of the lab has no `setOnToolbar`, THE report SHALL carry one note that the extensions are not pinned and the run SHALL NOT fail for it | auto: `a lab without setOnToolbar adds a note to the report` |
| AC-12 | WHEN the three scenarios of AC-8 run after the full order, THE result SHALL be the same as when each runs alone | live: `popup window keeps the sidebar still` |

AC-8 and AC-12 amend scenarios that exist; AC-9 and AC-10 are new scenarios in `tests/live/scenarios/`. No
criterion is `manual`: everything is read from the DOM, the preferences and the report.

## Out of scope

- A product fix for a defect that AC-9 or AC-10 may find: it is a separate spec.
- The failures of the issue that do not belong to this group: the workspace that does not appear, the
  address edit popup, the settings page shortcut, split view with a new tab, the bar of the settings button
  (085/AC-22 was amended on 2026-12-06).
- A real mouse click for the "popup still open after a click on the page" check (Q-2).
- The time limit stop of the fourth run of the issue.

## Open questions

- [ ] **Q-1.** If AC-9 or AC-10 fail, is the defect a blocker for this spec or a new spec? Recommendation:
  a new spec; this one ends when the failure is reported as a product failure.
- [ ] **Q-2.** Should `closeWindow` try a real mouse click on the page (through the driver) before it gives
  up, to test the claim that Vivaldi ignores the synthetic one? Recommendation: yes, as the second gesture,
  after the synthetic press and before the result "still open".
- [ ] **Q-3.** How many repetitions for AC-9 and AC-10? Recommendation: three for each, about a minute
  together.
- [ ] **Q-4.** Is AC-12 a scenario or a run mode (`npm run live -- --each-alone`) that runs each scenario
  of a list alone and compares? Recommendation: the scenarios assert the reference of AC-8 in any order;
  drop AC-12 if Tore agrees that AC-8 is enough.
- [ ] **Q-5.** Does a missing `setOnToolbar` count as "not checked" in the report table, or as a note under
  it? Recommendation: a note under the table.

## References

- [Issue #424](https://github.com/valsar6/VivArcDi/issues/424), runs 47531638175, 47543847545, 47567688948
- [046 Live verification](../046-live-verification/spec.md), [047 Snapshot watch](../047-snapshot-watch/spec.md)
- [081 PopupWindow](../081-popup-window/spec.md), [085 Settings button](../085-settings-button/spec.md)
